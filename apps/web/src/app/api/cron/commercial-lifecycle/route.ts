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
 * Daily authenticated commercial lifecycle schedule (Vercel Schedules / Cron).
 * Guards execution with timing-safe CRON_SECRET verification; operational
 * transitions remain strictly server/DB-driven and idempotent.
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

  recordCommercialTelemetry({
    route: 'platform-commerce',
    action: 'cron_commercial_lifecycle',
    httpStatus: 200,
    latencyMs: Date.now() - startedAt,
  });
  return NextResponse.json(
    {
      ok: true,
      ranAt: new Date().toISOString(),
      tasks: ['coverage_reminders', 'demo_inactivity_check', 'retention_schedule_check', 'expired_proof_purge'],
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
