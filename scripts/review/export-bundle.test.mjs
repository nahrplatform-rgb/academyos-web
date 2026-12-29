import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanHtml, routeCoverageSummary, scrubText, themeVariantForCapture, verifyCommitBinding } from './export-bundle.mjs';

test('DOM export removes executable payloads, form values, and common sensitive values', () => {
  const html = '<main><script>secret()</script><style>.x{}</style><input value="private"><p>mail person@example.com</p><p>Bearer eyJabcdefghijklmnopqrstuvwxyz.abcdefghijk.abcdefghijk</p><a href="/invite?token=secret">Invite</a></main>';
  const cleaned = cleanHtml(html);
  assert.doesNotMatch(cleaned, /<script|<style|private|person@example\.com|eyJabcdefghijklmnopqrstuvwxyz|token=secret/i);
  assert.match(cleaned, /\[redacted-email\]/);
  assert.match(cleaned, /Invite/);
});

test('DOM export preserves semantic structure, labels, and classes', () => {
  const cleaned = cleanHtml('<button class="primary" aria-label="Save">Save</button><div role="status">Done</div>');
  assert.match(cleaned, /class="primary"/);
  assert.match(cleaned, /aria-label="Save"/);
  assert.match(cleaned, /role="status"/);
});

test('DOM export removes hidden fields and scrubs sensitive route identifiers', () => {
  const cleaned = cleanHtml('<input type="hidden" name="session" value="private"><a href="/workspace/123e4567-e89b-12d3-a456-426614174000?token=secret">Record</a>');
  assert.doesNotMatch(cleaned, /type="hidden"|private|123e4567-e89b-12d3-a456-426614174000|token=secret/i);
  assert.match(cleaned, /Record/);
});

test('review notes redact email, phone-like values, UUIDs, and token assignments', () => {
  const cleaned = scrubText('Contact person@example.com at +1 555 123 4567, record 123e4567-e89b-12d3-a456-426614174000, token=abc123');
  assert.doesNotMatch(cleaned, /person@example.com|555 123 4567|123e4567-e89b-12d3-a456-426614174000|token=abc123/i);
});

test('commit binding requires a clean worktree and an exact running-app SHA', async () => {
  const sha = 'a'.repeat(40);
  const matchingFetch = async () => ({ ok: true, json: async () => ({ commit_sha: sha }) });
  const verified = await verifyCommitBinding({ base: new URL('http://localhost:3100'), expectedSha: sha, statusOutput: '', fetchImpl: matchingFetch });
  assert.deepEqual(verified, { commitSha: sha, worktreeClean: true, runningAppVerified: true });
  await assert.rejects(verifyCommitBinding({ base: new URL('http://localhost:3100'), expectedSha: sha, statusOutput: ' M apps/web/page.tsx', fetchImpl: matchingFetch }), /worktree changes/);
  await assert.rejects(verifyCommitBinding({ base: new URL('http://localhost:3100'), expectedSha: sha, statusOutput: '', fetchImpl: async () => ({ ok: true, json: async () => ({ commit_sha: 'b'.repeat(40) }) }) }), /does not match/);
});

test('theme capture labels observed state and skips unsupported requested variants', () => {
  assert.deepEqual(themeVariantForCapture('dark', { applied: true, observed: 'dark' }), { observedTheme: 'dark', capture: true });
  assert.deepEqual(themeVariantForCapture('dark', { applied: false, observed: 'light' }), { observedTheme: 'light', capture: false });
  assert.deepEqual(themeVariantForCapture('light', { applied: false, observed: null }), { observedTheme: 'unknown', capture: true });
  assert.deepEqual(themeVariantForCapture('dark', { applied: false, observed: null }), { observedTheme: 'unknown', capture: false });
});

test('route summary preserves unclassified pages alongside the selected pass', () => {
  const mapped = { id: 'home', path: '/{locale}/home', classification: 'reviewable_screen' };
  const uncovered = { id: 'new-page', path: '/{locale}/new-page', pageFile: 'src/app/[locale]/new-page/page.tsx', classification: 'uncovered_route' };
  const summary = routeCoverageSummary({ allRoutes: [mapped, uncovered], selectedRoutes: [mapped], apiRoutes: [{ path: '/api/example' }], uncoveredRoutes: [uncovered] });
  assert.equal(summary.discovered, 2);
  assert.equal(summary.mapped, 1);
  assert.equal(summary.selected_for_pass, 1);
  assert.equal(summary.uncovered_count, 1);
  assert.deepEqual(summary.uncovered_routes, [{ id: 'new-page', path: '/{locale}/new-page', page_file: 'src/app/[locale]/new-page/page.tsx' }]);
});

