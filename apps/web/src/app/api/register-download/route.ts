import {NextRequest, NextResponse} from 'next/server';
import {STAGING_AUTH_ORIGINS} from '@/lib/config';
import {onboardingSession, rpc, JourneyError, type SessionTiming} from '@/lib/onboarding-server';
import {GatewayError} from '@/lib/onboarding-gateway';
import {registerScopeArguments, registerWithdrawn} from '@/lib/register-scope-transport';
import {DownloadInputError, registerDownloadRequest} from '@/lib/register-download';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

/** Inactive read-only seam. Enabling it requires the separate private-runtime gate. */
export async function POST(req: NextRequest) {
  const start = performance.now();
  let timing: SessionTiming | undefined;
  const respond = (data: unknown, status = 200) => {
    const total = performance.now() - start;
    return NextResponse.json(data, {status, headers: {
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'Server-Timing': timing ? timing.header(total) : `total;dur=${total.toFixed(1)}`,
    }});
  };
  try {
    if (process.env.APP_ENV !== 'staging' || req.headers.get('origin') !== req.nextUrl.origin ||
        !STAGING_AUTH_ORIGINS.includes(req.nextUrl.origin) ||
        req.headers.get('content-type')?.split(';')[0] !== 'application/json') return respond({error: 'denied'}, 403);
    if (process.env.LOCAL_REGISTER_TRANSFER_ENABLED !== 'true') return respond({error: 'unavailable'}, 503);
    if (Number(req.headers.get('content-length')) > 4096) return respond({error: 'invalid'}, 413);
    const reader = req.body?.getReader();
    if (!reader) throw new DownloadInputError();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {await reader.cancel(); return respond({error: 'invalid'}, 413);}
      chunks.push(value);
    }
    const operation = registerDownloadRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
    const scope = registerScopeArguments(req.headers);
    if (!scope) return respond({error: 'invalid'}, 422);
    let subject, client;
    ({subject, client, timing} = await onboardingSession());
    if (subject !== scope.expected_subject) return respond({error: 'account_changed'}, 403);
    const data = await rpc(client, operation.rpc, {...operation.args, ...scope});
    if (registerWithdrawn(data)) return respond({error: 'withdrawn'}, 410);
    return respond({data});
  } catch (e) {
    if (e instanceof JourneyError || e instanceof GatewayError) return respond({error: e.code}, e.http);
    if (e instanceof DownloadInputError || e instanceof SyntaxError) return respond({error: 'invalid'}, 422);
    return respond({error: 'unavailable'}, 503);
  }
}
