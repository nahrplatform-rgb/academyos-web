import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc, type SessionTiming } from '@/lib/onboarding-server';
import {
  buildFormulaSafeCsv,
  chunkDateWindow,
  deriveChurnRiskReport,
  monthsInRange,
  parseReportsRequest,
  reconcileAttendanceExceptionsReport,
  reconcileEvaluationsReport,
  reconcileFamilyBillingReport,
  reconcileTrainerPayrollReport,
  REPORT_CALCULATION_VERSION,
  resolveQuickRange,
  todayInTimezone,
  validateExportFilename,
  ReportsInputError,
  type CalendarSessionInput,
  type DateRange,
  type DirectReportAccount,
  type EvaluationInput,
  type FamilyStatementInput,
  type ReportEnvelope,
  type ReportId,
  type ReportRow,
  type TrainerPayrollMonthInput,
} from '@/lib/reports-privacy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

type RpcClient = Awaited<ReturnType<typeof onboardingSession>>['client'];

const MAX_PAGES_PER_SOURCE = 20;
const MAX_STATEMENTS_PER_REPORT = 120;

function unavailableEnvelope(
  reportId: ReportId,
  title: { en: string; ar: string },
  period: DateRange,
  timezone: string,
  asOf: string,
  errorCode: string,
): ReportEnvelope {
  return {
    reportId,
    title,
    calculationVersion: REPORT_CALCULATION_VERSION,
    asOf,
    timezone,
    dateBasis: { en: 'Unavailable', ar: 'غير متاح' },
    period,
    currencyPolicy: { en: 'Unavailable', ar: 'غير متاح' },
    metricDefinitions: [],
    completeness: { complete: false, pagesFetched: 0, totalRecords: 0, truncated: false },
    status: 'unavailable',
    errorCode,
    summary: {},
    rows: [],
  };
}

function errorCodeOf(err: unknown): string {
  if (err instanceof JourneyError || err instanceof GatewayError) return err.code;
  return 'unavailable';
}

function rethrowIfDenied(err: unknown) {
  if ((err instanceof JourneyError || err instanceof GatewayError) && (err.http === 401 || err.http === 403)) {
    throw err;
  }
}

