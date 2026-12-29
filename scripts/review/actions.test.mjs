import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_REVIEW_STATUSES, actionKey } from './actions.mjs';

test('action identity is stable for a route variant and changes across variants', () => {
  const base = { routeId: 'workspace-home', locale: 'en', viewport: 'desktop', theme: 'light', index: 2, tag: 'button', role: undefined, name: 'Save' };
  assert.equal(actionKey(base), actionKey({ ...base, name: '  Save  ' }));
  assert.notEqual(actionKey(base), actionKey({ ...base, viewport: 'mobile' }));
  assert.notEqual(actionKey(base), actionKey({ ...base, locale: 'ar' }));
});

test('manual action review choices do not let the operator self-assert a live test', () => {
  assert.deepEqual(ACTION_REVIEW_STATUSES, ['visual_only', 'covered_by_existing_verified_check', 'not_safely_exercised']);
});
