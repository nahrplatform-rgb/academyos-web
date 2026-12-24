import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { ownerFixture } from '../working-day/owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const evidence = resolve(process.env.APEX_S10_MOTION_EVIDENCE ?? join(root, 'docs/07-handoff/evidence/apex-phase11-s10-demos-audit-2026-12-22/run-02/motion'));
await mkdir(evidence, { recursive: true });
const temp = await mkdtemp(join(tmpdir(), 'academyos-apex-s10-'));
let fixture, browser, context;
try {
  fixture = await ownerFixture(root, temp, { commerce: true });
  assert.equal(await fixture.db({ action: 'commerce_enable_prepaid' }), true);
  const attention = await fixture.db({ action: 'commerce_seed_attention' });
  const coverage = await fixture.db({ action: 'commerce_seed_covered' });
  assert.equal(await fixture.db({ action: 'commerce_seed_audit', academy: coverage.academy, otherAcademy: attention.academy }), true);
  browser = await chromium.launch();
  context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: 'no-preference',
    recordVideo: { dir: evidence },
  });
  await context.addCookies([{ name: 'family-day-actor', value: 'user_platform', url: fixture.origin }]);
  const page = await context.newPage();
  const video = page.video();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const api = `${fixture.origin}/api/platform-commerce`;
  const waitAction = action => page.waitForResponse(response => {
    const request = response.request();
    return request.url() === api && request.method() === 'POST' && request.postDataJSON()?.action === action;
  });
  const clickAction = async (action, control) => {
    const responsePromise = waitAction(action);
    await control.click();
    const response = await responsePromise;
    assert.equal(response.status(), 200, `${action} returned successfully`);
    await expect(page.getByRole('status')).toHaveCount(1,
      `${action} replaces the prior Platform Commerce success notice instead of stacking a duplicate`);
    return (await response.json()).data;
  };

  await page.goto(`${fixture.origin}/en/platform/commerce#commercial-demos-audit`);
  await expect(page.locator('#commercial-demos-audit')).toBeVisible();
  await page.waitForTimeout(350);
  assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false,
    'the rendered workflow uses normal motion preference');
  const demosLink = page.locator('.workspace-nav-body .workspace-navigation a[href$="#commercial-demos-audit"]');
  await expect(demosLink).toHaveAttribute('aria-current', 'page');

  const prospect = 'Synthetic motion walkthrough';
  await page.getByRole('textbox', { name: 'Prospect name' }).fill(prospect);
  await page.getByRole('textbox', { name: 'Prospect email' }).fill('motion@example.invalid');
  await clickAction('create_demo', page.getByRole('button', { name: 'Create synthetic demo', exact: true }));
  const card = page.locator('#commercial-demos-audit article').filter({ hasText: prospect });
  await expect(card).toContainText('active');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(evidence, 's10-demo-created-en-1440.png') });

  const previewButton = card.getByRole('button', { name: 'Preview fictional demo', exact: true });
  await clickAction('demo_preview', previewButton);
  const preview = card.getByRole('region', { name: 'Fictional demo preview' });
  await expect(preview).toContainText('Players (20)');
  await expect(preview).toContainText('Classes and sessions (3 / 6)');
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(evidence, 's10-demo-preview-en-1440.png') });
  await page.getByRole('button', { name: 'Close preview', exact: true }).click();
  await expect(previewButton).toBeFocused();
  await page.waitForTimeout(350);

  await clickAction('hold_demo', card.getByRole('button', { name: 'Hold demo', exact: true }));
  await expect(card).toContainText('held');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(evidence, 's10-demo-held-en-1440.png') });
  await clickAction('reactivate_demo', card.getByRole('button', { name: 'Reactivate demo', exact: true }));
  await expect(card).toContainText('active');
  await page.waitForTimeout(350);
  await clickAction('hold_demo', card.getByRole('button', { name: 'Hold demo', exact: true }));
  await clickAction('delete_demo', card.getByRole('button', { name: 'Delete demo', exact: true }));
  await expect(card).toContainText('deleted');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(evidence, 's10-demo-deleted-en-1440.png') });

  // The synthetic delivery outcome is recorded separately from demo lifecycle.
  // This only updates the disposable fixture; it does not send an email.
  const delivery = await clickAction('set_demo_delivery', card.getByRole('button', { name: 'Mark synthetic delivery sent', exact: true }));
  assert.equal(delivery.status, 'sent');
  await expect(card).toContainText('deleted');
  await expect(card).toContainText('Delivery: sent');
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(evidence, 's10-demo-deleted-delivery-recorded-en-1440.png') });

  const audit = page.locator('#commercial-audit');
  await expect(audit).not.toHaveAttribute('open', '');
  await audit.locator(':scope > summary').click();
  await expect(audit).toHaveAttribute('open', '');
  await expect(audit).toContainText('Commercial events');
  await expect(audit).toContainText('Demo placed on hold');
  await expect(audit).toContainText('Demo reactivated');
  await expect(audit).toContainText('Demo deleted');
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(evidence, 's10-audit-open-en-1440.png') });
  await page.locator('.workspace-nav-body .workspace-navigation a[href$="#commercial-academies"]').click();
  await expect(page).toHaveURL(/#commercial-academies$/);
  await page.waitForTimeout(350);
  await page.goBack();
  await expect(page).toHaveURL(/#commercial-demos-audit$/);
  await expect(page.locator('#commercial-demos-audit')).toBeVisible();
  await page.waitForTimeout(400);
  assert.deepEqual(pageErrors, [], 'the motion run completed without browser exceptions');

  await context.close();
  context = null;
  const videoPath = join(evidence, 's10-demo-audit-en-desktop-normal-motion.webm');
  await video.saveAs(videoPath);

  // Repeat the real synthetic lifecycle in Arabic RTL at the phone viewport.
  // This records motion-enabled interactions rather than a settled screenshot.
  context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'no-preference',
    recordVideo: { dir: evidence },
  });
  await context.addCookies([{ name: 'family-day-actor', value: 'user_platform', url: fixture.origin }]);
  const arabicPage = await context.newPage();
  const arabicVideo = arabicPage.video();
  const arabicErrors = [];
  arabicPage.on('pageerror', error => arabicErrors.push(error.message));
  const ar = (en, arText) => arText;
  await arabicPage.goto(`${fixture.origin}/ar/platform/commerce#commercial-demos-audit`);
  await expect(arabicPage.locator('#commercial-demos-audit')).toBeVisible();
  assert.equal(await arabicPage.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false,
    'the Arabic phone workflow uses normal motion preference');
  await arabicPage.getByRole('textbox', { name: ar('Prospect name', 'اسم المهتم') }).fill('عرض تجريبي للحركة');
  await arabicPage.getByRole('textbox', { name: ar('Prospect email', 'بريد المهتم') }).fill('arabic-motion@example.invalid');
  const clickArabicAction = async (action, control) => {
    const responsePromise = arabicPage.waitForResponse(response => {
      const request = response.request();
      return request.url() === api && request.method() === 'POST' && request.postDataJSON()?.action === action;
    });
    await control.click();
    const response = await responsePromise;
    assert.equal(response.status(), 200, `Arabic ${action} returned successfully`);
    return (await response.json()).data;
  };
  await clickArabicAction('create_demo', arabicPage.getByRole('button', { name: ar('Create synthetic demo', 'إنشاء عرض تجريبي افتراضي'), exact: true }));
  const arabicCard = arabicPage.locator('#commercial-demos-audit article').filter({ hasText: 'عرض تجريبي للحركة' });
  await expect(arabicCard).toBeVisible();
  await arabicPage.screenshot({ path: join(evidence, 's10-demo-created-ar-390.png') });
  const arabicPreviewButton = arabicCard.getByRole('button', { name: ar('Preview fictional demo', 'معاينة العرض التجريبي الافتراضي'), exact: true });
  await clickArabicAction('demo_preview', arabicPreviewButton);
  const arabicPreview = arabicCard.getByRole('region', { name: ar('Fictional demo preview', 'معاينة العرض الافتراضي') });
  await expect(arabicPreview).toContainText('اللاعبون (20)');
  await arabicPage.getByRole('button', { name: ar('Close preview', 'إغلاق المعاينة'), exact: true }).click();
  await expect(arabicPreviewButton).toBeFocused();
  await clickArabicAction('hold_demo', arabicCard.getByRole('button', { name: ar('Hold demo', 'إيقاف العرض'), exact: true }));
  await clickArabicAction('reactivate_demo', arabicCard.getByRole('button', { name: ar('Reactivate demo', 'إعادة تفعيل العرض'), exact: true }));
  await clickArabicAction('hold_demo', arabicCard.getByRole('button', { name: ar('Hold demo', 'إيقاف العرض'), exact: true }));
  await clickArabicAction('delete_demo', arabicCard.getByRole('button', { name: ar('Delete demo', 'حذف العرض'), exact: true }));
  const arabicDelivery = await clickArabicAction('set_demo_delivery', arabicCard.getByRole('button', { name: ar('Mark synthetic delivery sent', 'تسجيل التسليم الافتراضي'), exact: true }));
  assert.equal(arabicDelivery.status, 'sent');
  const arabicAudit = arabicPage.locator('#commercial-audit');
  await arabicAudit.locator(':scope > summary').click();
  await expect(arabicAudit).toContainText('أُوقف العرض التجريبي');
  await expect(arabicAudit).toContainText('أُعيد تفعيل العرض التجريبي');
  await expect(arabicAudit).toContainText('حُذف العرض التجريبي');
  await arabicPage.screenshot({ path: join(evidence, 's10-audit-open-ar-390.png') });
  await arabicPage.getByRole('button', { name: ar('Menu', 'القائمة') }).click();
  await arabicPage.locator('.workspace-drawer .workspace-navigation a[href$="#commercial-academies"]').click();
  await expect(arabicPage).toHaveURL(/#commercial-academies$/);
  await arabicPage.goBack();
  await expect(arabicPage).toHaveURL(/#commercial-demos-audit$/);
  await expect(arabicPage.locator('#commercial-demos-audit')).toBeVisible();
  assert.deepEqual(arabicErrors, [], 'the Arabic RTL phone motion run completed without browser exceptions');
  await context.close();
  context = null;
  const arabicVideoPath = join(evidence, 's10-demo-audit-ar-phone-normal-motion.webm');
  await arabicVideo.saveAs(arabicVideoPath);
  console.log(JSON.stringify({
    result: 'passed',
    viewports: ['1440x960', '390x844'],
    locales: ['en', 'ar'],
    motion: 'prefers-reduced-motion:no-preference',
    tasks: ['open destination', 'create synthetic demo', 'preview', 'hold', 'reactivate', 'delete', 'record synthetic delivery outcome without external email', 'open commercial audit', 'navigate away and return with browser Back'],
    externalDelivery: false,
    browserErrors: pageErrors.length,
    arabicBrowserErrors: arabicErrors.length,
    videos: [videoPath, arabicVideoPath],
  }));
} finally {
  await context?.close();
  await browser?.close();
  await fixture?.close();
  await rm(temp, { recursive: true, force: true });
}
