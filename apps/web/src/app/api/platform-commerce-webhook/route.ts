import { NextRequest, NextResponse } from 'next/server';
import { paymobConfigured, verifyPaymobSubscriptionWebhook } from '@/lib/payments/paymob';
import { whopConfigured, verifyWhopWebhook } from '@/lib/payments/whop';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;
const MAX_WEBHOOK_BYTES = 65536;

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function persistWebhookInDatabase(payload: {
  provider: 'paymob' | 'whop';
  mode: 'test' | 'live';
  externalEventId: string;
  eventType: string;
  academyId: string | null;
  externalSubscriptionId: string | null;
  externalCustomerId: string | null;
  externalPlanId: string | null;
  amountMinor: number;
  occurredAt: string;
  payloadSha256: string;
}): Promise<Record<string, unknown> | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceKey) return null;

  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/x30_service_ingest_webhook_v1`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_provider: payload.provider,
      p_mode: payload.mode,
      p_external_event_id: payload.externalEventId,
      p_event_type: payload.eventType,
      p_academy_id: payload.academyId,
      p_external_subscription_id: payload.externalSubscriptionId,
      p_external_customer_id: payload.externalCustomerId,
      p_external_plan_id: payload.externalPlanId,
      p_amount_minor: payload.amountMinor,
      p_occurred_at: payload.occurredAt,
      p_payload_sha256: payload.payloadSha256,
    }),
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('webhook_db_ingest_failed');
  return (await response.json()) as Record<string, unknown>;
}

function extractAmountAndIds(rawBody: string, provider: 'paymob' | 'whop') {
  try {
    const parsed = JSON.parse(rawBody) as Record<string, unknown>;
    if (provider === 'paymob') {
      const sub = (parsed.subscription_data ?? {}) as Record<string, unknown>;
      return {
        amountMinor: typeof sub.amount_cents === 'number' && Number.isSafeInteger(sub.amount_cents) ? sub.amount_cents : 0,
        externalCustomerId: typeof (sub.client_info as Record<string, unknown> | undefined)?.email === 'string'
          ? String((sub.client_info as Record<string, unknown>).email) : null,
        externalPlanId: typeof sub.plan_id === 'number' || typeof sub.plan_id === 'string' ? String(sub.plan_id) : null,
      };
    }
    const data = (parsed.data ?? {}) as Record<string, unknown>;
    const rawAmount = typeof data.final_amount === 'number' ? data.final_amount
      : typeof data.subtotal === 'number' ? data.subtotal : 0;
    const amountMinor = Number.isFinite(rawAmount) ? Math.round(rawAmount * (rawAmount < 1000 ? 100 : 1)) : 0;
    const nestedUser = data.user && typeof data.user === 'object' ? (data.user as Record<string, unknown>) : null;
    const nestedPlan = data.plan && typeof data.plan === 'object' ? (data.plan as Record<string, unknown>) : null;
    return {
      amountMinor: Math.max(0, amountMinor),
      externalCustomerId: typeof data.user_id === 'string' ? data.user_id
        : typeof nestedUser?.id === 'string' ? nestedUser.id : null,
      externalPlanId: typeof data.plan_id === 'string' ? data.plan_id
        : typeof nestedPlan?.id === 'string' ? nestedPlan.id : null,
    };
  } catch {
    return { amountMinor: 0, externalCustomerId: null, externalPlanId: null };
  }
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

    const extra = extractAmountAndIds(rawBody, provider);
    const persisted = await persistWebhookInDatabase({
      provider: verified.provider,
      mode: verified.mode,
      externalEventId: verified.externalEventId,
      eventType: verified.eventType,
      academyId: verified.academyId,
      externalSubscriptionId: verified.externalSubscriptionId,
      externalCustomerId: extra.externalCustomerId,
      externalPlanId: extra.externalPlanId,
      amountMinor: extra.amountMinor,
      occurredAt: verified.occurredAt,
      payloadSha256: verified.payloadSha256,
    });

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
      persisted: persisted !== null,
      settlementId: persisted?.settlementId ?? null,
      status: persisted?.status ?? 'verified_only',
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'invalid_signature';
    const httpStatus = code === 'webhook_db_ingest_failed' ? 503 : 400;
    recordCommercialTelemetry({
      route: 'platform-commerce-webhook',
      action: `webhook_${provider}`,
      httpStatus,
      errorCode: code,
      latencyMs: Date.now() - startedAt,
    });
    return respond({ error: code }, httpStatus);
  }
}
