import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export function stagingRedis() {
  if (
    process.env.UPSTASH_REDIS_REST_URL !==
      "https://fond-mudfish-179090.upstash.io" ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  )
    throw new Error("Staging Redis is not configured");
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
    retry: { retries: 0 },
    signal: () => AbortSignal.timeout(3000),
  });
}

const readCaches = new Map<string, Map<string, number>>();
const MAX_READ_CACHE_KEYS = 5000;

function readEphemeralCache(prefix: string): Map<string, number> {
  let cache = readCaches.get(prefix);
  if (!cache) {
    cache = new Map<string, number>();
    readCaches.set(prefix, cache);
  }
  if (cache.size > MAX_READ_CACHE_KEYS) {
    cache.clear();
  }
  return cache;
}

export function stagingLimiter(
  redis: Redis,
  prefix: string,
  limit = 5,
  options?: { readCache?: boolean },
) {
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, "60 s"),
    prefix: `academyos:staging:v1:${prefix}`,
    analytics: false,
    ephemeralCache: options?.readCache === true ? readEphemeralCache(prefix) : false,
    timeout: 2000,
  });
}

export function rateLimitSubject(subject: string) {
  return createHash("sha256")
    .update(`academyos:staging:${subject}`)
    .digest("hex");
}

// The SDK may return success on a timeout; writes must still fail closed.
export function rateLimitAllowed(result: {
  success: boolean;
  reason?: string;
}) {
  return result.success && result.reason !== "timeout";
}
