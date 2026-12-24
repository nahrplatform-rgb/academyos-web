import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/build-info/route";

async function withEnvironment(changes: Record<string, string>, run: () => Promise<void>) {
  const previous = new Map(Object.keys(changes).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(changes)) process.env[key] = value;
  try { await run(); }
  finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("build info exposes only a valid commit in non-production review environments", async () => {
  await withEnvironment({ VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_SHA: "a".repeat(40) }, async () => {
    const response = GET();
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { commit_sha: "a".repeat(40) });

    process.env.VERCEL_GIT_COMMIT_SHA = "not-a-commit";
    const unavailable = GET();
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { commit_sha: null });
  });
});

test("production does not expose the review commit endpoint", async () => {
  await withEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: "b".repeat(40) }, async () => {
    const response = GET();
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "Not found." });
  });
});
