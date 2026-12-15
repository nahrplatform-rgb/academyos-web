import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { onboardingSession, rpc, JourneyError, type SessionTiming } from '@/lib/onboarding-server';
import { GatewayError } from '@/lib/onboarding-gateway';
import { peopleRequest, PeopleInputError } from '@/lib/people';
import { normalizePlayerPhoto, photoRequestLimit } from '@/lib/player-photo';
import { rateLimitAllowed, rateLimitSubject, stagingLimiter, stagingRedis } from '@/lib/rate-limit';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;
export async function POST(req: NextRequest) {
    const start = performance.now();
    let timing: SessionTiming | undefined;
    function respond(data: unknown, status = 200) {
        const total = performance.now() - start;
        return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Server-Timing': timing ? timing.header(total) : `total;dur=${total.toFixed(1)}` } });
    }
    try {
        if (process.env.APP_ENV !== 'staging' || req.headers.get('origin') !== req.nextUrl.origin || !STAGING_AUTH_ORIGINS.includes(req.nextUrl.origin) || req.headers.get('content-type')?.split(';')[0] !== 'application/json')
            return respond({ error: 'denied' }, 403);
        let client, subject;
        ({ client, subject, timing } = await onboardingSession());
        // Bound streamed bytes, including requests without a content-length header.
        const photoUpload = req.headers.get('x-academyos-photo-upload') === '1';
        const trial = process.env.PLAYER_PRIVATE_PROFILE_TRIAL === 'true';
        if (photoUpload && !trial) return respond({ error: 'denied' }, 403);
        const limit = photoUpload ? photoRequestLimit : 4096;
        if (Number(req.headers.get('content-length')) > limit)
            return respond({ error: 'invalid' }, 413);
        const reader = req.body?.getReader();
        if (!reader)
            throw new PeopleInputError();
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            size += value.byteLength;
            if (size > limit) {
                await reader.cancel();
                return respond({ error: 'invalid' }, 413);
            }
            chunks.push(value);
        }
        const operation = peopleRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        if (['i2_private_profile_v1', 'i2_save_private_profile_v1', 'i2_find_member_v1',
            'i2_private_photo_v1','i2_save_private_photo_v1'].includes(operation.rpc) &&
            !trial) return respond({ error: 'denied' }, 403);
        const lifecycleTrial = process.env.PLAYER_PROFILE_LIFECYCLE_TRIAL === 'true';
        if (['i2_archived_people_v1','i2_set_player_archived_v1'].includes(operation.rpc) && !lifecycleTrial)
            return respond({ error: 'denied' }, 403);
        if (['i2_private_profile_v2','i2_save_private_profile_v2'].includes(operation.rpc) && !(lifecycleTrial && trial))
            return respond({ error: 'denied' }, 403);
        if (operation.rpc === 'i2_correct_player_names_v1' && process.env.PLAYER_NAME_CORRECTION_TRIAL !== 'true')
            return respond({ error: 'denied' }, 403);
        if (photoUpload && operation.rpc !== 'i2_save_private_photo_v1') return respond({ error: 'invalid' }, 422);
        if (operation.rpc === 'i2_save_private_photo_v1' && typeof operation.args.photo_base64 === 'string') {
            // Bound image processing before the signed RPC spends its gateway budget.
            if (!rateLimitAllowed(await stagingLimiter(stagingRedis(), 'onboarding-entry-write', 10).limit(rateLimitSubject(subject))))
                return respond({ error: 'limited' }, 429);
            operation.args.photo_base64 = await normalizePlayerPhoto(operation.args.photo_base64);
        }
        return respond({ data: await rpc(client, operation.rpc, operation.args) });
    }
    catch (e) {
        if (e instanceof JourneyError || e instanceof GatewayError)
            return respond({ error: e.code }, e.http);
        if (e instanceof PeopleInputError || e instanceof SyntaxError)
            return respond({ error: 'invalid' }, 422);
        return respond({ error: 'unavailable' }, 503);
    }
}
