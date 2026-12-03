import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentProviderMode, ProviderCheckoutRequest, ProviderCheckoutResult, VerifiedWebhookEvent } from './adapter';

const STANDARD_WEBHOOK_TOLERANCE_SECONDS = 300;

export function whopConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.WHOP_WEBHOOK_SECRET && env.WHOP_WEBHOOK_SECRET.trim().length >= 16);
}

function decodeStandardWebhookSecret(secret: string): Buffer {
  const trimmed = secret.trim();
  // Whop `ws_` secrets are signed using the literal UTF-8 bytes of the full `ws_...` string
  // (never strip `ws_` or base64-decode its hex suffix).
  if (trimmed.startsWith('ws_')) {
    return Buffer.from(trimmed, 'utf8');
  }
  if (trimmed.startsWith('whsec_')) {
    return Buffer.from(trimmed.slice(6), 'base64');
  }
  return Buffer.from(trimmed, 'utf8');
}

/**
 * Verifies a Whop Standard Webhooks request (`webhook-id`, `webhook-timestamp`, `webhook-signature`).
 * Preserves multi-academy separation by reading `academy_id` from verified checkout metadata.
 */
export function verifyWhopWebhook(
  rawBody: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string,
  mode: PaymentProviderMode = 'test',
  nowSeconds = Math.floor(Date.now() / 1000),
): VerifiedWebhookEvent {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature) {
    throw new Error('missing_signature_headers');
  }
  const ts = Number(timestamp);
  if (!Number.isSafeInteger(ts) || Math.abs(nowSeconds - ts) > STANDARD_WEBHOOK_TOLERANCE_SECONDS) {
    throw new Error('expired_signature_timestamp');
  }

  const key = decodeStandardWebhookSecret(secret);
  const expectedBase64 = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${rawBody}`, 'utf8')
    .digest('base64');

  const candidates = signature.split(' ').map(s => s.trim()).filter(Boolean);
  const matched = candidates.some(candidate => {
    const [version, sig] = candidate.split(',', 2);
    if (version !== 'v1' || !sig) return false;
    const a = Buffer.from(expectedBase64, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  });
  if (!matched) {
    throw new Error('invalid_signature');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new Error('invalid_json');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('invalid_payload');
  }
  const event = parsed as Record<string, unknown>;
  const eventType = typeof event.type === 'string' && event.type.trim() ? event.type.trim() : '';
  if (!eventType) throw new Error('missing_event_type');

  const data = event.data && typeof event.data === 'object' ? (event.data as Record<string, unknown>) : {};
  const checkoutConfig = data.checkout_configuration && typeof data.checkout_configuration === 'object'
    ? (data.checkout_configuration as Record<string, unknown>) : {};
  const metadata = data.metadata && typeof data.metadata === 'object'
    ? (data.metadata as Record<string, unknown>)
    : checkoutConfig.metadata && typeof checkoutConfig.metadata === 'object'
      ? (checkoutConfig.metadata as Record<string, unknown>) : {};
  const academyId = typeof metadata.academy_id === 'string' && /^[0-9a-f-]{36}$/i.test(metadata.academy_id)
    ? metadata.academy_id.toLowerCase() : null;
  const nestedMembership = data.membership && typeof data.membership === 'object'
    ? (data.membership as Record<string, unknown>) : null;
  const externalSubscriptionId = typeof data.membership_id === 'string'
    ? data.membership_id
    : typeof nestedMembership?.id === 'string'
      ? nestedMembership.id
      : typeof data.id === 'string' && data.id.startsWith('mem_')
        ? data.id : null;

  return {
    provider: 'whop',
    mode,
    externalEventId: id,
    eventType,
    academyId,
    externalSubscriptionId,
    occurredAt: new Date(ts * 1000).toISOString(),
    issuedBy: 'whop',
    payloadSha256: createHash('sha256').update(rawBody, 'utf8').digest('hex'),
  };
}

/**
 * Creates a Whop Checkout Configuration bound strictly to `academy_id` metadata
 * so multi-academy owners never collide across separate subscriptions.
 */
export async function createWhopCheckoutConfiguration(
  env: Record<string, string | undefined>,
  input: ProviderCheckoutRequest,
  transport: typeof fetch = fetch,
): Promise<ProviderCheckoutResult> {
  const apiKey = env.WHOP_API_KEY?.trim();
  if (!apiKey) throw new Error('whop_not_configured');
  const baseUrl = env.WHOP_SANDBOX === '1' || env.APP_ENV === 'staging'
    ? 'https://sandbox-api.whop.com/api/v1'
    : 'https://api.whop.com/api/v1';

  const response = await transport(`${baseUrl}/checkout_configurations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      variant_id: input.externalPlanId,
      redirect_url: input.returnUrl,
      metadata: {
        academy_id: input.academyId,
        plan_version_id: input.planVersionId,
        operation_id: input.operationId,
        env: env.APP_ENV ?? 'staging',
      },
    }),
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('whop_checkout_failed');
  const data = (await response.json()) as Record<string, unknown>;
  const checkoutUrl = typeof data.purchase_url === 'string' ? data.purchase_url : '';
  const sessionId = typeof data.id === 'string' ? data.id : '';
  if (!checkoutUrl || !sessionId) throw new Error('whop_checkout_invalid_response');
  return { provider: 'whop', checkoutUrl, externalSessionId: sessionId };
}
