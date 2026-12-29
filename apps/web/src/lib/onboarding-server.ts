import "server-only";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";
import { databaseError, onboardingKey, signProof, tokenHash, verifiedEmails } from "./onboarding";

import { gatewayFetch, GatewayError } from "./onboarding-gateway";
import { rateLimitAllowed, rateLimitSubject, stagingLimiter, stagingRedis } from "./rate-limit";

export class JourneyError extends Error {
  constructor(public code: string, public http = 503) { super(code); }
}
export type SessionTiming = {
  auth: number;
  rl: number;
  rpc: number;
  header(totalMs: number): string;
};
const clientTimings = new WeakMap<object, SessionTiming>();
export function createSessionTiming(authMs = 0): SessionTiming {
  return {
    auth: authMs,
    rl: 0,
    rpc: 0,
    header(totalMs: number) {
      return `auth;dur=${this.auth.toFixed(1)}, rl;dur=${this.rl.toFixed(1)}, rpc;dur=${this.rpc.toFixed(1)}, total;dur=${totalMs.toFixed(1)}`;
    },
  };
}
export function onboardingDatabase(token?: string, subject?: string, timing?: SessionTiming) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url !== "https://snpphkenmvmhpjstbeul.supabase.co" || !key) throw new JourneyError("unavailable");
  if (Boolean(token) !== Boolean(subject)) throw new JourneyError("denied", 403);
  const transport = subject ? gatewayFetch(subject, onboardingKey, async (mutating, target) => {
    const rlStart = performance.now();
    try {
      const attendanceWrite = mutating && ["POST:/rpc/a10_mark_v1", "POST:/rpc/a10_register_v1", "POST:/rpc/x20_register_dispatch_v1", "POST:/rpc/a10_operation_v1", "POST:/rpc/q13_capture_v1", "POST:/rpc/q13_operation_v1"].includes(target);
      const result = await stagingLimiter(
        stagingRedis(),
        attendanceWrite ? "attendance-write" : mutating ? "onboarding-write" : "onboarding-read",
        attendanceWrite ? 60 : mutating ? 10 : 120,
        { readCache: !mutating },
      ).limit(rateLimitSubject(subject));
      return rateLimitAllowed(result);
    } finally {
      if (timing) timing.rl += performance.now() - rlStart;
    }
  }) : fetch;
  const client = createClient(url, key, {
accessToken: token ? async () => token : undefined,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => transport(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(10000) }) }
});
  if (timing) clientTimings.set(client, timing);
  return client;
}
export async function onboardingSession() {
  const authStart = performance.now();
  const session = await auth();
  if (!session.userId) throw new JourneyError("denied", 401);
  const token = await session.getToken();
  if (!token) throw new JourneyError("denied", 401);
  const timing = createSessionTiming(performance.now() - authStart);
  return { subject: session.userId, client: onboardingDatabase(token, session.userId, timing), timing };
}
export async function rpc(
  client: ReturnType<typeof onboardingDatabase>,
  name: string,
  args: Record<string, unknown> = {},
  responseLimit = 32768,
  timing = clientTimings.get(client),
) {
  const rlBefore = timing?.rl ?? 0;
  const rpcStart = performance.now();
  let data: unknown, error: { code?: string } | undefined;
  try { ({ data } = await client.rpc(name, args).throwOnError()); }
  catch (cause) {
    if (cause instanceof GatewayError) throw cause;
    error = cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string" ? { code: cause.code } : {};
  } finally {
    if (timing) {
      const elapsed = performance.now() - rpcStart;
      const rlDelta = timing.rl - rlBefore;
      timing.rpc += Math.max(0, elapsed - rlDelta);
    }
  }
  if (error) {
    const code = databaseError(error.code);
    // Codes only: never log provider messages, claims, tokens or input fields.
    if (code === "unavailable") console.error("onboarding.rpc_unavailable", { code: /^[A-Z0-9]{5,10}$/.test(error.code ?? "") ? error.code : "unknown" });
    throw new JourneyError(code, code === "denied" ? 403 : ["conflict", "review_required", "training_hold", "program_limit"].includes(code) ? 409 : code === "plan_restricted" ? 423 : code === "setup_required" ? 428 : code === "invalid" ? 422 : 503);
  }
  // This read explicitly returns SQL NULL until the first personal preference save.
  if (name === "x_appearance_get_v1" && data === null) return null;
  if (data === null || Buffer.byteLength(JSON.stringify(data), "utf8") > responseLimit) throw new JourneyError("unavailable");
  return data;
}
export async function recipientProof(subject: string, id: string, token: string, write: boolean) {
  // A directory read happens before the signed RPC reaches its gateway budget.
  const result = await stagingLimiter(stagingRedis(),
    write ? 'onboarding-entry-write' : 'onboarding-entry-read', write ? 10 : 60,
  ).limit(rateLimitSubject(subject));
  if (!rateLimitAllowed(result)) throw new JourneyError('limited', 429);
  const user = await (await clerkClient()).users.getUser(subject);
  if (user.id !== subject) throw new JourneyError("denied", 403);
  return signProof("recipient", `${id}:${tokenHash(token)}`, subject, verifiedEmails(user), onboardingKey());
}
