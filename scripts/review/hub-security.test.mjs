import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedBrowserOrigin, isClerkAuthOrigin } from './hub-security.mjs';

test('browser allowlist permits exact app, Clerk-owned, and explicitly configured origins', () => {
  const resourceOrigins = new Set(['https://media.example.test']);
  const options = { appOrigin: 'https://staging.academy.nahr.dev', authOrigin: 'https://accounts.example.test', resourceOrigins };
  assert.equal(isAllowedBrowserOrigin(options.appOrigin, options), true);
  assert.equal(isAllowedBrowserOrigin('https://foo.clerk.accounts.dev', options), true);
  assert.equal(isAllowedBrowserOrigin('https://accounts.example.test', options), true);
  assert.equal(isAllowedBrowserOrigin('https://media.example.test', options), true);
});

test('browser allowlist rejects lookalike Clerk hostnames and non-HTTPS auth origins', () => {
  assert.equal(isClerkAuthOrigin('https://clerk.evil.example.test'), false);
  assert.equal(isClerkAuthOrigin('https://evil-clerk.com.example.test'), false);
  assert.equal(isClerkAuthOrigin('http://foo.clerk.accounts.dev'), false);
  assert.equal(isClerkAuthOrigin('https://accounts.example.test'), false);
});
