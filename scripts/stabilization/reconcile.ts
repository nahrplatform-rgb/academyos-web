import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reconcileFamilyBillingReport } from '../../apps/web/src/lib/reports-privacy';

const signed = JSON.parse(readFileSync(0, 'utf8'));
const statement = {
  ...signed.statement,
  linkId: signed.link,
  playerId: signed.player,
  playerName: signed.statement.name,
  payerName: 'Synthetic payer',
};
const report = reconcileFamilyBillingReport(
  [statement],
  { preset: 'custom', from: '2026-01-01', to: '2099-01-01' },
  'Africa/Cairo',
  '2026-12-26T12:00:00Z',
  { complete: true, pagesFetched: 2, totalRecords: 2, truncated: false },
  [signed.direct],
);
assert.equal(report.status, 'ok');
assert.equal(report.rows.length, 2);
const surplus = signed.direct.balance < 0;
assert.equal(report.summary.totalDueMinor, surplus ? 50000 : 100000);
assert.equal(report.summary.totalUnappliedMinor, surplus ? 25000 : 0);
assert.equal(report.summary.periodCreditsMinor, surplus ? 105000 : 30000);
assert.equal(report.summary.periodReceiptsMinor, 570000);
assert.deepEqual(report.rows.map(row=>row.currentDueMinor), [50000,surplus ? 0 : 50000]);
console.log(JSON.stringify(report.summary));
