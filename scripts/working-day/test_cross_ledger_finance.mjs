// Phase 11 / 11.7: connect one synthetic Academy Owner, athlete, session and family
// through C1-C5 using a disposable PostgreSQL database and isolated Next fixture.
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import sharp from 'sharp';
import { ownerFixture } from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academyos-cross-ledger-'));
const previousGuardianRecipients = process.env.GUARDIAN_STAGING_RECIPIENTS;
process.env.GUARDIAN_STAGING_RECIPIENTS = 'guardian@example.invalid';
let fixture, browser;
try {
  fixture = await ownerFixture(root, temp, {
    reviews: true, familyDay: true, billing: true, compensation: true, commerce: true,
  });
  assert.equal(await fixture.db({ action: 'commerce_enable_prepaid' }), true);
  browser = await chromium.launch();

  const sampleProof = await sharp({
    create: { width: 520, height: 230, channels: 3, background: '#e1ece6' },
  }).composite([{ input: Buffer.from('<svg width="520" height="230" xmlns="http://www.w3.org/2000/svg"><text x="24" y="64" font-size="26">Fictional cross-ledger proof</text><text x="24" y="120" font-size="18">AcademyOS test only</text></svg>') }]).png().toBuffer();

  // Start the connected chain with a real synthetic admission and Owner setup.
  const admissionPlatformContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await admissionPlatformContext.addCookies([{ name: 'family-day-actor', value: 'user_platform', url: fixture.origin }]);
  const admissionPlatform = await admissionPlatformContext.newPage();
  const admissionOwnerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await admissionOwnerContext.addCookies([{ name: 'family-day-actor', value: 'user_owner', url: fixture.origin }]);
  const admissionOwner = await admissionOwnerContext.newPage();
  const onboardingAction = async (page, action, trigger) => {
    const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/api/onboarding'
      && response.request().postDataJSON()?.action === action);
    await trigger();
    const response = await responsePromise;
    const result = await response.json();
    assert.equal(response.status(), 200, JSON.stringify({ action, result }));
    return result.data;
  };
  const admissionButton = (page, name) => page.getByRole('button', { name, exact: true });
  const admissionField = (page, name) => page.getByLabel(name, { exact: true });
  await admissionPlatform.goto(`${fixture.origin}/en/platform`);
  await admissionButton(admissionPlatform, '+ Create synthetic academy').click();
  await admissionField(admissionPlatform, 'Academy name').fill('Fictional shared Apex academy');
  await admissionField(admissionPlatform, 'Academy Owner email').fill('owner@academy.example');
  await admissionButton(admissionPlatform, 'Review appointment →').click();
  const invitation = await onboardingAction(admissionPlatform, 'create', () =>
    admissionButton(admissionPlatform, 'Confirm appointment').click());
  const sharedAcademy = invitation.academy_id;
  assert.ok(sharedAcademy);
  const inviteToken = createHmac('sha256', 'a'.repeat(64))
    .update(`invitation:v1:${invitation.invitation_id}:${invitation.generation}`).digest('hex');
  await admissionOwner.goto(`${fixture.origin}/en/invitation#${invitation.invitation_id}.${inviteToken}`);
  await onboardingAction(admissionOwner, 'accept', () => admissionButton(admissionOwner, 'Accept owner appointment').click());
  await onboardingAction(admissionOwner, 'setup', () =>
    admissionOwner.getByRole('link', { name: 'Enter setup workspace', exact: true }).click());
  await admissionButton(admissionOwner, 'Edit branch and timezone').click();
  await admissionField(admissionOwner, 'Branch name').fill('Fictional shared branch');
  await admissionField(admissionOwner, 'Academy timezone (IANA)').selectOption('Africa/Cairo');
  await onboardingAction(admissionOwner, 'save', () => admissionButton(admissionOwner, 'Save branch').click());
  await admissionButton(admissionOwner, 'Edit sport').click();
  await admissionField(admissionOwner, 'Sport label — English').fill('Synthetic sport');
  await admissionField(admissionOwner, 'Sport label — Arabic').fill('رياضة اختبار');
  await onboardingAction(admissionOwner, 'save', () => admissionButton(admissionOwner, 'Save sport').click());
  await onboardingAction(admissionOwner, 'save', () => admissionButton(admissionOwner, 'Complete initial setup').click());
  await expect(admissionOwner.getByRole('heading', { name: 'Initial setup saved', exact: true })).toBeVisible();
  if (process.env.APEX_CROSS_LEDGER_EVIDENCE) {
    await mkdir(process.env.APEX_CROSS_LEDGER_EVIDENCE, { recursive: true });
    await admissionOwner.screenshot({
      path: join(process.env.APEX_CROSS_LEDGER_EVIDENCE, 'shared-c1-owner-setup-en-1440.png'),
      animations: 'disabled',
    });
  }

  const peopleContextResponse = await admissionOwner.request.post(`${fixture.origin}/api/people`, {
    headers: { origin: fixture.origin }, data: { action: 'list', academy: sharedAcademy, query: '' },
  });
  assert.equal(peopleContextResponse.status(), 200);
  const peopleContext = (await peopleContextResponse.json()).data;
  const sharedPlayerName = 'Fictional shared Apex player';
  const candidateResponse = await admissionOwner.request.post(`${fixture.origin}/api/people`, {
    headers: { origin: fixture.origin }, data: { action: 'candidates', academy: sharedAcademy, name: sharedPlayerName },
  });
  assert.equal(candidateResponse.status(), 200);
  const candidate = (await candidateResponse.json()).data;
  const playerResponse = await admissionOwner.request.post(`${fixture.origin}/api/people`, {
    headers: { origin: fixture.origin },
    data: { action: 'create', academy: sharedAcademy, branch: peopleContext.branch_id, op: randomUUID(),
      name: sharedPlayerName, contact: '', revision: candidate.revision, different: true },
  });
  assert.equal(playerResponse.status(), 200);
  const sharedChild = (await playerResponse.json()).data.player_id;
  const sharedScopeSeed = await fixture.db({ action: 'apex_shared_event', academy: sharedAcademy, child: sharedChild });
  const guardianInvitation = randomUUID();
  const guardianAppointment = await admissionOwner.request.post(`${fixture.origin}/api/guardians`, {
    headers: { origin: fixture.origin }, data: { academy: sharedAcademy, action: 'appoint', player: sharedChild,
      invitation: guardianInvitation, op: randomUUID(), email: 'guardian@example.invalid', confirmed: true },
  });
  assert.equal(guardianAppointment.status(), 200);
  const guardianToken = createHmac('sha256', 'a'.repeat(64))
    .update(`guardian-invitation:v1:${guardianInvitation}:1`).digest('hex');
  const sharedGuardianContext = await browser.newContext();
  await sharedGuardianContext.addCookies([{ name: 'family-day-actor', value: 'user_guardian', url: fixture.origin }]);
  const sharedGuardian = await sharedGuardianContext.newPage();
  const guardianExchange = await sharedGuardian.request.post(`${fixture.origin}/api/guardians`, {
    headers: { origin: fixture.origin }, data: { action: 'exchange', invitation: guardianInvitation, token: guardianToken },
  });
  assert.equal(guardianExchange.status(), 200);
  const guardianAcceptance = await sharedGuardian.request.post(`${fixture.origin}/api/guardians`, {
    headers: { origin: fixture.origin }, data: { action: 'accept', op: randomUUID() },
  });
  assert.equal(guardianAcceptance.status(), 200);
  const sharedLink = (await guardianAcceptance.json()).data.link_id;
  assert.ok(sharedLink);
  assert.equal((await sharedGuardian.request.post(`${fixture.origin}/api/guardian-training`, {
    headers: { origin: fixture.origin }, data: { academy: sharedAcademy, action: 'detail', link: sharedLink, event: sharedScopeSeed.event },
  })).status(), 403, 'C2 Guardian training access remains denied until the separate synthetic fixture opt-in');
  assert.equal(await fixture.db({ action: 'family_link_access', link: sharedLink }), true);
  await sharedGuardianContext.close();
  await admissionPlatformContext.close();
  await admissionOwnerContext.close();
  const sharedScope = { ...sharedScopeSeed, link: sharedLink };

  for (const [index, locale] of ['en', 'ar'].entries()) {
    const scope = index === 0 ? sharedScope : fixture.data.familyDays[index];
    const { academy, branch, child, link, staff, event, day } = scope;
    const month = day.slice(0, 7);
    const workspace = `${fixture.origin}/${locale}/workspace/${academy}`;
    const width = locale === 'ar' ? 390 : 1440;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const theme = process.env.APEX_CROSS_LEDGER_THEME ?? 'light';
    assert.ok(['light', 'dark'].includes(theme), `unsupported cross-ledger theme: ${theme}`);
    const toastPace = process.env.APEX_CROSS_LEDGER_TOAST_PACE ?? 'rapid';
    assert.ok(['rapid', 'ordinary'].includes(toastPace), `unsupported billing toast pace: ${toastPace}`);

    async function actor(subject) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, acceptDownloads: true });
      await context.addCookies([{ name: 'family-day-actor', value: subject, url: fixture.origin }]);
      return context.newPage();
    }
    const platform = await actor('user_platform');
    const owner = await actor('user_owner');
    const payer = await actor('user_guardian');
    const trainer = await actor('user_trainer');
    const errors = [];
    for (const page of [platform, owner, payer, trainer]) page.on('pageerror', error => errors.push(error.message));

    const button = (page, en, ar) => page.getByRole('button', { name: t(en, ar), exact: true });
    const field = (page, en, ar) => page.getByLabel(t(en, ar), { exact: true });
    const combo = (page, en, ar) => page.getByRole('combobox', { name: t(en, ar), exact: true });
    async function setTheme(page) {
      await expect.poll(() => page.locator('html').getAttribute('data-theme')).toMatch(/^(light|dark)$/);
      if (await page.locator('html').getAttribute('data-theme') !== theme) {
        const explicitThemeAction = button(page,
          theme === 'dark' ? 'Dark mode' : 'Light mode',
          theme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح');
        if (await explicitThemeAction.count()) {
          await explicitThemeAction.click();
        } else {
          await button(page, 'Toggle theme', 'تبديل المظهر').first().click();
        }
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const renderedTheme = await page.evaluate(() => ({
        darkClass: document.body.classList.contains('dark'),
        background: getComputedStyle(document.body).getPropertyValue('--bg').trim(),
      }));
      assert.equal(renderedTheme.darkClass, theme === 'dark', `${locale} body class matches ${theme} theme`);
      assert.equal(renderedTheme.background, theme === 'dark' ? '#141720' : '#e7e9ee',
        `${locale} computed theme colors match ${theme} theme`);
    }
    const post = async (page, path, payload, status = 200) => {
      const bodyData = ['publish_plan', 'platform_overview', 'platform_catalog', 'demo_context'].includes(payload.action) ||
        (payload.action === 'context' && payload.view === 'platform' && payload.academy === undefined)
        ? payload : { academy, ...payload };
      const response = await page.request.post(`${fixture.origin}${path}`, {
        headers: { origin: fixture.origin }, data: bodyData,
      });
      const body = await response.json();
      assert.equal(response.status(), status, JSON.stringify({ path, action: payload.action, body }));
      return body.data;
    };
    const command = async (page, path, action, trigger, status = 200) => {
      const pending = page.waitForResponse(response => new URL(response.url()).pathname === path &&
        response.request().postDataJSON()?.action === action);
      await trigger();
      const response = await pending;
      const body = await response.json();
      assert.equal(response.status(), status, JSON.stringify({ path, action, body }));
      return body.data;
    };
    async function billingConfirmation(en, arText, dismissWithKeyboard = false) {
      const visible = owner.locator('.apex-toast');
      await expect(visible).toHaveCount(1);
      await expect(visible).toContainText(t(en, arText));
      if (dismissWithKeyboard) {
        const dismiss = visible.getByRole('button', {
          name: t('Dismiss notification', 'إغلاق الإشعار'), exact: true,
        });
        await dismiss.focus();
        await expect(dismiss).toBeFocused();
        await owner.keyboard.press('Enter');
        await expect(visible).toHaveCount(0);
      }
      if (toastPace === 'ordinary') {
        await owner.waitForTimeout(4100);
        await expect(visible).toHaveCount(0);
      }
    }
    const platformApi = (page, payload, status = 200) => post(page, '/api/platform-commerce', payload, status);
    const billingApi = (page, payload, status = 200) => post(page, '/api/billing', payload, status);
    const compensationApi = (page, payload, status = 200) => post(page, '/api/trainer-compensation', payload, status);
    const platformRoute = `${fixture.origin}/${locale}/platform/commerce`;
    async function openAcademies(page) {
      const area = page.locator('#commercial-academies');
      const back = page.getByRole('button', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true });
      const tab = page.getByRole('link', { name: t('Academies', 'الأكاديميات'), exact: true });
      const visible = locator => locator.isVisible().catch(() => false);
      await expect.poll(async () => await visible(area) || await visible(back) || await visible(tab)).toBe(true);
      if (await visible(area)) return;
      if (await visible(back)) await back.click();
      else await tab.click();
      await expect(area).toBeVisible();
    }
    // Platform Owner assigns the same academy's plan through the real workspace.
    await fixture.db({ action: 'commerce_clock', day, academy });
    await platform.goto(platformRoute);
    await setTheme(platform);
    let initialPlatformContext = await platformApi(platform, { action: 'context', view: 'platform' });
    if (!initialPlatformContext.plans?.length) {
      await platform.goto(`${platformRoute}#commercial-catalog`);
      await platform.evaluate(() => window.dispatchEvent(new HashChangeEvent('hashchange')));
      await expect(platform).toHaveURL(/#commercial-catalog$/);
      await expect(platform.locator('#commercial-catalog')).toBeVisible();
      const catalogSnapshot = await platformApi(platform, { action: 'platform_catalog' });
      assert.ok(catalogSnapshot.items?.length, `${locale} current catalog snapshot is available`);
      await button(platform, '+ New plan draft', '+ مسودة خطة جديدة').click();
      const draft = platform.locator('form#po-catalog-draft-form');
      await field(platform, 'Catalog key', 'مفتاح الكتالوج').fill(`shared_${locale}`);
      await field(platform, 'Offer name', 'اسم العرض').fill('Synthetic shared plan');
      await field(platform, 'Monthly price', 'السعر الشهري').fill('1000');
      const offerEffective = [day, new Date().toISOString().slice(0, 10)].sort()[0];
      await field(platform, 'Effective date', 'تاريخ السريان').fill(offerEffective);
      await field(platform, 'Program limit', 'حد البرامج').fill('3');
      await field(platform, 'Storage (GB)', 'التخزين (غيغابايت)').fill('5');
      const draftValidity = await draft.evaluate(form => ({
        valid: form.checkValidity(),
        invalid: Array.from(form.elements).filter(element => 'validity' in element && !element.validity.valid)
          .map(element => ({ labels: Array.from(element.labels ?? []).map(label => label.textContent?.trim()), value: element.value })),
      }));
      assert.equal(draftValidity.valid, true, JSON.stringify(draftValidity));
      const saveDraftButton = platform.getByRole('button', { name: t('Save draft', 'حفظ المسودة'), exact: true });
      await expect(saveDraftButton).toBeEnabled();
      const savedDraft = await command(platform, '/api/platform-commerce', 'catalog_save', () => saveDraftButton.click());
      assert.ok(savedDraft?.id, `${locale} synthetic catalog draft saved through Platform UI`);
      const catalogRow = platform.getByRole('row').filter({ hasText: 'Synthetic shared plan' });
      await expect(catalogRow).toHaveCount(1);
      await catalogRow.getByRole('button', { name: t('Publish', 'نشر'), exact: true }).click();
      const confirmation = platform.locator('.po-drawer').filter({ hasText: t('Publish', 'نشر') });
      await expect(confirmation).toBeVisible();
      const published = await command(platform, '/api/platform-commerce', 'catalog_publish', () =>
        confirmation.getByRole('button', { name: t('Confirm publish', 'تأكيد النشر'), exact: true }).click());
      assert.equal(published?.status, 'published', `${locale} synthetic catalog plan published through Platform UI`);
      initialPlatformContext = await platformApi(platform, { action: 'context', view: 'platform' });
    }
    assert.ok(initialPlatformContext.plans?.length, `${locale} disposable Platform Owner fixture has an assignable published plan`);
    await openAcademies(platform);
    const academyRow = platform.locator(`tr[data-academy-id="${academy}"]`);
    await expect(academyRow).toHaveCount(1);
    await academyRow.getByRole('button', { name: t('Billing', 'الفوترة'), exact: true }).click();
    await expect(platform).toHaveURL(new RegExp(`academy=${academy}.*view=billing$`));
    const assignHeading = platform.getByRole('heading', { name: t('Assign a plan', 'تعيين خطة'), exact: true });
    const planSelect = combo(platform, 'Plan version', 'إصدار الخطة');
    const currentPlanCard = platform.locator('.po-hero-card').filter({ hasText: t('Current plan', 'الخطة الحالية') });
    await expect.poll(async () => await assignHeading.isVisible() || await currentPlanCard.isVisible()).toBe(true);
    if (await assignHeading.isVisible()) {
      await expect(planSelect).toBeEnabled();
      await expect.poll(() => planSelect.locator('option').count()).toBeGreaterThan(1);
      await planSelect.selectOption({ index: 1 });
      await field(platform, 'Trial start', 'بداية الفترة التجريبية').fill(day);
      await command(platform, '/api/platform-commerce', 'assign', () => button(platform, 'Assign plan', 'تعيين الخطة').click());
    }
    let ownerState = await platformApi(owner, { action: 'context', view: 'owner' });
    assert.ok(ownerState.subscription?.id, `${locale} Academy Owner sees the assigned academy subscription for ${academy} at ${platform.url()}; context=${JSON.stringify(ownerState.subscription)}`);
    const platformPlanCard = platform.locator('.po-hero-card');
    await expect(platformPlanCard).toContainText(t('Current plan', 'الخطة الحالية'));
    await expect(platformPlanCard).toContainText(`${t('Version', 'الإصدار')} ${ownerState.subscription.planVersion}`);
    await expect(platformPlanCard).toContainText((ownerState.subscription.price / 100).toFixed(2));
    await expect(platformPlanCard).toContainText(ownerState.subscription.periodStart);
    await expect(platformPlanCard).toContainText(ownerState.subscription.periodEnd);


    // Follow the portfolio row to the selected academy and back, preserving focus.
    await platform.goto(`${platformRoute}#commercial-overview`);
    await setTheme(platform);
    await expect(platform.locator('.po-hero-card')).toContainText(t('Contracted MRR', 'الإيراد الشهري المتعاقد عليه'));
    const overviewHero = platform.locator('.po-hero-card').first();
    await expect(overviewHero).toBeVisible();
    await expect(overviewHero).toBeVisible();
    await expect(platform.locator('#commercial-overview')).toBeVisible();
    const selectedLink = platform.locator(`#commercial-portfolio tbody a[data-portfolio-academy="${academy}"]`);
    if (await selectedLink.count()) {
      await selectedLink.focus();
      const selectedId = await selectedLink.getAttribute('data-portfolio-academy');
      assert.equal(selectedId, academy, 'portfolio link belongs to the family and subscription academy');
      await selectedLink.press('Enter');
      await expect(platform).toHaveURL(new RegExp(`academy=${academy}.*view=billing$`));
    } else {
      const overviewState = await platformApi(platform, { action: 'platform_overview' });
      if (overviewState.customers.some(item => item.id === academy)) {
        assert.ok(overviewState.customers.length > 4, `${locale} overview uses a four-academy preview`);
        console.log(`INFO ${locale}: academy is outside the four-row overview preview; opening it through the full academy selector.`);
        await openAcademies(platform);
        const row = platform.locator(`tr[data-academy-id="${academy}"]`);
        await expect(row).toHaveCount(1);
        const billingButton = row.getByRole('button', { name: t('Billing', 'الفوترة'), exact: true });
        await billingButton.focus();
        await billingButton.click();
        await expect(platform).toHaveURL(new RegExp(`academy=${academy}.*view=billing$`));
      } else {
        await openAcademies(platform);
        const row = platform.locator(`tr[data-academy-id="${academy}"]`);
        await expect(row).toHaveCount(1);
        const billingButton = row.getByRole('button', { name: t('Billing', 'الفوترة'), exact: true });
        await billingButton.focus();
        await billingButton.click();
        await expect(platform).toHaveURL(new RegExp(`academy=${academy}.*view=billing$`));
      }
    }
    await expect(platform.locator('.po-hero-card')).toContainText(t('Current plan', 'الخطة الحالية'));
    if (await platform.getByRole('link', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true }).count()) {
      const backToOverview = platform.getByRole('link', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true });
      await backToOverview.click();
      await expect(platform).toHaveURL(/#commercial-overview$/);
      if (await selectedLink.count()) await expect(selectedLink).toBeFocused();
    } else {
      const backToAcademies = platform.getByRole('button', { name: t('← Back to academies', '→ العودة إلى الأكاديميات'), exact: true });
      await backToAcademies.click();
      await expect(platform).toHaveURL(/#commercial-academies$/);
      await expect(platform.getByRole('link', { name: t('Academies', 'الأكاديميات'), exact: true })).toBeVisible();
    }

    // Seed a genuine but fictional Trainer balance on this same academy through C22's guarded route.
    const initialComp = await compensationApi(owner, { action: 'context', view: 'owner', month });
    const sourceEvent = initialComp.events.find(item => item.id === event);
    assert.ok(sourceEvent, `${locale} Trainer workspace includes the same academy session`);
    assert.ok(initialComp.staff.some(item => item.id === staff), `${locale} Trainer workspace includes its assigned staff member`);
    await compensationApi(owner, { action: 'terms', operation: randomUUID(), staff, start: day, rate: 1000 });
    await compensationApi(owner, {
      action: 'coverage', operation: randomUUID(), event, staff, status: 'present',
      version: sourceEvent.coverage?.version ?? 0,
    });
    await compensationApi(owner, { action: 'prepare', operation: randomUUID(), staff, month });
    let compState = await compensationApi(owner, { action: 'context', view: 'owner', month, staff });
    assert.equal(compState.run?.total, 1000, 'one covered fictional session creates a 10.00 earnings line');
    await compensationApi(owner, {
      action: 'approve', operation: randomUUID(), run: compState.run.id, review: compState.run.review,
      reason: 'Fictional cross-ledger baseline',
    });
    compState = await compensationApi(owner, { action: 'context', view: 'owner', month, staff });
    const payout = Math.floor(compState.run.payable / 2);
    assert.ok(payout > 0);
    await compensationApi(owner, {
      action: 'payout', operation: randomUUID(), run: compState.run.id, amount: payout,
      method: 'cash', date: day, reference: 'Fictional internal payout only',
    });
    const compBaseline = await compensationApi(owner, { action: 'context', view: 'owner', month, staff });
    assert.equal(compBaseline.run.payable, 500, 'the Trainer statement has a known non-zero balance');
    const trainerRead = await compensationApi(trainer, { action: 'context', view: 'trainer', month });
    assert.equal(trainerRead.run?.payable, compBaseline.run.payable, 'Trainer reads only their own approved balance');

    // Open the real Academy Owner commercial route and issue a synthetic prepaid claim.
    await owner.goto(`${workspace}/platform-plan`);
    await expect(owner.getByRole('heading', { name: t('Platform Plan', 'خطة المنصة'), exact: true })).toBeVisible();
    await setTheme(owner);
    await expect(owner.locator('main')).toContainText(ownerState.subscription.status);
    const ownerSettings = await platformApi(owner, { action: 'owner_settings_context' });
    assert.ok(!ownerSettings.profile?.billingEmail?.trim(), 'fixture has no email recipient');
    const term = combo(owner, 'Prepaid term', 'مدة الدفع المسبق');
    let reviewedPrepaidAmount = 0;
    await expect(term).toBeVisible();
    await term.selectOption('1');
    await expect(button(owner, 'Confirm and issue invoice', 'تأكيد وإصدار الفاتورة')).toBeEnabled();
    await command(owner, '/api/platform-commerce', 'prepaid_issue', () =>
      button(owner, 'Confirm and issue invoice', 'تأكيد وإصدار الفاتورة').click());
    const invoiceState = await platformApi(owner, { action: 'prepaid_context', view: 'owner' });
    const invoice = invoiceState.invoices.find(item => item.id === invoiceState.current);
    assert.ok(invoice && invoice.paid === 0, 'synthetic invoice starts unpaid');
    reviewedPrepaidAmount = invoice.amount;
    await button(owner, 'Submit payment proof', 'إرسال إثبات دفع').click();
    await field(owner, 'Transferred amount', 'المبلغ المحوّل').fill((invoice.amount / 100).toFixed(2));
    await combo(owner, 'Payment method', 'طريقة الدفع').selectOption(locale === 'ar' ? 'wallet' : 'instapay');
    const prepaidReference = `Fictional proof ${locale}`;
    await field(owner, 'Transfer reference', 'مرجع التحويل').fill(prepaidReference);
    await field(owner, 'Payment date', 'تاريخ الدفع').fill(day);
    await field(owner, 'Sender name as shown on the transfer', 'اسم المرسل كما يظهر في التحويل').fill('Synthetic sender');
    await field(owner, 'Payment proof', 'إثبات الدفع').setInputFiles({ name: 'fictional-proof.png', mimeType: 'image/png', buffer: sampleProof });
    const prepaidClaim = await command(owner, '/api/platform-commerce', 'prepaid_claim', () =>
      button(owner, 'Submit payment claim', 'تقديم طلب الدفع').click());
    assert.ok(prepaidClaim?.id, `${locale} same academy prepaid claim is recorded for review`);
    await expect(owner.locator('main')).toContainText(t('Payment pending review', 'الدفع قيد المراجعة'));
    const pending = await platformApi(owner, { action: 'prepaid_context', view: 'owner' });
    assert.equal(pending.invoices.find(item => item.id === invoice.id).paid, 0, 'pending synthetic proof does not settle the invoice');
    await platform.goto(`${platformRoute}#commercial-academies`);
    await setTheme(platform);
    await openAcademies(platform);
    const proofAcademyRow = platform.locator(`tr[data-academy-id="${academy}"]`);
    await expect(proofAcademyRow).toHaveCount(1);
    await proofAcademyRow.getByRole('button', { name: t('Billing', 'الفوترة'), exact: true }).click();
    await platform.getByRole('tab', { name: t('Billing & invoices', 'الفواتير والمسبق'), exact: true }).click();
    const claimCard = platform.locator('.po-list-row').filter({ hasText: prepaidReference });
    await expect(claimCard).toHaveCount(1);
    await expect(claimCard).toContainText(prepaidReference);
    const checkedProof = await command(platform, '/api/platform-commerce', 'prepaid_proof', () =>
      claimCard.getByRole('button', { name: t('Inspect / Review', 'معاينة ومراجعة'), exact: true }).click());
    assert.ok(Buffer.from(checkedProof.image, 'base64').subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')));
    await expect(platform.getByRole('img', { name: t('Payment proof', 'إثبات الدفع') })).toBeVisible();
    await field(platform, 'Review reason (required)', 'سبب المراجعة (مطلوب)').fill('Verified fictional account credit');
    const settlement = await command(platform, '/api/platform-commerce', 'prepaid_review', () =>
      button(platform, 'Accept & settle', 'قبول وتسوية').click());
    assert.ok(settlement.settlement, `${locale} Platform Owner settles the same synthetic invoice`);
    const settledOwnerState = await platformApi(owner, { action: 'prepaid_context', view: 'owner' });
    assert.equal(settledOwnerState.invoices.find(item => item.id === invoice.id).paid, invoice.amount);

    // The same event and athlete flow through C2 before C3/C4 read their own ledgers.
    const operatingRoster = await post(trainer, '/api/attendance', { action: 'roster', event });
    const linkedAthlete = operatingRoster.players.find(player => player.id === child);
    assert.ok(linkedAthlete, `${locale} C2 roster contains the same fictional athlete`);
    assert.equal(linkedAthlete.status, 'present', `${locale} C2 roster has the saved attendance used by C4`);
    const guardianProjection = await post(payer, '/api/guardian-training', { action: 'detail', link, event });
    assert.equal(guardianProjection.item.status, linkedAthlete.status,
      `${locale} C2 Guardian projection matches the same athlete and event`);
    assert.equal(await post(payer, '/api/attendance', { action: 'roster', event }, 403), undefined,
      `${locale} Guardian cannot open the private Trainer roster`);

    await owner.goto(`${workspace}/billing`);
    await setTheme(owner);
    const billingPlayers = await billingApi(owner, { action: 'players' });
    const billedPlayer = billingPlayers.items.find(item => item.id === child);
    assert.ok(billedPlayer, `${locale} current Owner Billing lists the same synthetic player`);
    const playerRow = owner.getByRole('row').filter({ hasText: billedPlayer.name });
    await expect(playerRow).toHaveCount(1);
    await playerRow.getByRole('button', { name: t('Open statement', 'فتح الكشف'), exact: true }).click();
    const payerContext = await billingApi(owner, { action: 'payers', player: child });
    const payerRecord = payerContext.items.find(item => item.id === link);
    assert.ok(payerRecord, `${locale} same linked Guardian appears in the Owner payer list`);
    assert.equal(payerRecord.granted, false, 'Guardian link alone does not grant payer authority');
    await expect(owner.locator('main')).toContainText(t('Not authorized as payer', 'غير مصرح كدافع'));
    assert.equal(await billingApi(payer, { action: 'statement', link }, 403), undefined,
      'the accepted Guardian cannot read a family statement before the separate payer grant');
    const grant = button(owner, 'Grant payer', 'تفعيل كدافع');
    await expect(grant).toBeVisible();
    await command(owner, '/api/billing', 'grant', () => grant.click());
    await billingConfirmation('Payer authority enabled.', 'تم تفعيل صلاحية الدافع.', true);
    const grantedPayers = await billingApi(owner, { action: 'payers', player: child });
    assert.equal(grantedPayers.items.find(item => item.id === link)?.granted, true,
      'Owner explicitly grants payer authority through the current billing screen');
    const familyBefore = await billingApi(owner, { action: 'statement', link });
    assert.equal(familyBefore.totals.net, 0, 'family balance starts at zero after explicit billing access is granted');

    // Keep a direct ledger obligation beside the later family bill so the
    // signed report can be reconciled to both live role-specific records.
    const directCharge = await post(owner, '/api/billing-desk', {
      action: 'direct_entry_checked', op: randomUUID(), player: child, kind: 'charge',
      amount: 2000, method: 'ledger', reference: `Fictional direct charge ${locale}`,
      note: 'Synthetic cross-ledger report check',
    });
    assert.ok(directCharge.id, 'current Owner billing desk records the separate direct charge');

    await button(owner, 'Set fee', 'تعيين رسم').click();
    await field(owner, 'Monthly fee amount', 'قيمة الرسم الشهري').fill('10');
    await field(owner, 'Effective start date', 'تاريخ البدء').fill(`${month}-01`);
    await command(owner, '/api/billing', 'assign', () => button(owner, 'Save fee assignment', 'حفظ الرسم').click());
    await billingConfirmation('Billing update saved.', 'تم حفظ تحديث الفواتير.');

    await button(owner, 'Issue bill', 'إصدار فاتورة').click();
    await field(owner, 'Billing month', 'شهر الفاتورة').fill(month);
    const previewBillButton = button(owner, 'Preview bill', 'معاينة الفاتورة');
    await expect(previewBillButton).toBeEnabled();
    console.log(`INFO ${locale}: preview bill enabled for ${month}, browser errors=${JSON.stringify(errors)}`);
    const preview = await command(owner, '/api/billing', 'preview', () => previewBillButton.click());
    assert.equal(preview.amount, 1000);
    const bill = await command(owner, '/api/billing', 'issue', () => button(owner, 'Confirm & issue bill', 'تأكيد وإصدار الفاتورة').click());
    assert.ok(bill.id);
    await billingConfirmation('Billing update saved.', 'تم حفظ تحديث الفواتير.');
    const billState = await billingApi(owner, { action: 'statement', link });
    assert.equal(billState.totals.due, 1000);

    // Trainer payout cannot silently alter the family balance.
    const familyAfterPayout = await billingApi(owner, { action: 'statement', link });
    assert.deepEqual(familyAfterPayout.totals, billState.totals);

    // A family receipt settles its own bill only. It cannot touch either other ledger.
    await button(owner, 'Record receipt', 'تسجيل إيصال').first().click();
    await field(owner, 'Amount received', 'المبلغ المستلم').fill('10');
    await field(owner, 'Received date', 'تاريخ الاستلام').fill(day);
    await combo(owner, 'Payment method', 'طريقة الدفع').selectOption('cash');
    await field(owner, 'Reference (optional)', 'المرجع (اختياري)').fill(`Fictional family receipt ${locale}`);
    const billAllocation = owner.locator('input[placeholder="0.00"]').last();
    await billAllocation.fill('10');
    const verifiedFunds = field(owner, 'I verified receipt of these funds', 'تحققت من استلام هذه الأموال');
    await verifiedFunds.check();
    await expect(verifiedFunds).toBeChecked();
    const postReceiptButton = button(owner, 'Record receipt', 'تسجيل الإيصال').last();
    await expect(postReceiptButton).toBeEnabled();
    const receiptResult = await command(owner, '/api/billing', 'receipt', () => postReceiptButton.click());
    assert.ok(receiptResult.id);
    const receipt = await billingApi(owner, { action: 'statement', link });
    assert.ok(receipt.items.some(item => item.kind === 'receipt' && item.amount === 1000),
      'family receipt is persisted in the linked payer ledger');
    await billingConfirmation('Billing update saved.', 'تم حفظ تحديث الفواتير.');
    const familyAfterReceipt = await billingApi(owner, { action: 'statement', link });
    assert.deepEqual(familyAfterReceipt.totals, { due: 0, unapplied: 0, net: 1000 });

    const deskAfterReceipt = await post(owner, '/api/billing-desk', { action: 'desk_context' });
    const directAccount = deskAfterReceipt.players.find(item => item.id === child);
    assert.equal(directAccount?.due_minor, 2000, 'direct Owner desk retains its separate 2000-minor balance');
    const reportFromDate = new Date(`${day}T00:00:00.000Z`);
    const reportToDate = new Date(`${day}T00:00:00.000Z`);
    reportFromDate.setUTCDate(reportFromDate.getUTCDate() - 3);
    reportToDate.setUTCDate(reportToDate.getUTCDate() + 3);
    const reportFrom = reportFromDate.toISOString().slice(0, 10);
    const reportTo = reportToDate.toISOString().slice(0, 10);
    const reportResponse = await owner.request.post(`${fixture.origin}/api/reports`, {
      headers: { origin: fixture.origin },
      data: { action: 'report_detail', academy, reportId: 'family_billing', preset: 'custom',
        from: reportFrom, to: reportTo, locale },
    });
    const reportEnvelope = (await reportResponse.json()).data;
    assert.equal(reportResponse.status(), 200);
    assert.equal(reportEnvelope.status, 'ok', JSON.stringify({ error: reportEnvelope.errorCode, rpcs: fixture.state.rpcs.slice(-15) }));
    assert.equal(reportEnvelope.completeness.complete, true);
    const familyReportRow = reportEnvelope.rows.find(item => item.linkId === link);
    const directReportRow = reportEnvelope.rows.find(item => item.direct && item.playerId === child);
    assert.equal(familyReportRow?.currentDueMinor, familyAfterReceipt.totals.due,
      'signed report family due matches the linked payer statement');
    assert.equal(familyReportRow?.periodReceiptsMinor, 1000,
      'signed report includes the same posted family receipt');
    assert.equal(directReportRow?.currentDueMinor, directAccount.due_minor,
      'signed report direct due matches the Owner direct desk');
    assert.deepEqual([
      reportEnvelope.summary.periodBilledMinor,
      reportEnvelope.summary.periodReceiptsMinor,
      reportEnvelope.summary.totalDueMinor,
      reportEnvelope.summary.totalUnappliedMinor,
    ], [3000, 1000, 2000, 0]);
    const exportResponse = await owner.request.post(`${fixture.origin}/api/reports`, {
      headers: { origin: fixture.origin },
      data: { action: 'export_csv', academy, reportId: 'family_billing', preset: 'custom',
        from: reportFrom, to: reportTo, locale },
    });
    assert.equal(exportResponse.status(), 200);
    assert.match(await exportResponse.text(), new RegExp(billedPlayer.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      'signed CSV export contains the same synthetic player');
    const deniedReport = await payer.request.post(`${fixture.origin}/api/reports`, {
      headers: { origin: fixture.origin },
      data: { action: 'report_detail', academy, reportId: 'family_billing', preset: 'custom',
        from: reportFrom, to: reportTo, locale },
    });
    assert.equal(deniedReport.status(), 403, 'Guardian cannot open the academy-wide financial report');

    const subAfterReceipt = await platformApi(owner, { action: 'context', view: 'owner' });
    assert.deepEqual(subAfterReceipt.subscription, ownerState.subscription, 'family receipt leaves the academy subscription unchanged');
    const compAfterReceipt = await compensationApi(owner, { action: 'context', view: 'owner', month, staff });
    assert.deepEqual(compAfterReceipt.run, compBaseline.run, 'family receipt leaves the Trainer statement and payout unchanged');
    const proofState = await platformApi(owner, { action: 'prepaid_context', view: 'owner' });
    assert.equal(proofState.invoices.find(item => item.id === proofState.current).paid, reviewedPrepaidAmount,
      'family receipt leaves the separately reviewed subscription proof settlement unchanged');
    const crossLedgerAudit = await fixture.db({ action: 'compensation_audit', academy, operation: randomUUID() });
    assert.equal(crossLedgerAudit.payouts, 1);
    assert.equal(crossLedgerAudit.lines, 1);

    // Guardian sees only the linked child's family balance; denied roles gain no cross-ledger access.
    await payer.goto(`${workspace}/guardian/billing`);
    await setTheme(payer);
    await combo(payer, 'Child', 'الطفل').selectOption(link);
    await expect(payer.locator('main.journey-card')).toContainText('0.00');
    assert.equal((await billingApi(payer, { action: 'statement', link })).totals.net, 1000);
    await platformApi(payer, { action: 'context', view: 'platform' }, 403);
    await compensationApi(trainer, { action: 'context', view: 'owner', month }, 403);
    await billingApi(trainer, { action: 'statement', link }, 403);

    await platform.goto(`${platformRoute}#commercial-overview`);
    await setTheme(platform);
    await expect(platform.locator('.po-hero-card').first()).toContainText(t('Contracted MRR', 'الإيراد الشهري المتعاقد عليه'));
    await expect(platform.locator('#commercial-overview')).toBeVisible();
    assert.equal(await platform.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
      `${locale} ${width}px commercial overview fits its viewport`);
    assert.equal(await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
      `${locale} ${width}px Academy Owner workflow fits its viewport`);
    assert.equal(await payer.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
      `${locale} ${width}px Guardian billing fits its viewport`);
    assert.deepEqual(errors, [], `${locale} ${width}px ${theme} billing pages have no uncaught browser errors`);

    if (process.env.APEX_CROSS_LEDGER_EVIDENCE) {
      await mkdir(process.env.APEX_CROSS_LEDGER_EVIDENCE, { recursive: true });
      for (const [name, page] of [['platform-overview', platform], ['owner-billing', owner], ['guardian-billing', payer]]) {
        await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
        await page.screenshot({ path: join(process.env.APEX_CROSS_LEDGER_EVIDENCE, `${name}-${locale}-${width}-${theme}.png`), animations: 'disabled', fullPage: true });
      }
    }

    console.log(`PASS ${locale} ${theme} ${toastPace}-pace billing confirmations, separate ledgers, family receipt and denied-scope trace`);
    for (const page of [platform, owner, payer, trainer]) await page.context().close();
  }

  // C5 uses the same academy and linked Guardian identity from the connected C1-C4 fixture.
  const shared = sharedScope;
  const c5Context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await c5Context.addCookies([{ name: 'family-day-actor', value: 'user_guardian', url: fixture.origin }]);
  const c5 = await c5Context.newPage();
  const c5Errors = [];
  c5.on('pageerror', error => c5Errors.push({ message: error.message, stack: error.stack, url: c5.url() }));
  const c5Plan = `${fixture.origin}/en/workspace/${shared.academy}/guardian/billing`;
  await c5.goto(c5Plan);
  // Current workspace routes render their task directly inside the shared
  // shell's main landmark. The retired app-scene wrapper is not part of this
  // route contract.
  await expect(c5.locator('main').first()).toBeVisible();
  await c5.emulateMedia({ reducedMotion: 'reduce' });
  const c5Motion = await c5.evaluate(() => {
    const topbar = document.querySelector('.apex-topbar');
    if (!topbar) throw new Error('C5 shared top bar is missing');
    const duration = getComputedStyle(topbar).transitionDuration.split(',')[0].trim();
    const amount = Number.parseFloat(duration);
    return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      durationMs: duration.endsWith('ms') ? amount : amount * 1000 };
  });
  assert.equal(c5Motion.reduced, true, 'C5 renders with the requested reduced-motion preference');
  assert.ok(c5Motion.durationMs <= 0.001, `C5 shared shell transition respects reduced motion: ${c5Motion.durationMs}ms`);
  const c5Trigger = c5.locator('.apex-topbar .apex-appearance-btn');
  const c5Studio = c5.locator('.signature-studio');
  const c5Open = c5.waitForResponse(response => new URL(response.url()).pathname === '/api/appearance'
    && response.request().method() === 'GET');
  await c5Trigger.click();
  const c5OpenResponse = await c5Open;
  assert.equal(c5OpenResponse.status(), 200, `C5 appearance read returned ${c5OpenResponse.status()}: ${await c5OpenResponse.text()}`);
  await expect(c5Studio).toBeVisible();
  await c5Studio.locator('.preset-tile').nth(3).click();
  await c5Studio.locator('.personal-save input').fill('Fictional shared C5');
  const c5Save = c5.waitForResponse(response => new URL(response.url()).pathname === '/api/appearance'
    && response.request().method() === 'PUT');
  await c5Studio.locator('.personal-save button').click();
  const c5SavedResponse = await c5Save;
  assert.equal(c5SavedResponse.status(), 200);
  await expect(c5.locator('body')).toHaveAttribute('data-preset', 'midnight');
  await expect(c5.locator('html')).toHaveAttribute('data-theme', 'dark');
  await c5.keyboard.press('Escape');
  await expect(c5Trigger).toBeFocused();
  const c5OtherTask = `${fixture.origin}/en/workspace/${shared.academy}/guardian/home`;
  await c5.goto(c5OtherTask);
  await expect(c5).toHaveURL(c5OtherTask);
  const c5BillingPath = `${fixture.origin}/en/workspace/${shared.academy}/guardian/billing`;
  await c5.goBack();
  await expect(c5).toHaveURL(c5BillingPath);
  await expect(c5.getByRole('heading', { name: 'Family billing', level: 1 })).toBeVisible();
  await expect(c5.locator('body')).toHaveAttribute('data-preset', 'midnight');
  await c5.reload();
  await expect(c5.getByRole('heading', { name: 'Family billing', level: 1 })).toBeVisible();
  await expect(c5.locator('body')).toHaveAttribute('data-preset', 'midnight');
  await c5.goto(c5OtherTask);
  await c5.goBack();
  await expect(c5).toHaveURL(c5Plan);
  await expect(c5.locator('body')).toHaveAttribute('data-preset', 'midnight');
  await expect(c5.locator('html')).toHaveAttribute('data-theme', 'dark');
  const c5ArabicBilling = `${fixture.origin}/ar/workspace/${shared.academy}/guardian/billing`;
  await c5.goto(c5ArabicBilling);
  await expect(c5.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(c5.getByRole('heading', { name: 'فواتير الأسر', level: 1 })).toBeVisible();
  const c5ArabicChild = c5.getByRole('combobox', { name: 'الطفل', exact: true });
  await expect(c5ArabicChild).toBeVisible();
  await expect(c5ArabicChild.locator('option', { hasText: 'Fictional shared Apex player' })).toHaveCount(1);
  await c5ArabicChild.selectOption({ label: 'Fictional shared Apex player' });
  await expect(c5.getByText('كشف ولي الأمر', { exact: true })).toBeVisible();
  await expect(c5.getByRole('heading', { name: /الكشف المرحّل:/ })).toBeVisible();
  await expect(c5.getByText('جارٍ التحديث…', { exact: true })).toHaveCount(0);
  await expect(c5.locator('body')).toHaveAttribute('data-preset', 'midnight');
  await expect(c5.locator('html')).toHaveAttribute('data-theme', 'dark');
  if (process.env.APEX_CROSS_LEDGER_EVIDENCE) {
    await c5.screenshot({
      path: join(process.env.APEX_CROSS_LEDGER_EVIDENCE, 'shared-c5-ar-billing-rtl-1440-midnight.png'),
      animations: 'disabled',
    });
  }
  const c5Other = await browser.newContext();
  await c5Other.addCookies([{ name: 'family-day-actor', value: 'user_other_owner', url: fixture.origin }]);
  assert.equal((await c5Other.request.get(`${fixture.origin}/api/appearance`)).status(), 403,
    'C5 preference remains fenced from a different account subject');
  await c5Other.close();
  if (c5Errors.length) {
    console.log(`OPEN C5 page error routes: ${JSON.stringify(c5Errors.map(({ url, stack }) => ({
      path: new URL(url).pathname.replace(shared.academy, '[synthetic-academy]'),
      frame: stack?.split('\n')[1]?.trim(),
    })))}`);
  }
  assert.deepEqual(c5Errors.map(({ message }) => message), []);
  await c5Context.close();
  if (process.env.APEX_CROSS_LEDGER_EVIDENCE) {
    await writeFile(join(process.env.APEX_CROSS_LEDGER_EVIDENCE, 'shared-c1-c5-records.json'), JSON.stringify({
      schema: 'apex-shared-records-v1',
      environment: 'Node 24.14.0; disposable PostgreSQL 17 and isolated local Next fixture',
      academy: 'one synthetic academy created through the C1 invitation and setup UI',
      records: 'one product-created synthetic athlete, one fixture-published session, and its accepted synthetic Guardian link',
      stories: {
        C1: { observed: 'admission, Owner acceptance and setup, plan assignment, invoice, private proof submission and Platform Owner review of the same invoice' },
        C2: { observed: 'Trainer roster and linked Guardian projection refer to the same athlete and published session; Guardian roster access is denied' },
        C3: { observed: 'Owner grants payer access, bills the linked child and records the family receipt; family and platform balances stay separate' },
        C4: { observed: 'the same published session has verified coverage, an approved Trainer run, partial payout and a matching own statement' },
        C5: { observed: 'Guardian account appearance saves on the same academy and linked-child scope, survives task navigation and reload, returns to billing and renders Arabic RTL billing' },
      },
      limitations: [
        'The shared fixture supplies one exact-link Guardian training/development opt-in after a real denied read; the product opt-in workflow remains open.',
        'The shared chain verifies the principal handovers; separately captured story suites retain detailed negative, race and recovery cases.',
        'S23 remains Owner-deferred, so this receipt does not authorize Apex completion or an EX transition.',
      ],
      evidence: [
        'shared-c1-owner-setup-en-1440.png',
        'shared-c5-ar-billing-rtl-1440-midnight.png',
        'platform-overview-en-1440-light.png',
        'owner-billing-en-1440-light.png',
        'guardian-billing-en-1440-light.png',
      ],
    }, null, 2) + '\n');
  }
  console.log('PASS connected C5 appearance, reload, task navigation, return, populated Arabic RTL billing and account fence on the shared C1-C4 academy');
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, { recursive: true, force: true });
  if (previousGuardianRecipients === undefined) delete process.env.GUARDIAN_STAGING_RECIPIENTS;
  else process.env.GUARDIAN_STAGING_RECIPIENTS = previousGuardianRecipients;
}