async function fetchFamilyBilling(
  client: RpcClient,
  academy: string,
  period: DateRange,
  timezone: string,
  asOf: string,
): Promise<ReportEnvelope> {
  try {
    // 1. Enumerate all billing-eligible players for the academy (Owner-scoped RPC).
    const players: Array<{ id: string; name: string }> = [];
    let playerAfter: string | null = null;
    let pagesFetched = 0;
    let truncated = false;

    while (pagesFetched < MAX_PAGES_PER_SOURCE) {
      const page = (await rpc(client, 'f21_players_v1', { a: academy, after_id: playerAfter })) as {
        items?: Array<{ id: string; name: string }>;
        more?: boolean;
      };
      pagesFetched += 1;
      if (!Array.isArray(page?.items) || typeof page.more !== 'boolean') throw new Error('Invalid player page');
      for (const item of page.items) {
        if (!item?.id) throw new Error('Missing player ID');
        if (players.length === MAX_STATEMENTS_PER_REPORT) { truncated = true; break; }
        players.push({ id: item.id, name: item.name ?? '—' });
      }
      if (truncated || !page.more) break;
      if (!page.items.length || players.length === MAX_STATEMENTS_PER_REPORT || pagesFetched === MAX_PAGES_PER_SOURCE) {
        truncated = true;
        break;
      }
      playerAfter = page.items[page.items.length - 1].id;
    }

    // 2. For each player, fetch their payer links (f21_payers_v1) and reconcile statements.
    const statements: FamilyStatementInput[] = [];
    for (const player of players) {
      if (statements.length >= MAX_STATEMENTS_PER_REPORT) {
        truncated = true;
        break;
      }
      let payerAfter: string | null = null;
      const payers: Array<{ id: string; name?: string }> = [];
      for (let n = 0; n < MAX_PAGES_PER_SOURCE; n++) {
        const page = (await rpc(client, 'f21_payers_v1', {
          a: academy, p: player.id, after_id: payerAfter,
        })) as {
          more: boolean;
          items: Array<{ id: string; name?: string; account?: boolean; granted?: boolean }>;
        };
        pagesFetched++;
        if (!Array.isArray(page?.items) || typeof page.more !== 'boolean') throw new Error('Invalid payer page');
        for (const payer of page.items) {
          if (!payer?.id) throw new Error('Missing payer ID');
          if (payer.account || payer.granted) payers.push(payer);
        }
        if (!page.more) break;
        if (!page.items.length || n + 1 === MAX_PAGES_PER_SOURCE || statements.length + payers.length >= MAX_STATEMENTS_PER_REPORT) {
          truncated = true;
          break;
        }
        payerAfter = page.items[page.items.length - 1].id;
      }

      for (const payer of payers) {
        if (statements.length === MAX_STATEMENTS_PER_REPORT) { truncated = true; break; }
        let stmtAfter: string | null = null;
        let snapshot: string | null = null;
        let stmtPages = 0;
        const allItems: FamilyStatementInput['items'] = [];
        let playerName = player.name;
        let totals = { due: 0, unapplied: 0, net: 0 };

        while (stmtPages < MAX_PAGES_PER_SOURCE) {
          const st = (await rpc(client, 'f21_statement_v1', {
            a: academy,
            l: payer.id,
            after_seq: stmtAfter,
            snapshot_seq: snapshot,
          })) as {
            name?: string;
            player?: string;
            snapshot?: string;
            next?: string | null;
            totals?: { due?: number; unapplied?: number; net?: number };
            items?: FamilyStatementInput['items'];
          };
          pagesFetched += 1;
          stmtPages += 1;
          if (!st?.totals || !Array.isArray(st.items) || !st.snapshot || (snapshot && st.snapshot !== snapshot)) {
            throw new Error('Incomplete or inconsistent statement');
          }
          if (st.name) playerName = st.name;
          if (st?.snapshot) snapshot = st.snapshot;
          if (st?.totals) {
            totals = {
              due: Number(st.totals.due ?? 0),
              unapplied: Number(st.totals.unapplied ?? 0),
              net: Number(st.totals.net ?? 0),
            };
          }
          if (Array.isArray(st?.items)) {
            allItems.push(...st.items);
          }
          if (!st?.next) break;
          if (stmtPages === MAX_PAGES_PER_SOURCE) truncated = true;
          stmtAfter = st.next;
        }


        statements.push({
          linkId: payer.id,
          playerId: player.id,
          playerName,
          payerName: payer.name ?? '—',
          snapshot: snapshot ?? '0',
          totals,
          items: allItems,
        });
      }
    }

    const direct = await rpc(client, 'b21_direct_report_v1', {
      a: academy, p_from: period.from, p_to: period.to,
    }) as DirectReportAccount[];
    if (!Array.isArray(direct)) throw new Error('Invalid direct report');
    pagesFetched++;
    if (direct.length > MAX_STATEMENTS_PER_REPORT) truncated = true;
    const included = direct.slice(0, MAX_STATEMENTS_PER_REPORT);
    return reconcileFamilyBillingReport(statements, period, timezone, asOf, {
      complete: !truncated,
      pagesFetched,
      totalRecords: statements.length + included.length,
      truncated,
    }, included);
  } catch (err) {
    rethrowIfDenied(err);
    return unavailableEnvelope(
      'family_billing',
      { en: 'Family Billing & Collections (EX-21)', ar: 'فوترة الأسر والتحصيلات (EX-21)' },
      period,
      timezone,
      asOf,
      errorCodeOf(err),
    );
  }
}

