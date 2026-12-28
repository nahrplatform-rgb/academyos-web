// EX-21: real product components and API, signed disposable PostgreSQL RPCs.
// Comprehensive connected local acceptance suite covering P1–P8 for the Players module.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import sharp from 'sharp';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academy-players-'));
const fixtureProofKey = 'a'.repeat(64);
function guardianToken(id) {
  return createHmac('sha256', fixtureProofKey).update(`guardian-invitation:v1:${id.toLowerCase()}:1`).digest('hex');
}

async function syntheticPng(r, g, b) {
  return sharp({create: {width: 32, height: 32, channels: 3, background: {r, g, b}}}).png().toBuffer();
}

let browser, fixture;
try {
  fixture = await ownerFixture(root, temp, {reviews: true, familyDay: true, billing: true});
  browser = await chromium.launch();
  const index = 0;
  const {academy, child, staff} = fixture.data.familyDays[index];
  const base = fixture.origin + '/en/workspace/' + academy;

  async function actorContext(actor) {
    const context = await browser.newContext({viewport: {width: 1440, height: 900}});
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
  // P1 — DIRECTORY AND REGISTRATION (via normal navigation)
  // =========================================================================
  await page.goto(base + '/home');
  await page.getByRole('link', {name: 'Players', exact: true}).first().click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/players$`));
  await expect(page.getByRole('heading', {name: 'Players', exact: true})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toBeVisible();

  // Search: 1-char prompt, match, clear, empty result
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

  // Duplicate review + cancel/discard (no record created)
  await btn('Register player').click();
  await field('Player display name (required)').fill('Alex Demo');
  await btn('Continue to duplicate review').click();
  await expect(page.getByRole('heading', {name: 'Review possible duplicates', exact: true})).toBeVisible();
  await expect(page.getByText('Possible existing players', {exact: true})).toBeVisible();
  await btn('Edit draft').click();
  await btn('Discard draft').click();
  await page.getByRole('dialog').getByRole('button', {name: 'Discard', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Players', exact: true})).toBeVisible();

  // Invalid contact email rejected before duplicate review
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional River');
  await field('Alternate full name (optional)').fill('ريفر الخيالي');
  await field('Parent/guardian contact email (optional)').fill('real@gmail.com');
  await btn('Continue to duplicate review').click();
  await expect(page.getByText('Check the name and fictional contact email.', {exact: true})).toBeVisible();

  // Valid registration + reload + directory lookup
  await field('Parent/guardian contact email (optional)').fill('river@example.invalid');
  await btn('Continue to duplicate review').click();
  const created = await submit(page, 'people', 'create', btn('Save registration'));
  assert.ok(created.player_id, 'Expected created player_id');
  const playerId = created.player_id;
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();

  await page.goto(base + '/players');
  await field('Find a player by name').fill('Fictional River');
  await expect(page.getByRole('button', {name: 'Fictional River', exact: true})).toHaveCount(1);
  await btn('Clear search').click();

  // Cross-academy negative control
  const otherOwnerContext = await actorContext('user_other_owner');
  const crossList = await otherOwnerContext.request.post(fixture.origin + '/api/people', {
    headers: {origin: fixture.origin},
    data: {academy, action: 'list', query: ''},
  });
  assert.equal(crossList.status(), 403, 'Cross-academy owner must be denied');
  await otherOwnerContext.close();
  console.log('PASS P1 directory, search, duplicate review, registration & cross-academy denial');

  // =========================================================================
  // P2 — PROFILE AND PRIVATE INFORMATION
  // =========================================================================
  const alexUrl = base + '/players?player=' + child;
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
  } finally { release.resolve(); }
  await page.unrouteAll({behavior: 'wait'});
  console.log('PASS P2 responsive tab switch during initial private read');

  // Open created player via directory
  const freshUrl = base + '/players?player=' + playerId;
  await page.goto(freshUrl);
  await expect(field('School name')).toBeVisible();

  // Emergency pair validation (name without phone)
  await field('Emergency contact name').fill('Fictional Aunt');
  await expect(page.getByText('Enter both emergency contact fields, or clear both.', {exact: true})).toBeVisible();
  await expect(btn('Save private details')).toBeDisabled();

  // Invalid phone rejected with clear validation alert (422 invalid)
  await field('Emergency contact phone').fill('abc');
  const invalidSave = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'saveExtendedPrivateProfile');
  await btn('Save private details').click();
  assert.equal((await invalidSave).status(), 422);
  await expect(page.getByText(/Check the entered details/, {exact: false})).toBeVisible();

  // Valid full extended private profile + National ID hidden/reveal
  await field('Existing academy ID').fill('MEM-RIVER-01');
  await field('School name').fill('River School');
  await field('Date of birth').fill('2015-05-12');
  await field('Primary contact phone').fill('+201001234567');
  await field('Emergency contact phone').fill('+201009876543');
  await field('National ID').fill('29901011234567');
  await submit(page, 'people', 'saveExtendedPrivateProfile', btn('Save private details'));
  await page.reload();
  await expect(field('School name')).toHaveValue('River School');
  await expect(field('Date of birth')).toHaveValue('2015-05-12');
  await expect(field('Primary contact phone')).toHaveValue('+201001234567');
  await expect(field('Emergency contact name')).toHaveValue('Fictional Aunt');
  await expect(field('Emergency contact phone')).toHaveValue('+201009876543');
  await expect(btn('Reveal national ID')).toBeVisible();
  await btn('Reveal national ID').click();
  await expect(field('National ID')).toHaveValue('29901011234567');

  // Member ID lookup (existing academy ID)
  await page.goto(base + '/players');
  await page.getByText('Find by member ID', {exact: true}).click();
  await field('ID type').selectOption('existing');
  await field('Member ID').fill('MEM-RIVER-01');
  await btn('Find player').click();
  await expect(page.getByRole('heading', {name: 'Fictional River', exact: true})).toBeVisible();

  // Unsaved-changes guard (Keep editing preserves draft)
  await field('School name').fill('Unsaved River School');
  await tab('Finance');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', {name: 'Keep editing', exact: true}).click();
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Concurrent / stale edit detection from a second Owner session
  const ownerContext2 = await actorContext('user_owner');
  const page2 = await ownerContext2.newPage();
  await page2.goto(freshUrl);
  await expect(page2.getByLabel('School name', {exact: true})).toHaveValue('River School');
  await page2.getByLabel('School name', {exact: true}).fill('Second Session School');
  await submit(page2, 'people', 'saveExtendedPrivateProfile', page2.getByRole('button', {name: 'Save private details', exact: true}));
  await ownerContext2.close();

  // Owner 1 tries to save with stale version -> conflict banner + reload current details
  const staleSave = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'saveExtendedPrivateProfile');
  await btn('Save private details').click();
  assert.equal((await staleSave).status(), 409);
  await expect(btn('Reload current details')).toBeVisible();
  await btn('Reload current details').click();
  await expect(field('School name')).toHaveValue('Unsaved River School'); // draft preserved, version refreshed

  // Interrupted save (lost response after DB commit) + reconciliation
  let droppedPrivate = false;
  await page.route('**/api/people', async route => {
    const body = route.request().postDataJSON();
    if (!droppedPrivate && body?.action === 'saveExtendedPrivateProfile') {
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
  await page.getByRole('button', {name: 'Fictional River', exact: true}).click();
  await expect(field('School name')).toHaveValue('Unsaved River School');

  // Name correction
  await btn('Correct player names').click();
  await field('Display name').fill('Fictional Delta');
  await btn('Review matching players').click();
  await submit(page, 'people', 'correctNames', btn('Save name correction'));
  await expect(page.getByText('Fictional Delta', {exact: true}).first()).toBeVisible();
  await btn('Close name correction').click();

  // Negative controls: Guardian & Trainer denied private details
  for (const actor of ['user_guardian', 'user_trainer']) {
    const context = await actorContext(actor);
    const response = await context.request.post(fixture.origin + '/api/people', {
      headers: {origin: fixture.origin},
      data: {academy, action: 'extendedPrivateProfile', player: playerId},
    });
    assert.equal(response.status(), 403, `${actor} must be denied private profile`);
    await context.close();
  }
  console.log('PASS P2 private details, hidden/reveal, conflict, lost-response reconcile, isolation & name correction');

  // =========================================================================
  // P3 — PLAYER PHOTO MANAGEMENT (real PNG -> sharp -> PostgreSQL)
  // =========================================================================
  await page.goto(freshUrl);
  await btn('Load profile photo').click();
  await expect(page.getByText('No profile photo saved yet.', {exact: true})).toBeVisible();

  // Oversized file (>512 KB) rejected client-side
  const photoInput = field('Choose photo');
  await photoInput.setInputFiles({name: 'huge.png', mimeType: 'image/png', buffer: Buffer.alloc(520 * 1024, 1)});
  await expect(page.getByText('Choose a photo under 512 KB.', {exact: true})).toBeVisible();
  await expect(btn('Save photo')).toBeDisabled();

  // Corrupt image rejected server-side (422 invalid)
  await photoInput.setInputFiles({name: 'corrupt.png', mimeType: 'image/png', buffer: Buffer.from('not-a-valid-image')});
  const corruptResp = page.waitForResponse(r => r.url().endsWith('/api/people') && r.request().postDataJSON()?.action === 'savePrivatePhoto');
  await btn('Save photo').click();
  assert.equal((await corruptResp).status(), 422);
  await expect(page.getByText(/Check the entered details/, {exact: false})).toBeVisible();

  // Valid synthetic PNG upload -> reload -> persists
  const png1 = await syntheticPng(40, 120, 220);
  await photoInput.setInputFiles({name: 'player-v1.png', mimeType: 'image/png', buffer: png1});
  await submit(page, 'people', 'savePrivatePhoto', btn('Save photo'));
  await expect(page.getByRole('img', {name: 'Current profile photo', exact: true})).toBeVisible();
  await page.reload();
  await btn('Load profile photo').click();
  const img1Src = await page.getByRole('img', {name: 'Current profile photo', exact: true}).getAttribute('src');
  assert.ok(img1Src?.startsWith('data:image/jpeg;base64,'), 'Persisted photo must be normalized JPEG data URL');

  // Replace photo with lost response after DB commit -> reconcile -> verify replaced photo persists
  const png2 = await syntheticPng(220, 80, 40);
  await field('Choose photo').setInputFiles({name: 'player-v2.png', mimeType: 'image/png', buffer: png2});
  let droppedPhoto = false;
  await page.route('**/api/people', async route => {
    const body = route.request().postDataJSON();
    if (!droppedPhoto && body?.action === 'savePrivatePhoto') {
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
  await expect(page.getByRole('img', {name: 'Current profile photo', exact: true})).toBeVisible();
  const img2Src = await page.getByRole('img', {name: 'Current profile photo', exact: true}).getAttribute('src');
  assert.notEqual(img2Src, img1Src, 'Replacement photo should differ from original');

  // Remove photo -> reload -> empty state
  await submit(page, 'people', 'savePrivatePhoto', btn('Remove photo'));
  await expect(page.getByText('No profile photo saved yet.', {exact: true})).toBeVisible();
  await page.reload();
  await btn('Load profile photo').click();
  await expect(page.getByText('No profile photo saved yet.', {exact: true})).toBeVisible();

  // Negative controls: Guardian & Trainer denied photo read/write
  for (const actor of ['user_guardian', 'user_trainer']) {
    const context = await actorContext(actor);
    const res = await context.request.post(fixture.origin + '/api/people', {
      headers: {origin: fixture.origin},
      data: {academy, action: 'privatePhoto', player: playerId},
    });
    assert.equal(res.status(), 403, `${actor} must be denied private photo`);
    await context.close();
  }
  console.log('PASS P3 photo upload, validation, lost-response reconcile, replace, remove & access denial');

  // =========================================================================
  // P4 — GUARDIAN RELATIONSHIPS AND INVITATIONS
  // =========================================================================
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Guardian appointments', {exact: true}).click();
  await expect(page.getByText(/Fictional Delta/).first()).toBeVisible();
  await expect(page.getByRole('link', {name: 'Back to player profile', exact: true})).toHaveAttribute('href', `/en/workspace/${academy}/players?player=${playerId}`);

  // Unauthorized recipient rejected (403 recipient_not_authorized)
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('unapproved@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  const blockedInvite = page.waitForResponse(r => r.url().endsWith('/api/guardians') && r.request().postDataJSON()?.action === 'appoint');
  await btn('Confirm appointment').click();
  assert.equal((await blockedInvite).status(), 403);
  await expect(page.getByText(/not been separately authorized/i)).toBeVisible();

  // Authorized synthetic recipient invited + captured via local delivery fixture
  const beforeDispatches = fixture.state.dispatchedGuardians.length;
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  await submit(page, 'guardians', 'appoint', btn('Confirm appointment'));
  assert.equal(fixture.state.dispatchedGuardians.length, beforeDispatches + 1, 'Local delivery fixture must capture invitation');
  const invitationId = fixture.state.dispatchedGuardians.at(-1);
  const invitationLink = `${fixture.origin}/en/guardian-invitation#${invitationId}.${guardianToken(invitationId)}`;
  await expect(page.getByText('Awaiting recipient acceptance', {exact: true})).toBeVisible();

  // Duplicate invitation for same recipient/player rejected (409 conflict)
  await btn('Invite guardian').click();
  await page.getByLabel('Intended test recipient email', {exact: false}).fill('guardian-invitee@example.invalid');
  await page.getByLabel(/explicitly approve this fictional guardian/, {exact: false}).check();
  await btn('Review appointment').click();
  const dupInvite = page.waitForResponse(r => r.url().endsWith('/api/guardians') && r.request().postDataJSON()?.action === 'appoint');
  await btn('Confirm appointment').click();
  assert.equal((await dupInvite).status(), 409, 'Duplicate active invitation must conflict');

  // Wrong recipient denied on invitation acceptance
  const wrongGuardianCtx = await actorContext('user_wrong_guardian');
  const wrongPage = await wrongGuardianCtx.newPage();
  await wrongPage.goto(invitationLink);
  await expect(wrongPage.getByText(/Access unavailable/i)).toBeVisible();
  await wrongGuardianCtx.close();

  // Intended synthetic Guardian accepts invitation -> sees linked child only
  const inviteeCtx = await actorContext('user_guardian_invitee');
  const guardianPage = await inviteeCtx.newPage();
  await guardianPage.goto(invitationLink);
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await guardianPage.getByRole('button', {name: 'Review acceptance', exact: true}).click();
  await submit(guardianPage, 'guardians', 'accept', guardianPage.getByRole('button', {name: 'Accept guardian appointment', exact: true}));
  await guardianPage.getByRole('link', {name: 'Open linked players', exact: true}).click();
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toBeVisible();
  await expect(guardianPage.getByText('Alex Demo')).toHaveCount(0);

  // Verify separation of training visibility & financial payer authority (not auto-granted on link)
  const trainingRes = await inviteeCtx.request.post(fixture.origin + '/api/guardian-training', {
    headers: {origin: fixture.origin},
    data: {academy, action: 'links'},
  });
  assert.equal(trainingRes.status(), 200);
  const trainingLinks = (await trainingRes.json()).data?.items ?? [];
  assert.equal(trainingLinks.length, 0, 'New guardian link must not auto-grant training visibility');

  // Owner ends the guardian link -> reload Guardian session -> access removed
  await page.reload();
  await expect(page.getByText('Link active', {exact: true})).toBeVisible();
  await btn('End link').click();
  await page.getByLabel('Fictional test reason', {exact: false}).fill('Completed synthetic P4 verification');
  await btn('Review ending access').click();
  await submit(page, 'guardians', 'end', btn('Confirm this operation'));
  await expect(page.getByText('Link ended', {exact: true})).toBeVisible();

  await guardianPage.reload();
  await expect(guardianPage.getByRole('heading', {name: 'Fictional Delta', exact: true})).toHaveCount(0);
  await inviteeCtx.close();

  // Test Revoke invitation path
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

  const revokedCheckCtx = await actorContext('user_guardian_invitee');
  const revokedCheckPage = await revokedCheckCtx.newPage();
  await revokedCheckPage.goto(`${fixture.origin}/en/guardian-invitation#${revokedInvId}.${guardianToken(revokedInvId)}`);
  await expect(revokedCheckPage.getByText(/Access unavailable/i)).toBeVisible();
  await revokedCheckCtx.close();
  console.log('PASS P4 guardian invite, duplicate/wrong-recipient/revoke, accept, authority separation & end-link');

  // =========================================================================
  // P5 — QR CARDS AND TRAINER ATTENDANCE
  // =========================================================================
  const liveSession1 = await fixture.db({
    action: 'qr_live_session',
    academy,
    staff,
    players: [playerId],
    name: 'Live QR Session 1',
  });
  await page.goto(freshUrl);
  await tab('Actions');
  await page.getByText('Player QR card', {exact: true}).click();
  await expect(page.getByText(/Fictional Delta/).first()).toBeVisible();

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

  // Assigned Trainer opens scanner, scans qrCode1, verifies attendance persists and duplicate prevented
  const trainerCtx = await actorContext('user_trainer');
  const trainerPage = await trainerCtx.newPage();
  const scanUrl1 = `${base}/attendance/scan?event=${liveSession1.event}&day=${liveSession1.day}`;
  await trainerPage.goto(scanUrl1);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Fictional Delta.*Present.*Saved/i)).toBeVisible();

  // Repeated scan -> duplicate prevented ('Already recorded')
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Already recorded/i)).toBeVisible();

  // Verify attendance persisted on real attendance register after reload
  await trainerPage.goto(`${base}/attendance/${liveSession1.event}`);
  await expect(trainerPage.getByText('Fictional Delta')).toBeVisible();
  await expect(trainerPage.getByText(/Present/i).first()).toBeVisible();
  await trainerPage.reload();
  await expect(trainerPage.getByText('Fictional Delta')).toBeVisible();

  // Replace card -> old code rejected, new code works on eligible session #2
  const qrCode2 = await changeCard('Replace card');
  const liveSession2 = await fixture.db({
    action: 'qr_live_session',
    academy,
    staff,
    players: [playerId],
    name: 'Live QR Session 2',
    start: '22:30',
    end: '23:30',
  });
  const scanUrl2 = `${base}/attendance/scan?event=${liveSession2.event}&day=${liveSession2.day}`;
  await trainerPage.goto(scanUrl2);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();

  // Old code rejected
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode1);
  const oldCodeRes = trainerPage.waitForResponse(r => r.url().endsWith('/api/qr') && r.request().postDataJSON()?.action === 'resolve');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  assert.equal((await (await oldCodeRes).json()).data?.error, 'card_unavailable', 'Replaced QR code must be rejected');
  await expect(trainerPage.getByText(/Card is not usable/i)).toBeVisible();

  // Retry reload scanner & scan replacement qrCode2 -> succeeds
  await trainerPage.getByRole('button', {name: 'Retry', exact: true}).click();
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode2);
  await submit(trainerPage, 'qr', 'capture', trainerPage.getByRole('button', {name: 'Read card code', exact: true}));
  await expect(trainerPage.getByText(/Fictional Delta.*Present.*Saved/i)).toBeVisible();

  // Revoke card -> qrCode2 rejected, previous attendance history preserved
  await changeCard('Revoke card');
  await trainerPage.goto(scanUrl2);
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill(qrCode2);
  const revokedRes = trainerPage.waitForResponse(r => r.url().endsWith('/api/qr') && r.request().postDataJSON()?.action === 'resolve');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  assert.equal((await (await revokedRes).json()).data?.error, 'card_unavailable', 'Revoked QR code must be rejected');
  await expect(trainerPage.getByText(/Card is not usable/i)).toBeVisible();

  // Invalid QR string rejected client-side
  await trainerPage.getByRole('button', {name: 'Retry', exact: true}).click();
  await trainerPage.getByRole('button', {name: 'Open scanner', exact: true}).click();
  await trainerPage.getByLabel('Card code fallback', {exact: false}).fill('invalid-qr-payload');
  await trainerPage.getByRole('button', {name: 'Read card code', exact: true}).click();
  await expect(trainerPage.getByText(/Card is not usable/i)).toBeVisible();

  // Attendance history preserved after card revocation
  await trainerPage.goto(`${base}/attendance/${liveSession1.event}`);
  await expect(trainerPage.getByText('Fictional Delta')).toBeVisible();
  await trainerCtx.close();

  // Unauthorized actor (Guardian) denied QR scanner context
  const gQrCtx = await actorContext('user_guardian');
  const gQrRes = await gQrCtx.request.post(fixture.origin + '/api/qr', {
    headers: {origin: fixture.origin},
    data: {academy, action: 'context'},
  });
  assert.equal(gQrRes.status(), 403, 'Guardian must be denied QR context');
  await gQrCtx.close();
  console.log('PASS P5 QR issue, Trainer attendance scan, duplicate prevention, replace, revoke & history preservation');

  // =========================================================================
  // P6 — ARCHIVING, RESTORATION, COMMITMENT PROTECTION & BILLING HANDOFF
  // =========================================================================
  // Commitment protection: Fictional Delta has upcoming liveSession1/2 -> archive must be refused
  await page.goto(freshUrl);
  await tab('Actions');
  await btn('Archive player').click();
  const blockedArchive = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(blockedArchive.commitments, true, 'Player with future roster commitment must not be archived');
  await expect(page.getByText(/Resolve this player’s current or upcoming roster commitments/i)).toBeVisible();

  // Register an eligible player with no commitments -> cancel -> archive -> verify archived list -> restore -> verify active list
  await page.goto(base + '/players');
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional Archiveable');
  await btn('Continue to duplicate review').click();
  const archPlayer = await submit(page, 'people', 'create', btn('Save registration'));
  const archUrl = base + '/players?player=' + archPlayer.player_id;

  await page.goto(archUrl);
  await tab('Actions');
  await btn('Archive player').click();
  await btn('Cancel').click();
  await expect(btn('Archive player')).toBeVisible();
  await btn('Archive player').click();
  const archResult = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(archResult.archived, true);
  await page.reload();
  await tab('Finance');
  await expect(page.getByText('Restore this player to open billing.', {exact: true})).toBeVisible();

  // Verify absent from active directory, present in Archived players
  await page.goto(base + '/players');
  await expect(page.getByRole('button', {name: 'Fictional Archiveable', exact: true})).toHaveCount(0);
  await btn('Archived players').click();
  await expect(page.getByRole('button', {name: 'Fictional Archiveable', exact: true})).toBeVisible();

  // Restore same player ID
  await page.getByRole('button', {name: 'Fictional Archiveable', exact: true}).click();
  await tab('Actions');
  await btn('Restore player').click();
  const restoreResult = await submit(page, 'people', 'setArchived', btn('Confirm'));
  assert.equal(restoreResult.archived, false);
  assert.equal(restoreResult.player_id, archPlayer.player_id);
  await page.reload();
  await expect(page.getByRole('button', {name: 'Fictional Archiveable', exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Fictional Archiveable', exact: true}).click();
  await tab('Actions');
  await expect(btn('Archive player')).toBeVisible();

  // Billing handoff from Alex Demo -> Finance tab -> Open player billing -> sidebar dialog opens
  await page.goto(alexUrl);
  await tab('Finance');
  await page.getByText('Open player billing', {exact: true}).click();
  await expect(page.getByRole('dialog', {name: 'Alex Demo'})).toBeVisible();
  console.log('PASS P6 commitment-protected archive, archive/restore directory parity & billing sidebar handoff');

  // =========================================================================
  // P7 — PARTICIPATION NAVIGATION, INTERRUPTED REGISTRATION & SESSION RECOVERY
  // =========================================================================
  await page.goto(alexUrl);
  await tab('Participation');
  await page.getByRole('link', {name: 'Open programs', exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/programs$`));
  await page.goto(alexUrl);
  await tab('Participation');
  await page.getByRole('link', {name: 'Open calendar', exact: true}).click();
  await expect(page).toHaveURL(new RegExp(`/en/workspace/${academy}/calendar$`));

  // Interrupted registration (lost response after DB commit) -> reconcile
  await page.goto(base + '/players');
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

  // Session expiration (401) -> protected view cleared -> recover cleanly
  fixture.state.sessionValid = false;
  await page.goto(base + '/players');
  await expect(page.getByRole('heading', {name: 'Sign-in required', exact: true})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toHaveCount(0);
  fixture.state.sessionValid = true;
  await btn('Try again').click();
  await expect(page.getByRole('button', {name: 'Alex Demo', exact: true})).toBeVisible();
  console.log('PASS P7 participation navigation, interrupted registration reconcile & session recovery');

  // =========================================================================
  // P8 — UI/UX: KEYBOARD, ARABIC RTL, DESKTOP & NARROW MOBILE (390px / 360px)
  // =========================================================================
  // Keyboard navigation on profile tabs
  await page.goto(freshUrl);
  const profileTab = page.getByRole('tab', {name: 'Profile', exact: true});
  await profileTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', {name: 'Participation', exact: true})).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', {name: 'Actions', exact: true})).toBeFocused();
  await page.keyboard.press('Home');
  await expect(profileTab).toBeFocused();

  // Arabic RTL desktop 1440px, mobile 390px & narrow mobile 360px
  const arFreshUrl = freshUrl.replace('/en/', '/ar/');
  for (const vp of [{width: 1440, height: 900}, {width: 390, height: 844}, {width: 360, height: 844}]) {
    await page.setViewportSize(vp);
    await page.goto(arFreshUrl);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await tab('المالية');
    await expect(page.getByText('فتح فواتير اللاعب', {exact: true})).toBeVisible();
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    assert.equal(noOverflow, true, `Arabic horizontal overflow at ${vp.width}px`);
  }

  // Mobile Back to players returns to directory
  await page.getByRole('button', {name: 'العودة للاعبين', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'اللاعبون', exact: true})).toBeVisible();
  assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
  console.log('PASS P8 keyboard tabs, Arabic RTL desktop/390px/360px & mobile return');

  await ownerContext.close();
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
}
