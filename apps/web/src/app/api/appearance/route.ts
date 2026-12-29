import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { GatewayError } from '@/lib/onboarding-gateway';
import { JourneyError, onboardingSession, rpc } from '@/lib/onboarding-server';
import { cleanAppearance, cleanSavedAppearances } from '@/lib/apex-appearance-schema';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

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

export async function GET(request: NextRequest) {
  try {
    const { client, subject } = await onboardingSession();
    if (request.headers.get('x-academyos-original-subject') !== subject) {
      return respond({ error: 'account_changed' }, 403);
    }
    const data = await rpc(client, 'x_appearance_get_v1', {});
    return respond({ data });
  } catch (error) {
    if (error instanceof JourneyError || error instanceof GatewayError) {
      return respond({ error: error.code }, error.http);
    }
    return respond({ error: 'unavailable' }, 503);
  }
}

export async function PUT(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (
    (process.env.APP_ENV === 'staging' &&
      (request.headers.get('origin') !== origin || !STAGING_AUTH_ORIGINS.includes(origin))) ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json'
  ) {
    return respond({ error: 'denied' }, 403);
  }

  try {
    const { client, subject } = await onboardingSession();
    if (request.headers.get('x-academyos-original-subject') !== subject) {
      return respond({ error: 'account_changed' }, 403);
    }
    if (Number(request.headers.get('content-length')) > 32768) {
      return respond({ error: 'invalid' }, 413);
    }
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, 'utf8') > 32768) {
      return respond({ error: 'invalid' }, 413);
    }
    const body: unknown = JSON.parse(rawText);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return respond({ error: 'invalid' }, 422);
    }
    const record = body as Record<string, unknown>;
    const active = cleanAppearance(record.activeAppearance);
    const saved = cleanSavedAppearances(record.savedAppearances);
    const data = await rpc(client, 'x_appearance_save_v1', {
      p_active: active,
      p_saved: saved,
    });
    return respond({ data });
  } catch (error) {
    if (error instanceof JourneyError || error instanceof GatewayError) {
      return respond({ error: error.code }, error.http);
    }
    if (error instanceof SyntaxError) {
      return respond({ error: 'invalid' }, 422);
    }
    return respond({ error: 'unavailable' }, 503);
  }
}
