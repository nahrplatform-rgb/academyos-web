import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const temp = await mkdtemp(join(tmpdir(), 'academy-trainer-pay-route-'));
let fixture, browser;
try {
  fixture = await ownerFixture(resolve(import.meta.dirname, '../..'), temp, {compensation: true});
  browser = await chromium.launch();
  for (const [index, locale] of ['en', 'ar'].entries()) {
    const {academy, trainer} = fixture.data.compensationDays[index];
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const owner = await browser.newContext();
    await owner.addCookies([{name: 'family-day-actor', value: 'user_owner', url: fixture.origin}]);
    const page = await owner.newPage();
    const path = fixture.origin + '/' + locale + '/workspace/' + academy + '/trainer-compensation?month=2026-11';
    await page.goto(path);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', {name: t('Trainer Pay', 'مستحقات المدربين'), level: 1})).toBeVisible();
    const staff = main.locator('.ao-head-actions select');
    await expect(staff.locator('option[value="' + trainer + '"]')).toHaveCount(1);
    await staff.selectOption(trainer);
    await main.getByRole('button', {name: t('Set pay terms', 'تعيين شروط الأجر'), exact: true}).first().click();
    await page.getByLabel(t('Session rate', 'أجر الحصة')).fill('100');
    await page.getByLabel(t('Start date', 'تاريخ البدء'), {exact: true}).fill('2026-11-01');
    const response = page.waitForResponse(reply =>
      new URL(reply.url()).pathname === '/api/trainer-compensation' &&
      reply.request().postDataJSON().action === 'terms');
    await page.getByRole('button', {name: t('Save pay terms', 'حفظ شروط الأجر'), exact: true}).click();
    assert.equal((await response).status(), 200);
    await expect(main.getByText('100.00', {exact: true}).first()).toBeVisible();
    await page.getByRole('button', {name: t('Session coverage', 'تغطية الحصص'), exact: true}).click();
    await expect(page).toHaveURL(/[?&]section=coverage(?:&|$)/);
    await page.getByRole('button', {name: t('Payroll run', 'مسير المستحقات'), exact: true}).click();
    await expect(page).toHaveURL(/[?&]section=run(?:&|$)/);
    await owner.close();
    console.log('PASS', locale, 'Trainer Pay owner route, signed terms write, session coverage and payroll navigation');
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
}
