import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';
import {randomUUID} from 'node:crypto';

const temp = await mkdtemp(join(tmpdir(), 'academy-admission-runtime-'));
let fixture, browser;
try {
  fixture = await ownerFixture(resolve(import.meta.dirname, '../..'), temp, {commerce: true});
  browser = await chromium.launch();
  const endpoint = fixture.origin + '/api/onboarding';
  const admission = fixture.origin + '/en/platform';

  const owner = await browser.newContext();
  await owner.addCookies([{name: 'family-day-actor', value: 'user_platform', url: fixture.origin}]);
  const page = await owner.newPage();
  await page.goto(admission);

  async function review(name, email) {
    await page.getByRole('button', {name: '+ Create synthetic academy'}).click();
    const form = page.locator('#po-admission-form');
    await form.locator('input[type=email]').fill(email);
    await form.locator('input:not([type=email])').fill(name);
    await page.getByRole('button', {name: 'Review appointment →'}).click();
  }

  const confirm = page.getByRole('button', {name: 'Confirm appointment'});
  await review('Synthetic R3 appointment', 'first@example.invalid');
  const first = page.waitForResponse(response =>
    response.url() === endpoint && response.request().postDataJSON().action === 'create');
  await confirm.click();
  assert.equal((await first).status(), 200);
  await expect(page.getByText('Synthetic R3 appointment', {exact: true})).toHaveCount(1);
  console.log('PASS synthetic admission through real create route and signed database');

  let original;
  await page.route(endpoint, async route => {
    const command = route.request().postDataJSON();
    if (command.action === 'create') {
      original = command;
      const committed = await route.fetch({maxRedirects: 0});
      assert.equal(committed.status(), 200);
      await route.abort();
      return;
    }
    await route.continue();
  });
  await review('Synthetic R3 recovery', 'second@example.invalid');
  await confirm.click();
  await expect(page.getByText('Outcome uncertain', {exact: false})).toBeVisible();
  assert.ok(original?.op);
  await page.reload();
  const recovery = page.getByRole('button', {name: 'Check original operation'});
  await expect(recovery).toBeVisible();
  await expect(page.getByText(original.op, {exact: true})).toBeVisible();
  const receipt = page.waitForResponse(response =>
    response.url() === endpoint && response.request().postDataJSON().action === 'operation');
  await recovery.click();
  const recovered = await receipt;
  assert.equal(recovered.request().postDataJSON().op, original.op);
  assert.equal(recovered.status(), 200);
  assert.equal((await recovered.json()).data.found, true);
  await expect(recovery).toBeHidden();
  await expect(page.getByText('Synthetic R3 recovery', {exact: true})).toHaveCount(1);
  assert.equal(fixture.state.rpcs.filter(name => name === 'm1_create_v1').length, 2);
  console.log('PASS committed create recovered after lost response and reload without a duplicate');

  const denied = await browser.newContext();
  await denied.addCookies([{name: 'family-day-actor', value: 'user_owner', url: fixture.origin}]);
  const deniedPage = await denied.newPage();
  await deniedPage.goto(admission);
  await expect(deniedPage.getByText('Platform Owner permission is required.')).toBeVisible();
  await expect(deniedPage.getByRole('button', {name: '+ Create synthetic academy'})).toBeDisabled();
  const deniedResponse = await denied.request.post(endpoint, {
    headers: {origin: fixture.origin},
    data: {action: 'create', op: randomUUID(), invitation: randomUUID(),
      name: 'Synthetic denied admission', email: 'denied@example.invalid'},
  });
  assert.equal(deniedResponse.status(), 403);
  assert.equal((await deniedResponse.json()).error, 'denied');
  await page.reload();
  await expect(page.getByText('Synthetic R3 recovery', {exact: true})).toBeVisible();
  await expect(page.getByText('Synthetic denied admission', {exact: true})).toHaveCount(0);
  console.log('PASS Academy Owner denied admission list and create at the signed database boundary');
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
}
