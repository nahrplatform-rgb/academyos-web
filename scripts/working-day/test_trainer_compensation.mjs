import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { ownerFixture } from './owner_fixture.mjs';
import { runTrainerPayCases, runTrainerWeeklyBoundary } from './trainer_pay_cases.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academyos-ex22-'));
const endpoint = '/api/trainer-compensation';
const month = '2026-11';
const s42VisualDir = process.env.APEX_S42_VISUAL_DIR ? resolve(process.env.APEX_S42_VISUAL_DIR) : null;
const s43VisualDir = process.env.APEX_S43_VISUAL_DIR ? resolve(process.env.APEX_S43_VISUAL_DIR) : null;
let fixture, browser;
try {
  if (s42VisualDir) await mkdir(s42VisualDir, { recursive: true });
  if (s43VisualDir) await mkdir(s43VisualDir, { recursive: true });
  fixture = await ownerFixture(root, temp, {componentReview:true,  compensation: true });
  browser = await chromium.launch();
  for (const [index, locale] of ['en', 'ar'].entries()) {
    const { academy, trainer, other, events } = fixture.data.compensationDays[index];
    const foreign = fixture.data.compensationDays[1 - index];
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const workspace = `${fixture.origin}/${locale}/workspace/${academy}`;
    async function actor(subject) {
      const context = await browser.newContext();
      await context.addCookies([{ name: 'family-day-actor', value: subject, url: fixture.origin }]);
      return context.newPage();
    }
    const owner = await actor('user_owner');
    const earner = await actor('user_trainer');
    const otherTrainer = await actor('user_other_trainer');
    const manager = await actor('user_manager');
    const outsider = await actor('user_other_owner');
    const button = (page, en, ar) => page.getByRole('button', { name: t(en, ar), exact: true });
    const field = (page, en, ar) => page.getByLabel(t(en, ar), { exact: true });
    const combo = (page, en, ar) => page.getByRole('combobox', { name: t(en, ar), exact: true });
    const sections = {
      coverage: ['Arrival & coverage', 'الوصول والتغطية'],
      terms: ['Terms', 'الشروط'],
      run: ['Pay run', 'دفعة المستحقات'],
      statement: ['Statements', 'الكشوفات'],
    };
    async function showSection(id) {
      const link = owner.getByRole('link', { name: t(...sections[id]), exact: true });
      await link.click();
      await expect(owner).toHaveURL(new RegExp(`[?&]section=${id}(?:&|$)`));
      await expect(link).toHaveAttribute('aria-current', 'page');
      return link;
    }
    async function setTheme(theme) {
      const dark = await owner.locator('body').evaluate(el => el.classList.contains('dark'));
      if (dark !== (theme === 'dark')) {
        await button(owner, theme === 'dark' ? 'Dark mode' : 'Light mode', theme === 'dark' ? 'الوضع الداكن' : 'الوضع الفاتح').click();
      }
      if (theme === 'dark') await expect(owner.locator('body')).toHaveClass(/dark/);
      else await expect(owner.locator('body')).not.toHaveClass(/dark/);
    }
    async function captureTaskMatrix() {
      if (!s42VisualDir) return;
      for (const id of ['coverage', 'terms', 'run', 'statement']) {
        await showSection(id);
        for (const [size, width, height] of [['1440', 1440, 900], ['390', 390, 844]]) {
          await owner.setViewportSize({ width, height });
          for (const theme of ['light', 'dark']) {
            await setTheme(theme);
            await owner.mouse.move(0, 0);
            const layout = await owner.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
            assert.ok(layout.document <= layout.viewport + 1, `${locale} ${id} ${size}px ${theme} has no document overflow: ${JSON.stringify(layout)}`);
            const taskTop = (await owner.getByRole('navigation', { name: t('Trainer tasks', 'مهام المدربين') }).boundingBox())?.y;
            const monthField = field(owner, 'Month', 'الشهر');
            const monthTop = await monthField.isVisible() ? (await monthField.boundingBox())?.y : undefined;
            assert.ok(taskTop !== undefined && (monthTop === undefined || taskTop < monthTop),
              `${locale} ${id} ${size}px ${theme} keeps the task controls first`);
            if (id === 'terms') assert.equal(monthTop, undefined, `${locale} Terms hides the irrelevant month filter`);
            await owner.evaluate(() => document.querySelector('.app-scene .main > main')?.scrollTo(0, 0));
            await owner.screenshot({ path: resolve(s42VisualDir, `task-${id}-${locale}-${size}-${theme}.png`) });
            if (id === 'terms') {
              const termsHeading = owner.getByRole('heading', { name: t('Effective contract', 'العقد الساري'), exact: true });
              await termsHeading.scrollIntoViewIfNeeded();
              await expect(termsHeading).toBeInViewport();
              await owner.screenshot({ path: resolve(s42VisualDir, `terms-detail-${locale}-${size}-${theme}.png`) });
              const saveTerms = button(owner, 'Save terms', 'حفظ شروط العقد');
              await saveTerms.scrollIntoViewIfNeeded();
              await expect(saveTerms).toBeInViewport();
              const saveBounds = await saveTerms.boundingBox();
              const bottomNavigation = owner.locator('.workspace-bottom-nav');
              if (await bottomNavigation.isVisible()) {
                const navBounds = await bottomNavigation.boundingBox();
                assert.ok(saveBounds && navBounds && saveBounds.y + saveBounds.height <= navBounds.y,
                  `${locale} ${size}px ${theme} keeps Save terms above the mobile navigation`);
              }
              await owner.screenshot({ path: resolve(s42VisualDir, `terms-action-${locale}-${size}-${theme}.png`) });
            }
          }
        }
      }
      await owner.setViewportSize({ width: 1440, height: 900 });
      await setTheme('light');
    }
    async function captureApprovedStatement() {
      await showSection('statement');
      if (!s42VisualDir) return;
      for (const [size, width, height] of [['1440', 1440, 900], ['390', 390, 844]]) {
        await owner.setViewportSize({ width, height });
        for (const theme of ['light', 'dark']) {
          await setTheme(theme);
          if (size === '390') {
            await expect(owner.locator('.apex-compensation-workspace .apex-ledger-scroll-hint:visible'))
              .toHaveText(t('Swipe the table to see all columns.', 'مرّر الجدول أفقياً لعرض كل الأعمدة.'));
            const ledgerViewport = owner.locator('.apex-ledger-scroll:visible').first();
            await expect(ledgerViewport).toHaveAttribute('tabindex', '0');
            const dimensions = await ledgerViewport.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth }));
            assert.ok(dimensions.scroll > dimensions.client, `${locale} phone approved statement has accessible horizontal overflow`);
            await ledgerViewport.focus();
            await expect(ledgerViewport).toBeFocused();
            await ledgerViewport.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
            await expect.poll(() => ledgerViewport.evaluate(element => Math.abs(element.scrollLeft))).toBeGreaterThan(0);
            await ledgerViewport.evaluate(element => { element.scrollLeft = 0; element.blur(); });
          }
          await owner.screenshot({ path: resolve(s42VisualDir, `approved-statement-${locale}-${size}-${theme}.png`) });
        }
      }
      await owner.setViewportSize({ width: 1440, height: 900 });
      await setTheme('light');
    }
    async function captureRunState(state, visibleStatus) {
      if (!s43VisualDir) return;
      if (!new RegExp(`[?&]section=run(?:&|$)`).test(owner.url())) await showSection('run');
      const ledger = owner.locator('.apex-compensation-workspace .apex-ledger-card:not([hidden])');
      await expect(ledger).toBeVisible();
      await expect(ledger).toContainText(t(visibleStatus.en, visibleStatus.ar));
      const prepareCard = owner.locator('.apex-compensation-workspace section.apex-planning-card')
        .filter({ has: owner.getByRole('heading', { name: t('Prepare earnings', 'تجهيز المستحقات'), exact: true }) });
      await expect(prepareCard).toBeVisible();
      const [runBounds, prepareBounds] = await Promise.all([ledger.boundingBox(), prepareCard.boundingBox()]);
      assert.ok(runBounds && prepareBounds && runBounds.y < prepareBounds.y,
        `${locale} shows the current compensation run before the repeat-prepare action`);
      for (const [size, width, height] of [['1440', 1440, 900], ['390', 390, 844]]) {
        await owner.setViewportSize({ width, height });
        for (const theme of ['light', 'dark']) {
          await setTheme(theme);
          if (size === '390') {
            await expect(owner.locator('.apex-compensation-workspace .apex-ledger-scroll-hint:visible'))
              .toHaveText(t('Swipe the table to see all columns.', 'مرّر الجدول أفقياً لعرض كل الأعمدة.'));
          }
          await owner.evaluate(() => document.querySelector('.app-scene .main > main')?.scrollTo(0, 0));
          await owner.mouse.move(0, 0);
          const layout = await owner.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
          assert.ok(layout.document <= layout.viewport + 1, `${locale} run ${state} ${size}px ${theme} has no document overflow`);
          await owner.screenshot({ path: resolve(s43VisualDir, `run-${state}-${locale}-${size}-${theme}.png`) });
          await ledger.scrollIntoViewIfNeeded();
          await expect(ledger).toBeInViewport();
          await owner.screenshot({ path: resolve(s43VisualDir, `run-${state}-ledger-${locale}-${size}-${theme}.png`) });
          if (size === '390') {
            const ledgerViewport = owner.locator('.apex-ledger-scroll:visible').first();
            await expect(ledgerViewport).toHaveAttribute('tabindex', '0');
            await expect(ledgerViewport).toHaveAttribute('aria-label', t('Earning lines', 'تفاصيل المستحقات'));
            const dimensions = await ledgerViewport.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth }));
            assert.ok(dimensions.scroll > dimensions.client, `${locale} phone ledger is horizontally scrollable: ${JSON.stringify(dimensions)}`);
            const sessionButton = ledgerViewport.locator('tbody button').first();
            if (await sessionButton.count()) {
              assert.equal(await sessionButton.evaluate(element => getComputedStyle(element).whiteSpace), 'nowrap',
                `${locale} phone session action does not break names across lines`);
            }
            await ledgerViewport.focus();
            await expect(ledgerViewport).toBeFocused();
            await ledgerViewport.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
            await expect.poll(() => ledgerViewport.evaluate(element => Math.abs(element.scrollLeft))).toBeGreaterThan(0);
            await ledgerViewport.evaluate(element => { element.scrollLeft = 0; element.blur(); });
          }
          if (state === 'adjusted' && size === '390') {
            const payoutButton = button(owner, 'Record payout', 'تسجيل الدفعة');
            await payoutButton.scrollIntoViewIfNeeded();
            await expect(payoutButton).toBeInViewport();
            const payoutBounds = await payoutButton.boundingBox();
            const bottomNavigation = owner.locator('.workspace-bottom-nav');
            if (await bottomNavigation.isVisible()) {
              const navBounds = await bottomNavigation.boundingBox();
              assert.ok(payoutBounds && navBounds && payoutBounds.y + payoutBounds.height <= navBounds.y,
                `${locale} adjusted payout action stays above mobile navigation`);
            }
            await owner.screenshot({ path: resolve(s43VisualDir, `run-adjusted-action-${locale}-${theme}.png`) });
          }
        }
      }
      await owner.setViewportSize({ width: 1440, height: 900 });
      await setTheme('light');
    }
    const idle = page => expect(page.getByText(t('Loading or saving…', 'جارٍ التحميل أو الحفظ…'), { exact: true })).toBeHidden();
    const main = page => page.locator('main.journey-card');
    const commandBody = (action, fields, operation = randomUUID()) => ({ action, operation, ...fields });

    async function call(page, fields, expected = 200, subjectAcademy = academy) {
      const response = await page.request.post(fixture.origin + endpoint, {
        headers: { origin: fixture.origin }, data: { academy: subjectAcademy, ...fields },
      });
      const result = await response.json();
      assert.equal(response.status(), expected, JSON.stringify({ action: fields.action, result }));
      return result.data;
    }
    function waitAction(page, action) {
      return page.waitForResponse(response => new URL(response.url()).pathname === endpoint &&
        response.request().postDataJSON()?.action === action);
    }
    async function clickCommand(page, action, control, expected = 200) {
      const [response] = await Promise.all([waitAction(page, action), control.click()]);
      const result = await response.json();
      assert.equal(response.status(), expected, JSON.stringify({ action, result }));
      await idle(page);
      return result.data;
    }
    async function recoverLostReply(action, control) {
      let original, committed, sends = 0;
      const intercept = async route => {
        const payload = route.request().postDataJSON();
        if (payload?.action !== action) return route.continue();
        sends++;
        original = payload;
        const upstream = await route.fetch({ maxRetries: 0 });
        const result = await upstream.json();
        assert.equal(upstream.status(), 200, JSON.stringify(result));
        assert.ok(result.data?.id);
        committed = result.data;
        await route.abort('failed');
      };
      await owner.route(`**${endpoint}`, intercept);
      await control.click();
      await expect(main(owner).getByRole('alert')).toContainText(t('outcome is unknown', 'النتيجة غير معروفة'));
      await owner.reload();
      const [recovered] = await Promise.all([
        waitAction(owner, 'operation'), button(owner, 'Check original operation', 'تحقق من العملية الأصلية').click(),
      ]);
      assert.equal(recovered.request().postDataJSON().operation, original.operation);
      assert.deepEqual((await recovered.json()).data, committed);
      await expect(owner.getByText(t('Original operation confirmed.', 'تم تأكيد العملية الأصلية.'), { exact: false }).last()).toBeVisible();
      assert.equal(sends, 1);
      await owner.unroute(`**${endpoint}`, intercept);
      return original;
    }
    const context = (page, view, staff, scope) => call(page, { action: 'context', view, month, ...(staff ? { staff } : {}) }, 200, scope);
    const periodContext = (view, selectedStaff, period, selectedAcademy = academy) => call(owner, {
      action: 'context', view, period, ...(selectedStaff ? { staff: selectedStaff } : {}),
    }, 200, selectedAcademy);
    const payCall = (fields, selectedAcademy = academy) => call(owner, fields, 200, selectedAcademy);
    async function chooseMonth(page, optional = false) {
      const control = field(page, 'Month', 'الشهر');
      if (optional && (await control.count()) === 0) return;
      await expect(control).toBeVisible();
      await idle(page);
      if (await control.inputValue() !== month) await control.fill(month);
      await idle(page);
    }
    async function selectTrainer() {
      await expect(combo(owner, 'Trainer', 'المدرب')).toBeVisible();
      await chooseMonth(owner, true);
      const control = combo(owner, 'Trainer', 'المدرب');
      if (await control.inputValue() !== trainer) await control.selectOption(trainer);
      try { await expect(control).toHaveValue(trainer); }
      catch (cause) {
        const alerts = await owner.getByRole('alert').allTextContents();
        const probe = await owner.request.post(fixture.origin + endpoint, {
          headers: { origin: fixture.origin }, data: { academy, action: 'context', view: 'owner', month, staff: trainer },
        });
        throw new Error(`Trainer selection failed at ${owner.url()}; alerts=${JSON.stringify(alerts)}; direct HTTP ${probe.status()}; ${cause instanceof Error ? cause.message : String(cause)}`);
      }
    }

    await owner.goto(`${workspace}/trainer-compensation?month=${month}`);
    await expect(owner).toHaveURL(`${workspace}/trainer-compensation?month=${month}`);
    await expect(owner.getByRole('heading', { level: 1, name: t('Compensation', 'تعويضات المدربين'), exact: true })).toBeVisible();
    await expect(owner.locator('.apex-compensation-filters')).toBeVisible();
    const ownerHeaderOrder = await owner.locator('.apex-compensation-workspace').evaluate(root => {
      const finance = root.querySelector('nav.apex-compensation-sections');
      const heading = root.querySelector('header.apex-compensation-heading');
      const tasks = root.querySelector('nav.apex-compensation-tabs');
      const filters = root.querySelector('.apex-compensation-filters');
      return {
        order: [finance, heading, tasks].map(element => Array.prototype.indexOf.call(root.children, element)),
        backgroundImage: heading ? getComputedStyle(heading).backgroundImage : null,
        padding: heading ? getComputedStyle(heading).padding : null,
        filtersCard: filters ? {
          backgroundColor: getComputedStyle(filters).backgroundColor,
          padding: getComputedStyle(filters).padding,
          borderWidth: getComputedStyle(filters).borderTopWidth,
          boxShadow: getComputedStyle(filters).boxShadow,
        } : null,
      };
    });
    assert.deepEqual(ownerHeaderOrder, {
      order: [0, 1, 2], backgroundImage: 'none', padding: '0px',
      filtersCard: { backgroundColor: 'rgb(255, 255, 255)', padding: '20px 22px', borderWidth: '1px', boxShadow: 'none' },
    });
    await selectTrainer();
    await call(earner, { action: 'context', view: 'owner', month }, 403);
    await call(earner, { action: 'context', view: 'trainer', month, staff: other }, 422);
    await call(outsider, { action: 'context', view: 'owner', month }, 403);
    assert.equal((await context(earner, 'trainer')).run, null);

    for (const [start, rate] of [['2026-11-01', '100'], ['2026-11-16', '120']]) {
      await field(owner, 'Effective from', 'ساري من').fill(start);
      await field(owner, 'Session rate', 'أجر الجلسة').fill(rate);
      await clickCommand(owner, 'terms', button(owner, 'Save terms', 'حفظ شروط العقد'));
    }
    await captureTaskMatrix();
    // Capture the route switch itself after the screen matrix so the browser
    // history assertion always has an explicit, current two-entry sequence.
    await showSection('run');
    await showSection('statement');
    await owner.goBack();
    await expect(owner).toHaveURL(new RegExp(`[?&]section=run(?:&|$)`));
    await expect(owner.getByRole('link', { name: t(...sections.run), exact: true })).toHaveAttribute('aria-current', 'page');
    await owner.goForward();
    await expect(owner).toHaveURL(new RegExp(`[?&]section=statement(?:&|$)`));
    await showSection('terms');
    const coverageForm = day => owner.locator('article').filter({ has: owner.getByRole('heading', { name: new RegExp(day) }) });
    await showSection('coverage');
    const cancelled = coverageForm(events.cancelled.day);
    await expect(cancelled.getByRole('button', { name: t('Save attendance', 'حفظ الحضور') })).toBeDisabled();
    await call(owner, commandBody('coverage', { event: foreign.events.overnight.id, staff: trainer, status: 'present', version: 0 }), 403);
    const missingOriginal = randomUUID();
    assert.equal((await call(owner, commandBody('operation', {}, missingOriginal))).cancelled, true);
    await call(owner, commandBody('prepare', { staff: trainer, month }, missingOriginal), 409);
    await showSection('run');
    await clickCommand(owner, 'prepare', button(owner, 'Prepare earnings', 'تجهيز المستحقات'), 409);
    await showSection('coverage');

    for (const [key, status] of [['overnight', 'present'], ['short', 'present'], ['substitute', 'present'], ['absent', 'absent']]) {
      const form = coverageForm(events[key].day);
      await form.getByRole('combobox', { name: t('Attendance status', 'حالة الحضور'), exact: true }).selectOption(status);
      if (status === 'present') await form.getByRole('combobox', { name: t('Actual trainer', 'المدرب الفعلي'), exact: true }).selectOption(trainer);
      await clickCommand(owner, 'coverage', form.getByRole('button', { name: t('Save attendance', 'حفظ الحضور'), exact: true }));
    }
    await showSection('run');
    const preparation = await recoverLostReply('prepare', button(owner, 'Prepare earnings', 'تجهيز المستحقات'));
    await selectTrainer();
    await captureRunState('prepared', { en: 'Ready for review', ar: 'جاهزة للمراجعة' });
    const firstEarning = owner.locator('table tbody tr').first().getByRole('button');
    await firstEarning.click();
    await expect(owner).toHaveURL(new RegExp(`[?&]section=coverage(?:&|$)`));
    await expect(button(owner, 'Back to earnings review', 'العودة إلى مراجعة المستحقات')).toBeFocused();
    await button(owner, 'Back to earnings review', 'العودة إلى مراجعة المستحقات').click();
    await expect(owner).toHaveURL(new RegExp(`[?&]section=run(?:&|$)`));
    await expect(firstEarning).toBeFocused();
    const audit = await fixture.db({ action: 'compensation_audit', academy, operation: preparation.operation });
    assert.ok(audit.lines >= 3);
    assert.equal(audit.payouts, 0);
    assert.equal(audit.operations, 1);
    assert.equal(audit.audits, 1);
    let snapshot = await context(owner, 'owner', trainer);
    assert.ok(snapshot.run.total >= 34000);
    assert.ok(snapshot.run.lines.length >= 3);
    assert.equal(snapshot.events.find(event => event.id === events.substitute.id).assigned, other);
    assert.equal(snapshot.events.find(event => event.id === events.substitute.id).coverage.staff, trainer);
    assert.equal((await context(earner, 'trainer')).run, null, 'prepared draft must stay private');
    const approval = { run: snapshot.run.id, review: snapshot.run.review, reason: 'Owner verified the sources' };
    for (const page of [earner, otherTrainer, manager, outsider]) await call(page, commandBody('approve', approval), 403);
    await call(owner, commandBody('coverage', { event: events.overnight.id, staff: trainer, status: 'present', version: 1 }));
    await call(owner, commandBody('approve', approval), 409);
    await owner.reload();
    await selectTrainer();
    await expect(main(owner)).toContainText(t('Attendance changed. Prepare earnings again before approval.', 'تغيّر الحضور. أعد تجهيز المستحقات قبل الاعتماد.'));

    await clickCommand(owner, 'prepare', button(owner, 'Prepare earnings', 'تجهيز المستحقات'));
    snapshot = await context(owner, 'owner', trainer);
    assert.equal(snapshot.run.total, 34000);
    assert.notEqual(snapshot.run.review, approval.review);
    await field(owner, 'Approval reason', 'سبب الاعتماد').fill(approval.reason);
    const approveControl = button(owner, 'Approve earnings', 'اعتماد المستحقات');
    let firstApproval;
    if (locale === 'ar') {
      const concurrent = owner.request.post(fixture.origin + endpoint, {
        headers: { origin: fixture.origin }, data: { academy, ...commandBody('approve', { ...approval, review: snapshot.run.review }) },
      });
      const [response, competitor] = await Promise.all([waitAction(owner, 'approve'), concurrent, approveControl.click()]);
      assert.deepEqual([response.status(), competitor.status()].sort(), [200, 409]);
      firstApproval = (response.ok() ? response.request().postDataJSON() : null);
      await owner.reload();
      await selectTrainer();
    } else {
      firstApproval = await recoverLostReply('approve', approveControl);
      await selectTrainer();
    }
    if (firstApproval) {
      assert.equal((await call(owner, firstApproval)).id, snapshot.run.id);
      assert.deepEqual(await fixture.db({ action: 'compensation_audit', academy, operation: firstApproval.operation }),
        { lines: 3, payouts: 0, operations: 1, audits: 1 });
    }
    await call(owner, commandBody('approve', { ...approval, review: snapshot.run.review }), 409);
    const approved = (await context(owner, 'owner', trainer)).run;
    assert.equal(approved.approved, 34000);
    assert.equal(approved.payable, 34000);
    await showSection('statement');
    await expect(owner.getByRole('heading', { name: t('Approved earnings statement', 'كشف المستحقات المعتمد'), exact: true })).toBeVisible();
    await expect(owner.locator('.apex-compensation-workspace .apex-ledger-card:not([hidden])')).toContainText('340.00');
    await showSection('run');
    await captureRunState('approved', { en: 'Approved', ar: 'معتمدة' });

    await earner.goto(`${workspace}/trainer/home`);
    await earner.getByRole('link', { name: t('My earnings', 'مستحقاتي'), exact: true }).click();
    await expect(earner).toHaveURL(`${workspace}/trainer/compensation`);
    await chooseMonth(earner);
    await expect(main(earner)).toContainText('340.00');
    await combo(earner, 'Earning line', 'بند المستحقات').selectOption(approved.lines[0].id);
    await field(earner, 'Correction reason', 'سبب التصحيح').fill('Fictional coverage clarification');
    const request = await clickCommand(earner, 'request', button(earner, 'Request correction', 'طلب تصحيح'));
    await call(otherTrainer, commandBody('request', { line: approved.lines[0].id, reason: 'Foreign line' }), 403);
    assert.equal((await context(otherTrainer, 'trainer')).run, null);
    await call(earner, { action: 'context', view: 'trainer', month }, 403, fixture.data.otherAcademy);

    await field(owner, 'Payout amount', 'مبلغ الدفعة').fill('200');
    await field(owner, 'Payout date', 'تاريخ الدفع').fill('2026-11-21');
    await combo(owner, 'Payout method', 'طريقة الدفع').selectOption('bank');
    await owner.getByRole('checkbox', { name: t('I verified this fictional payout', 'تحققت من هذه الدفعة الافتراضية') }).check();
    await expect(button(owner, 'Record payout', 'تسجيل الدفعة')).toBeDisabled();
    await field(owner, 'Payout reference', 'مرجع الدفعة').fill('Fictional internal bank reference');
    const original = await recoverLostReply('payout', button(owner, 'Record payout', 'تسجيل الدفعة'));
    await selectTrainer();
    await call(owner, { ...original, amount: original.amount + 1 }, 409);
    assert.deepEqual(await fixture.db({ action: 'compensation_audit', academy, operation: original.operation }),
      { lines: 3, payouts: 1, operations: 1, audits: 1 });
    let posted = (await context(owner, 'owner', trainer)).run;
    assert.deepEqual([posted.approved, posted.payable, posted.payouts[0].amount], [34000, 14000, 20000]);
    await call(owner, commandBody('payout', { run: posted.id, amount: 14001, method: 'cash', date: '2026-11-21' }), 409);

    await owner.reload();
    await selectTrainer();
    await field(owner, 'Payout amount', 'مبلغ الدفعة').fill('140.01');
    await field(owner, 'Payout date', 'تاريخ الدفع').fill('2026-11-21');
    await owner.getByRole('checkbox', { name: t('I verified this fictional payout', 'تحققت من هذه الدفعة الافتراضية') }).check();
    await expect(button(owner, 'Record payout', 'تسجيل الدفعة')).toBeDisabled();
    await expect(main(owner)).toContainText(t('The payout exceeds the outstanding balance.', 'مبلغ الدفعة يتجاوز الرصيد المتبقي.'));
    await field(owner, 'Payout amount', 'مبلغ الدفعة').fill('140.00');
    await expect(button(owner, 'Record payout', 'تسجيل الدفعة')).toBeEnabled();
    await combo(owner, 'Earning line', 'بند المستحقات').selectOption(posted.lines[0].id);
    await combo(owner, 'Correction request', 'طلب التصحيح').selectOption(request.id);
    await field(owner, 'Correction amount', 'مبلغ التصحيح').fill('-20');
    await field(owner, 'Correction reason', 'سبب التصحيح').fill('Fictional internal reason');
    await clickCommand(owner, 'adjust', button(owner, 'Post correction', 'ترحيل التصحيح'));
    posted = (await context(owner, 'owner', trainer)).run;
    assert.deepEqual([posted.total, posted.approved, posted.payable], [34000, 32000, 12000]);
    assert.deepEqual(posted.lines, approved.lines, 'posted earning history stays immutable');
    assert.equal(posted.requests[0].status, 'resolved');
    const statement = await context(earner, 'trainer');
    assert.equal(statement.run.approved, statement.run.payable + statement.run.payouts.reduce((sum, p) => sum + p.amount, 0));
    assert.doesNotMatch(JSON.stringify(statement), /Fictional internal|Owner verified the sources/);
    await captureRunState('adjusted', { en: 'Approved', ar: 'معتمدة' });
    await captureApprovedStatement();
    await expect(owner.getByRole('heading', { name: t('Approved earnings statement', 'كشف المستحقات المعتمد'), exact: true })).toBeVisible();
    await expect(owner.locator('.apex-compensation-workspace .apex-ledger-card:not([hidden])')).toContainText(t('Approved after corrections', 'المعتمد بعد التصحيحات'));
    await expect(owner.locator('.apex-compensation-workspace .apex-ledger-card:not([hidden])')).toContainText('320.00');
    await expect(owner.locator('.apex-compensation-workspace .apex-ledger-card:not([hidden])')).toContainText(t('Still owed', 'المتبقي للدفع'));
    await showSection('run');
    await earner.reload();
    await chooseMonth(earner);
    for (const label of [t('Approved after corrections', 'المعتمد بعد التصحيحات'), t('Paid', 'المدفوع'), t('Still owed', 'المتبقي للدفع')]) await expect(main(earner)).toContainText(label);
    for (const amount of ['320.00', '200.00', '120.00']) await expect(main(earner)).toContainText(amount);
    const pdfBody = { action: 'payslip', view: 'trainer', run: approved.id, locale };
    const [download, pdfResponse] = await Promise.all([
      earner.waitForEvent('download'), waitAction(earner, 'payslip'),
      button(earner, 'Download approved PDF', 'تنزيل القسيمة المعتمدة PDF').click(),
    ]);
    assert.equal(pdfResponse.status(), 200);
    assert.equal(pdfResponse.headers()['content-type'], 'application/pdf');
    assert.match(pdfResponse.headers()['cache-control'], /\bno-store\b/);
    assert.equal(download.suggestedFilename(), `trainer-payslip-${approved.id}.pdf`);
    const pdfPath = await download.path();
    assert.ok(pdfPath);
    assert.equal((await readFile(pdfPath)).subarray(0, 5).toString(), '%PDF-');
    assert.equal(await download.failure(), null);
    for (const page of [otherTrainer, manager, outsider]) await call(page, pdfBody, 403);
    await call(earner, pdfBody, 403, fixture.data.otherAcademy);
    await fixture.db({ action: 'compensation_end_trainer', academy });
    await call(earner, pdfBody, 403);
    const ownerPdf = await owner.request.post(fixture.origin + endpoint, {
      headers: { origin: fixture.origin }, data: { academy, ...pdfBody, view: 'owner' },
    });
    assert.equal(ownerPdf.status(), 200, 'owner can retrieve approved history after appointment ends');
    assert.equal(ownerPdf.headers()['content-type'], 'application/pdf');
    await call(earner, { action: 'context', view: 'trainer', month }, 403);
    await earner.reload();
    await expect(main(earner).getByRole('alert')).toBeVisible();
    await expect(main(earner)).not.toContainText('320.00');
    await runTrainerPayCases({
      call: payCall,
      context: periodContext,
      trainer: other,
    });
    const weekly = fixture.data.compensationWeekly[index];
    await runTrainerWeeklyBoundary({
      call: fields => call(owner, fields, 200, weekly.academy),
      context: (_view, selectedStaff, selectedPeriod) => periodContext('owner', selectedStaff, selectedPeriod, weekly.academy),
      trainer: weekly.trainer,
      other: weekly.other,
    });
    console.log(`PASS ${locale} EX-22 verified attendance, effective terms, approval, payout recovery, correction and private statement`);
    await Promise.all([owner, earner, otherTrainer, manager, outsider].map(page => page.context().close()));
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, { recursive: true, force: true });
}
