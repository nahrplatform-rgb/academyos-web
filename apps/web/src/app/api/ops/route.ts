// Wave 2A + 2B Academy Operations API (readiness, branches, pitches/facilities, extra/makeup sessions)
import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc, type SessionTiming } from '@/lib/onboarding-server';
import { opsRequest, OpsInputError } from '@/lib/ops';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 15;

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

    if (Number(req.headers.get('content-length')) > 16384) {
      return respond({ error: 'invalid' }, 413);
    }

    const body = await req.json().catch(() => {
      throw new OpsInputError();
    });
    const op = opsRequest(body);
    const session = await onboardingSession();
    timing = session.timing;
    const data = await rpc(session.client, op.rpc, op.args);
    return respond({ data });
  } catch (err) {
    if (err instanceof OpsInputError) return respond({ error: 'invalid' }, 422);
    if (err instanceof JourneyError || err instanceof GatewayError) return respond({ error: err.code }, err.http);
    return respond({ error: 'unavailable' }, 503);
  }
}
