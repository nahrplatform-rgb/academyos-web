import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../../apps/web/src/components/platform-demo-lifecycle-actions.tsx', import.meta.url), 'utf8');

test('demo lifecycle UI includes held reactivation and keeps each action state-scoped', () => {
  assert.match(source, /demo\.status === 'active'[\s\S]*?act\('hold_demo'\)/);
  assert.match(source, /demo\.status === 'held'[\s\S]*?act\('reactivate_demo'\)[\s\S]*?act\('delete_demo'\)/);
  assert.doesNotMatch(source, /demo\.status === 'deleted'[\s\S]*?act\(/);
});

test('lifecycle actions are bilingual, permission-disabled and carry operation plus academy scope', () => {
  assert.match(source, /'Hold demo', 'إيقاف العرض'/);
  assert.match(source, /'Reactivate demo', 'إعادة تفعيل العرض'/);
  assert.match(source, /'Delete demo', 'حذف العرض'/);
  assert.match(source, /disabled=\{!allowed\}/);
  assert.match(source, /run\(action, crypto\.randomUUID\(\), demo\.academyId\)/);
});

test('reactivation uses the generic parent action key without email or conversion side effects', () => {
  assert.match(source, /'reactivate_demo'/);
  assert.doesNotMatch(source, /fetch\(|email|invitation|convert_demo|use_invitation/i);
});
