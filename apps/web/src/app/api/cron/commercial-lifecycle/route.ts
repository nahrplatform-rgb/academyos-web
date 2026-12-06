import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';
import { processDueBillingReminders, type DueReminderCandidate } from '@/lib/emails/commercial-reminders';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

function validCronSecret(header: string | null, expected: string | undefined): boolean {
  if (!header || !expected || expected.length < 16) return false;
  const prefix = 'Bearer ';
  if (!header.startsWith(prefix)) return false;
  const actual = Buffer.from(header.slice(prefix.length), 'utf8');
  const target = Buffer.from(expected, 'utf8');
  return actual.length === target.length && timingSafeEqual(actual, target);
}

async function callServiceRpc<T>(
  supabaseUrl: string,
  serviceKey: string,
  name: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`${name}_failed`);
  return (await res.json()) as T;
}

/**
 * Daily authenticated commercial lifecycle schedule (Vercel Cron).
 * Executes `x30_run_commercial_lifecycle_cron_v1`, then lists due bilingual
 * billing reminders (`x30_list_due_reminders_v1`) and records deliveries
 * (`x30_record_notification_v1`).
 */
export async function GET(request: NextRequest) {
  const startedAt = Date.now();
  if (!validCronSecret(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'cron_commercial_lifecycle',
      httpStatus: 401,
      errorCode: 'unauthorized',
      latencyMs: Date.now() - startedAt,
    });
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceKey) {
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'cron_commercial_lifecycle',
      httpStatus: 503,
      errorCode: 'service_not_configured',
      latencyMs: Date.now() - startedAt,
    });
    return NextResponse.json({ error: 'service_not_configured' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const lifecycleSummary = await callServiceRpc<Record<string, unknown>>(
      supabaseUrl,
      serviceKey,
      'x30_run_commercial_lifecycle_cron_v1',
      {},
    );

    let reminderStats = { remindersChecked: 0, remindersSent: 0, remindersSkipped: 0 };
    try {
      const candidates = await callServiceRpc<DueReminderCandidate[]>(
        supabaseUrl,
        serviceKey,
        'x30_list_due_reminders_v1',
        {},
      );
      if (Array.isArray(candidates) && candidates.length > 0) {
        reminderStats = await processDueBillingReminders(candidates, {
          env: process.env,
          recordNotification: async entry => {
            await callServiceRpc(supabaseUrl, serviceKey, 'x30_record_notification_v1', {
              p_academy_id: entry.academyId,
              p_template_key: entry.templateKey,
              p_recipient_hash: entry.recipientHash,
              p_provider_message_id: entry.providerMessageId,
              p_status: entry.status,
              p_dedupe_key: entry.dedupeKey,
            });
          },
        });
      }
    } catch {
      // Non-blocking: lifecycle transitions already committed cleanly.
    }

    const summary = { ...lifecycleSummary, ...reminderStats };
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'cron_commercial_lifecycle',
      httpStatus: 200,
      latencyMs: Date.now() - startedAt,
    });
    return NextResponse.json({ ok: true, summary }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'cron_failed';
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'cron_commercial_lifecycle',
      httpStatus: 503,
      errorCode: code,
      latencyMs: Date.now() - startedAt,
    });
    return NextResponse.json({ error: code }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
