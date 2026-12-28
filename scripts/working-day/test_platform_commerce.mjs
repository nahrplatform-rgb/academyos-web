import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { ownerFixture } from './owner_fixture.mjs';
import {verifyPrepaidWorkspace} from '../platform-commerce/test_prepaid_workspace.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academyos-ex23-'));
const endpoint = '/api/platform-commerce';
let fixture, browser;
try {
  fixture = await ownerFixture(root, temp, { commerce: true, componentReview: true });
  assert.equal(await fixture.db({ action: 'commerce_enable_prepaid' }), true);
  browser = await chromium.launch();
  async function actor(subject) {
    const context = await browser.newContext();
    await context.addCookies([{ name: 'family-day-actor', value: subject, url: fixture.origin }]);
    return context.newPage();
  }
  const platform = await actor('user_platform');
  const ownerPrimary = await actor('user_owner');
  const ownerSecondary = await actor('user_other_owner');
  const prepaidJourneys = [];
  async function onboardingAction(page, action, trigger, expected = 200) {
    const [response] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/api/onboarding' &&
        response.request().postDataJSON()?.action === action),
      trigger(),
    ]);
    const result = await response.json();
    assert.equal(response.status(), expected, JSON.stringify({ action, result }));
    return result.data;
  }
  const clickOnboarding = (page, action, control) => onboardingAction(page, action, () => control.click());

  for (const [index, { locale, existing }] of [
    { locale: 'en', existing: false },
    { locale: 'ar', existing: false },
    { locale: 'en', existing: true },
    { locale: 'ar', existing: 'other' },
  ].entries()) {
    let academy = existing === 'other' ? fixture.data.commerceAcademies[1] : fixture.data.commerceAcademies[0];
    const setDay = day => fixture.db({ action: 'commerce_clock', day, academy });
    const ownerSubject = locale === 'ar' ? 'user_other_owner' : 'user_owner';
    const owner = locale === 'ar' ? ownerSecondary : ownerPrimary;
    const outsider = locale === 'ar' ? ownerPrimary : ownerSecondary;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const button = (page, en, ar) => page.getByRole('button', { name: t(en, ar), exact: true });
    const field = (page, en, ar) => page.getByLabel(t(en, ar), { exact: true });
    const combo = (page, en, ar) => page.getByRole('combobox', { name: t(en, ar), exact: true });
    async function destinationLink(page, href) {
      const destination = page.locator(`a[href$="${href}"]:visible`).and(page.locator('.po-nav-item, .po-dock-btn'));
      const more = page.locator('.po-mobile-dock button:visible');
      if (['#commercial-finance', '#commercial-demos-audit'].includes(href) && await more.isVisible()) {
        if (!(await destination.isVisible())) await more.click();
      }
      await expect(destination).toBeVisible();
      return destination;
    }
    async function openAcademies(page) {
      const area = page.locator('#commercial-academies');
      const back = page.getByRole('link', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true })
        .or(page.getByRole('button', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true }));
      const visible = async locator => locator.isVisible().catch(() => false);
      if (await visible(back)) await back.click();
      else if (await visible(area)) return;
      else await (await destinationLink(page, '#commercial-academies')).click();
      await expect(area).toBeVisible();
    }
    async function openDestination(page, href) {
      const back = page.getByRole('link', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true })
        .or(page.getByRole('button', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true }));
      const visible = async locator => locator.isVisible().catch(() => false);
      if (await visible(back)) await back.click();
      const link = await destinationLink(page, href);
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
    }
    const platformRoute = `${fixture.origin}/${locale}/platform/commerce#commercial-customers`;
    const waitAction = (page, action) => page.waitForResponse(response => new URL(response.url()).pathname === endpoint &&
      response.request().postDataJSON()?.action === action);
    async function click(page, action, control) {
      const [response] = await Promise.all([waitAction(page, action), control.click()]);
      const result = await response.json();
      assert.equal(response.status(), 200, JSON.stringify({ action, error: result.error }));
      return result.data;
    }
    async function verifyDemoPreview() {
      await platform.reload();
      await openDestination(platform, '#commercial-demos-audit');
      await field(platform, 'Prospect name', 'اسم المهتم').fill(`Synthetic prospect ${locale}`);
      await field(platform, 'Prospect email', 'بريد المهتم').fill(`prospect-${locale}@example.invalid`);
      const demo = await click(platform, 'create_demo', button(platform, 'Create synthetic demo', 'إنشاء عرض تجريبي افتراضي'));
      const card = platform.locator('article').filter({ hasText: `Synthetic prospect ${locale} (Demo)` });
      await expect(card).toContainText(t('Seeded data', 'البيانات المزروعة'));
      const open = card.getByRole('button', { name: t('Preview fictional demo', 'معاينة العرض التجريبي الافتراضي') });
      const viewport = platform.viewportSize();
      if (locale === 'ar') await platform.setViewportSize({width:390,height:844});
      const sample = await click(platform, 'demo_preview', open);
      assert.deepEqual([sample.players.length,sample.classes.length,sample.sessions.length,sample.attendance.length,
        sample.staff.length,sample.invoices.length], [20,3,6,40,3,5]);
      const preview = card.getByRole('region', { name: t('Fictional demo preview', 'معاينة العرض الافتراضي') });
      await preview.getByText(t('Players (20)', 'اللاعبون (20)'), { exact: true }).click();
      await expect(preview).toContainText(locale === 'ar' ? sample.players[0].ar : sample.players[0].en);
      await preview.getByText(t('Invoices (5)', 'الفواتير (5)'), { exact: true }).click();
      await expect(preview).toContainText((sample.invoices[0].amount / 100).toFixed(2));
      const readAs = (page, target) => page.request.post(fixture.origin+endpoint, {
        data:{action:'demo_preview',academy:target}, headers:{origin:fixture.origin},
      });
      assert.equal((await readAs(owner, demo.academyId)).status(),403);
      assert.equal((await readAs(platform, academy)).status(),403);
      await preview.getByRole('button',{name:t('Close preview','إغلاق المعاينة')}).click();
      await expect(open).toBeFocused();
      if (viewport) await platform.setViewportSize(viewport);
      await click(platform, 'set_demo_delivery', card.getByRole('button',{name:t('Mark synthetic delivery sent','تسجيل التسليم الافتراضي')}));
      await click(platform, 'hold_demo', card.getByRole('button',{name:t('Hold demo','إيقاف العرض')}));
      await expect(open).toHaveCount(0);
      assert.equal((await readAs(platform, demo.academyId)).status(),403);
      await click(platform, 'delete_demo', card.getByRole('button',{name:t('Delete demo','حذف العرض')}));
      assert.equal((await readAs(platform, demo.academyId)).status(),403);
    }
    const state = (page, en, ar) => expect(page.locator('main.journey-card')).toContainText(t(en, ar));
    await setDay('2026-11-01');
    if (!existing) {
      await platform.goto(`${fixture.origin}/${locale}/platform`);
      if (process.env.APEX_CAPTURE_DIR) {
        const original = platform.viewportSize();
        await platform.setViewportSize({width:1440,height:960});
        await expect(platform.locator('.admission-table tbody tr').first()).toBeVisible();
        await platform.evaluate(()=>document.fonts.ready.then(()=>true));
        await platform.screenshot({path:join(process.env.APEX_CAPTURE_DIR,`admission-${locale}.png`)});
        await platform.setViewportSize(original);
      }
      await button(platform, '+ Create synthetic academy', '+ إنشاء أكاديمية اختبار').click();
      await field(platform, 'Academy name', 'اسم الأكاديمية').fill(`Fictional commerce academy ${locale}`);
      await field(platform, 'Academy Owner email', 'البريد الإلكتروني لمالك الأكاديمية').fill(
        locale === 'ar' ? 'other@academy.example' : 'owner@academy.example');
      await button(platform, 'Review appointment →', 'مراجعة التعيين ←').click();
      const invite = await clickOnboarding(platform, 'create',
        button(platform, 'Confirm appointment', 'تأكيد التعيين'));
      academy = invite.academy_id;
      const admitted = platform.getByRole('row').filter({hasText: `Fictional commerce academy ${locale}`});
      await expect(admitted).toContainText(t('Awaiting acceptance', 'بانتظار القبول'));
      const token = createHmac('sha256', 'a'.repeat(64))
        .update(`invitation:v1:${invite.invitation_id}:${invite.generation}`).digest('hex');
      const wrongOwner = await actor(locale === 'ar' ? 'user_owner' : 'user_other_owner');
      await onboardingAction(wrongOwner, 'review', () =>
        wrongOwner.goto(`${fixture.origin}/${locale}/invitation#${invite.invitation_id}.${token}`), 403);
      await expect(wrongOwner.getByRole('alert').filter({ hasText: t('Access is unavailable for this account.', 'الصلاحية غير متاحة لهذا الحساب.') }))
        .toContainText(t('Access is unavailable for this account.', 'الصلاحية غير متاحة لهذا الحساب.'));
      await wrongOwner.context().close();
      await owner.goto(`${fixture.origin}/${locale}/invitation#${invite.invitation_id}.${token}`);
      await clickOnboarding(owner, 'accept', button(owner, 'Accept owner appointment', 'قبول تعيين المالك'));
      await clickOnboarding(owner, 'setup',
        owner.getByRole('link', { name: t('Enter setup workspace', 'دخول مساحة الإعداد'), exact: true }));
      await button(owner, 'Edit branch and timezone', 'تعديل الفرع والمنطقة الزمنية').click();
      await field(owner, 'Branch name', 'اسم الفرع').fill('Fictional commerce branch');
      await field(owner, 'Academy timezone (IANA)', 'المنطقة الزمنية للأكاديمية (IANA)').selectOption('Africa/Cairo');
      await clickOnboarding(owner, 'save', button(owner, 'Save branch', 'حفظ الفرع'));
      await button(owner, 'Edit sport', 'تعديل الرياضة').click();
      await field(owner, 'Sport label — English', 'اسم الرياضة — الإنجليزية').fill('Synthetic sport');
      await field(owner, 'Sport label — Arabic', 'اسم الرياضة — العربية').fill('رياضة اختبار');
      await clickOnboarding(owner, 'save', button(owner, 'Save sport', 'حفظ الرياضة'));
      await clickOnboarding(owner, 'save', button(owner, 'Complete initial setup', 'إكمال الإعداد الأولي'));
      await expect(owner.getByRole('heading', { name: t('Initial setup saved', 'حُفظ الإعداد الأولي'), exact: true })).toBeVisible();
    }
    const ownerRoute = `${fixture.origin}/${locale}/workspace/${academy}/platform-plan`;
    const commercialEntry = `${fixture.origin}/${locale}/workspace/${academy}/commercial`;
    await platform.goto(platformRoute);
    if (!index) {
      await openDestination(platform, '#commercial-catalog');
      await button(platform, '+ New plan draft', '+ مسودة خطة جديدة').click();
      await field(platform, 'Catalog key', 'مفتاح الكتالوج').fill('restricted_recovery');
      await field(platform, 'Offer name', 'اسم العرض').fill('Synthetic recovery plan');
      await field(platform, 'Monthly price', 'السعر الشهري').fill('1000');
      await field(platform, 'Effective date', 'تاريخ السريان').fill('2026-11-01');
      await field(platform, 'Program limit', 'حد البرامج').fill('2');
      await field(platform, 'Storage (GB)', 'التخزين (غيغابايت)').fill('5');
      await click(platform, 'catalog_save', button(platform, 'Save draft', 'حفظ المسودة'));
      const draft = platform.getByRole('row').filter({hasText: 'Synthetic recovery plan'});
      await draft.getByRole('button', {name: t('Publish', 'نشر'), exact: true}).click();
      await click(platform, 'catalog_publish', button(platform, 'Confirm publish', 'تأكيد النشر'));
      await openAcademies(platform);
    }
    await openAcademies(platform);
    const academyRow = platform.locator(`tr[data-academy-id="${academy}"]`);
    await expect(academyRow).toHaveCount(1);
    await button(academyRow, 'Billing', 'الفوترة').click();
    await expect(platform).toHaveURL(new RegExp(`academy=${academy}.*view=billing$`));
    await expect(combo(platform, 'Plan version', 'إصدار الخطة')).toBeVisible();
    const agreedVersion = index === 1 ? 2 : 3;
    const planPicker = combo(platform, 'Plan version', 'إصدار الخطة');
    const agreed = planPicker.locator('option').filter({hasText: new RegExp('^v' + agreedVersion + ' ·')});
    await expect(agreed).toHaveCount(1);
    await planPicker.selectOption(await agreed.getAttribute('value'));
    await field(platform, 'Trial start', 'بداية الفترة التجريبية').fill('2026-11-01');
    await click(platform, 'assign', button(platform, 'Assign plan', 'تعيين الخطة'));
    const platformPlan = platform.locator('.po-hero-card').filter({
      hasText: t('Assigned plan', 'الخطة المعيّنة'),
    });
    await expect(platformPlan).toBeVisible();
    await expect(platform.locator('main .po-status-pill').first()).toHaveText(t('Trial', 'تجريبية'));
    await expect(platformPlan).toContainText(t('Coverage dates', 'تواريخ التغطية'));
    await expect(platformPlan).toContainText('2026-11-15 → 2026-12-14');
    await expect(platformPlan).toContainText(t('Due', 'الاستحقاق'));
    await expect(platformPlan).toContainText(t('Grace ends', 'نهاية السماح'));
    await expect(platformPlan).toContainText(t('Review plan terms and coverage dates.', 'راجع شروط الخطة وتواريخ التغطية.'));
    await expect(platformPlan).not.toContainText('review_plan');
    await expect(platform.locator('#commercial-status')).toHaveCount(0);
    const nextStep = platform.locator('#commercial-next-step');
    if (await nextStep.count()) await expect(nextStep).toContainText(t('Next step', 'الخطوة التالية'));
    if (!existing && process.env.APEX_CAPTURE_DIR) {
      await expect(platform.locator('.apex-toast')).toHaveCount(0);
      await mkdir(process.env.APEX_CAPTURE_DIR, { recursive: true });
      const previousViewport = platform.viewportSize();
      const toggle = platform.locator('.theme-toggle:visible').first();
      const currentTheme = async () => platform.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
      const previousTheme = await currentTheme();
      await platform.setViewportSize({ width: 1440, height: 960 });
      if (await currentTheme() !== 'light') await toggle.click();
      await expect(platform.locator('body')).not.toHaveClass(/dark/);
      await platform.evaluate(() => document.fonts.ready.then(() => true));
      await platform.screenshot({ path: join(process.env.APEX_CAPTURE_DIR, `platform-active-plan-${locale}-1440-light.png`), animations: 'disabled' });
      await platform.setViewportSize({ width: 390, height: 844 });
      if (await currentTheme() !== 'dark') await toggle.click();
      await expect(platform.locator('body')).toHaveClass(/dark/);
      await platform.evaluate(() => document.fonts.ready.then(() => true));
      await platform.screenshot({ path: join(process.env.APEX_CAPTURE_DIR, `platform-active-plan-${locale}-390-dark.png`), animations: 'disabled' });
      await platform.setViewportSize(previousViewport);
      if (await currentTheme() !== previousTheme) await toggle.click();
      await expect.poll(currentTheme).toBe(previousTheme);
    }
    const quota = await fixture.db({ action: 'commerce_program_quota', academy, subject: ownerSubject,
      limit: agreedVersion === 2 ? 3 : 2 });
    assert.equal(quota.limitBlocked, true);
    assert.equal(quota.total, agreedVersion === 2 ? 3 : 2);
    await owner.goto(commercialEntry);
    assert.ok([ownerRoute, commercialEntry].includes(owner.url()));
    await state(owner, 'Status: Trial', 'الحالة: تجريبية');
    await expect(owner).toHaveURL(ownerRoute);
    await expect(owner.locator('.limit-notice')).toHaveText(t(`Program limit reached · ${quota.total} / ${quota.limit}`,`تم بلوغ حد البرامج · ${quota.total} / ${quota.limit}`));
    const commercialOperations = owner.locator('section').filter({
      has: owner.getByRole('heading', { name: t('Commercial operations', 'العمليات التجارية'), exact: true }),
    });
    await expect(commercialOperations).toContainText(t('Measurement unavailable', 'بيانات القياس غير متاحة'));
    await expect(commercialOperations).not.toContainText('0 MB /');
    await state(owner, `Agreed offer version: ${agreedVersion}`, `إصدار العرض المتفق عليه: ${agreedVersion}`);
    await state(owner, '2026-11-01 – 2026-11-14', '2026-11-01 – 2026-11-14');
    await setDay('2026-11-15');
    await click(platform, 'issue', button(platform, 'Issue invoice', 'إصدار الفاتورة'));
    await setDay('2026-11-21');
    await owner.reload();
    await state(owner, 'Status: Due', 'الحالة: مستحقة');
    await setDay('2026-11-22');
    await owner.reload();
    await state(owner, 'Status: Grace period', 'الحالة: فترة السماح');
    await setDay('2026-11-28');
    await owner.reload();
    await state(owner, 'Status: Grace period', 'الحالة: فترة السماح');
    await setDay('2026-11-29');
    await owner.reload();
    await state(owner, 'Status: Restricted', 'الحالة: مقيدة');
    const restricted = await fixture.db({ action: 'commerce_restriction_checks', academy, subject: ownerSubject });
    assert.equal(restricted.registrationBlocked, true);
    assert.equal(restricted.publicationBlocked, existing === true ? true : null);
    assert.equal(restricted.playersAfter, restricted.playersBefore);
    if (existing) assert.equal(restricted.existingAttendanceReadable, true);
    await outsider.goto(commercialEntry);
    assert.ok([ownerRoute, commercialEntry].includes(outsider.url()));
    await expect(outsider.locator('main.journey-card').getByRole('alert')).toContainText(t('Access is unavailable', 'الصلاحية غير متاحة'));
    await expect(outsider.getByText('1000.00', { exact: false })).toHaveCount(0);

    await field(owner, 'Bank reference', 'المرجع البنكي').fill('Fictional first claim');
    await click(owner, 'claim', button(owner, 'Submit claim', 'تقديم الطلب'));
    await state(owner, 'Your payment claim is awaiting review.', 'طلب الدفع قيد المراجعة.');
    await expect(button(owner, 'Submit claim', 'تقديم الطلب')).toHaveCount(0);
    await state(owner, 'Balance: 1000.00', 'المتبقي: 1000.00');

    async function review(decision, reason) {
      await platform.reload();
      await openAcademies(platform);
      const academies = platform.getByRole('combobox', {name:t('Open academy billing','فتح فواتير الأكاديمية'),exact:true});
      await expect(academies).toHaveCount(1);
      await academies.selectOption(academy);
      await button(platform, 'Open full billing details', 'فتح تفاصيل الفوترة كاملة').click();
      const paymentSection = button(platform, 'Invoices and payments', 'الفواتير والمدفوعات');
      await paymentSection.click();
      await expect(paymentSection).toHaveAttribute('aria-pressed', 'true');
      await expect(combo(platform, 'Claim to review', 'الطلب المراد مراجعته')).toBeVisible();
      await combo(platform, 'Claim to review', 'الطلب المراد مراجعته').selectOption({ index: 1 });
      await combo(platform, 'Decision', 'القرار').selectOption(decision);
      await field(platform, 'Review reason', 'سبب المراجعة').fill(reason);
      const decisionImpact = platform.locator('#academy-payment-claims [role="status"]');
      await expect(decisionImpact).toBeVisible();
      await expect(decisionImpact).toContainText(decision === 'accepted'
        ? t('Effect: records 1000.00 against invoice balance 1000.00 (remaining 0.00).',
          'الأثر: تسجيل 1000.00 مقابل رصيد الفاتورة 1000.00 (المتبقي 0.00).')
        : t('Effect: rejects this claim and leaves invoice balance unchanged at 1000.00.',
          'الأثر: رفض هذا الطلب وإبقاء رصيد الفاتورة دون تغيير عند 1000.00.'));
      if (process.env.APEX_CAPTURE_DIR && reason !== 'Scope isolation check' &&
          ((locale === 'en' && decision === 'rejected') || (locale === 'ar' && decision === 'accepted'))) {
        const desiredTheme = locale === 'ar' ? 'dark' : 'light';
        const previousViewport = platform.viewportSize();
        const body = platform.locator('body');
        const previousTheme = await body.evaluate(node => node.classList.contains('dark'));
        if (previousTheme !== (desiredTheme === 'dark')) await platform.locator('.theme-toggle:visible').first().click();
        await platform.setViewportSize(locale === 'ar' ? { width: 390, height: 844 } : { width: 1440, height: 960 });
        await platform.evaluate(() => document.fonts.ready.then(() => true));
        await decisionImpact.scrollIntoViewIfNeeded();
        await mkdir(process.env.APEX_CAPTURE_DIR, { recursive: true });
        await platform.screenshot({
          path: join(process.env.APEX_CAPTURE_DIR, `decision-preview-${locale}-${decision}.png`),
          animations: 'disabled',
        });
        await platform.setViewportSize(previousViewport);
        if (previousTheme !== (desiredTheme === 'dark')) await platform.locator('.theme-toggle:visible').first().click();
      }
      await field(platform, 'I reviewed this fictional claim', 'راجعت طلب الدفع الافتراضي').check();
    }
    if (!index) {
      await review('rejected', 'Scope isolation check');
      const selector = combo(platform, 'Switch academy', 'تغيير الأكاديمية');
      const otherAcademy = fixture.data.commerceAcademies[0];
      assert.notEqual(otherAcademy, academy);
      await selector.selectOption(otherAcademy);
      await expect(selector).toHaveValue(otherAcademy);
      await expect(selector).toBeFocused();
      await selector.selectOption(academy);
      await expect(field(platform, 'Review reason', 'سبب المراجعة')).toHaveValue('');
      await expect(field(platform, 'I reviewed this fictional claim', 'راجعت طلب الدفع الافتراضي')).not.toBeChecked();
      await expect(combo(platform, 'Decision', 'القرار')).toHaveValue('accepted');
      await expect(button(platform, 'Confirm review', 'تأكيد المراجعة')).toBeDisabled();
    }
    await review('rejected', 'Reference did not match');
    await click(platform, 'review', button(platform, 'Confirm review', 'تأكيد المراجعة'));
    await owner.reload();
    await state(owner, 'Status: Restricted', 'الحالة: مقيدة');
    await state(owner, 'Reference did not match', 'Reference did not match');
    await field(owner, 'Bank reference', 'المرجع البنكي').fill('Fictional corrected claim');
    let original, committed, sends = 0;
    const loseReply = async route => {
      const body = route.request().postDataJSON();
      if (body.action !== 'claim') return route.continue();
      sends++;
      original = body.operation;
      const upstream = await route.fetch({ maxRetries: 0 });
      assert.equal(upstream.status(), 200);
      committed = (await upstream.json()).data;
      await route.abort('failed');
    };
    await owner.route(`**${endpoint}`, loseReply);
    await button(owner, 'Submit claim', 'تقديم الطلب').click();
    await expect(owner.locator('main.journey-card').getByRole('alert')).toContainText(t('outcome is unknown', 'النتيجة غير معروفة'));
    await owner.reload();
    const [recovered] = await Promise.all([waitAction(owner, 'operation'), button(owner, 'Check original operation', 'تحقق من العملية الأصلية').click()]);
    assert.equal(recovered.request().postDataJSON().operation, original);
    assert.deepEqual((await recovered.json()).data, committed);
    assert.equal(sends, 1);
    await owner.unroute(`**${endpoint}`, loseReply);
    await state(owner, 'Your payment claim is awaiting review.', 'طلب الدفع قيد المراجعة.');
    await expect(button(owner, 'Submit claim', 'تقديم الطلب')).toHaveCount(0);
    await review('accepted', 'Verified full fictional bank payment');
    let settlementOriginal, settlementReply;
    await platform.route(`**${endpoint}`, async route => {
      const body = route.request().postDataJSON();
      if (body.action !== 'review') return route.continue();
      settlementOriginal = body.operation;
      const upstream = await route.fetch({ maxRetries: 0 });
      assert.equal(upstream.status(), 200);
      settlementReply = (await upstream.json()).data;
      await route.abort('failed');
    });
    await button(platform, 'Confirm review', 'تأكيد المراجعة').click();
    await expect(platform.locator('main.journey-card').getByRole('alert'))
      .toContainText(t('outcome is unknown', 'النتيجة غير معروفة'));
    await platform.reload();
    const [settlement] = await Promise.all([waitAction(platform, 'operation'),
      button(platform, 'Check original operation', 'تحقق من العملية الأصلية').click()]);
    assert.equal(settlement.request().postDataJSON().operation, settlementOriginal);
    assert.deepEqual((await settlement.json()).data, settlementReply);
    await platform.unroute(`**${endpoint}`);
    await owner.reload();
    await state(owner, 'Status: Active', 'الحالة: نشطة');
    const restoredRegistration = await fixture.db({ action: 'commerce_registration_probe', academy, subject: ownerSubject });
    assert.equal(restoredRegistration.allowed, true);
    assert.equal(restoredRegistration.total, restricted.playersBefore + 1);
    await state(owner, 'Balance: 0.00', 'المتبقي: 0.00');
    await expect(owner.getByText(t('Your payment claim is awaiting review.', 'طلب الدفع قيد المراجعة.'), { exact: false })).toHaveCount(0);
    assert.deepEqual(await fixture.db({ action: 'commerce_audit', academy }), { settlements: 1, approvals: 2 });
    if (index === 0) {
      await owner.reload();
      await expect(owner.getByRole('heading', { name: t('Commercial operations', 'العمليات التجارية'), exact: true })).toBeVisible();
      await combo(owner, 'Type', 'النوع').selectOption('bank_transfer');
      await field(owner, 'Label', 'الوصف').fill('Synthetic bank account');
      await click(owner, 'payment_method_add', button(owner, 'Save manual method', 'حفظ طريقة يدوية'));
      await combo(owner, 'Add-on', 'الإضافة').selectOption({ index: 2 });
      await field(owner, 'Quantity', 'الكمية').fill('2');
      await field(owner, 'Effective date', 'تاريخ السريان').fill('2026-12-15');
      await click(owner, 'addon_add', button(owner, 'Add capacity', 'إضافة سعة'));
      await platform.reload();
      const planSection = button(platform, 'Plan and subscription', 'الخطة والاشتراك');
      await planSection.click();
      await expect(planSection).toHaveAttribute('aria-pressed', 'true');
      await expect(platform.getByRole('heading', { name: t('Current plan', 'الخطة الحالية'), exact: true })).toBeVisible();
      await combo(platform, 'Switch academy', 'تغيير الأكاديمية').selectOption(academy);
      const usageSection = button(platform, 'Usage and limits', 'الاستخدام والحدود');
      await usageSection.click();
      await expect(usageSection).toHaveAttribute('aria-pressed', 'true');
      await field(platform, 'Measured storage bytes', 'بايتات التخزين المقاسة').fill('1250000');
      await field(platform, 'Measured on', 'تاريخ القياس').fill('2026-11-29');
      await click(platform, 'storage_usage_record', button(platform, 'Record usage snapshot', 'تسجيل لقطة الاستخدام'));
      await expect(platform.locator('main.journey-card')).toContainText(t('1 MB / 5000 MB', '1 MB / 5000 MB'));
      await platform.reload();
      await openDestination(platform, '#commercial-catalog');
      await click(platform, 'publish_plan', button(platform, 'Publish version 2', 'نشر الإصدار 2'));
      await platform.reload();
      await openAcademies(platform);
      await academies.selectOption(academy);
      await button(platform, 'Open full billing details', 'فتح تفاصيل الفوترة كاملة').click();
      await expect(field(platform, 'Benefit', 'الميزة')).toBeVisible();
      await platform.locator('section').filter({ hasText: 'Approved benefit' }).getByLabel('Effective date', { exact: true }).fill('2027-01-01');
      await click(platform, 'benefit_migration_apply', button(platform, 'Record approved benefit', 'تسجيل الميزة المعتمدة'));
      await owner.reload();
      await state(owner, 'Agreed offer version: 3', 'إصدار العرض المتفق عليه: 3');
      await state(owner, 'Balance: 0.00', 'المتبقي: 0.00');
      await state(owner, 'Paid: 1000.00', 'المدفوع: 1000.00');
    }
    if (index === 1) {
      await platform.reload();
      await openAcademies(platform);
      const planAcademies = platform.getByRole('combobox', {name:t('Open academy billing','فتح فواتير الأكاديمية'),exact:true});
      await expect(planAcademies).toHaveCount(1);
      await planAcademies.selectOption(academy);
      await button(platform, 'Open full billing details', 'فتح تفاصيل الفوترة كاملة').click();
      await expect(platform.getByRole('heading', { name: t('Plan changes', 'تغييرات الخطة'), exact: true })).toBeVisible();
      await combo(platform, 'New plan', 'الخطة الجديدة').selectOption({ index: 1 });
      await platform.locator('section').filter({ hasText: /Plan changes|تغييرات الخطة/ }).getByLabel(/Effective date|تاريخ السريان/).fill('2026-12-30');
      await click(platform, 'plan_change_propose', button(platform, 'Propose plan change', 'اقتراح تغيير الخطة'));
      await owner.reload();
      await state(owner, 'Status: Pending review', 'الحالة: بانتظار المراجعة');
      await click(owner, 'plan_change_accept', button(owner, 'Accept change', 'قبول التغيير'));
      await state(owner, 'Status: Accepted', 'الحالة: مقبولة');
      await state(owner, 'Agreed offer version: 2', 'إصدار العرض المتفق عليه: 2');
    }
    if (!existing) {
      await verifyDemoPreview();
      await owner.goto(`${fixture.origin}/${locale}/workspace/${academy}/programs`);
      await button(owner, 'New program', 'برنامج جديد').click();
      await owner.locator('#program-name').fill('Fictional program over quota');
      await owner.locator('#program-from').fill('2026-11-29');
      await owner.locator('#program-to').fill('2026-11-29');
      await field(owner, 'Sunday', 'الأحد').check();
      await owner.locator('#program-start-0').fill('17:00');
      await owner.locator('#program-end-0').fill('18:00');
      await button(owner, 'Preview every date', 'معاينة جميع التواريخ').click();
      await button(owner, 'Continue to confirmation', 'المتابعة إلى التأكيد').click();
      await field(owner, 'I reviewed the weekly summary, exceptions and branch timezone.',
        'راجعت الملخص الأسبوعي والاستثناءات والمنطقة الزمنية للفرع.').check();
      const [refusal] = await Promise.all([owner.waitForResponse(response =>
        new URL(response.url()).pathname === '/api/programs' && response.request().postDataJSON()?.action === 'create'),
      button(owner, 'Save draft program', 'حفظ مسودة البرنامج').click()]);
      assert.equal(refusal.status(), 409);
      assert.equal((await refusal.json()).error, 'program_limit');
      await expect(owner.locator('.journey-error[role="alert"]')).toContainText(t(
        'This academy has reached its program limit. Check Academy plan.',
        'بلغت الأكاديمية حد البرامج. راجع خطة الأكاديمية.'));
      await owner.goto(ownerRoute);
      await state(owner, `Training programs: ${quota.total} / ${quota.limit}`,
        `برامج التدريب: ${quota.total} / ${quota.limit}`);
    }
    await setDay('2026-12-15');
    await owner.reload();
    await state(owner, 'Status: Restricted', 'الحالة: مقيدة');
    if (!existing) prepaidJourneys.push({academy,locale,owner,outsider,expectedPlanVersion:agreedVersion});
    if (existing === 'other') prepaidJourneys.push({academy,locale,owner,outsider,dueCycleOnly:true,expectedPlanVersion:agreedVersion});
    console.log(`PASS ${locale} ${existing ? 'existing academy and Attendance' : 'admission and setup'} through billing and settlement`);
  }
  await verifyPrepaidWorkspace(fixture, platform, prepaidJourneys);

} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, { recursive: true, force: true });
}
