import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_SCORECARD, WORKFLOW_SCORECARD, validateScore } from './scorecards.mjs';

test('screen and workflow rubrics each total 100 points', () => {
  assert.equal(SCREEN_SCORECARD.reduce((sum, item) => sum + item.max, 0), 100);
  assert.equal(WORKFLOW_SCORECARD.reduce((sum, item) => sum + item.max, 0), 100);
});

test('score validation requires whole numbers inside each dimension range', () => {
  const valid = Object.fromEntries(SCREEN_SCORECARD.map((item) => [item.id, item.max]));
  assert.equal(validateScore(SCREEN_SCORECARD, valid).total, 100);
  assert.equal(validateScore(SCREEN_SCORECARD, { ...valid, visual_hierarchy: 21 }).ok, false);
  assert.equal(validateScore(SCREEN_SCORECARD, { ...valid, visual_hierarchy: 1.5 }).ok, false);
});
