import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc, type SessionTiming } from '@/lib/onboarding-server';
import {
  buildFormulaSafeCsv,
  buildSubsystemInventory,
  parsePrivacyRequest,
  REPORT_CALCULATION_VERSION,
  validateExportFilename,
  ReportsInputError,
  type ReportRow,
} from '@/lib/reports-privacy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 20;

type RpcClient = Awaited<ReturnType<typeof onboardingSession>>['client'];

type GuardianLinkSummary = {
  linkId: string;
  playerId: string;
  playerName: string;
  trainingVisibilityGranted: boolean;
  developmentVisibilityGranted: boolean;
  payerAuthorityGranted: boolean;
};

async function resolveGuardianLinks(client: RpcClient, academy: string): Promise<GuardianLinkSummary[]> {
  const byLink = new Map<string, GuardianLinkSummary>();

  try {
    const b11 = (await rpc(client, 'b11_links_v1', { a: academy, after_id: null })) as {
      items?: Array<{ id?: string; link?: string; player?: string; name?: string }>;
    };
    for (const item of Array.isArray(b11?.items) ? b11.items : []) {
      const linkId = item.link ?? item.id;
      if (!linkId) continue;
      byLink.set(linkId, {
        linkId,
        playerId: item.player ?? '',
        playerName: item.name ?? '—',
        trainingVisibilityGranted: true,
        developmentVisibilityGranted: false,
        payerAuthorityGranted: false,
      });
    }
  } catch (err) {
    if ((err instanceof JourneyError || err instanceof GatewayError) && (err.http === 401 || err.http === 403)) {
      throw err;
    }
  }

  try {
    const e14 = (await rpc(client, 'e14_links_v1', { a: academy, after_id: null })) as {
      items?: Array<{ id?: string; link?: string; player?: string; name?: string }>;
    };
    for (const item of Array.isArray(e14?.items) ? e14.items : []) {
      const linkId = item.link ?? item.id;
      if (!linkId) continue;
      const existing = byLink.get(linkId);
      if (existing) {
        existing.developmentVisibilityGranted = true;
      } else {
        byLink.set(linkId, {
          linkId,
          playerId: item.player ?? '',
          playerName: item.name ?? '—',
          trainingVisibilityGranted: false,
          developmentVisibilityGranted: true,
          payerAuthorityGranted: false,
        });
      }
    }
  } catch {
    // Non-fatal if development links are unavailable for this guardian.
  }

  try {
    const f21 = (await rpc(client, 'f21_grants_v1', { a: academy, after_id: null })) as {
      items?: Array<{ id?: string; link?: string; player?: string; name?: string }>;
    };
    for (const item of Array.isArray(f21?.items) ? f21.items : []) {
      const linkId = item.link ?? item.id;
      if (!linkId) continue;
      const existing = byLink.get(linkId);
      if (existing) {
        existing.payerAuthorityGranted = true;
      } else {
        byLink.set(linkId, {
          linkId,
          playerId: item.player ?? '',
          playerName: item.name ?? '—',
          trainingVisibilityGranted: false,
          developmentVisibilityGranted: false,
          payerAuthorityGranted: true,
        });
      }
    }
  } catch {
    // Non-fatal if guardian has no payer grants.
  }

  return Array.from(byLink.values());
}

