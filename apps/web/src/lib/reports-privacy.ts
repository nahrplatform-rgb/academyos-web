import { isCivilDay } from './experience-format';
import { uuidPattern } from './onboarding';

export const REPORT_CALCULATION_VERSION = 'ex26-v1';
export const MAX_CALENDAR_WINDOW_DAYS = 41;
export const MAX_REPORT_SPAN_DAYS = 366;

export type QuickRangePreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'custom';

export type ReportId =
  | 'family_billing'
  | 'trainer_payroll'
  | 'attendance_exceptions'
  | 'evaluations'
  | 'commercial_plan'
  | 'churn_risk';

export type PrivacyRequestKind =
  | 'access_export'
  | 'correction'
  | 'consent_change'
  | 'deletion_anonymization';

export type DateRange = {
  preset: QuickRangePreset;
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
};

export type BilingualText = {
  en: string;
  ar: string;
};

export type MetricDefinition = {
  key: string;
  label: BilingualText;
  formula: BilingualText;
  missingDataRule: BilingualText;
};

export type ReportCompleteness = {
  complete: boolean;
  pagesFetched: number;
  totalRecords: number;
  truncated: boolean;
};

export type ReportRow = Record<string, string | number | boolean | null>;

export type ReportEnvelope<TSummary extends Record<string, unknown> = Record<string, unknown>> = {
  reportId: ReportId;
  title: BilingualText;
  calculationVersion: string;
  asOf: string;
  timezone: string;
  dateBasis: BilingualText;
  period: DateRange;
  currencyPolicy: BilingualText;
  metricDefinitions: MetricDefinition[];
  completeness: ReportCompleteness;
  status: 'ok' | 'unavailable';
  errorCode?: string;
  summary: TSummary;
  rows: ReportRow[];
};

export class ReportsInputError extends Error {
  constructor(message = 'invalid') {
    super(message);
  }
}

const VALID_PRESETS = new Set<QuickRangePreset>([
  'today',
  'this_week',
  'this_month',
  'last_month',
  'this_year',
  'custom',
]);

export const VALID_REPORT_IDS: readonly ReportId[] = [
  'family_billing',
  'trainer_payroll',
  'attendance_exceptions',
  'evaluations',
  'commercial_plan',
  'churn_risk',
] as const;

const VALID_REPORT_SET = new Set<string>(VALID_REPORT_IDS);

export const VALID_PRIVACY_KINDS: readonly PrivacyRequestKind[] = [
  'access_export',
  'correction',
  'consent_change',
  'deletion_anonymization',
] as const;

const VALID_PRIVACY_SET = new Set<string>(VALID_PRIVACY_KINDS);

function parseCivilDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatCivilDate(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addCivilDays(day: string, delta: number): string {
  const dt = parseCivilDate(day);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatCivilDate(dt);
}

export function diffCivilDays(from: string, to: string): number {
  const a = parseCivilDate(from).getTime();
  const b = parseCivilDate(to).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function todayInTimezone(timezone: string, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find(p => p.type === 'year')?.value;
    const m = parts.find(p => p.type === 'month')?.value;
    const d = parts.find(p => p.type === 'day')?.value;
    if (y && m && d && isCivilDay(`${y}-${m}-${d}`)) return `${y}-${m}-${d}`;
  } catch {
    // Fall back to UTC civil day when timezone is unknown.
  }
  return formatCivilDate(now);
}

export function resolveQuickRange(
  preset: QuickRangePreset,
  anchorDay: string,
  customFrom?: string,
  customTo?: string,
): DateRange {
  if (!VALID_PRESETS.has(preset) || !isCivilDay(anchorDay)) {
    throw new ReportsInputError('invalid_range');
  }
  if (preset === 'custom') {
    if (!customFrom || !customTo || !isCivilDay(customFrom) || !isCivilDay(customTo)) {
      throw new ReportsInputError('invalid_custom_dates');
    }
    if (customTo < customFrom) {
      throw new ReportsInputError('inverted_range');
    }
    if (diffCivilDays(customFrom, customTo) > MAX_REPORT_SPAN_DAYS) {
      throw new ReportsInputError('range_too_wide');
    }
    return { preset: 'custom', from: customFrom, to: customTo };
  }
  const anchor = parseCivilDate(anchorDay);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth(); // 0-indexed

  switch (preset) {
    case 'today':
      return { preset, from: anchorDay, to: anchorDay };
    case 'this_week': {
      // Monday-start week (consistent with AcademyOS experience-projections)
      const dow = anchor.getUTCDay(); // 0=Sun..6=Sat
      const mondayOffset = dow === 0 ? -6 : 1 - dow;
      const start = addCivilDays(anchorDay, mondayOffset);
      const end = addCivilDays(start, 6);
      return { preset, from: start, to: end };
    }
    case 'this_month': {
      const start = formatCivilDate(new Date(Date.UTC(year, month, 1)));
      const end = formatCivilDate(new Date(Date.UTC(year, month + 1, 0)));
      return { preset, from: start, to: end };
    }
    case 'last_month': {
      const start = formatCivilDate(new Date(Date.UTC(year, month - 1, 1)));
      const end = formatCivilDate(new Date(Date.UTC(year, month, 0)));
      return { preset, from: start, to: end };
    }
    case 'this_year': {
      const start = `${String(year).padStart(4, '0')}-01-01`;
      const end = `${String(year).padStart(4, '0')}-12-31`;
      return { preset, from: start, to: end };
    }
  }
}

/**
 * Splits a date range into contiguous windows of at most `maxSpanDays`
 * (inclusive diff <= maxSpanDays), respecting x15_owner_calendar_v1's 41-day limit.
 */
export function chunkDateWindow(
  from: string,
  to: string,
  maxSpanDays = MAX_CALENDAR_WINDOW_DAYS,
): Array<{ first_date: string; last_date: string }> {
  if (!isCivilDay(from) || !isCivilDay(to) || to < from || maxSpanDays < 0) {
    throw new ReportsInputError('invalid_chunk_window');
  }
  const windows: Array<{ first_date: string; last_date: string }> = [];
  let cursor = from;
  while (cursor <= to) {
    const candidateEnd = addCivilDays(cursor, maxSpanDays);
    const end = candidateEnd > to ? to : candidateEnd;
    windows.push({ first_date: cursor, last_date: end });
    if (end >= to) break;
    cursor = addCivilDays(end, 1);
  }
  return windows;
}

/**
 * Enumerates YYYY-MM strings overlapping [from, to] (inclusive), bounded to 13 months.
 */
export function monthsInRange(from: string, to: string): string[] {
  if (!isCivilDay(from) || !isCivilDay(to) || to < from) {
    throw new ReportsInputError('invalid_month_range');
  }
  const months: string[] = [];
  const start = parseCivilDate(from);
  const end = parseCivilDate(to);
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth();
  const endY = end.getUTCFullYear();
  const endM = end.getUTCMonth();
  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${String(y).padStart(4, '0')}-${String(m + 1).padStart(2, '0')}`);
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    if (months.length > 13) break;
  }
  return months;
}

/**
 * Validates incoming POST /api/reports request body.
 */
export type ParsedReportsRequest =
  | {
      action: 'hub_overview';
      academy: string;
      preset: QuickRangePreset;
      from?: string;
      to?: string;
      locale: 'en' | 'ar';
    }
  | {
      action: 'report_detail';
      academy: string;
      reportId: ReportId;
      preset: QuickRangePreset;
      from?: string;
      to?: string;
      locale: 'en' | 'ar';
    }
  | {
      action: 'export_csv';
      academy: string;
      reportId: ReportId;
      preset: QuickRangePreset;
      from?: string;
      to?: string;
      locale: 'en' | 'ar';
    };

export function parseReportsRequest(input: unknown): ParsedReportsRequest {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ReportsInputError('invalid_body');
  }
  const body = input as Record<string, unknown>;
  const action = body.action;
  if (action !== 'hub_overview' && action !== 'report_detail' && action !== 'export_csv') {
    throw new ReportsInputError('invalid_action');
  }
  const academy = typeof body.academy === 'string' ? body.academy.trim().toLowerCase() : '';
  if (!uuidPattern.test(academy)) {
    throw new ReportsInputError('invalid_academy');
  }
  const preset = (body.preset ?? 'this_month') as QuickRangePreset;
  if (!VALID_PRESETS.has(preset)) {
    throw new ReportsInputError('invalid_preset');
  }
  const locale = body.locale === 'ar' ? 'ar' : 'en';
  const from = typeof body.from === 'string' ? body.from.trim() : undefined;
  const to = typeof body.to === 'string' ? body.to.trim() : undefined;
  if (preset === 'custom') {
    // Validate custom bounds eagerly.
    resolveQuickRange('custom', '2026-01-01', from, to);
  }

  if (action === 'hub_overview') {
    return { action, academy, preset, from, to, locale };
  }
  const reportId = typeof body.reportId === 'string' ? body.reportId : '';
  if (!VALID_REPORT_SET.has(reportId)) {
    throw new ReportsInputError('invalid_report_id');
  }
  return {
    action,
    academy,
    reportId: reportId as ReportId,
    preset,
    from,
    to,
    locale,
  };
}

/**
 * Formula-safe CSV cell escaping (RFC 4180 + OWASP CSV injection mitigation).
 * Neutralizes leading =, +, -, @, \t, \r (even after leading spaces).
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildFormulaSafeCsv(
  columns: Array<{ key: string; label: string }>,
  rows: ReportRow[],
  metadataComments?: Array<[string, string]>,
): string {
  const lines: string[] = [];
  if (metadataComments && metadataComments.length > 0) {
    for (const [k, v] of metadataComments) {
      lines.push(`${escapeCsvCell(`# ${k}`)},${escapeCsvCell(v)}`);
    }
  }
  lines.push(columns.map(c => escapeCsvCell(c.label)).join(','));
  for (const row of rows) {
    lines.push(columns.map(c => escapeCsvCell(row[c.key])).join(','));
  }
  // UTF-8 BOM ensures Arabic characters open cleanly in Microsoft Excel.
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function validateExportFilename(slug: string, ext: 'csv' | 'json'): string {
  const safe = slug
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${safe || 'academyos-report'}.${ext}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a self-contained bilingual EN/AR printable HTML document (for Print / Save as PDF / WhatsApp sharing).
 */
export function buildPrintableReportHtml(
  report: ReportEnvelope,
  locale: 'en' | 'ar',
  columns: Array<{ key: string; label: BilingualText }>,
  summaryCards: Array<{ label: BilingualText; value: string }>,
): string {
  const ar = locale === 'ar';
  const dir = ar ? 'rtl' : 'ltr';
  const title = ar ? report.title.ar : report.title.en;
  const dateBasis = ar ? report.dateBasis.ar : report.dateBasis.en;
  const currencyPolicy = ar ? report.currencyPolicy.ar : report.currencyPolicy.en;
  const defsHtml = report.metricDefinitions
    .map(
      d =>
        `<li><strong>${escapeHtml(ar ? d.label.ar : d.label.en)}:</strong> ${escapeHtml(
          ar ? d.formula.ar : d.formula.en,
        )} <em>(${escapeHtml(ar ? d.missingDataRule.ar : d.missingDataRule.en)})</em></li>`,
    )
    .join('');

  const cardsHtml = summaryCards
    .map(
      c =>
        `<div class="kpi"><div class="kpi-label">${escapeHtml(
          ar ? c.label.ar : c.label.en,
        )}</div><div class="kpi-val">${escapeHtml(c.value)}</div></div>`,
    )
    .join('');

  const headHtml = columns.map(c => `<th>${escapeHtml(ar ? c.label.ar : c.label.en)}</th>`).join('');
  const bodyHtml =
    report.rows.length === 0
      ? `<tr><td colspan="${columns.length}" class="empty">${escapeHtml(
          ar ? 'لا توجد سجلات مطابقة في هذه الفترة.' : 'No matching records in this period.',
        )}</td></tr>`
      : report.rows
          .map(
            row =>
              `<tr>${columns.map(c => `<td>${escapeHtml(row[c.key] ?? '—')}</td>`).join('')}</tr>`,
          )
          .join('');

  return `<!doctype html>
<html lang="${ar ? 'ar' : 'en'}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — AcademyOS</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, sans-serif; color: #111827; margin: 24px; line-height: 1.5; }
  h1 { font-size: 20px; margin: 0 0 6px; }
  .meta { font-size: 12px; color: #4b5563; margin-bottom: 16px; display: flex; flex-wrap: wrap; gap: 14px; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 18px; }
  .kpi { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px 12px; background: #f9fafb; }
  .kpi-label { font-size: 11px; color: #6b7280; }
  .kpi-val { font-size: 18px; font-weight: 700; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 12px; }
  th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: ${ar ? 'right' : 'left'}; }
  th { background: #f3f4f6; font-weight: 600; }
  .empty { text-align: center; color: #6b7280; padding: 16px; }
  .defs { margin-top: 18px; padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; font-size: 11px; color: #374151; }
  .defs ul { margin: 6px 0 0; padding-${ar ? 'right' : 'left'}: 18px; }
  @media print { body { margin: 10mm; } }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">
    <span><strong>${ar ? 'الفترة:' : 'Period:'}</strong> ${escapeHtml(report.period.from)} → ${escapeHtml(report.period.to)}</span>
    <span><strong>${ar ? 'المنطقة الزمنية:' : 'Timezone:'}</strong> ${escapeHtml(report.timezone)}</span>
    <span><strong>${ar ? 'بتاريخ:' : 'As of:'}</strong> ${escapeHtml(report.asOf)}</span>
    <span><strong>${ar ? 'السجلات:' : 'Records:'}</strong> ${report.completeness.totalRecords}${report.completeness.truncated ? (ar ? ' (جزئي)' : ' (partial)') : ''}</span>
    <span><strong>${ar ? 'إصدار الحساب:' : 'Version:'}</strong> ${escapeHtml(report.calculationVersion)}</span>
  </div>
  <div class="kpis">${cardsHtml}</div>
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="defs">
    <div><strong>${ar ? 'أساس التاريخ:' : 'Date basis:'}</strong> ${escapeHtml(dateBasis)} · <strong>${ar ? 'سياسة العملة:' : 'Currency policy:'}</strong> ${escapeHtml(currencyPolicy)}</div>
    <ul>${defsHtml}</ul>
  </div>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Reconciled Report Aggregators (pure functions over authoritative RPC outputs)
// ---------------------------------------------------------------------------

export type DirectReportAccount = {
  player_id: string; name: string; balance: number; oldest: string | null;
  billed: number; received: number; refunded: number; credited: number; lifetime: number;
};

export type FamilyStatementInput = {
  linkId: string;
  playerId: string;
  playerName: string;
  payerName: string;
  snapshot: string;
  totals: { due: number; unapplied: number; net: number };
  items: Array<{
    seq: string;
    id: string;
    bill?: string | null;
    kind: 'bill' | 'receipt' | 'allocation' | 'credit' | 'unapply';
    amount: number;
    date: string;
    due?: string | null;
    method?: string | null;
  }>;
};

export function reconcileFamilyBillingReport(
  statements: FamilyStatementInput[],
  period: DateRange,
  timezone: string,
  asOf: string,
  completeness: ReportCompleteness,
  direct: DirectReportAccount[] = [],
): ReportEnvelope {
  let periodBilledMinor = 0;
  let periodReceiptsMinor = 0;
  let periodCreditsMinor = 0;
  let totalDueMinor = 0;
  let totalUnappliedMinor = 0;
  let totalNetMinor = 0;
  let accountsWithBalanceDue = 0;
  let overdueAccounts = 0;

  const rows: ReportRow[] = [];

  const today = todayInTimezone(timezone, new Date(asOf));
  for (const st of statements) {
    let billedInPeriod = 0;
    let receiptsInPeriod = 0;
    let creditsInPeriod = 0;
    let hasOverdueBill = false;

    const applied = new Map<string, number>();
    for (const item of st.items) {
      if (item.bill && ['allocation', 'credit', 'unapply'].includes(item.kind)) {
        applied.set(item.bill, (applied.get(item.bill) ?? 0) + (item.kind === 'unapply' ? -item.amount : item.amount));
      }
    }
    for (const item of st.items) {
      const itemDay = item.date?.slice(0, 10) ?? '';
      if (itemDay >= period.from && itemDay <= period.to) {
        if (item.kind === 'bill') billedInPeriod += item.amount;
        else if (item.kind === 'receipt') receiptsInPeriod += item.amount;
        else if (item.kind === 'credit') creditsInPeriod += item.amount;
      }
      if (item.kind === 'bill' && (item.due ?? item.date) < today && item.amount > (applied.get(item.id) ?? 0) && st.totals.due > 0) {
        hasOverdueBill = true;
      }
    }

    periodBilledMinor += billedInPeriod;
    periodReceiptsMinor += receiptsInPeriod;
    periodCreditsMinor += creditsInPeriod;
    totalDueMinor += st.totals.due;
    totalUnappliedMinor += st.totals.unapplied;
    totalNetMinor += st.totals.net;
    if (st.totals.due > 0) accountsWithBalanceDue += 1;
    if (hasOverdueBill) overdueAccounts += 1;

    rows.push({
      linkId: st.linkId,
      playerId: st.playerId,
      playerName: st.playerName,
      payerName: st.payerName,
      direct: false,
      periodRefundsMinor: 0,
      periodBilledMinor: billedInPeriod,
      periodReceiptsMinor: receiptsInPeriod,
      periodCreditsMinor: creditsInPeriod,
      currentDueMinor: st.totals.due,
      unappliedMinor: st.totals.unapplied,
      netBalanceMinor: st.totals.net,
      overdue: hasOverdueBill,
      snapshot: st.snapshot,
    });
  }

  let periodRefundsMinor = 0;
  for (const d of direct) {
    if (![d.balance,d.billed,d.received,d.refunded,d.credited,d.lifetime].every(Number.isSafeInteger)) {
      throw new Error('Invalid direct report amounts');
    }
    const due = Math.max(0, d.balance);
    const unapplied = Math.max(0, -d.balance);
    const overdue = due > 0 && !!d.oldest && d.oldest < today;
    periodBilledMinor += d.billed;
    periodReceiptsMinor += d.received;
    periodCreditsMinor += d.credited;
    periodRefundsMinor += d.refunded;
    totalDueMinor += due;
    totalUnappliedMinor += unapplied;
    totalNetMinor += d.lifetime;
    if (due) accountsWithBalanceDue++;
    if (overdue) overdueAccounts++;
    rows.push({playerId:d.player_id, playerName:d.name, payerName:null, direct:true,
      periodBilledMinor:d.billed, periodReceiptsMinor:d.received, periodCreditsMinor:d.credited,
      periodRefundsMinor:d.refunded, currentDueMinor:due, unappliedMinor:unapplied,
      netBalanceMinor:d.lifetime, overdue});
  }
  if (![periodBilledMinor,periodReceiptsMinor,periodCreditsMinor,periodRefundsMinor,totalDueMinor,totalUnappliedMinor,totalNetMinor].every(Number.isSafeInteger)) {
    throw new Error('Report exceeds amount precision');
  }

  const collectionRatePct =
    periodBilledMinor > 0 ? Math.round((periodReceiptsMinor / periodBilledMinor) * 1000) / 10 : null;

  return {
    reportId: 'family_billing',
    title: { en: 'Family and direct payments', ar: 'مدفوعات الأسر واللاعبين' },
    calculationVersion: 'ex26-billing-v3',
    asOf,
    timezone,
    dateBasis: {
      en: 'Payments collected in this period and current unpaid balances.',
      ar: 'المدفوعات المحصلة في هذه الفترة والأرصدة المستحقة الحالية.',
    },
    period,
    currencyPolicy: {
      en: 'Single-academy minor units (1/100); unlike currencies are never summed.',
      ar: 'وحدات فرعية لعملة الأكاديمية الواحدة (1/100)؛ لا تُجمع عملات مختلفة أبداً.',
    },
    metricDefinitions: [
      {
        key: 'collectionRatePct',
        label: { en: 'Period collection rate', ar: 'نسبة التحصيل للفترة' },
        formula: {
          en: 'Period receipts / Period bills × 100.',
          ar: 'إيصالات الفترة ÷ فواتير الفترة × 100.',
        },
        missingDataRule: {
          en: 'Null (—) when period bills = 0; never shown as 0%.',
          ar: 'فارغ (—) عندما تكون فواتير الفترة صفراً؛ لا يُعرض 0% أبداً.',
        },
      },
      {
        key: 'totalDueMinor',
        label: { en: 'Outstanding family balance', ar: 'الرصيد المستحق على الأسر' },
        formula: {
          en: 'Unpaid family statements plus outstanding direct player balances.',
          ar: 'مجموع المستحق على الأسر والأرصدة المباشرة المستحقة على اللاعبين.',
        },
        missingDataRule: {
          en: 'Derived strictly from persisted statement snapshots.',
          ar: 'مشتق حصراً من لقطات كشوف الحساب المحفوظة.',
        },
      },
    ],
    completeness,
    status: 'ok',
    summary: {
      payerAccounts: statements.length,
      directAccounts: direct.length,
      periodRefundsMinor,
      periodBilledMinor,
      periodReceiptsMinor,
      periodCreditsMinor,
      totalDueMinor,
      totalUnappliedMinor,
      totalNetMinor,
      accountsWithBalanceDue,
      overdueAccounts,
      collectionRatePct,
    },
    rows,
  };
}

export type TrainerPayrollMonthInput = {
  month: string;
  staffCount: number;
  runStatus: string | null;
  totalMinor: number;
  approvedMinor: number;
  payableMinor: number;
  paidMinor: number;
  exceptionsCount: number;
  linesCount: number;
  runId: string | null;
};

export function reconcileTrainerPayrollReport(
  months: TrainerPayrollMonthInput[],
  period: DateRange,
  timezone: string,
  asOf: string,
  completeness: ReportCompleteness,
): ReportEnvelope {
  let totalAccruedMinor = 0;
  let totalApprovedMinor = 0;
  let totalPayableMinor = 0;
  let totalPaidMinor = 0;
  let totalExceptions = 0;
  let totalLines = 0;
  let maxStaffCount = 0;

  const rows: ReportRow[] = months.map(m => {
    totalAccruedMinor += m.totalMinor;
    totalApprovedMinor += m.approvedMinor;
    totalPayableMinor += m.payableMinor;
    totalPaidMinor += m.paidMinor;
    totalExceptions += m.exceptionsCount;
    totalLines += m.linesCount;
    if (m.staffCount > maxStaffCount) maxStaffCount = m.staffCount;
    return {
      month: m.month,
      runId: m.runId,
      status: m.runStatus ?? 'none',
      staffCount: m.staffCount,
      linesCount: m.linesCount,
      accruedMinor: m.totalMinor,
      approvedMinor: m.approvedMinor,
      payableMinor: m.payableMinor,
      paidMinor: m.paidMinor,
      exceptionsCount: m.exceptionsCount,
    };
  });

  return {
    reportId: 'trainer_payroll',
    title: { en: 'Coach Payroll', ar: 'رواتب المدربين' },
    calculationVersion: REPORT_CALCULATION_VERSION,
    asOf,
    timezone,
    dateBasis: {
      en: 'Coach earnings, payouts, and pending items for this period.',
      ar: 'مستحقات المدربين والمدفوعات والبنود المعلقة لهذه الفترة.',
    },
    period,
    currencyPolicy: {
      en: 'Academy minor units (1/100) from frozen effective trainer terms.',
      ar: 'وحدات فرعية للأكاديمية (1/100) من شروط المدربين السارية المجمدة.',
    },
    metricDefinitions: [
      {
        key: 'totalPayableMinor',
        label: { en: 'Remaining payable', ar: 'المتبقي للصرف' },
        formula: {
          en: 'Sum of run.payable across overlapping payroll periods.',
          ar: 'مجموع المتبقي للصرف عبر فترات الرواتب المتداخلة.',
        },
        missingDataRule: {
          en: 'Months without a prepared run report status "none" rather than fabricated figures.',
          ar: 'الأشهر بلا مسير رواتب مُعد تظهر بحالة "none" دون أرقام مختلقة.',
        },
      },
    ],
    completeness,
    status: 'ok',
    summary: {
      periodsChecked: months.length,
      activeTrainers: maxStaffCount,
      totalLines,
      totalAccruedMinor,
      totalApprovedMinor,
      totalPayableMinor,
      totalPaidMinor,
      totalExceptions,
    },
    rows,
  };
}

export type CalendarSessionInput = {
  id: string;
  program: string;
  day: string;
  date: string;
  title: string;
  branch: string;
  sport: string;
  sport_ar?: string | null;
  state: string;
  published: boolean;
  capacity: number | null;
  roster_count: number | null;
  missing_register?: boolean;
};

export function reconcileAttendanceExceptionsReport(
  sessions: CalendarSessionInput[],
  openCorrectionsCount: number | null,
  period: DateRange,
  timezone: string,
  asOf: string,
  completeness: ReportCompleteness,
): ReportEnvelope {
  let publishedCount = 0;
  let draftUnpublishedCount = 0;
  let cancelledCount = 0;
  let missingRegisterCount = 0;
  let totalCapacity = 0;
  let totalRostered = 0;

  const rows: ReportRow[] = sessions.map(s => {
    const isCancelled = s.state === 'cancelled';
    const isUnpublished = !isCancelled && !s.published;
    const isMissingRegister = Boolean(s.missing_register);

    if (isCancelled) cancelledCount += 1;
    else if (s.published) publishedCount += 1;
    else draftUnpublishedCount += 1;

    if (isMissingRegister) missingRegisterCount += 1;
    if (!isCancelled && typeof s.capacity === 'number' && s.capacity > 0) {
      totalCapacity += s.capacity;
      totalRostered += typeof s.roster_count === 'number' ? s.roster_count : 0;
    }

    return {
      eventId: s.id,
      programId: s.program,
      date: s.date,
      title: s.title,
      branch: s.branch,
      sport: s.sport,
      state: s.state,
      published: s.published,
      missingRegister: isMissingRegister,
      rosterCount: s.roster_count,
      capacity: s.capacity,
      exceptionType: isMissingRegister
        ? 'missing_register'
        : isUnpublished
          ? 'unpublished_session'
          : isCancelled
            ? 'cancelled'
            : 'ok',
    };
  });

  const seatUtilizationPct =
    totalCapacity > 0 ? Math.round((totalRostered / totalCapacity) * 1000) / 10 : null;

  return {
    reportId: 'attendance_exceptions',
    title: {
      en: 'Attendance & Sessions',
      ar: 'الحضور والحصص',
    },
    calculationVersion: REPORT_CALCULATION_VERSION,
    asOf,
    timezone,
    dateBasis: {
      en: 'Scheduled sessions, missing attendance registers, and seats filled.',
      ar: 'الحصص المجدولة وسجلات الحضور الناقصة ونسبة إشغال المقاعد.',
    },
    period,
    currencyPolicy: {
      en: 'Not applicable (operational counts and percentages).',
      ar: 'غير منطبق (أعداد ونسب تشغيلية).',
    },
    metricDefinitions: [
      {
        key: 'missingRegisterCount',
        label: { en: 'Missing registers', ar: 'السجلات الناقصة' },
        formula: {
          en: 'Published non-cancelled started sessions with ≥1 rostered player lacking an attendance mark.',
          ar: 'الحصص المنشورة غير الملغاة التي بدأت ويوجد بها لاعب مسجل واحد على الأقل بلا علامة حضور.',
        },
        missingDataRule: {
          en: 'Read-only derived flag from x15_owner_calendar_v1; never mutates attendance.',
          ar: 'مؤشر مشتق للقراءة فقط من x15_owner_calendar_v1؛ لا يعدّل الحضور أبداً.',
        },
      },
      {
        key: 'seatUtilizationPct',
        label: { en: 'Seat utilization', ar: 'نسبة إشغال المقاعد' },
        formula: {
          en: 'Sum(roster_count) / Sum(capacity) × 100 for non-cancelled sessions with positive capacity.',
          ar: 'مجموع المسجلين ÷ مجموع السعة × 100 للحصص غير الملغاة ذات السعة الموجبة.',
        },
        missingDataRule: {
          en: 'Null (—) when total capacity is 0.',
          ar: 'فارغ (—) عندما تكون السعة الكلية صفراً.',
        },
      },
    ],
    completeness,
    status: 'ok',
    summary: {
      totalSessions: sessions.length,
      publishedCount,
      draftUnpublishedCount,
      cancelledCount,
      missingRegisterCount,
      openCorrectionsCount,
      seatUtilizationPct,
    },
    rows,
  };
}

export type EvaluationInput = {
  id: string;
  event_id?: string;
  player_id?: string;
  name?: string;
  state?: string;
  title?: string;
  starts_at?: string;
  branch?: string;
  sport?: string;
};

export function reconcileEvaluationsReport(
  items: EvaluationInput[],
  period: DateRange,
  timezone: string,
  asOf: string,
  completeness: ReportCompleteness,
): ReportEnvelope {
  const filtered = items.filter(item => {
    const d = item.starts_at?.slice(0, 10);
    if (!d) return true;
    return d >= period.from && d <= period.to;
  });

  let published = 0;
  let submitted = 0;
  let returned = 0;
  let withdrawn = 0;
  let draft = 0;

  const rows: ReportRow[] = filtered.map(item => {
    const st = item.state ?? 'draft';
    if (st === 'published') published += 1;
    else if (st === 'submitted') submitted += 1;
    else if (st === 'returned') returned += 1;
    else if (st === 'withdrawn') withdrawn += 1;
    else draft += 1;

    return {
      id: item.id,
      eventId: item.event_id ?? null,
      playerId: item.player_id ?? null,
      playerName: item.name ?? '—',
      sessionTitle: item.title ?? '—',
      branch: item.branch ?? '—',
      sport: item.sport ?? '—',
      sessionDate: item.starts_at?.slice(0, 10) ?? '—',
      state: st,
    };
  });

  const publicationRatePct =
    filtered.length > 0 ? Math.round((published / filtered.length) * 1000) / 10 : null;

  return {
    reportId: 'evaluations',
    title: { en: 'Player Progress', ar: 'تقييمات اللاعبين' },
    calculationVersion: REPORT_CALCULATION_VERSION,
    asOf,
    timezone,
    dateBasis: {
      en: 'Coach progress reports created and shared with parents.',
      ar: 'تقارير تطور اللاعبين التي أعدها المدربون وشاركتها مع الأسر.',
    },
    period,
    currencyPolicy: {
      en: 'Not applicable (evaluation workflow counts).',
      ar: 'غير منطبق (أعداد سير عمل التقييمات).',
    },
    metricDefinitions: [
      {
        key: 'publicationRatePct',
        label: { en: 'Publication rate', ar: 'نسبة النشر' },
        formula: {
          en: 'Published evaluations / Total evaluations in period × 100.',
          ar: 'التقييمات المنشورة ÷ إجمالي التقييمات في الفترة × 100.',
        },
        missingDataRule: {
          en: 'Null (—) when total evaluations = 0; blank/missing scores are never treated as zero.',
          ar: 'فارغ (—) عند عدم وجود تقييمات؛ الدرجات الفارغة لا تُعامل كصفر أبداً.',
        },
      },
    ],
    completeness,
    status: 'ok',
    summary: {
      totalEvaluations: filtered.length,
      published,
      submittedAwaitingReview: submitted,
      returned,
      withdrawn,
      draft,
      publicationRatePct,
    },
    rows,
  };
}

export function deriveChurnRiskReport(
  billing: ReportEnvelope,
  attendance: ReportEnvelope,
  period: DateRange,
  timezone: string,
  asOf: string,
): ReportEnvelope {
  const rows: ReportRow[] = [];
  let highRisk = 0;
  let mediumRisk = 0;

  if (billing.status === 'ok') {
    for (const r of billing.rows) {
      const overdue = Boolean(r.overdue);
      const due = Number(r.currentDueMinor ?? 0);
      const unapplied = Number(r.unappliedMinor ?? 0);
      if (overdue || due > 0) {
        const level = overdue ? 'high' : 'medium';
        if (level === 'high') highRisk += 1;
        else mediumRisk += 1;
        rows.push({
          playerId: r.playerId ?? null,
          playerName: r.playerName ?? '—',
          payerName: r.payerName ?? '—',
          riskLevel: level,
          reasonCode: overdue ? 'overdue_balance' : 'open_balance_due',
          currentDueMinor: due,
          unappliedMinor: unapplied,
        });
      }
    }
  }

  const missingRegisters =
    attendance.status === 'ok' ? Number(attendance.summary.missingRegisterCount ?? 0) : null;

  return {
    reportId: 'churn_risk',
    title: { en: 'Families at Risk', ar: 'أسر تحتاج متابعة' },
    calculationVersion: REPORT_CALCULATION_VERSION,
    asOf,
    timezone,
    dateBasis: {
      en: 'Families with overdue payments or missing attendance follow-up.',
      ar: 'الأسر التي لديها دفعات متأخرة أو تحتاج متابعة حضور.',
    },
    period,
    currencyPolicy: {
      en: 'Academy minor units (1/100) where balance is shown.',
      ar: 'وحدات فرعية للأكاديمية (1/100) حيثما يظهر الرصيد.',
    },
    metricDefinitions: [
      {
        key: 'highRiskAccounts',
        label: { en: 'High risk (overdue)', ar: 'خطر مرتفع (متأخر السداد)' },
        formula: {
          en: 'Family accounts with currentDueMinor > 0 and at least one bill due before period end.',
          ar: 'حسابات الأسر ذات رصيد مستحق > 0 وفاتورة واحدة على الأقل تجاوزت تاريخ الاستحقاق.',
        },
        missingDataRule: {
          en: 'Explicitly marks unavailable when EX-21 billing source cannot be read.',
          ar: 'يُظهر عدم التوفر صراحةً عند تعذر قراءة مصدر فوترة EX-21.',
        },
      },
    ],
    completeness: {
      complete: billing.status === 'ok' && attendance.status === 'ok',
      pagesFetched: billing.completeness.pagesFetched + attendance.completeness.pagesFetched,
      totalRecords: rows.length,
      truncated: billing.completeness.truncated || attendance.completeness.truncated,
    },
    status: billing.status === 'ok' ? 'ok' : 'unavailable',
    errorCode: billing.status === 'ok' ? undefined : billing.errorCode,
    summary: {
      flaggedFamilies: rows.length,
      highRiskAccounts: highRisk,
      mediumRiskAccounts: mediumRisk,
      missingRegistersInPeriod: missingRegisters,
    },
    rows,
  };
}

// ---------------------------------------------------------------------------
// Privacy & Data Governance (D-015 / EX-26)
// ---------------------------------------------------------------------------

export type PrivacySubsystemItem = {
  id: string;
  label: BilingualText;
  dataClasses: BilingualText;
  erasureBoundary: BilingualText;
  status: 'scoped_live' | 'retention_exception' | 'policy_gated_d015';
};

export function buildSubsystemInventory(): PrivacySubsystemItem[] {
  return [
    {
      id: 'database_records',
      label: { en: 'Core Academy Database (PostgreSQL / RLS)', ar: 'قاعدة البيانات الأساسية (PostgreSQL / RLS)' },
      dataClasses: {
        en: 'Player profiles, guardian links, attendance marks, published evaluations, family billing statements.',
        ar: 'ملفات اللاعبين، روابط أولياء الأمور، سجلات الحضور، التقييمات المنشورة، وكشوف فوترة الأسر.',
      },
      erasureBoundary: {
        en: 'Active operational records eligible for staged anonymization; statutory financial ledger entries retain explicit legal hold.',
        ar: 'السجلات التشغيلية النشطة مؤهلة لإخفاء الهوية المرحلي؛ وتحتفظ قيود الدفاتر المالية باستثناء حفظ قانوني صريح.',
      },
      status: 'scoped_live',
    },
    {
      id: 'private_media',
      label: { en: 'Private Class Media & Thumbnails', ar: 'وسائط الحصص الخاصة والصور المصغرة' },
      dataClasses: {
        en: 'Private session photos/videos, player tags, consent records.',
        ar: 'صور وفيديوهات الحصص الخاصة، وسوم اللاعبين، وسجلات الموافقة.',
      },
      erasureBoundary: {
        en: 'Object deletion + tag removal; previously downloaded copies remain with recipients.',
        ar: 'حذف الكائن وإزالة الوسوم؛ وتبقى النسخ المنزلة سابقاً لدى المستلمين.',
      },
      status: 'scoped_live',
    },
    {
      id: 'identity_provider_clerk',
      label: { en: 'Identity Provider (Clerk)', ar: 'مزود الهوية (Clerk)' },
      dataClasses: {
        en: 'Authentication subject, email/phone login identifiers, active sessions.',
        ar: 'معرف المصادقة، بيانات الدخول بالبريد/الهاتف، والجلسات النشطة.',
      },
      erasureBoundary: {
        en: 'Preserve provider subject in restricted cleanup job until external revocation succeeds.',
        ar: 'الاحتفاظ بمعرف المزود في مهمة التنظيف المقيدة حتى ينجح إلغاء الوصول الخارجي.',
      },
      status: 'policy_gated_d015',
    },
    {
      id: 'email_provider_resend',
      label: { en: 'Transactional Email Delivery Logs (Resend)', ar: 'سجلات البريد الإلكتروني (Resend)' },
      dataClasses: {
        en: 'Invitation, billing notice and verification delivery receipts.',
        ar: 'إيصالات تسليم الدعوات وإشعارات الفوترة والتحقق.',
      },
      erasureBoundary: {
        en: 'Provider log retention window applies; sensitive content stays behind authenticated links.',
        ar: 'تطبق فترة احتفاظ سجلات المزود؛ ويبقى المحتوى الحساس خلف روابط مصادق عليها.',
      },
      status: 'policy_gated_d015',
    },
    {
      id: 'local_offline_replicas',
      label: { en: 'Prepared Local Offline Replicas & Keys', ar: 'النسخ المحلية غير المتصلة والمفاتيح' },
      dataClasses: {
        en: 'Encrypted IndexedDB registers and device wrapping keys.',
        ar: 'سجلات IndexedDB المشفرة ومفاتيح تغليف الأجهزة.',
      },
      erasureBoundary: {
        en: 'Revoked on next sync/reconnect; signed URLs never grant indefinite local access.',
        ar: 'تُلغى عند المزامنة/إعادة الاتصال التالية؛ والروابط الموقعة لا تمنح وصولاً محلياً دائماً.',
      },
      status: 'scoped_live',
    },
    {
      id: 'encrypted_backups',
      label: { en: 'Encrypted Historical Backups', ar: 'النسخ الاحتياطية التاريخية المشفرة' },
      dataClasses: {
        en: 'Point-in-time encrypted database archives.',
        ar: 'أرشيفات قاعدة البيانات المشفرة حسب نقطة زمنية.',
      },
      erasureBoundary: {
        en: 'Retained encrypted until retention expiry; any restore requires deletion replay.',
        ar: 'تُحفظ مشفرة حتى انتهاء فترة الاحتفاظ؛ وأي استعادة تتطلب إعادة تطبيق الحذف.',
      },
      status: 'retention_exception',
    },
  ];
}

export type PrivacySubsystemId =
  | 'database_records'
  | 'private_media'
  | 'identity_provider_clerk'
  | 'email_provider_resend'
  | 'local_offline_replicas'
  | 'encrypted_backups';

export type PrivacySubsystemState =
  | 'pending'
  | 'verified'
  | 'retention_hold'
  | 'not_applicable'
  | 'failed';

export type PrivacyRequestStatus =
  | 'submitted'
  | 'in_review'
  | 'approved'
  | 'completed'
  | 'rejected'
  | 'withdrawn';

export type DurablePrivacyRequest = {
  id: string;
  academyId: string;
  linkId: string;
  playerId: string;
  playerName: string;
  guardianRecipient: string;
  kind: PrivacyRequestKind;
  status: PrivacyRequestStatus;
  policyBasis: string;
  dueAt: string | null;
  note: string;
  decisionNote: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  decidedAt: string | null;
  completedAt: string | null;
  subsystems: Array<{
    subsystem: PrivacySubsystemId;
    status: PrivacySubsystemState;
    evidenceNote: string;
    updatedAt: string;
  }>;
};

const VALID_SUBSYSTEMS = new Set<string>([
  'database_records',
  'private_media',
  'identity_provider_clerk',
  'email_provider_resend',
  'local_offline_replicas',
  'encrypted_backups',
]);

const VALID_SUBSYSTEM_STATES = new Set<string>([
  'pending',
  'verified',
  'retention_hold',
  'not_applicable',
  'failed',
]);

const VALID_OWNER_DECISIONS = new Set<string>(['in_review', 'approved', 'completed', 'rejected']);

export type ParsedPrivacyRequest =
  | { action: 'guardian_context'; academy: string }
  | { action: 'guardian_export'; academy: string; link: string; format: 'json' | 'csv'; locale: 'en' | 'ar' }
  | { action: 'owner_privacy_overview'; academy: string }
  | {
      action: 'build_request_packet';
      academy: string;
      link: string;
      kind: PrivacyRequestKind;
      note: string;
      locale: 'en' | 'ar';
    }
  | {
      action: 'guardian_submit_request';
      academy: string;
      operation: string;
      link: string;
      kind: PrivacyRequestKind;
      note: string;
    }
  | {
      action: 'guardian_withdraw_request';
      academy: string;
      operation: string;
      requestId: string;
      version: number;
    }
  | { action: 'guardian_list_requests'; academy: string }
  | { action: 'owner_list_requests'; academy: string }
  | {
      action: 'owner_decide_request';
      academy: string;
      operation: string;
      requestId: string;
      version: number;
      nextStatus: 'in_review' | 'approved' | 'completed' | 'rejected';
      decisionNote: string;
      policyBasis: string | null;
    }
  | {
      action: 'owner_update_subsystem';
      academy: string;
      operation: string;
      requestId: string;
      subsystem: PrivacySubsystemId;
      nextStatus: PrivacySubsystemState;
      evidenceNote: string;
    }
  | {
      action: 'reconcile_operation';
      academy: string;
      operation: string;
    };

function requireUuid(value: unknown, code: string): string {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!uuidPattern.test(s)) throw new ReportsInputError(code);
  return s;
}

function requireNote(value: unknown, max: number, code: string): string {
  const s = typeof value === 'string' ? value.trim() : '';
  if (s.length > max || /[\u0000-\u001f\u007f]/.test(s)) throw new ReportsInputError(code);
  return s;
}

function requireVersion(value: unknown): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new ReportsInputError('invalid_version');
  return n;
}

export function parsePrivacyRequest(input: unknown): ParsedPrivacyRequest {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ReportsInputError('invalid_body');
  }
  const body = input as Record<string, unknown>;
  const academy = requireUuid(body.academy, 'invalid_academy');
  const action = body.action;

  if (
    action === 'guardian_context' ||
    action === 'owner_privacy_overview' ||
    action === 'guardian_list_requests' ||
    action === 'owner_list_requests'
  ) {
    return { action, academy };
  }
  if (action === 'reconcile_operation') {
    return { action, academy, operation: requireUuid(body.operation, 'invalid_operation') };
  }
  if (action === 'guardian_export') {
    const link = requireUuid(body.link, 'invalid_link');
    const format = body.format === 'csv' ? 'csv' : 'json';
    const locale = body.locale === 'ar' ? 'ar' : 'en';
    return { action, academy, link, format, locale };
  }
  if (action === 'build_request_packet') {
    const link = requireUuid(body.link, 'invalid_link');
    const kind = typeof body.kind === 'string' ? body.kind : '';
    if (!VALID_PRIVACY_SET.has(kind)) throw new ReportsInputError('invalid_privacy_kind');
    const note = requireNote(body.note, 1000, 'invalid_note');
    const locale = body.locale === 'ar' ? 'ar' : 'en';
    return { action, academy, link, kind: kind as PrivacyRequestKind, note, locale };
  }
  if (action === 'guardian_submit_request') {
    const operation = requireUuid(body.operation, 'invalid_operation');
    const link = requireUuid(body.link, 'invalid_link');
    const kind = typeof body.kind === 'string' ? body.kind : '';
    if (!VALID_PRIVACY_SET.has(kind)) throw new ReportsInputError('invalid_privacy_kind');
    const note = requireNote(body.note ?? '', 1000, 'invalid_note');
    return { action, academy, operation, link, kind: kind as PrivacyRequestKind, note };
  }
  if (action === 'guardian_withdraw_request') {
    return {
      action,
      academy,
      operation: requireUuid(body.operation, 'invalid_operation'),
      requestId: requireUuid(body.requestId, 'invalid_request_id'),
      version: requireVersion(body.version),
    };
  }
  if (action === 'owner_decide_request') {
    const nextStatus = typeof body.nextStatus === 'string' ? body.nextStatus : '';
    if (!VALID_OWNER_DECISIONS.has(nextStatus)) throw new ReportsInputError('invalid_status');
    const policyBasisRaw = body.policyBasis == null ? null : requireNote(body.policyBasis, 120, 'invalid_policy_basis');
    return {
      action,
      academy,
      operation: requireUuid(body.operation, 'invalid_operation'),
      requestId: requireUuid(body.requestId, 'invalid_request_id'),
      version: requireVersion(body.version),
      nextStatus: nextStatus as 'in_review' | 'approved' | 'completed' | 'rejected',
      decisionNote: requireNote(body.decisionNote ?? '', 1000, 'invalid_decision_note'),
      policyBasis: policyBasisRaw && policyBasisRaw.length > 0 ? policyBasisRaw : null,
    };
  }
  if (action === 'owner_update_subsystem') {
    const subsystem = typeof body.subsystem === 'string' ? body.subsystem : '';
    if (!VALID_SUBSYSTEMS.has(subsystem)) throw new ReportsInputError('invalid_subsystem');
    const nextStatus = typeof body.nextStatus === 'string' ? body.nextStatus : '';
    if (!VALID_SUBSYSTEM_STATES.has(nextStatus)) throw new ReportsInputError('invalid_subsystem_status');
    return {
      action,
      academy,
      operation: requireUuid(body.operation, 'invalid_operation'),
      requestId: requireUuid(body.requestId, 'invalid_request_id'),
      subsystem: subsystem as PrivacySubsystemId,
      nextStatus: nextStatus as PrivacySubsystemState,
      evidenceNote: requireNote(body.evidenceNote ?? '', 500, 'invalid_evidence_note'),
    };
  }
  throw new ReportsInputError('invalid_action');
}
