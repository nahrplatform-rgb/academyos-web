import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentProviderMode, VerifiedWebhookEvent } from './adapter';

/** Locked-in Owner decision: Paymob Egypt uses a 30-day fixed recurring cycle. */
export const PAYMOB_BILLING_CYCLE_DAYS = 30;

export function paymobConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.PAYMOB_HMAC_SECRET && env.PAYMOB_HMAC_SECRET.trim().length >= 16);
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex.toLowerCase(), 'utf8');
  const b = Buffer.from(actualHex.toLowerCase(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Verifies a Paymob Subscriptions Module webhook (JSON POST body with top-level `hmac`).
 * Paymob subscription callback HMAC concatenates `trigger_type` + `subscription_data.id`.
 */
export function verifyPaymobSubscriptionWebhook(
  rawBody: string,
  secret: string,
  mode: PaymentProviderMode = 'test',
): VerifiedWebhookEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new Error('invalid_json');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('invalid_payload');
  }
  const body = parsed as Record<string, unknown>;
  const receivedHmac = typeof body.hmac === 'string' ? body.hmac.trim() : '';
  const triggerType = typeof body.trigger_type === 'string' ? body.trigger_type : '';
  const subData = body.subscription_data && typeof body.subscription_data === 'object'
    ? (body.subscription_data as Record<string, unknown>) : null;
  const subId = subData && (typeof subData.id === 'number' || typeof subData.id === 'string')
    ? String(subData.id) : '';

  if (!receivedHmac || !triggerType || !subId) {
    throw new Error('missing_signature_fields');
  }

  const expected = createHmac('sha512', secret)
    .update(`${triggerType}${subId}`, 'utf8')
    .digest('hex');

  if (!timingSafeHexEqual(expected, receivedHmac)) {
    throw new Error('invalid_signature');
  }

  const requestId = typeof body.paymob_request_id === 'string' && body.paymob_request_id.trim()
    ? body.paymob_request_id.trim()
    : `${triggerType}:${subId}:${createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

  return {
    provider: 'paymob',
    mode,
    externalEventId: requestId,
    eventType: triggerType,
    academyId: null,
    externalSubscriptionId: subId,
    occurredAt: typeof subData?.updated_at === 'string' ? subData.updated_at : new Date().toISOString(),
    issuedBy: 'academyos_paymob',
    payloadSha256: createHash('sha256').update(rawBody, 'utf8').digest('hex'),
  };
}

/**
 * Builds the Paymob Subscriptions Module plan creation request payload
 * with the Owner-approved 30-day fixed frequency and MIGS MOTO integration ID.
 */
export function buildPaymobPlanPayload(input: {
  name: string;
  amountCents: number;
  motoIntegrationId: number;
  webhookUrl: string;
}) {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error('invalid_amount');
  }
  if (!Number.isSafeInteger(input.motoIntegrationId) || input.motoIntegrationId <= 0) {
    throw new Error('invalid_moto_integration');
  }
  return {
    frequency: PAYMOB_BILLING_CYCLE_DAYS,
    name: input.name.trim(),
    amount_cents: input.amountCents,
    integration: input.motoIntegrationId,
    webhook_url: input.webhookUrl,
    is_active: true,
    plan_type: 'rent',
    // Per D-010: payment retries and dunning remain postponed; leave retrial_days unset.
  };
}
