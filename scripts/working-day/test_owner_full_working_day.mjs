import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';
import {checkOwnerFullWorkingDay} from './owner_day_return.mjs';

const root = resolve(import.meta.dirname, '../..');
const evidence = join(import.meta.dirname, 'evidence');
const sources = [
  ...['OwnerApexShell', 'OwnerDrawer', 'OwnerHomeApp', 'OwnerCalendarApp', 'OwnerDatePlanApp',
      'OwnerAttendanceHubApp', 'OwnerPlayersApp'].map(name => 'apps/web/src/components/owner/' + name + '.tsx'),
  'apps/web/src/components/owner/owner-portal.css',
  ...['home', 'calendar'].map(name => 'apps/web/src/app/[locale]/workspace/[academy]/' + name + '/page.tsx'),
  'scripts/working-day/test_owner_full_working_day.mjs',
  'scripts/working-day/owner_day_return.mjs',
  'scripts/working-day/owner_fixture.mjs',
  'scripts/working-day/owner_db.py',
  'apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx',
  'apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx',
  'apps/web/src/app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx',
  'apps/web/src/lib/owner-session-navigation.ts',
  'apps/web/src/components/people-workspace.tsx',
  'apps/web/src/components/attendance-workspace.tsx',
  'apps/web/src/components/experience-workspace.tsx',
  'apps/web/src/components/workspace-shell-context.tsx',
  'apps/web/src/app/globals.css',
  'apps/web/src/app/api/people/route.ts',
  'apps/web/src/app/api/attendance/route.ts',
];
const hashes = Object.fromEntries(await Promise.all(sources.map(async path => [
  path, createHash('sha256').update(await readFile(join(root, path))).digest('hex'),
])));
if (process.argv.includes('--check')) {
  const receipt = JSON.parse(await readFile(join(evidence, 'receipt.json'), 'utf8'));
  assert.deepEqual(receipt.hashes, hashes);
  assert.equal(receipt.status, 'passed');
  console.log('PASS Owner full working-day receipt matches current source');
  process.exit(0);
}

const temp = await mkdtemp(join(tmpdir(), 'academyos-owner-full-day-'));
let fixture;
try {
  await mkdir(evidence, {recursive: true});
  fixture = await ownerFixture(root, join(temp, 'app'), {pilot: true, players: true, realOwnerRoutes: true});
  const browser = await chromium.launch();
  try {
    const result = await checkOwnerFullWorkingDay(fixture, browser, evidence);
    const receipt = {
      status: 'passed',
      runtime: {node: process.version, browser: browser.version(), platform: process.platform},
      hashes,
      result,
      scope: 'Local production Next/Chromium, disposable PostgreSQL and synthetic Owner identity. Not hosted, installed-device or Owner acceptance evidence.',
    };
    await writeFile(join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
    console.log('PASS Academy Owner Today → Calendar → session → Attendance → saved reload → Players → profile → same session → Today');
  } finally {
    await browser.close();
  }
} finally {
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
}
