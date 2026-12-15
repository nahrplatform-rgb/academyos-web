import { NextRequest, NextResponse } from 'next/server';
import { STAGING_AUTH_ORIGINS } from '@/lib/config';
import { onboardingSession, rpc, JourneyError, type SessionTiming } from '@/lib/onboarding-server';
import { GatewayError } from '@/lib/onboarding-gateway';
import {
    experienceRequest,
    ExperienceInputError,
    mondayMonthWindow,
    mondayWeekWindow,
    type CalendarProjection,
    type CurrentCalendarProjection,
    type ExperienceOperation,
} from '@/lib/experience-projections';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

async function executeExperienceRead(
    client: Awaited<ReturnType<typeof onboardingSession>>['client'],
    operation: ExperienceOperation,
) {
    const data = await rpc(client, operation.rpc, operation.args);
    if (operation.weekStart === 'monday' && operation.rpc === 'x16_owner_current_calendar_v1') {
        const projection = data as CurrentCalendarProjection;
        if (!('setup_required' in projection && projection.setup_required) && projection.anchor) {
            const window = operation.args.mode === 'week'
                ? mondayWeekWindow(projection.anchor)
                : mondayMonthWindow(projection.anchor);
            if (projection.from !== window.first_date || projection.to !== window.last_date) {
                const aligned = await rpc(client, 'x15_owner_calendar_v1', {
                    a: operation.args.a,
                    first_date: window.first_date,
                    last_date: window.last_date,
                    after_at: null,
                    after_id: null,
                    after_day: null,
                }) as CalendarProjection;
                return { ...aligned, anchor: projection.anchor };
            }
        }
    }
    return data;
}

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
        // Bound streamed bytes, including requests without a content-length header.
        if (Number(req.headers.get('content-length')) > 8192)
            return respond({ error: 'invalid' }, 413);
        let client;
        ({ client, timing } = await onboardingSession());
        const reader = req.body?.getReader();
        if (!reader)
            throw new ExperienceInputError();
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            size += value.byteLength;
            if (size > 8192) {
                await reader.cancel();
                return respond({ error: 'invalid' }, 413);
            }
            chunks.push(value);
        }
        const operation = experienceRequest(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        return respond({ data: await executeExperienceRead(client, operation) });
    }
    catch (e) {
        if (e instanceof JourneyError || e instanceof GatewayError)
            return respond({ error: e.code }, e.http);
        if (e instanceof ExperienceInputError || e instanceof SyntaxError)
            return respond({ error: 'invalid' }, 422);
        return respond({ error: 'unavailable' }, 503);
    }
}
