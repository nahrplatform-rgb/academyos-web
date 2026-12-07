import { test } from "node:test";
import assert from "node:assert/strict";
import type { Redis } from "@upstash/redis";
import { rateLimitAllowed, rateLimitSubject, stagingLimiter } from "./rate-limit";

test("a permissive Redis timeout never authorizes writes", () => {
  assert.equal(rateLimitAllowed({ success: true, reason: "timeout" }), false);
  assert.equal(rateLimitAllowed({ success: false }), false);
  assert.equal(rateLimitAllowed({ success: true }), true);
});

test("rate limit keys do not store raw Clerk subjects", () => {
  const key = rateLimitSubject("user_synthetic");
  assert.match(key, /^[a-f0-9]{64}$/);
  assert.equal(key.includes("user_synthetic"), false);
});

test("stagingLimiter disables ephemeralCache by default and enables bounded cache only for readCache", () => {
  const stubRedis = {} as Redis;
  const writeLimiter = stagingLimiter(stubRedis, "test-write", 10) as unknown as {
    ctx?: { cache?: { cache?: Map<string, number> } };
  };
  assert.equal(writeLimiter.ctx?.cache, undefined);

  const explicitFalse = stagingLimiter(stubRedis, "test-write", 10, {
    readCache: false,
  }) as unknown as {
    ctx?: { cache?: { cache?: Map<string, number> } };
  };
  assert.equal(explicitFalse.ctx?.cache, undefined);

  const readLimiterA = stagingLimiter(stubRedis, "test-read", 120, {
    readCache: true,
  }) as unknown as {
    ctx?: { cache?: { cache?: Map<string, number> } };
  };
  const cacheA = readLimiterA.ctx?.cache?.cache;
  assert.ok(cacheA instanceof Map);

  for (let i = 0; i <= 5000; i++) {
    cacheA.set(`key_${i}`, Date.now() + 60_000);
  }
  assert.equal(cacheA.size, 5001);

  const readLimiterB = stagingLimiter(stubRedis, "test-read", 120, {
    readCache: true,
  }) as unknown as {
    ctx?: { cache?: { cache?: Map<string, number> } };
  };
  assert.equal(readLimiterB.ctx?.cache?.cache, cacheA);
  assert.equal(cacheA.size, 0);
});