async function fetchTrainerPayroll(
  client: RpcClient,
  academy: string,
  period: DateRange,
  timezone: string,
  asOf: string,
): Promise<ReportEnvelope> {
  try {
    const months = monthsInRange(period.from, period.to);
    const results: TrainerPayrollMonthInput[] = [];
    let pagesFetched = 0;

    for (const month of months) {
      const ctx = (await rpc(client, 'c22_context_v1', {
        a: academy,
        v: 'owner',
        m: `${month}-01`,
        s: null,
        after_id: null,
      })) as {
        staff?: Array<{ id: string }>;
        run?: {
          id?: string;
          status?: string;
          total?: number;
          approved?: number;
          payable?: number;
          lines?: unknown[];
          payouts?: Array<{ amount?: number }>;
          exceptions?: unknown[];
        } | null;
      };
      pagesFetched += 1;
      const run = ctx?.run ?? null;
      const paidMinor = Array.isArray(run?.payouts)
        ? run.payouts.reduce((sum, p) => sum + Number(p.amount ?? 0), 0)
        : 0;
      results.push({
        month,
        staffCount: Array.isArray(ctx?.staff) ? ctx.staff.length : 0,
        runStatus: run?.status ?? null,
        totalMinor: Number(run?.total ?? 0),
        approvedMinor: Number(run?.approved ?? 0),
        payableMinor: Number(run?.payable ?? 0),
        paidMinor,
        exceptionsCount: Array.isArray(run?.exceptions) ? run.exceptions.length : 0,
        linesCount: Array.isArray(run?.lines) ? run.lines.length : 0,
        runId: run?.id ?? null,
      });
    }

    return reconcileTrainerPayrollReport(results, period, timezone, asOf, {
      complete: true,
      pagesFetched,
      totalRecords: results.length,
      truncated: false,
    });
  } catch (err) {
    rethrowIfDenied(err);
    return unavailableEnvelope(
      'trainer_payroll',
      { en: 'Trainer Payroll & Coverage (EX-22)', ar: 'مستحقات المدربين والتغطية (EX-22)' },
      period,
      timezone,
      asOf,
      errorCodeOf(err),
    );
  }
}

async function fetchAttendanceExceptions(
  client: RpcClient,
  academy: string,
  period: DateRange,
  timezone: string,
  asOf: string,
): Promise<ReportEnvelope> {
  try {
    const windows = chunkDateWindow(period.from, period.to);
    const sessions: CalendarSessionInput[] = [];
    let pagesFetched = 0;
    let truncated = false;

    for (const w of windows) {
      let cursor: { at: string; id: string; day: string } | null = null;
      let winPages = 0;
      while (winPages < MAX_PAGES_PER_SOURCE) {
        const res = (await rpc(client, 'x15_owner_calendar_v1', {
          a: academy,
          first_date: w.first_date,
          last_date: w.last_date,
          after_at: cursor?.at ?? null,
          after_id: cursor?.id ?? null,
          after_day: cursor?.day ?? null,
        })) as {
          items?: CalendarSessionInput[];
          more?: boolean;
          next?: { at: string; id: string; day: string } | null;
        };
        pagesFetched += 1;
        winPages += 1;
        if (Array.isArray(res?.items)) {
          sessions.push(...res.items);
        }
        if (!res?.more || !res?.next) break;
        cursor = res.next;
      }
      if (winPages >= MAX_PAGES_PER_SOURCE) truncated = true;
    }

    let openCorrections: number | null = null;
    try {
      const corr = (await rpc(client, 'c12_list_v1', {
        a: academy,
        ev: null,
        scope: 'pending',
        after_at: null,
        after_id: null,
      })) as {
        items?: unknown[];
      };
      pagesFetched += 1;
      openCorrections = Array.isArray(corr?.items) ? corr.items.length : 0;
    } catch {
      // Keep null rather than fabricating 0 when corrections query is unavailable.
      openCorrections = null;
    }

    return reconcileAttendanceExceptionsReport(sessions, openCorrections, period, timezone, asOf, {
      complete: !truncated,
      pagesFetched,
      totalRecords: sessions.length,
      truncated,
    });
  } catch (err) {
    rethrowIfDenied(err);
    return unavailableEnvelope(
      'attendance_exceptions',
      { en: 'Attendance & S23 Operational Exceptions', ar: 'الحضور واستثناءات التشغيل (S23)' },
      period,
      timezone,
      asOf,
      errorCodeOf(err),
    );
  }
}

