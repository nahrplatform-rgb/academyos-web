// Wave 1A-1E Billing Desk API (plans, offers, subscriptions, proofs, payment settings, direct ledger, bulk auto-renew)
import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc, type SessionTiming } from '@/lib/onboarding-server';
import { billingDeskRequest, BillingDeskInputError } from '@/lib/billing-desk';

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

    let client;
    ({ client, timing } = await onboardingSession());

    const reader = req.body?.getReader();
    if (!reader) throw new BillingDeskInputError();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) {
        await reader.cancel();
        return respond({ error: 'invalid' }, 413);
      }
      chunks.push(value);
    }

    const op = billingDeskRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    const data = await rpc(client, op.rpc, op.args, 131072);
    if ((data as { error?: string } | null)?.error === 'already_reviewed') {
      return respond({ error: 'already_reviewed', data }, 409);
    }
    return respond({ data });
  } catch (e) {
    if (e instanceof JourneyError || e instanceof GatewayError) return respond({ error: e.code }, e.http);
    if (e instanceof BillingDeskInputError || e instanceof SyntaxError) return respond({ error: 'invalid' }, 422);
    return respond({ error: 'unavailable' }, 503);
  }
}
