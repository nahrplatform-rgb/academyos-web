import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc } from '@/lib/onboarding-server';
import { CommerceInputError, platformCommerceRequest } from '@/lib/platform-commerce';
import { ClassMediaVariantError, readClassMediaBytes } from '@/lib/class-media-variant';
import { normalizePaymentProof } from '@/lib/payment-proof';
import { isPrepaidRequest, paymentProofWireLimit, PrepaidInputError, prepaidRequest } from '@/lib/platform-prepaid';
import type { PrepaidDocumentInput } from '@/lib/platform-prepaid-document';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;
const requestLimit = 4096;

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
}

export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (process.env.APP_ENV !== 'staging' || request.headers.get('origin') !== origin ||
      !STAGING_AUTH_ORIGINS.includes(origin) || request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return respond({ error: 'denied' }, 403);

  try {
    const { client } = await onboardingSession();
    if (Number(request.headers.get('content-length')) > paymentProofWireLimit) return respond({ error: 'invalid' }, 413);
    if (!request.body) throw new CommerceInputError();
    const body = await readClassMediaBytes(request.body, paymentProofWireLimit);
    const input: unknown = JSON.parse(body.toString('utf8'));
    const prepaid = isPrepaidRequest(input);
    if (body.byteLength > requestLimit && (!prepaid || input.action !== 'prepaid_claim'))
      return respond({ error: 'invalid' }, 413);
    if (prepaid) {
      const command = prepaidRequest(input);
      if (command.document) {
        const { kind, locale, invoiceId } = command.document;
        const data = await rpc(client, command.rpc, command.args) as PrepaidDocumentInput;
        const { renderPrepaidDocument } = await import('@/lib/platform-prepaid-document');
        return new Response(Uint8Array.from(await renderPrepaidDocument(data, locale, kind)), { headers: {
          'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="prepaid-${kind}-${invoiceId}.pdf"`,
          'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
        } });
      }
      if ('payload' in command.args && command.args.payload && command.image)
        command.args.payload.proof = await normalizePaymentProof(command.image);
      const responseBudget = input.action === 'prepaid_proof' ? paymentProofWireLimit : undefined;
      return respond({ data: await rpc(client, command.rpc, command.args, responseBudget) });
    }
    const command = platformCommerceRequest(input);
    return respond({ data: await rpc(client, command.rpc, command.args) });
  } catch (error) {
    if (error instanceof JourneyError || error instanceof GatewayError) return respond({ error: error.code }, error.http);
    if (error instanceof PrepaidInputError) return respond({ error: error.code }, 422);
    if (error instanceof ClassMediaVariantError) return respond({ error: 'invalid' }, 413);
    if (error instanceof CommerceInputError || error instanceof SyntaxError) return respond({ error: 'invalid' }, 422);
    return respond({ error: 'unavailable' }, 503);
  }
}