async function fetchEvaluations(
  client: RpcClient,
  academy: string,
  period: DateRange,
  timezone: string,
  asOf: string,
): Promise<ReportEnvelope> {
  try {
    const items: EvaluationInput[] = [];
    let after: string | null = null;
    let pagesFetched = 0;
    let truncated = false;

    while (pagesFetched < MAX_PAGES_PER_SOURCE) {
      const res = (await rpc(client, 'e14_queue_v1', {
        a: academy,
        scope: 'all',
        after_id: after,
      })) as {
        items?: EvaluationInput[];
        more?: boolean;
      };
      pagesFetched += 1;
      const batch = Array.isArray(res?.items) ? res.items : [];
      items.push(...batch);
      if (!res?.more || batch.length === 0) break;
      after = batch[batch.length - 1]?.id ?? null;
      if (!after) break;
    }
    if (pagesFetched >= MAX_PAGES_PER_SOURCE) truncated = true;

    return reconcileEvaluationsReport(items, period, timezone, asOf, {
      complete: !truncated,
      pagesFetched,
      totalRecords: items.length,
      truncated,
    });
  } catch (err) {
    rethrowIfDenied(err);
    return unavailableEnvelope(
      'evaluations',
      { en: 'Published Evaluations & Development (EX-20)', ar: 'التقييمات المنشورة والتطوير (EX-20)' },
      period,
      timezone,
      asOf,
      errorCodeOf(err),
    );
  }
}

async function fetchCommercialPlan(
  client: RpcClient,
  academy: string,
  period: DateRange,
  timezone: string,
  asOf: string,
): Promise<ReportEnvelope> {
  try {
    const [ctx, expCtx] = await Promise.all([
      rpc(client, 'x23_context_v1', { a: academy, v: 'owner' }) as Promise<{
        subscription?: {
          status?: string;
          plan?: string;
          planVersion?: number;
          price?: number;
          periodStart?: string;
          periodEnd?: string;
        } | null;
        invoice?: {
          id: string;
          amount?: number;
          paid?: number;
          balance?: number;
          issuedOn?: string;
          due?: string;
          periodStart?: string;
          periodEnd?: string;
        } | null;
        claims?: Array<{
          id: string;
          amount?: number;
          reference?: string;
          state?: string;
          submittedOn?: string;
        }>;
      }>,
      rpc(client, 'x23_context_v1', { a: academy, v: 'owner_export_status' }).catch(() => null) as Promise<{
        retention?: { state?: string } | null;
        exports?: Array<{ id: string; status?: string; scopes?: string[]; createdAt?: string; expiresAt?: string }>;
      } | null>,
    ]);

    const sub = ctx?.subscription ?? null;
    const inv = ctx?.invoice ?? null;
    const claims = Array.isArray(ctx?.claims) ? ctx.claims : [];
    const exportsList = Array.isArray(expCtx?.exports) ? expCtx.exports : [];

    const planLabel = sub?.planVersion ? `Offer v${sub.planVersion}` : sub?.status === 'active' ? 'Active Plan' : '—';
    const totalInvoicedMinor = Number(inv?.amount ?? 0);
    const totalSettledMinor =
      Number(inv?.paid ?? 0) ||
      claims.filter(c => c.state === 'accepted').reduce((s, c) => s + Number(c.amount ?? 0), 0);
    const balanceMinor = Number(inv?.balance ?? 0);

    const rows: ReportRow[] = [];
    if (inv) {
      rows.push({
        invoiceId: inv.id,
        issuedOn: inv.issuedOn ?? '—',
        dueOn: inv.due ?? '—',
        periodStart: inv.periodStart ?? '—',
        periodEnd: inv.periodEnd ?? '—',
        amountMinor: Number(inv.amount ?? 0),
        status: balanceMinor === 0 ? 'paid' : 'open',
      });
    }
    for (const c of claims) {
      rows.push({
        invoiceId: c.reference ?? c.id,
        issuedOn: c.submittedOn ?? '—',
        dueOn: '—',
        periodStart: sub?.periodStart ?? '—',
        periodEnd: sub?.periodEnd ?? '—',
        amountMinor: Number(c.amount ?? 0),
        status: c.state ?? 'submitted',
      });
    }

    return {
      reportId: 'commercial_plan',
      title: { en: 'Academy Subscription', ar: 'اشتراك الأكاديمية' },
      calculationVersion: REPORT_CALCULATION_VERSION,
      asOf,
      timezone,
      dateBasis: {
        en: 'Current subscription plan, invoices, and data exports.',
        ar: 'الخطة الحالية والفواتير وتصديرات البيانات.',
      },
      period,
      currencyPolicy: {
        en: 'Academy billing currency.',
        ar: 'عملة فوترة الأكاديمية.',
      },
      metricDefinitions: [
        {
          key: 'totalSettledMinor',
          label: { en: 'Total paid', ar: 'إجمالي المدفوع' },
          formula: {
            en: 'Confirmed subscription payments for this academy.',
            ar: 'مدفوعات الاشتراك المؤكدة لهذه الأكاديمية.',
          },
          missingDataRule: {
            en: 'Shown directly from your active academy subscription.',
            ar: 'يظهر مباشرة من اشتراك الأكاديمية النشط.',
          },
        },
      ],
      completeness: { complete: true, pagesFetched: 2, totalRecords: rows.length, truncated: false },
      status: 'ok',
      summary: {
        planName: planLabel,
        subscriptionStatus: sub?.status ?? 'none',
        retentionState: expCtx?.retention?.state ?? 'active',
        invoiceCount: (inv ? 1 : 0) + claims.length,
        totalInvoicedMinor,
        totalSettledMinor,
        balanceMinor,
        exportJobsCount: exportsList.length,
      },
      rows,
    };
  } catch (err) {
    rethrowIfDenied(err);
    return unavailableEnvelope(
      'commercial_plan',
      { en: 'Academy Subscription', ar: 'اشتراك الأكاديمية' },
      period,
      timezone,
      asOf,
      errorCodeOf(err),
    );
  }
}

