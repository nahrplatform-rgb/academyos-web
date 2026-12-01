import { NextRequest, NextResponse } from 'next/server';
import { paymobConfigured, verifyPaymobSubscriptionWebhook } from '@/lib/payments/paymob';
import { whopConfigured, verifyWhopWebhook } from '@/lib/payments/whop';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;
const MAX_WEBHOOK_BYTES = 65536;

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const provider = request.nextUrl.searchParams.get('provider');
  if (provider !== 'paymob' && provider !== 'whop') {
    return respond({ error: 'invalid_provider' }, 400);
  }

  // Fail closed without reading request bodies while provider secrets are unconfigured.
  const enabled = provider === 'paymob' ? paymobConfigured(process.env) : whopConfigured(process.env);
  if (!enabled) {
    return respond({ error: 'provider_not_configured' }, 503);
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BYTES) {
    recordCommercialTelemetry({
      route: 'platform-commerce-webhook',
      action: `webhook_${provider}`,
      httpStatus: 413,
      errorCode: 'payload_too_large',
      latencyMs: Date.now() - startedAt,
    });
    return respond({ error: 'payload_too_large' }, 413);
  }

  const mode = process.env.APP_ENV === 'production' ? 'live' : 'test';
  try {
    const verified = provider === 'paymob'
      ? verifyPaymobSubscriptionWebhook(rawBody, process.env.PAYMOB_HMAC_SECRET!, mode)
      : verifyWhopWebhook(
          rawBody,
          {
            id: request.headers.get('webhook-id'),
            timestamp: request.headers.get('webhook-timestamp'),
            signature: request.headers.get('webhook-signature'),
          },
          process.env.WHOP_WEBHOOK_SECRET!,
          mode,
        );

    recordCommercialTelemetry({
      route: 'platform-commerce-webhook',
      action: `webhook_${provider}_${verified.eventType}`,
      academyId: verified.academyId,
      httpStatus: 200,
      latencyMs: Date.now() - startedAt,
    });

    return respond({
      received: true,
      provider: verified.provider,
      mode: verified.mode,
      eventId: verified.externalEventId,
      eventType: verified.eventType,
      issuedBy: verified.issuedBy,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'invalid_signature';
    recordCommercialTelemetry({
      route: 'platform-commerce-webhook',
      action: `webhook_${provider}`,
      httpStatus: 400,
      errorCode: code,
      latencyMs: Date.now() - startedAt,
    });
    return respond({ error: code }, 400);
  }
}
