// Independent connected local acceptance suite for Players module (P1-P8).
// Uses real Next.js product routes, components, API handlers & signed disposable PostgreSQL 17 RPCs.
// Only Clerk session, Guardian email delivery, and Redis limiter are local synthetic adapters.
// Clock retiming (retime_live_event) and expiry (expire_guardian_invitation) adjust test timestamps only;
// all business records (player, private data, photo, guardian link, visibility grant, program, roster,
// publication, billing plan, subscription, proof, receipts, QR card, attendance, archive, restore)
// are created through real product UI & API paths.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import sharp from 'sharp';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academy-players-audit-'));
const fixtureProofKey = 'a'.repeat(64);
function guardianToken(id) {
  return createHmac('sha256', fixtureProofKey).update(`guardian-invitation:v1:${id.toLowerCase()}:1`).digest('hex');
}

async function syntheticPng(r, g, b) {
  return sharp({create: {width: 32, height: 32, channels: 3, background: {r, g, b}}}).png().toBuffer();
}

let browser, fixture;
try {
  fixture = await ownerFixture(root, temp, {reviews: true, familyDay: true, billing: true, playerJourney: true});
  browser = await chromium.launch();
  const index = 0;
  const {academy, child} = fixture.data.familyDays[index];
  const base = fixture.origin + '/en/workspace/' + academy;

  async function actorContext(actor, viewport = {width: 1440, height: 900}) {
    const context = await browser.newContext({viewport});
    await context.addCookies([{name: 'family-day-actor', value: actor, url: fixture.origin}]);
    return context;
  }

  async function submit(tab, api, action, button) {
    const saved = tab.waitForResponse(r => r.url().endsWith('/api/' + api) && r.request().postDataJSON()?.action === action);
    await button.click();
    const r = await saved;
    assert.equal(r.status(), 200, `${api}:${action} -> ${r.status()} ${await r.text()}`);
    return (await r.json()).data;
  }

  const ownerContext = await actorContext('user_owner');
  const page = await ownerContext.newPage();
  page.setDefaultTimeout(12000);
  const pageErrors = [];
  page.on('pageerror', e => { pageErrors.push(e.message); console.log('PAGEERROR:', e.message); });

  const btn = name => page.getByRole('button', {name, exact: true});
  const field = name => page.getByLabel(name, {exact: true});
  const tab = name => page.getByRole('tab', {name, exact: true}).click();

  // =========================================================================
  // P1 — NORMAL NAVIGATION, DIRECTORY, PAGINATION, SEARCH, DUPLICATES & REGISTRATION
  // =========================================================================
  await page.goto(base + '/home');
  await page.getByRole('link', {name: 'Players', exact: true}).first().click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/players$`));
  await expect(page.getByRole('heading', {name: 'Players', exact: true})).toBeVisible();
  await page.getByRole('link', {name: 'Player records', exact: true}).click();
  await expect(page).toHaveURL(base + '/players?view=records');
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toBeVisible();

  // Search: 1-char minimum guidance, match, clear, empty state
  const searchBox = field('Find a player by name');
  await searchBox.fill('A');
  await expect(page.getByText('Enter at least two characters to search.', {exact: true})).toBeVisible();
  await searchBox.fill('Alex');
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toBeVisible();
  await btn('Clear search').click();
  await expect(searchBox).toHaveValue('');
  await searchBox.fill('NoSuchSyntheticPlayer');
  await expect(page.getByText('No matching players. Try another name.', {exact: true})).toBeVisible();
  await btn('Clear search').click();

  // Duplicate review + cancel/discard creates zero DB records
  await btn('Register player').click();
  await field('Player display name (required)').fill('Alex Demo');
  await btn('Continue to duplicate review').click();
  await expect(page.getByRole('heading', {name: 'Review possible duplicates', exact: true})).toBeVisible();
  await expect(page.getByText('Possible existing players', {exact: true})).toBeVisible();
  await btn('Edit draft').click();
  await btn('Discard draft').click();
  await page.getByRole('dialog').getByRole('button', {name: 'Discard', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Players', exact: true})).toBeVisible();

  // Invalid email rejected
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional River');
  await field('Alternate full name (optional)').fill('ريفر الخيالي');
  await field('Parent/guardian contact email (optional)').fill('real@gmail.com');
  await btn('Continue to duplicate review').click();
  await expect(page.getByText('Check the name and fictional contact email.', {exact: true})).toBeVisible();

  // Valid traceable player registration + normal directory lookup + click to open profile
  await field('Parent/guardian contact email (optional)').fill('river@example.invalid');
  await btn('Continue to duplicate review').click();
  const created = await submit(page, 'people', 'create', btn('Save registration'));
  assert.ok(created.player_id, 'Expected created player_id');
  const playerId = created.player_id;
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();

  // Interrupted registration (lost response after DB commit) -> reconcile creates exactly 1 record
  await page.goto(base + '/players?view=records');
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional Reconciled');
  await btn('Continue to duplicate review').click();
  let droppedCreate = false;
  await page.route('**/api/people', async route => {
    const body = route.request().postDataJSON();
    if (!droppedCreate && body?.action === 'create') {
      droppedCreate = true;
      const upstream = await route.fetch();
      assert.equal(upstream.status(), 200);
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  await btn('Save registration').click();
  await expect(btn('Check original save')).toBeVisible();
  await page.unrouteAll({behavior: 'wait'});
  await submit(page, 'people', 'reconcile', btn('Check original save'));
  await expect(page.getByRole('heading', {name: 'Fictional Reconciled', exact: true})).toBeVisible();

  // Seed enough additional registrations via API to verify directory pagination (>25 players)
  const riverBranch = (await fixture.db({action: 'players_db_snapshot', academy, player: playerId})).player.branch_id;
  for (let i = 1; i <= 22; i++) {
    const res = await ownerContext.request.post(fixture.origin + '/api/people', {
      headers: {origin: fixture.origin},
      data: {
        academy,
        action: 'create',
        branch: riverBranch,
        op: crypto.randomUUID(),
        name: `Pagination Player ${i}`,
        contact: '',
        revision: 0,
        different: false,
      },
    });
    assert.equal(res.status(), 200, `Pagination seed ${i} failed`);
  }
  await page.goto(base + '/players?view=records');
  await expect(btn('Next page')).toBeVisible();
  await btn('Next page').click();
  await expect(page.getByText(/on this page/)).toBeVisible();
  await btn('First page').click();

  // Search by alternate Arabic name and click row normally
  await field('Find a player by name').fill('ريفر');
  await expect(page.getByRole('button', {name: 'Fictional River', exact: true})).toHaveCount(1);
  await page.getByRole('button', {name: 'Fictional River', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();
  const riverMemberNumber = (await fixture.db({action: 'players_db_snapshot', academy, player: playerId})).player.academy_member_number;
  assert.ok(riverMemberNumber, 'Expected generated academy_member_number');

  // Cross-academy negative control
  const otherOwnerContext = await actorContext('user_other_owner');
  const crossList = await otherOwnerContext.request.post(fixture.origin + '/api/people', {
    headers: {origin: fixture.origin},
    data: {academy, action: 'list', query: ''},
  });
  assert.equal(crossList.status(), 403, 'Cross-academy owner must be denied');
  await otherOwnerContext.close();
  console.log('PASS P1 normal navigation, directory pagination, search, duplicate review, lost-response reconcile & cross-academy denial');

  // =========================================================================
  // P2 — PROFILE, PRIVATE INFORMATION, SEARCH-DURING-LOAD, CONCURRENCY & NAME CORRECTION
  // =========================================================================
  const alexUrl = base + '/players?view=records&player=' + child;
  const freshUrl = base + '/players?view=records&player=' + playerId;

  // Hold initial private read: verify tabs stay responsive AND directory search input is NOT blocked (Fix 1C)
  const started = Promise.withResolvers(), release = Promise.withResolvers();
  await page.route('**/api/people', async route => {
    if (route.request().postDataJSON()?.action === 'extendedPrivateProfile') {
      started.resolve();
      await release.promise;
    }
    await route.continue();
  });
  await page.goto(alexUrl);
  try {
    await Promise.race([started.promise, page.waitForTimeout(10000).then(() => assert.fail('Missing private read'))]);
    await tab('Participation');
    await expect(page.getByText('Open programs')).toHaveAttribute('href', new URL(base + '/programs').pathname);
    await expect(page.getByText('Open calendar')).toHaveAttribute('href', new URL(base + '/calendar').pathname);
    await tab('Finance');
    await expect(page.getByText('Open player billing')).toBeVisible();
    // Directory search must NOT be blocked by initial read-only private fetch
    await field('Find a player by name').fill('Alex');
    await expect(field('Find a player by name')).toHaveValue('Alex');
  } finally { release.resolve(); }
  await page.unrouteAll({behavior: 'wait'});

  // Open Fictional River normally
  await page.goto(base + '/players?view=records');
  await field('Find a player by name').fill('Fictional River');
  await page.getByRole('button', {name: 'Fictional River', exact: true}).click();
  await expect(field('School name')).toBeVisible();

  // Emergency pair rule & invalid phone validation (422 invalid)
  await field('Emergency contact name').fill('Fictional Aunt');
  await expect(page.getByText('Enter both emergency contact fields, or clear both.', {exact: true})).toBeVisible();
  await expect(btn('Save private details')).toBeDisabled();
  await field('Emergency contact phone').fill('abc');
  const invalidSave = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'saveExtendedPrivateProfile');
  await btn('Save private details').click();
  assert.equal((await invalidSave).status(), 422);
  await expect(page.getByText(/Check the entered details/, {exact: false})).toBeVisible();

  // Save full extended private profile + reload + National ID masked until reveal
  await field('Existing academy ID').fill('MEM-RIVER-01');
  await field('School name').fill('River School');
  await field('Date of birth').fill('2015-05-12');
  await field('Primary contact phone').fill('+201001234567');
  await field('Emergency contact phone').fill('+201009876543');
  await field('National ID').fill('29901011234567');
  await submit(page, 'people', 'saveExtendedPrivateProfile', btn('Save private details'));
  await page.goto(freshUrl);
  await expect(field('School name')).toHaveValue('River School');
  await expect(btn('Reveal national ID')).toBeVisible();
  await btn('Reveal national ID').click();
  await expect(field('National ID')).toHaveValue('29901011234567');

  // Find by member ID: BOTH existing academy ID AND generated academy member number
  await page.goto(base + '/players?view=records');
  await page.getByText('Find by member ID', {exact: true}).click();
  await field('ID type').selectOption('existing');
  await field('Member ID').fill('MEM-RIVER-01');
  await btn('Find player').click();
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();

  await page.goto(base + '/players?view=records');
  await page.getByText('Find by member ID', {exact: true}).click();
  await field('ID type').selectOption('generated');
  await field('Member ID').fill(String(riverMemberNumber));
  await btn('Find player').click();
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();

  // Unsaved-changes guard (Keep editing preserves draft)
  await field('School name').fill('Unsaved River School');
  await tab('Finance');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', {name: 'Keep editing', exact: true}).click();
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Concurrent / stale edit from Owner session 2
  const ownerContext2 = await actorContext('user_owner');
  const page2 = await ownerContext2.newPage();
  await page2.goto(freshUrl);
  await expect(page2.getByLabel('School name', {exact: true})).toHaveValue('River School');
  await page2.getByLabel('School name', {exact: true}).fill('Second Session School');
  await submit(page2, 'people', 'saveExtendedPrivateProfile', page2.getByRole('button', {name: 'Save private details', exact: true}));

  const staleSave = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'saveExtendedPrivateProfile');
  await btn('Save private details').click();
  assert.equal((await staleSave).status(), 409);
  await expect(btn('Reload current details')).toBeVisible();
  await btn('Reload current details').click();
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Lost-response private save + reconcile
  let droppedPrivate = false;
  await page.route('**/api/people', async route => {
    if (!droppedPrivate && route.request().postDataJSON()?.action === 'saveExtendedPrivateProfile') {
      droppedPrivate = true;
      const upstream = await route.fetch();
      assert.equal(upstream.status(), 200);
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  await btn('Save private details').click();
  await expect(btn('Check original profile save')).toBeVisible();
  await page.unrouteAll({behavior: 'wait'});
  await submit(page, 'people', 'reconcile', btn('Check original profile save'));
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Rapid player switch: ensure private details never leak between players
  await page.getByRole('button', {name: 'Alex Demo', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Alex Demo', exact: true})).toBeVisible();
  await expect(field('School name')).not.toHaveValue('Unsaved River School');
  await field('Find a player by name').fill('Fictional River');
  await page.getByRole('button', {name: 'Fictional River', exact: true}).click();
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Name correction: Fictional River -> Fictional Delta
  await btn('Correct player names').click();
  await field('Display name').fill('Fictional Delta');
  await btn('Review matching players').click();
  await submit(page, 'people', 'correctNames', btn('Save name correction'));
  await expect(page.getByText('Fictional Delta', {exact: true}).first()).toBeVisible();
  await btn('Close name correction').click();

  // Negative controls: Guardian & Trainer denied private read & write
  for (const actor of ['user_guardian', 'user_guardian_invitee', 'user_trainer']) {
    const context = await actorContext(actor);
    for (const data of [
      {academy, action: 'extendedPrivateProfile', player: playerId},
      {academy, action: 'saveExtendedPrivateProfile', player: playerId, op: crypto.randomUUID(), version: 1, changes: {schoolName: 'Denied'}},
    ]) {
      const response = await context.request.post(fixture.origin + '/api/people', {headers: {origin: fixture.origin}, data});
      assert.equal(response.status(), 403, `${actor} must be denied ${data.action}`);
    }
    await context.close();
  }
  console.log('PASS P2 private details, search-during-read, both member ID lookups, concurrency, reconcile & name correction');

  // =========================================================================
  // P3 — PLAYER PHOTO (VALIDATION, CONFLICT, RECONCILE, REPLACE, REMOVE, PERSIST)
  // =========================================================================
  await page.goto(freshUrl);
  await btn('Load profile photo').click();
  await expect(page.getByText('No profile photo saved yet.', {exact: true})).toBeVisible();

  // Oversized file (>512 KB) blocked client-side; corrupt image rejected server-side
  const photoInput = field('Choose photo');
  await photoInput.setInputFiles({name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(520 * 1024, 1)});
  await expect(page.getByText('Choose a photo under 512 KB.', {exact: true})).toBeVisible();
  await expect(btn('Save photo')).toBeDisabled();

  await photoInput.setInputFiles({name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not-a-valid-image')});
  const corruptResp = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'savePrivatePhoto');
  await btn('Save photo').click();
  assert.equal((await corruptResp).status(), 422);
  await expect(page.getByText(/Check the entered details/, {exact: false})).toBeVisible();

  await expect(btn('Save photo')).toBeDisabled();
  // Valid PNG #1 upload -> reload -> persists
  const png1 = await syntheticPng(40, 120, 220);
  await photoInput.setInputFiles({name: 'player-v1.png', mimeType: 'image/png', buffer: png1});
  await submit(page, 'people', 'savePrivatePhoto', btn('Save photo'));
  await page.reload();
  await btn('Load profile photo').click();
  const img1Src = await page.getByRole('img', {name: 'Current profile photo', exact: true}).getAttribute('src');
  assert.ok(img1Src?.startsWith('data:image/jpeg;base64,'));

  // Concurrent photo update from Owner session 2 -> Owner 1 gets explicit photo_conflict alert (Fix 1C)
  await page2.goto(freshUrl);
  await page2.getByRole('button', {name: 'Load profile photo', exact: true}).click();
  await page2.getByLabel('Choose photo', {exact: true}).setInputFiles({name: 'owner2.png', mimeType: 'image/png', buffer: await syntheticPng(20, 180, 90)});
  await submit(page2, 'people', 'savePrivatePhoto', page2.getByRole('button', {name: 'Save photo', exact: true}));
  await ownerContext2.close();

  await field('Choose photo').setInputFiles({name: 'stale-owner1.png', mimeType: 'image/png', buffer: await syntheticPng(200, 40, 180)});
  const conflictPhotoResp = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'savePrivatePhoto');
  await btn('Save photo').click();
  assert.equal((await conflictPhotoResp).status(), 409);
  await expect(page.getByText('The profile photo changed elsewhere. Load the current photo and try again.', {exact: true})).toBeVisible();

  // Reload photo -> replace with PNG #2 under lost response -> reconcile
  await btn('Load profile photo').click();
  await expect(btn('Save photo')).toBeDisabled();
  await expect(field('Choose photo')).toHaveValue('');
  await expect(page.getByRole('img', {name: 'Current profile photo'})).not.toHaveAttribute('src', img1Src);
  const png2 = await syntheticPng(220, 80, 40);
  await field('Choose photo').setInputFiles({name: 'player-v2.png', mimeType: 'image/png', buffer: png2});
  let droppedPhoto = false;
  await page.route('**/api/people', async route => {
    if (!droppedPhoto && route.request().postDataJSON()?.action === 'savePrivatePhoto') {
      droppedPhoto = true;
      const upstream = await route.fetch();
      assert.equal(upstream.status(), 200);
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  await btn('Save photo').click();
  await expect(btn('Check original profile save')).toBeVisible();
  await page.unrouteAll({behavior: 'wait'});
  await submit(page, 'people', 'reconcile', btn('Check original profile save'));
  const img2Src = await page.getByRole('img', {name: 'Current profile photo', exact: true}).getAttribute('src');
  assert.notEqual(img2Src, img1Src);

  // Remove photo -> reload -> empty state -> re-upload PNG #1 for golden path persistence
  await submit(page, 'people', 'savePrivatePhoto', btn('Remove photo'));
  await page.reload();
  await btn('Load profile photo').click();
  await expect(page.getByText('No profile photo saved yet.', {exact: true})).toBeVisible();
  await field('Choose photo').setInputFiles({name: 'player-final.png', mimeType: 'image/png', buffer: png1});
  await submit(page, 'people', 'savePrivatePhoto', btn('Save photo'));

  // Negative controls: Guardian & Trainer denied photo read & write
  for (const actor of ['user_guardian', 'user_trainer']) {
    const context = await actorContext(actor);
    for (const data of [
      {academy, action: 'privatePhoto', player: playerId},
      {academy, action: 'savePrivatePhoto', player: playerId, op: crypto.randomUUID(), version: 1, image: null},
    ]) {
      const res = await context.request.post(fixture.origin + '/api/people', {
        headers: {origin: fixture.origin, ...(data.action === 'savePrivatePhoto' ? {'x-academyos-photo-upload': '1'} : {})},
        data,
      });
      assert.equal(res.status(), 403, `${actor} must be denied ${data.action}`);
    }
    await context.close();
  }
  console.log('PASS P3 photo validation, conflict alert, lost-response reconcile, replace, remove & access denial');

  // =========================================================================
  // P4 — GUARDIAN INVITATIONS, EXCEPTIONS, ACCEPTANCE & VISIBILITY GRANT (Fix 1B)
  // =========================================================================
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Guardian appointments', {exact: true}).click();
  await expect(page.getByRole('link', {name: 'Back to player profile', exact: true})).toHaveAttribute('href', `/en/workspace/${academy}/players?player=${playerId}`);

  // Unapproved recipient rejected (403)
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('unapproved@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  const blockedInvite = page.waitForResponse(r => r.url().endsWith('/api/guardians') && r.request().postDataJSON()?.action === 'appoint');
  await btn('Confirm appointment').click();
  assert.equal((await blockedInvite).status(), 403);
  await expect(page.getByText(/not been separately authorized/i)).toBeVisible();

  // Expired invitation path
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  await submit(page, 'guardians', 'appoint', btn('Confirm appointment'));
  const expiredInvId = fixture.state.dispatchedGuardians.at(-1);
  await fixture.db({action: 'expire_guardian_invitation', invitation: expiredInvId});
  const expiredCheckCtx = await actorContext('user_guardian_invitee');
  const expiredCheckPage = await expiredCheckCtx.newPage();
  await expiredCheckPage.goto(`${fixture.origin}/en/guardian-invitation#${expiredInvId}.${guardianToken(expiredInvId)}`);
  await expect(expiredCheckPage.getByText(/Access unavailable/i)).toBeVisible();
  await expiredCheckCtx.close();
  await page.reload();
  await expect(page.getByText('Invitation expired', {exact: true})).toBeVisible();

  // Revoke invitation path
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  await submit(page, 'guardians', 'appoint', btn('Confirm appointment'));
  const revokedInvId = fixture.state.dispatchedGuardians.at(-1);
  await btn('Revoke invitation').click();
  await page.getByLabel('Fictional test reason', {exact: false}).fill('Revoke before acceptance');
  await btn('Review ending access').click();
  await submit(page, 'guardians', 'revoke', btn('Confirm this operation'));
  await expect(page.getByText('Invitation revoked', {exact: true})).toBeVisible();

  // Active invitation -> duplicate 409 -> wrong recipient denied -> intended Guardian accepts
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  await submit(page, 'guardians', 'appoint', btn('Confirm appointment'));
  const activeInvId = fixture.state.dispatchedGuardians.at(-1);
  const invitationLink = `${fixture.origin}/en/guardian-invitation#${activeInvId}.${guardianToken(activeInvId)}`;

  // Duplicate active invitation returns 409
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  const dupInvite = page.waitForResponse(r => r.url().endsWith('/api/guardians') && r.request().postDataJSON()?.action === 'appoint');
  await btn('Confirm appointment').click();
  assert.equal((await dupInvite).status(), 409);

  // Wrong recipient denied
  const wrongGuardianCtx = await actorContext('user_wrong_guardian');
  const wrongPage = await wrongGuardianCtx.newPage();
  await wrongPage.goto(invitationLink);
  await expect(wrongPage.getByText(/Access unavailable/i)).toBeVisible();
  await wrongGuardianCtx.close();

  // Intended Guardian accepts & sees Fictional Delta only
  const inviteeCtx = await actorContext('user_guardian_invitee');
  const guardianPage = await inviteeCtx.newPage();
  await guardianPage.goto(invitationLink);
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await guardianPage.getByRole('button', {name: 'Review acceptance', exact: true}).click();
  const accepted = await submit(guardianPage, 'guardians', 'accept', guardianPage.getByRole('button', {name: 'Accept guardian appointment', exact: true}));
  const deltaLinkId = accepted.link_id;
  assert.ok(deltaLinkId);
  await guardianPage.getByRole('link', {name: 'Open linked players', exact: true}).click();
  await expect(guardianPage).toHaveURL(new RegExp(`/en/workspace/${academy}/guardian$`));
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await expect(guardianPage.getByText('Alex Demo')).toHaveCount(0);

  // Repeated open of accepted invitation offers Open linked players (no duplicate link)
  await guardianPage.goto(invitationLink);
  await expect(guardianPage.getByRole('link', {name: 'Open linked players', exact: true})).toBeVisible();

  // Multiple children isolation: unrelated user_guardian sees Alex Demo + sibling, NOT Fictional Delta
  const otherGuardianCtx = await actorContext('user_guardian');
  const otherGuardianPage = await otherGuardianCtx.newPage();
  await otherGuardianPage.goto(base + '/guardian');
  await expect(otherGuardianPage.getByRole('heading', {name: 'Alex Demo', exact: true})).toBeVisible();
  await expect(otherGuardianPage.getByRole('heading', {name: 'Fictional second child', exact: true})).toBeVisible();
  await expect(otherGuardianPage.getByText('Fictional Delta')).toHaveCount(0);
  await otherGuardianCtx.close();

  // Authority separation: before grant, training visibility is empty
  await guardianPage.goto(base + '/guardian/training');
  await expect(guardianPage.getByText(/No approved training-view links on this page/i)).toBeVisible();

  // Owner grants Training schedule & attendance visibility via real UI (Fix 1B) — payer stays separate
  await page.reload();
  const activeRow = page.locator('tbody tr').filter({hasText: 'Link active'});
  await expect(activeRow).toContainText('Training & attendance: Off');
  await activeRow.getByRole('button', {name: 'Manage visibility', exact: true}).click();
  await page.getByLabel(/Training schedule & attendance/, {exact: false}).check();
  await btn('Review visibility change').click();
  await submit(page, 'guardians', 'set-visibility', btn('Confirm visibility update'));
  await page.reload();
  await expect(page.locator('tbody tr').filter({hasText: 'Link active'})).toContainText('Training & attendance: On');
  console.log('PASS P4 expiry, revoke, duplicate, wrong recipient, accept, multi-child isolation & separate visibility grant');

  // =========================================================================
  // CONNECTED GOLDEN PATH: PROGRAM -> SCHEDULE -> PUBLISH -> BILLING -> PROOF -> HOLD -> QR -> ATTENDANCE
  // =========================================================================
  // Navigate from Fictional Delta profile -> Participation -> Open programs
  await page.goto(freshUrl);
  await tab('Participation');
  await page.getByRole('link', {name: 'Open programs', exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/programs$`));

  // Create & finalize a 2-date program through real Programs UI (zero DB injection!)
  const zoneInfo = await fixture.db({action: 'players_db_snapshot', academy, player: playerId});
  assert.ok(zoneInfo.player.id === playerId);
  const nowDay = '2027-08-05';
  const nextDay = '2027-08-06';
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const wd1 = new Date(nowDay + 'T12:00:00Z').getUTCDay();
  const wd2 = new Date(nextDay + 'T12:00:00Z').getUTCDay();

  await btn('New program').click();
  await page.locator('#program-name').fill('Delta Golden Program');
  await page.locator('#program-from').fill(nowDay);
  await page.locator('#program-to').fill(nextDay);
  await field(dayNames[wd1]).check();
  await page.locator('#program-start-' + wd1).fill('18:00');
  await page.locator('#program-end-' + wd1).fill('19:00');
  await field(dayNames[wd2]).check();
  await page.locator('#program-start-' + wd2).fill('18:00');
  await page.locator('#program-end-' + wd2).fill('19:00');
  await btn('Preview every date').click();
  await btn('Continue to confirmation').click();
  await field('I reviewed the weekly summary, exceptions and branch timezone.').check();
  const finalizeResp = page.waitForResponse(r => r.url().endsWith('/api/programs') && r.request().postDataJSON()?.step === 'finalize');
  const progCreated = await submit(page, 'programs', 'create', btn('Save draft program'));
  assert.equal((await finalizeResp).status(), 200);
  const programId = progCreated.program?.id ?? progCreated.id;
  assert.ok(programId);

  // Plan both dates via real UI: set capacity, assign Trainer & enroll Fictional Delta
  for (const day of [nowDay, nextDay]) {
    await page.goto(`${base}/programs/${programId}/${day}`);
    await btn('Plan this date').click();
    await field('Capacity for this date').fill('10');
    await btn('Find Trainer').click();
    await btn('Search').click();
    const trainerChoice = page.locator('.journey-actions button').filter({hasNotText: /^(Find players|Find Trainer|Search|More candidates|Leave unassigned)$/}).first();
    await expect(trainerChoice).toBeVisible();
    await trainerChoice.click();
    await btn('Find players').click();
    await page.locator('#planning-search').fill('Fictional Delta');
    await btn('Search').click();
    await field('Fictional Delta').check();
    await btn('Review changes').click();
    await field('I reviewed this date and these changes.').check();
    await submit(page, 'planning', 'save', btn('Save draft plan'));
  }

  // Publish both dates together via real UI
  await page.goto(`${base}/programs/${programId}/publish`);
  await btn('Publish planned dates').click();
  await btn('Check visibility changes').click();
  await field('I reviewed the changes, exceptions and exact audience.').check();
  const pubResult = await submit(page, 'publication', 'change', btn('Publish 2 dates together'));
  assert.equal(pubResult.state, 'committed');

  // Read published event IDs (read-only lookup)
  const sessionsRes = await ownerContext.request.post(fixture.origin + '/api/publication', {
    headers: {origin: fixture.origin},
    data: {academy, action: 'dates', program: programId},
  });
  // Fall back to qr sessions query if publication:dates isn't exposed
  let event1, event2;
  if (sessionsRes.status() === 200) {
    const datesData = (await sessionsRes.json()).data;
    const evs = (datesData.items ?? []).map(i => i.event_id).filter(Boolean);
    [event1, event2] = evs;
  }
  if (!event1 || !event2) {
    const qr1 = await ownerContext.request.post(fixture.origin + '/api/qr', {
      headers: {origin: fixture.origin},
      data: {academy, action: 'sessions', branch: zoneInfo.player.branch_id, day: nowDay},
    });
    const qr2 = await ownerContext.request.post(fixture.origin + '/api/qr', {
      headers: {origin: fixture.origin},
      data: {academy, action: 'sessions', branch: zoneInfo.player.branch_id, day: nextDay},
    });
    const findEv = async r => ((await r.json()).data?.items ?? []).find(s => s.projection?.name === 'Delta Golden Program')?.id;
    event1 = await findEv(qr1);
    event2 = await findEv(qr2);
  }
  assert.ok(event1 && event2, 'Expected both UI-published events');

  // Navigate Players -> Fictional Delta -> Finance -> Open player billing
  await page.goto(freshUrl);
  await tab('Finance');
  await page.getByText('Open player billing', {exact: true}).click();
  const panel = page.getByRole('dialog', {name: 'Fictional Delta'});
  await expect(panel).toBeVisible();
  await btn('Grant payer').click();
  await expect(btn('Pause payer')).toBeVisible();

  // Create monthly program-priced plan & issue charge for Fictional Delta
  await page.goto(base + '/billing');
  await btn('Plans, Packs & Discounts').click();
  await page.getByPlaceholder('e.g. Football 2x/week').fill('Delta Monthly 1000');
  await field('Plan price').fill('1000');
  await btn('Add plan').click();
  await expect(page.getByText(/Delta Monthly 1000/).first()).toBeVisible();
  await page.getByRole('button', {name: /Accounts & Overdue/}).click();
  const deltaRow = page.getByRole('row').filter({has: page.getByText('Fictional Delta', {exact: true})});
  await deltaRow.getByRole('button', {name: 'Open account'}).click();
  await btn('Subscriptions').click();
  await field('Start date').fill(nowDay.slice(0, 8) + '01');
  await page.getByRole('combobox', {name: 'Published program', exact: true}).selectOption(programId);
  await btn('Preview month').click();
  await btn('Confirm and issue').click();
  await expect(panel.getByText(/On hold · due/)).toBeVisible();

  // Issue Fictional Delta's QR card
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Player QR card', {exact: true}).click();
  async function changeCard(choice) {
    await btn(choice).click();
    await field('I reviewed this player and card consequence.').check();
    await submit(page, 'qr', 'card_change', btn('Confirm card change'));
    let code = null;
    if (choice !== 'Revoke card') {
      await page.getByText('Card code for manual entry', {exact: true}).click();
      code = (await page.locator('.qr-issued-card code').textContent())?.trim();
      assert.match(code ?? '', /^aos:qr:1:[A-Za-z0-9_-]{43}$/);
    }
    await page.reload();
    await expect(btn(choice === 'Revoke card' ? 'Issue card' : 'Replace card')).toBeVisible();
    return code;
  }
  const qrCode1 = await changeCard('Issue card');

  // Retime event1 to 'live' window so scan window is open now
  const live1 = await fixture.db({action: 'retime_live_event', event: event1, mode: 'live'});

  // NEGATIVE CONTROL (Fix 1A): QR scan while program bill is unpaid -> 409 training_hold, NOT stuck in Outcome unknown!
  const trainerCtx = await actorContext('user_trainer');
  const trainerPage = await trainerCtx.newPage();
  const scanUrl1 = `${base}/attendance/scan?event=${event1}&day=${live1.day}`;
  await trainerPage.goto(scanUrl1);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  const holdResp = trainerPage.waitForResponse(r => r.url().endsWith('/api/qr') && r.request().postDataJSON()?.action === 'capture');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  assert.equal((await holdResp).status(), 409, 'Expected 409 training_hold on unpaid bill');
  await expect(trainerPage.getByRole('alert').filter({hasText: 'Training is on hold until the player’s program bill is paid.'})).toBeVisible();
  await expect(trainerPage.getByText('Outcome unknown', {exact: true})).toHaveCount(0);

  // Linked Guardian submits synthetic partial payment proof (EGP 400)
  await guardianPage.setViewportSize({width: 390, height: 844});
  await guardianPage.goto(base + '/guardian/billing');
  await guardianPage.locator('select').filter({has: guardianPage.locator(`option[value="${deltaLinkId}"]`)}).selectOption(deltaLinkId);
  await guardianPage.getByPlaceholder('600.00', {exact: true}).fill('400');
  await guardianPage.getByPlaceholder('IPN-123456', {exact: true}).fill('DELTA-PROOF-400');
  assert.equal((await submit(guardianPage, 'billing-desk', 'submit_proof', guardianPage.getByRole('button', {name: 'Submit proof', exact: true}))).status, 'pending');

  // Owner approves partial proof -> balance still 600 -> Record payment keeps drawer open
  await page.goto(base + '/billing');
  await btn('Payment Proofs (1)').click();
  await expect(page.getByText('DELTA-PROOF-400', {exact: true})).toBeVisible();
  assert.equal((await submit(page, 'billing-desk', 'review_proof', btn('Confirm & post receipt'))).status, 'approved');
  await page.goto(base + '/billing');
  await deltaRow.getByRole('button', {name: 'Record payment'}).click();
  await expect(panel).toBeVisible();
  const dueText = (await panel.locator('strong').filter({hasText: 'EGP'}).first().textContent()) ?? '';
  assert.match(dueText, /600\.00/);
  await btn('Subscriptions').click();
  await expect(panel.getByText(/On hold · due 600/)).toBeVisible();
  await btn('Payments & history').click();
  await btn('Auto-fill').click();
  await field('I verified receipt of these funds').check();
  const payConfirm = page.waitForResponse(r => r.url().endsWith('/api/billing') && r.request().postDataJSON()?.action === 'receipt');
  await btn('Confirm payment · 600.00').click();
  assert.equal((await payConfirm).status(), 200);
  await page.reload();
  await deltaRow.getByRole('button', {name: 'Open account'}).click();
  await expect(panel).toContainText('400.00');
  await expect(panel).toContainText('600.00');
  await btn('Subscriptions').click();
  await expect(panel.getByText(/Parent-paid · Paid/)).toBeVisible();
  console.log('PASS Golden Path UI program/schedule/publish, billing hold on QR, Guardian proof & Owner receipt');

  // =========================================================================
  // P5 — QR LIFECYCLE, TRAINER ATTENDANCE & GUARDIAN ATTENDANCE VISIBILITY
  // =========================================================================
  await trainerPage.goto(scanUrl1);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Fictional Delta.*Present.*Saved/i)).toBeVisible();

  // Repeated scan -> duplicate prevented
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Already recorded/i)).toBeVisible();

  // Replace card -> old code rejected, replacement works on session 2 -> revoke -> revoked rejected
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Player QR card', {exact: true}).click();
  const qrCode2 = await changeCard('Replace card');
  const live2 = await fixture.db({action: 'retime_live_event', event: event2, mode: 'live'});
  const scanUrl2 = `${base}/attendance/scan?event=${event2}&day=${live2.day}`;
  await trainerPage.goto(scanUrl2);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  const oldCodeRes = trainerPage.waitForResponse(r => r.url().endsWith('/api/qr') && r.request().postDataJSON()?.action === 'resolve');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  assert.equal((await (await oldCodeRes).json()).data?.error, 'card_unavailable');

  await trainerPage.getByRole('button', {name: 'Retry', exact: true}).click();
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode2);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Fictional Delta.*Present.*Saved/i)).toBeVisible();

  // Revoke card -> revoked code rejected; history preserved
  await changeCard('Revoke card');
  await trainerPage.goto(scanUrl2);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode2);
  const revCodeRes = trainerPage.waitForResponse(r => r.url().endsWith('/api/qr') && r.request().postDataJSON()?.action === 'resolve');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  assert.equal((await (await revCodeRes).json()).data?.error, 'card_unavailable');

  // Unassigned Trainer & Guardian denied QR access
  const otherTrainerCtx = await actorContext('user_other_trainer');
  const utRes = await otherTrainerCtx.request.post(fixture.origin + '/api/qr', {headers: {origin: fixture.origin}, data: {academy, action: 'context'}});
  assert.equal(utRes.status(), 403);
  await otherTrainerCtx.close();
  const gQrRes = await inviteeCtx.request.post(fixture.origin + '/api/qr', {headers: {origin: fixture.origin}, data: {academy, action: 'context'}});
  assert.equal(gQrRes.status(), 403);
  await trainerCtx.close();

  // Guardian attendance visibility verified in browser!
  await guardianPage.goto(`${base}/guardian/training?from=${live1.day}`);
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await expect(guardianPage.getByText(/Present/i).first()).toBeVisible();
  console.log('PASS P5 QR lifecycle, Trainer attendance, duplicate prevention, unassigned denied & Guardian Present visibility');

  // =========================================================================
  // P6 — COMMITMENT-PROTECTED ARCHIVE, RESTORE SAME PLAYER WITH HISTORY & END GUARDIAN LINK
  // =========================================================================
  // Retime event2 to future -> archive MUST be refused
  await fixture.db({action: 'retime_live_event', event: event2, mode: 'future'});
  await page.goto(freshUrl);
  await tab('Actions');
  await btn('Archive player').click();
  const blockedArchive = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(blockedArchive.commitments, true);
  await expect(page.getByText(/Resolve this player’s current or upcoming roster commitments/i)).toBeVisible();

  // End both sessions -> archive Fictional Delta -> verify archived list & billing blocked -> restore same ID
  await fixture.db({action: 'retime_live_event', event: event1, mode: 'ended'});
  await fixture.db({action: 'retime_live_event', event: event2, mode: 'ended'});
  await btn('Archive player').click();
  await btn('Cancel').click();
  await btn('Archive player').click();
  const archResult = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(archResult.archived, true);
  await page.reload();
  await tab('Finance');
  await expect(page.getByText('Restore this player to open billing.', {exact: true})).toBeVisible();

  await page.goto(base + '/players?view=records');
  await field('Find a player by name').fill('Fictional Delta');
  await expect(page.getByRole('button', {name: 'Fictional Delta', exact: true})).toHaveCount(0);
  await btn('Archived players').click();
  await expect(page.getByRole('button', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Fictional Delta', exact: true}).click();
  await tab('Actions');
  await btn('Restore player').click();
  const restoreResult = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(restoreResult.archived, false);
  assert.equal(restoreResult.player_id, playerId);
  await expect(btn('Archive player')).toBeVisible();
  await page.goto(base + '/players?view=records');
  await field('Find a player by name').fill('Fictional Delta');
  await expect(btn('Fictional Delta')).toHaveCount(1);
  await btn('Fictional Delta').click();
  await tab('Actions');
  await expect(btn('Archive player')).toBeVisible();

  // Verify database snapshot integrity after restore (same ID, member #, private data, photo, 2 marks, EGP 1,000 paid)
  const snap = await fixture.db({action: 'players_db_snapshot', academy, player: playerId});
  assert.equal(snap.player.id, playerId);
  assert.equal(snap.player.display_name, 'Fictional Delta');
  assert.equal(snap.player.academy_member_number, riverMemberNumber);
  assert.equal(snap.player.archived_at, null);
  assert.equal(snap.private_details.school_name, 'Unsaved River School');
  assert.equal(snap.private_details.has_national_id, true);
  assert.ok(snap.private_photo.bytes > 0, 'Persisted photo must survive archive/restore');
  assert.equal(snap.attendance_marks, 2);
  assert.equal(snap.billing_entries.filter(e => e.kind === 'receipt').reduce((s, e) => s + e.amount, 0), 100000);

  // Returning player finance drawer preserves history & shows no duplicate rows
  await tab('Finance');
  await page.getByText('Open player billing', {exact: true}).click();
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('400.00');
  await expect(panel).toContainText('600.00');

  // Owner ends Guardian link -> previously open Guardian session loses access on reload
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Guardian appointments', {exact: true}).click();
  await btn('End link').click();
  await page.getByLabel('Fictional test reason', {exact: false}).fill('Completed golden-path verification');
  await btn('Review ending access').click();
  await submit(page, 'guardians', 'end', btn('Confirm this operation'));
  await expect(page.getByText('Link ended', {exact: true})).toBeVisible();
  await guardianPage.goto(base + '/guardian');
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toHaveCount(0);
  await guardianPage.goto(base + '/guardian/training');
  await expect(guardianPage.getByText(/No approved training-view links on this page/i)).toBeVisible();
  await inviteeCtx.close();
  console.log('PASS P6 commitment-protected archive/restore with full history, DB snapshot verified & end-link revocation');

  // =========================================================================
  // P7 — PARTICIPATION NAVIGATION & SESSION EXPIRATION RECOVERY
  // =========================================================================
  await page.goto(alexUrl);
  await tab('Participation');
  await page.getByRole('link', {name: 'Open calendar', exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/calendar$`));

  fixture.state.sessionValid = false;
  await page.goto(base + '/players?view=records');
  await expect(page.getByRole('heading', {name: 'Sign-in required', exact: true})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toHaveCount(0);
  fixture.state.sessionValid = true;
  await btn('Try again').click();
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toBeVisible();
  console.log('PASS P7 participation navigation & 401 session recovery');

  // =========================================================================
  // P8 — UI/UX: KEYBOARD, EN/AR RTL, DESKTOP/390px/360px, LIGHT/DARK THEMES & LONG NAME
  // =========================================================================
  // Register a long-name player to verify overflow resilience in P8
  await page.goto(base + '/players?view=records');
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional Long-Name Academy Player For Overflow Verification');
  await btn('Continue to duplicate review').click();
  const longCreated = await submit(page, 'people', 'create', btn('Save registration'));
  const longPlayerId = longCreated.player_id;
  assert.ok(longPlayerId, 'Expected long-name player ID');
  const longNameUrl = `${base}/players?view=records&player=${longPlayerId}`;

  // Self-pay deep-link regression (Fix 1D): /billing?player=<id> opens Direct Player Ledger for self-pay player
  await page.goto(`${base}/billing?player=${longPlayerId}`);
  await expect(page.getByText(/Direct Player Ledger/i).first()).toBeVisible();

  await page.goto(freshUrl);
  const profileTab = page.getByRole('tab', {name: 'Profile', exact: true});
  await profileTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', {name: 'Participation', exact: true})).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', {name: 'Actions', exact: true})).toBeFocused();
  await page.keyboard.press('Home');
  await expect(profileTab).toBeFocused();

  for (const locale of ['en', 'ar']) {
    for (const width of [1440, 390, 360]) {
      await page.setViewportSize({width, height: width === 1440 ? 900 : 844});
      await page.goto(freshUrl.replace('/en/', '/' + locale + '/'));
      await tab(locale === 'ar' ? 'المالية' : 'Finance');
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      const link = page.getByRole('link', {name: locale === 'ar' ? 'فتح فواتير اللاعب' : 'Open player billing', exact: true});
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', '/' + locale + '/workspace/' + academy + '/billing?player=' + playerId);
      const backgrounds = new Set();
      for (const theme of ['light', 'dark']) {
        // Reproduce the theme hooks in app/layout.tsx in this isolated Next shell.
        await page.evaluate(t => {
          document.documentElement.dataset.theme = t;
          document.documentElement.style.colorScheme = t;
          document.body.classList.toggle('dark', t === 'dark');
        }, theme);
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeInViewport({ratio: 0.99});
        backgrounds.add(await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--bg')));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          locale + ' ' + theme + ' overflow at ' + width);
        if (theme === 'dark') {
          // The button transition can otherwise leave evidence midway between palettes.
          await expect(page.getByRole('tab', {name: locale === 'ar' ? 'المالية' : 'Finance', exact: true}))
            .toHaveCSS('background-color', 'rgb(52, 63, 86)');
        }
        if (process.env.PLAYERS_SCREEN_DIR)
          await page.screenshot({animations: 'disabled', path: join(process.env.PLAYERS_SCREEN_DIR, [locale, width, theme].join('-') + '.png')});
      }
      assert.equal(backgrounds.size, 2, 'Theme must change the applied palette');
    }
  }
  await page.setViewportSize({width: 360, height: 844});
  await page.goto(longNameUrl);
  await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).resolves.toBe(true);
  await page.getByRole('button', {name: 'Back to players', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Players', exact: true})).toBeVisible();
  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
  console.log('PASS P8 keyboard tabs, EN/AR RTL, Light & Dark themes at 1440px/390px/360px & zero page errors');

  await ownerContext.close();
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
}