function csvColumnsFor(reportId: ReportId, ar: boolean): Array<{ key: string; label: string }> {
  switch (reportId) {
    case 'family_billing':
      return [
        { key: 'playerName', label: ar ? 'اللاعب' : 'Player' },
        { key: 'payerName', label: ar ? 'المسؤول المالي' : 'Payer' },
        { key: 'periodBilledMinor', label: ar ? 'فواتير الفترة (وحدة فرعية)' : 'Period Billed (minor)' },
        { key: 'direct', label: ar ? 'دفع مباشر' : 'Direct account' },
        { key: 'periodRefundsMinor', label: ar ? 'المبالغ المستردة' : 'Refunds (minor)' },
        { key: 'periodReceiptsMinor', label: ar ? 'تحصيلات الفترة (وحدة فرعية)' : 'Period Receipts (minor)' },
        { key: 'periodCreditsMinor', label: ar ? 'رصيد دائن للفترة' : 'Period Credits (minor)' },
        { key: 'currentDueMinor', label: ar ? 'المستحق الحالي' : 'Current Due (minor)' },
        { key: 'unappliedMinor', label: ar ? 'غير مطبق' : 'Unapplied (minor)' },
        { key: 'overdue', label: ar ? 'متأخر' : 'Overdue' },
      ];
    case 'trainer_payroll':
      return [
        { key: 'month', label: ar ? 'الشهر' : 'Month' },
        { key: 'status', label: ar ? 'الحالة' : 'Status' },
        { key: 'staffCount', label: ar ? 'المدربون' : 'Staff' },
        { key: 'linesCount', label: ar ? 'البنود' : 'Lines' },
        { key: 'accruedMinor', label: ar ? 'المستحق (وحدة فرعية)' : 'Accrued (minor)' },
        { key: 'approvedMinor', label: ar ? 'المعتمد' : 'Approved (minor)' },
        { key: 'payableMinor', label: ar ? 'المتبقي للصرف' : 'Payable (minor)' },
        { key: 'paidMinor', label: ar ? 'المصروف' : 'Paid (minor)' },
        { key: 'exceptionsCount', label: ar ? 'الاستثناءات' : 'Exceptions' },
      ];
    case 'attendance_exceptions':
      return [
        { key: 'date', label: ar ? 'التاريخ' : 'Date' },
        { key: 'title', label: ar ? 'الحصة' : 'Session' },
        { key: 'branch', label: ar ? 'الفرع' : 'Branch' },
        { key: 'sport', label: ar ? 'الرياضة' : 'Sport' },
        { key: 'state', label: ar ? 'الحالة' : 'State' },
        { key: 'published', label: ar ? 'منشور' : 'Published' },
        { key: 'missingRegister', label: ar ? 'سجل حضور ناقص' : 'Missing Register' },
        { key: 'rosterCount', label: ar ? 'المسجلون' : 'Rostered' },
        { key: 'capacity', label: ar ? 'السعة' : 'Capacity' },
        { key: 'exceptionType', label: ar ? 'نوع الاستثناء' : 'Exception' },
      ];
    case 'evaluations':
      return [
        { key: 'sessionDate', label: ar ? 'تاريخ الحصة' : 'Session Date' },
        { key: 'playerName', label: ar ? 'اللاعب' : 'Player' },
        { key: 'sessionTitle', label: ar ? 'الحصة' : 'Session' },
        { key: 'branch', label: ar ? 'الفرع' : 'Branch' },
        { key: 'sport', label: ar ? 'الرياضة' : 'Sport' },
        { key: 'state', label: ar ? 'الحالة' : 'State' },
      ];
    case 'commercial_plan':
      return [
        { key: 'invoiceId', label: ar ? 'رقم الفاتورة' : 'Invoice ID' },
        { key: 'issuedOn', label: ar ? 'تاريخ الإصدار' : 'Issued On' },
        { key: 'dueOn', label: ar ? 'تاريخ الاستحقاق' : 'Due On' },
        { key: 'periodStart', label: ar ? 'بداية الفترة' : 'Period Start' },
        { key: 'periodEnd', label: ar ? 'نهاية الفترة' : 'Period End' },
        { key: 'amountMinor', label: ar ? 'المبلغ (وحدة فرعية)' : 'Amount (minor)' },
        { key: 'status', label: ar ? 'الحالة' : 'Status' },
      ];
    case 'churn_risk':
      return [
        { key: 'playerName', label: ar ? 'اللاعب' : 'Player' },
        { key: 'payerName', label: ar ? 'المسؤول المالي' : 'Payer' },
        { key: 'riskLevel', label: ar ? 'مستوى الخطر' : 'Risk Level' },
        { key: 'reasonCode', label: ar ? 'السبب' : 'Reason Code' },
        { key: 'currentDueMinor', label: ar ? 'المستحق الحالي' : 'Current Due (minor)' },
        { key: 'unappliedMinor', label: ar ? 'غير مطبق' : 'Unapplied (minor)' },
      ];
  }
}

