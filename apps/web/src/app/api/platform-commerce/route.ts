import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc } from '@/lib/onboarding-server';
import { uuidPattern } from '@/lib/onboarding';
import { CommerceInputError, platformCommerceRequest } from '@/lib/platform-commerce';
import { ClassMediaVariantError, readClassMediaBytes } from '@/lib/class-media-variant';
import { normalizePaymentProof } from '@/lib/payment-proof';
import { isPrepaidRequest, paymentProofWireLimit, PrepaidInputError, prepaidRequest } from '@/lib/platform-prepaid';
import type { PrepaidDocumentInput } from '@/lib/platform-prepaid-document';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';
import { sendCommercialEmail } from '@/lib/email';
import { buildBillingNoticeEmail } from '@/lib/emails/commercial-templates';
import { createWhopCheckoutConfiguration } from '@/lib/payments/whop';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;
const requestLimit = 4096;

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
}

async function maybeSendBillingEmail(
  client: Awaited<ReturnType<typeof onboardingSession>>['client'],
  academyId: string,
  operationId: string,
  kind: 'invoice_issued' | 'settlement_confirmed',
  dateLabel?: string,
) {
  try {
    const settings = await rpc(client, 'x23_context_v1', { a: academyId, v: 'owner_settings' }) as {
      profile?: { billingName?: string; billingEmail?: string };
      preferences?: { billingReminders?: boolean };
    } | null;
    const email = settings?.profile?.billingEmail?.trim();
    if (!email) return;
    const template = buildBillingNoticeEmail({
      locale: 'en',
      kind,
      academyName: settings?.profile?.billingName || 'AcademyOS',
      dateLabel,
    });
    await sendCommercialEmail(process.env, {
      to: email,
      idempotencyKey: `academyos-billing-${kind}/${operationId}`,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
  } catch {
    // Non-blocking: email delivery failure never rolls back a committed financial operation.
  }
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  let action = 'unknown';
  let academyId: string | null = null;
  let operationId: string | null = null;
  const finish = (data: unknown, status = 200, errorCode: string | null = null) => {
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action,
      academyId,
      operationId,
      httpStatus: status,
      errorCode,
      latencyMs: Date.now() - startedAt,
    });
    return respond(data, status);
  };

  const origin = request.nextUrl.origin;
  if (process.env.APP_ENV !== 'staging' || request.headers.get('origin') !== origin ||
      !STAGING_AUTH_ORIGINS.includes(origin) || request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return finish({ error: 'denied' }, 403, 'denied');

  try {
    const { client } = await onboardingSession();
    if (Number(request.headers.get('content-length')) > paymentProofWireLimit) return finish({ error: 'invalid' }, 413, 'payload_too_large');
    if (!request.body) throw new CommerceInputError();
    const body = await readClassMediaBytes(request.body, paymentProofWireLimit);
    const input: unknown = JSON.parse(body.toString('utf8'));
    if (input && typeof input === 'object' && !Array.isArray(input)) {
      const rec = input as Record<string, unknown>;
      if (typeof rec.action === 'string') action = rec.action;
      if (typeof rec.academy === 'string') academyId = rec.academy;
      if (typeof rec.operation === 'string') operationId = rec.operation;
    }

    // Whop International Checkout creation (verifies Academy Owner scope via DB first).
    if (action === 'whop_checkout_create' && input && typeof input === 'object' && !Array.isArray(input)) {
      const rec = input as Record<string, unknown>;
      if (
        typeof rec.academy !== 'string' || !uuidPattern.test(rec.academy) ||
        typeof rec.operation !== 'string' || !uuidPattern.test(rec.operation) ||
        typeof rec.planVersionId !== 'string' || !uuidPattern.test(rec.planVersionId) ||
        typeof rec.externalPlanId !== 'string' || rec.externalPlanId.trim().length < 3
      ) {
        return finish({ error: 'invalid' }, 422, 'invalid');
      }
      // Enforce current Academy Owner authority in PostgreSQL before calling Whop.
      await rpc(client, 'x23_context_v1', { a: rec.academy.toLowerCase(), v: 'owner' });
      const locale = rec.locale === 'ar' ? 'ar' : 'en';
      try {
        const checkout = await createWhopCheckoutConfiguration(process.env, {
          academyId: rec.academy.toLowerCase(),
          planVersionId: rec.planVersionId.toLowerCase(),
          externalPlanId: rec.externalPlanId.trim(),
          operationId: rec.operation.toLowerCase(),
          returnUrl: `${origin}/${locale}/workspace/${rec.academy.toLowerCase()}/platform-plan`,
        });
        return finish({ data: checkout }, 200);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'whop_unavailable';
        return finish({ error: msg }, msg === 'whop_not_configured' ? 503 : 502, msg);
      }
    }

    const prepaid = isPrepaidRequest(input);
    if (body.byteLength > requestLimit && (!prepaid || input.action !== 'prepaid_claim'))
      return finish({ error: 'invalid' }, 413, 'payload_too_large');
    if (prepaid) {
      const command = prepaidRequest(input);
      if (command.document) {
        const { kind, locale, invoiceId } = command.document;
        const data = await rpc(client, command.rpc, command.args) as PrepaidDocumentInput;
        const { renderPrepaidDocument } = await import('@/lib/platform-prepaid-document');
        recordCommercialTelemetry({ route: 'platform-commerce', action, academyId, operationId, httpStatus: 200, latencyMs: Date.now() - startedAt });
        return new Response(Uint8Array.from(await renderPrepaidDocument(data, locale, kind)), { headers: {
          'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="prepaid-${kind}-${invoiceId}.pdf"`,
          'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
        } });
      }
      if ('payload' in command.args && command.args.payload && command.image)
        command.args.payload.proof = await normalizePaymentProof(command.image);
      const responseBudget = input.action === 'prepaid_proof' ? paymentProofWireLimit : undefined;
      const result = await rpc(client, command.rpc, command.args, responseBudget) as Record<string, unknown> | null;
      // Fire non-blocking Resend billing notification on invoice issuance or settlement confirmation.
      if (academyId && operationId && (action === 'prepaid_issue' || (action === 'prepaid_review' && result?.decision === 'accepted'))) {
        await maybeSendBillingEmail(
          client,
          academyId,
          operationId,
          action === 'prepaid_issue' ? 'invoice_issued' : 'settlement_confirmed',
          typeof result?.paidThrough === 'string' ? result.paidThrough : undefined,
        );
      }
      return finish({ data: result }, 200);
    }

    const command = platformCommerceRequest(input);
    const data = await rpc(client, command.rpc, command.args);
    if (action === 'owner_download_export' && data && typeof data === 'object') {
      const exportId = 'exportId' in data && typeof data.exportId === 'string' ? data.exportId : 'export';
      recordCommercialTelemetry({ route: 'platform-commerce', action, academyId, operationId, httpStatus: 200, latencyMs: Date.now() - startedAt });
      return new Response(JSON.stringify(data, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="academy-export-${exportId}.json"`,
          'Cache-Control': 'private, no-store',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
        },
      });
    }
    return finish({ data }, 200);
  } catch (error) {
    if (error instanceof JourneyError || error instanceof GatewayError) return finish({ error: error.code }, error.http, error.code);
    if (error instanceof PrepaidInputError) return finish({ error: error.code }, 422, error.code);
    if (error instanceof ClassMediaVariantError) return finish({ error: 'invalid' }, 413, 'payload_too_large');
    if (error instanceof CommerceInputError || error instanceof SyntaxError) return finish({ error: 'invalid' }, 422, 'invalid');
    return finish({ error: 'unavailable' }, 503, 'unavailable');
  }
}