function outcomeStatus(result: unknown): { code: string; http: number } | null {
  const err = (result as { error?: string } | null)?.error;
  if (!err) return null;
  if (err === 'not_found') return { code: 'not_found', http: 404 };
  if (err === 'conflict' || err === 'stale' || err === 'subsystems_incomplete' || err === 'invalid_state') {
    return { code: err, http: 409 };
  }
  return { code: err, http: 422 };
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

    const parsed = parsePrivacyRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    const generatedAt = new Date().toISOString();
    const subsystems = buildSubsystemInventory();

    // --- Durable per-role EX-26 RPC actions ---
    if (parsed.action === 'guardian_list_requests') {
      const data = await rpc(client, 'p26_list_v1', { a: parsed.academy, view: 'guardian' });
      return respond({ data });
    }

    if (parsed.action === 'owner_list_requests') {
      const data = await rpc(client, 'p26_list_v1', { a: parsed.academy, view: 'owner' });
      return respond({ data });
    }

    if (parsed.action === 'guardian_submit_request') {
      const result = await rpc(client, 'p26_submit_v1', {
        a: parsed.academy,
        op: parsed.operation,
        link: parsed.link,
        p_kind: parsed.kind,
        p_note: parsed.note,
      });
      const err = outcomeStatus(result);
      if (err) return respond({ error: err.code, data: result }, err.http);
      return respond({ data: result });
    }

    if (parsed.action === 'guardian_withdraw_request') {
      const result = await rpc(client, 'p26_withdraw_v1', {
        a: parsed.academy,
        op: parsed.operation,
        req_id: parsed.requestId,
        expected_version: parsed.version,
      });
      const err = outcomeStatus(result);
      if (err) return respond({ error: err.code, data: result }, err.http);
      return respond({ data: result });
    }

    if (parsed.action === 'owner_decide_request') {
      const result = await rpc(client, 'p26_decide_v1', {
        a: parsed.academy,
        op: parsed.operation,
        req_id: parsed.requestId,
        expected_version: parsed.version,
        next_status: parsed.nextStatus,
        p_decision_note: parsed.decisionNote,
        p_policy_basis: parsed.policyBasis,
      });
      const err = outcomeStatus(result);
      if (err) return respond({ error: err.code, data: result }, err.http);
      return respond({ data: result });
    }

    if (parsed.action === 'owner_update_subsystem') {
      const result = await rpc(client, 'p26_subsystem_update_v1', {
        a: parsed.academy,
        op: parsed.operation,
        req_id: parsed.requestId,
        p_subsystem: parsed.subsystem,
        next_status: parsed.nextStatus,
        p_evidence_note: parsed.evidenceNote,
      });
      const err = outcomeStatus(result);
      if (err) return respond({ error: err.code, data: result }, err.http);
      return respond({ data: result });
    }

    if (parsed.action === 'reconcile_operation') {
      const data = await rpc(client, 'p26_operation_v1', { a: parsed.academy, op: parsed.operation });
      return respond({ data });
    }

    // --- Context & Scoped Access Exports ---
    if (parsed.action === 'guardian_context') {
      const links = await resolveGuardianLinks(client, parsed.academy);
      let requests: unknown[] = [];
      let durableEnabled = true;
      try {
        const list = (await rpc(client, 'p26_list_v1', { a: parsed.academy, view: 'guardian' })) as { items?: unknown[] };
        requests = Array.isArray(list?.items) ? list.items : [];
      } catch {
        // Backward-compatible with staging before migration 20261225144000 is applied.
        durableEnabled = false;
      }
      return respond({
        data: {
          academy: parsed.academy,
          generatedAt,
          policyVersion: REPORT_CALCULATION_VERSION,
          durableEnabled,
          links,
          requests,
          subsystems,
        },
      });
    }

    if (parsed.action === 'owner_privacy_overview') {
      // Verify Owner authority via x15_owner_home_v1 first (backward-compatible even before p26 migration).
      await rpc(client, 'x15_owner_home_v1', { a: parsed.academy });

      let guardianLinks: Array<Record<string, unknown>> = [];
      let requests: unknown[] = [];
      let requestCounts = { total: 0, open: 0, completed: 0, rejected: 0 };
      let durableEnabled = true;

      try {
        const [ov, list] = await Promise.all([
          rpc(client, 'p26_owner_overview_v1', { a: parsed.academy }) as Promise<{
            guardianLinks?: Array<Record<string, unknown>>;
            requestCounts?: { total: number; open: number; completed: number; rejected: number };
          }>,
          rpc(client, 'p26_list_v1', { a: parsed.academy, view: 'owner' }) as Promise<{ items?: unknown[] }>,
        ]);
        guardianLinks = Array.isArray(ov?.guardianLinks) ? ov.guardianLinks : [];
        if (ov?.requestCounts) requestCounts = ov.requestCounts;
        requests = Array.isArray(list?.items) ? list.items : [];
      } catch (err) {
        if ((err instanceof JourneyError || err instanceof GatewayError) && (err.http === 401 || err.http === 403)) {
          throw err;
        }
        durableEnabled = false;
      }

      let exportJobs: Array<{ id: string; status: string; scopes: string[]; created_at?: string; expires_at?: string }> = [];
      let retentionState = 'active';
      try {
        const x23 = (await rpc(client, 'x23_context_v1', { a: parsed.academy })) as {
          subscription?: { retention_state?: string } | null;
          exports?: Array<{ id: string; status: string; scopes: string[]; created_at?: string; expires_at?: string }>;
        };
        retentionState = x23?.subscription?.retention_state ?? 'active';
        exportJobs = Array.isArray(x23?.exports) ? x23.exports : [];
      } catch {
        // Commercial context optional.
      }

      return respond({
        data: {
          academy: parsed.academy,
          generatedAt,
          durableEnabled,
          retentionState,
          guardianLinks,
          requestCounts,
          requests,
          exportJobs,
          subsystems,
        },
      });
    }

    // Guardian-scoped actions: verify the requested link belongs to the authenticated Guardian.
    const links = await resolveGuardianLinks(client, parsed.academy);
    const verified = links.find(l => l.linkId === parsed.link);
    if (!verified) {
      return respond({ error: 'denied' }, 403);
    }

    if (parsed.action === 'build_request_packet') {
      const packetId = crypto.randomUUID();
      return respond({
        data: {
          packetId,
          academy: parsed.academy,
          generatedAt,
          kind: parsed.kind,
          verifiedChild: verified,
          note: parsed.note,
          jurisdictionNotice:
            parsed.locale === 'ar'
              ? 'يُحدد الموعد القانوني للاستجابة وفقاً لسياسة الاختصاص القضائي المعتمدة للأكاديمية (D-015).'
              : 'Statutory response deadline follows the academy operating-country jurisdiction policy (D-015).',
          subsystems,
        },
      });
    }

    // guardian_export: strictly child-scoped authorized records only.
    let publishedEvaluations: Array<Record<string, unknown>> = [];
    if (verified.developmentVisibilityGranted) {
      try {
        const dev = (await rpc(client, 'e14_family_list_v1', {
          a: parsed.academy,
          link: verified.linkId,
          after_id: null,
        })) as { items?: Array<Record<string, unknown>> };
        publishedEvaluations = (Array.isArray(dev?.items) ? dev.items : []).map(item => ({
          id: item.id ?? null,
          title: item.title ?? null,
          starts_at: item.starts_at ?? null,
          branch: item.branch ?? null,
          sport: item.sport ?? null,
          state: item.state ?? 'published',
        }));
      } catch {
        publishedEvaluations = [];
      }
    }

    let billingStatement: Record<string, unknown> | null = null;
    if (verified.payerAuthorityGranted) {
      try {
        const st = (await rpc(client, 'f21_statement_v1', {
          a: parsed.academy,
          l: verified.linkId,
          after_seq: null,
          snapshot_seq: null,
        })) as {
          snapshot?: string;
          totals?: { due: number; unapplied: number; net: number };
          items?: Array<Record<string, unknown>>;
        };
        billingStatement = {
          snapshot: st?.snapshot ?? '0',
          totals: st?.totals ?? { due: 0, unapplied: 0, net: 0 },
          itemsCount: Array.isArray(st?.items) ? st.items.length : 0,
          items: Array.isArray(st?.items) ? st.items : [],
        };
      } catch {
        billingStatement = null;
      }
    }

    const bundle = {
      exportType: 'guardian_scoped_access_export',
      policyVersion: REPORT_CALCULATION_VERSION,
      generatedAt,
      academyId: parsed.academy,
      child: verified,
      disclosureBoundary: {
        otherFamiliesExcluded: true,
        privateStaffNotesExcluded: true,
        localOfflineReplicaNotice: 'Signed downloads do not grant indefinite offline access.',
      },
      data: {
        publishedEvaluations,
        billingStatement,
      },
      subsystems,
    };

    const total = performance.now() - start;
    if (parsed.format === 'csv') {
      const ar = parsed.locale === 'ar';
      const rows: ReportRow[] = [];
      for (const ev of publishedEvaluations) {
        rows.push({
          category: ar ? 'تقييم منشور' : 'Published Evaluation',
          date: String(ev.starts_at ?? '').slice(0, 10) || '—',
          label: String(ev.title ?? '—'),
          detail: `${String(ev.branch ?? '—')} · ${String(ev.sport ?? '—')}`,
          amountMinor: null,
        });
      }
      const items = (billingStatement?.items as Array<Record<string, unknown>> | undefined) ?? [];
      for (const item of items) {
        rows.push({
          category: ar ? `قيد مالي (${String(item.kind ?? '')})` : `Billing (${String(item.kind ?? '')})`,
          date: String(item.date ?? '—'),
          label: String(item.detail ?? item.kind ?? '—'),
          detail: String(item.method ?? '—'),
          amountMinor: typeof item.amount === 'number' ? item.amount : null,
        });
      }
      const csv = buildFormulaSafeCsv(
        [
          { key: 'category', label: ar ? 'الفئة' : 'Category' },
          { key: 'date', label: ar ? 'التاريخ' : 'Date' },
          { key: 'label', label: ar ? 'الوصف' : 'Description' },
          { key: 'detail', label: ar ? 'تفاصيل' : 'Detail' },
          { key: 'amountMinor', label: ar ? 'المبلغ (وحدة فرعية)' : 'Amount (minor)' },
        ],
        rows,
        [
          ['Export', ar ? 'تصدير خصوصية ولي الأمر' : 'Guardian Privacy Export'],
          ['Player', verified.playerName],
          ['GeneratedAt', generatedAt],
        ],
      );
      const filename = validateExportFilename(`guardian-privacy-${verified.playerName}`, 'csv');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'Server-Timing': timing ? timing.header(total) : `total;dur=${total.toFixed(1)}`,
        },
      });
    }

    const filename = validateExportFilename(`guardian-privacy-${verified.playerName}`, 'json');
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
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