export async function POST(req: NextRequest) {
  const start = performance.now();
  let timing: SessionTiming | undefined;

  function respond(data: unknown, status = 200) {
    const total = performance.now() - start;
    return NextResponse.json(data, {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Server-Timing': timing ? timing.header(total) : `total;dur=${total.toFixed(1)}`,
      },
    });
  }

  try {
    if (
      process.env.APP_ENV !== 'staging' ||
      req.headers.get('origin') !== req.nextUrl.origin ||
      !STAGING_AUTH_ORIGINS.includes(req.nextUrl.origin) ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json'
    ) {
      return respond({ error: 'denied' }, 403);
    }

    if (Number(req.headers.get('content-length')) > 8192) {
      return respond({ error: 'invalid' }, 413);
    }

    let client: RpcClient;
    ({ client, timing } = await onboardingSession());

    const reader = req.body?.getReader();
    if (!reader) throw new ReportsInputError();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return respond({ error: 'invalid' }, 413);
      }
      chunks.push(value);
    }

    const parsed = parseReportsRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));

    // Verify Owner/Manager academy context and resolve authoritative timezone.
    const home = (await rpc(client, 'x15_owner_home_v1', { a: parsed.academy })) as {
      context?: { timezone?: string; academy_name?: string };
      as_of?: string;
    };
    const timezone = home?.context?.timezone || 'UTC';
    const asOf = home?.as_of || new Date().toISOString();
    const anchor = todayInTimezone(timezone);
    const period = resolveQuickRange(parsed.preset, anchor, parsed.from, parsed.to);

    if (parsed.action === 'hub_overview') {
      const [billing, payroll, attendance, evaluations, commercial] = await Promise.all([
        fetchFamilyBilling(client, parsed.academy, period, timezone, asOf),
        fetchTrainerPayroll(client, parsed.academy, period, timezone, asOf),
        fetchAttendanceExceptions(client, parsed.academy, period, timezone, asOf),
        fetchEvaluations(client, parsed.academy, period, timezone, asOf),
        fetchCommercialPlan(client, parsed.academy, period, timezone, asOf),
      ]);
      const churn = deriveChurnRiskReport(billing, attendance, period, timezone, asOf);

      // Return compact cards (summaries + metadata + row count, omitting full rows to keep hub fast).
      const cards = [billing, payroll, attendance, evaluations, commercial, churn].map(r => ({
        ...r,
        rows: [],
      }));

      return respond({
        data: {
          academy: parsed.academy,
          academyName: home?.context?.academy_name ?? null,
          timezone,
          asOf,
          period,
          calculationVersion: REPORT_CALCULATION_VERSION,
          cards,
        },
      });
    }

    let report: ReportEnvelope;
    switch (parsed.reportId) {
      case 'family_billing':
        report = await fetchFamilyBilling(client, parsed.academy, period, timezone, asOf);
        break;
      case 'trainer_payroll':
        report = await fetchTrainerPayroll(client, parsed.academy, period, timezone, asOf);
        break;
      case 'attendance_exceptions':
        report = await fetchAttendanceExceptions(client, parsed.academy, period, timezone, asOf);
        break;
      case 'evaluations':
        report = await fetchEvaluations(client, parsed.academy, period, timezone, asOf);
        break;
      case 'commercial_plan':
        report = await fetchCommercialPlan(client, parsed.academy, period, timezone, asOf);
        break;
      case 'churn_risk': {
        const [billing, attendance] = await Promise.all([
          fetchFamilyBilling(client, parsed.academy, period, timezone, asOf),
          fetchAttendanceExceptions(client, parsed.academy, period, timezone, asOf),
        ]);
        report = deriveChurnRiskReport(billing, attendance, period, timezone, asOf);
        break;
      }
    }

    if (parsed.action === 'report_detail') {
      return respond({ data: report });
    }

    // export_csv
    if (report.status === 'ok' && !report.completeness.complete) return respond({ error: 'incomplete' }, 409);
    if (report.status !== 'ok') {
      return respond({ error: report.errorCode ?? 'unavailable' }, 503);
    }
    const ar = parsed.locale === 'ar';
    const csv = buildFormulaSafeCsv(csvColumnsFor(parsed.reportId, ar), report.rows, [
      ['Report', ar ? report.title.ar : report.title.en],
      ['Period', `${period.from}..${period.to}`],
      ['Timezone', timezone],
      ['AsOf', asOf],
      ['Rows', String(report.rows.length)],
      ['CalculationVersion', report.calculationVersion],
    ]);
    const filename = validateExportFilename(`academyos-${parsed.reportId}-${period.from}-to-${period.to}`, 'csv');
    const total = performance.now() - start;
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'X-AcademyOS-Row-Count': String(report.rows.length),
        'X-AcademyOS-As-Of': asOf,
        'Server-Timing': timing ? timing.header(total) : `total;dur=${total.toFixed(1)}`,
      },
    });
  } catch (e) {
    if (e instanceof JourneyError || e instanceof GatewayError) {
      return respond({ error: e.code }, e.http);
    }
    if (e instanceof ReportsInputError || e instanceof SyntaxError) {
      return respond({ error: 'invalid' }, 422);
    }
    return respond({ error: 'unavailable' }, 503);
  }
}
