import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';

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

/**
 * Daily authenticated commercial lifecycle schedule (Vercel Cron).
 * Executes `x30_run_commercial_lifecycle_cron_v1` in PostgreSQL to expire old exports,
 * purge >90d prepaid proofs, hold/delete inactive demos (90d/180d), and advance retention.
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
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/x30_run_commercial_lifecycle_cron_v1`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(25000),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('cron_rpc_failed');
    const summary = await res.json();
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
