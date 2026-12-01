import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc } from '@/lib/onboarding-server';
import { uuidPattern } from '@/lib/onboarding';
import { sendCommercialEmail } from '@/lib/email';
import { buildDemoVerificationEmail, type CommercialEmailLocale } from '@/lib/emails/commercial-templates';
import { recordCommercialTelemetry } from '@/lib/commercial-observability';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

function respond(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const origin = request.nextUrl.origin;
  if (
    process.env.APP_ENV !== 'staging' ||
    request.headers.get('origin') !== origin ||
    !STAGING_AUTH_ORIGINS.includes(origin) ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json'
  ) {
    return respond({ error: 'denied' }, 403);
  }

  let academyId: string | null = null;
  let operationId: string | null = null;
  try {
    const { client } = await onboardingSession();
    const input: unknown = await request.json();
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return respond({ error: 'invalid' }, 422);
    }
    const body = input as Record<string, unknown>;
    if (
      typeof body.academy !== 'string' || !uuidPattern.test(body.academy) ||
      typeof body.operation !== 'string' || !uuidPattern.test(body.operation) ||
      typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
      body.email.trim().length > 200 ||
      (body.purpose !== 'demo_convert' && body.purpose !== 'demo_reauth') ||
      (body.locale !== 'en' && body.locale !== 'ar')
    ) {
      return respond({ error: 'invalid' }, 422);
    }

    academyId = body.academy.toLowerCase();
    operationId = body.operation.toLowerCase();
    const email = body.email.trim().toLowerCase();
    const locale = body.locale as CommercialEmailLocale;

    // Generate cryptographic single-use code; store only SHA-256 hash in PostgreSQL.
    const rawCode = randomBytes(16).toString('hex');
    const tokenHash = createHash('sha256').update(rawCode, 'utf8').digest('hex');

    const issued = await rpc(client, 'x30_demo_issue_verification_v1', {
      p_demo_academy_id: academyId,
      p_purpose: body.purpose,
      p_email: email,
      p_token_hash: tokenHash,
      p_operation_id: operationId,
    }) as { verificationId: string; expiresAt: string };

    const template = buildDemoVerificationEmail({ locale, code: rawCode, expiresMinutes: 15 });
    const delivery = await sendCommercialEmail(process.env, {
      to: email,
      idempotencyKey: `academyos-demo-verify/${operationId}`,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'demo_request_verification',
      academyId,
      operationId,
      httpStatus: 200,
      latencyMs: Date.now() - startedAt,
    });
    return respond({
      data: {
        verificationId: issued.verificationId,
        expiresAt: issued.expiresAt,
        emailSent: delivery.sent,
        deliveryReason: delivery.sent ? null : (delivery.reason ?? null),
      },
    });
  } catch (error) {
    const status = error instanceof JourneyError || error instanceof GatewayError ? error.http : 503;
    const code = error instanceof JourneyError || error instanceof GatewayError ? error.code : 'unavailable';
    recordCommercialTelemetry({
      route: 'platform-commerce',
      action: 'demo_request_verification',
      academyId,
      operationId,
      httpStatus: status,
      errorCode: code,
      latencyMs: Date.now() - startedAt,
    });
    return respond({ error: code }, status);
  }
}
