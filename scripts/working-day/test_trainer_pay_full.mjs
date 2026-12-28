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
  fixture = await ownerFixture(root, temp, { compensation: true });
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
      coverage: ['Session coverage', 'تغطية الحصص'],
      terms: ['Pay terms', 'شروط الأجر'],
      run: ['Payroll run', 'مسير المستحقات'],
      statement: ['Payouts & payslip', 'الصرف وكشف الراتب'],
    };
    const ownerMain = owner.getByRole('main');
    const tab = id => ownerMain.locator('.ao-pill-tabs').getByRole('button', { name: t(...sections[id]), exact: true });
    async function showSection(id) {
      await tab(id).click();
      await expect(owner).toHaveURL(new RegExp(`[?&]section=${id}(?:&|$)`));
      await expect(tab(id)).toHaveAttribute('aria-current', 'page');
    }
    const runCard = ownerMain.locator('section.ao-card').filter({
      has: owner.getByRole('heading', { name: t(...sections.run), exact: true }),
    });
    const statementCard = ownerMain.locator('section.ao-card').filter({
      has: owner.getByRole('heading', { name: t('Payouts & payslip', 'المدفوعات وكشف الراتب'), exact: true }),
    });
    async function captureOwnerState(directory, name) {
      if (!directory) return;
      for (const [width, height] of [[1440, 900], [390, 844]]) {
        await owner.setViewportSize({ width, height });
        for (const theme of ['light', 'dark']) {
          const dark = await owner.locator('body').evaluate(el => el.classList.contains('dark'));
          if (dark !== (theme === 'dark')) {
            await button(owner, 'Toggle theme', 'تبديل المظهر').click();
          }
          if (theme === 'dark') await expect(owner.locator('body')).toHaveClass(/dark/);
          else await expect(owner.locator('body')).not.toHaveClass(/dark/);
          await expect.poll(() => owner.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
            message: `${locale} ${name} ${width}px ${theme} has no document overflow`,
          }).toBeLessThanOrEqual(1);
          await owner.screenshot({ path: resolve(directory, `${name}-${locale}-${width}-${theme}.png`) });
        }
      }
      await owner.setViewportSize({ width: 1440, height: 900 });
    }
    async function captureRunState(state, status) {
      await expect(runCard).toContainText(t(`Status: ${status}`, `الحالة: ${status}`));
      await captureOwnerState(s43VisualDir, `run-${state}`);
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
      if (page === owner) {
        await expect(page.getByText(t('Unconfirmed payroll operation pending reconciliation.', 'توجد عملية مستحقات غير مؤكدة بانتظار المطابقة.'), { exact: true })).toBeHidden();
      } else await idle(page);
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
      await expect(ownerMain.getByText(t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية قبل الإعادة.'), { exact: true })).toBeVisible();
      await owner.reload();
      const [recovered] = await Promise.all([
        waitAction(owner, 'operation'), button(owner, 'Check original operation', 'التحقق من العملية الأصلية').click(),
      ]);
      assert.equal(recovered.request().postDataJSON().operation, original.operation);
      assert.deepEqual((await recovered.json()).data, committed);
      await expect(owner.getByText(t('Operation reconciled.', 'تمت مطابقة العملية.'), { exact: false }).last()).toBeVisible();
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
      const control = ownerMain.locator('.ao-head-actions select');
      await expect(control.locator(`option[value="${trainer}"]`)).toHaveCount(1);
      if (await control.inputValue() !== trainer) {
        const response = owner.waitForResponse(reply =>
          new URL(reply.url()).pathname === endpoint &&
          reply.request().postDataJSON()?.action === 'context' &&
          reply.request().postDataJSON()?.staff === trainer);
        await control.selectOption(trainer);
        assert.equal((await response).status(), 200);
      }
      await expect(control).toHaveValue(trainer);
    }

    await owner.goto(`${workspace}/trainer-compensation?month=${month}`);
    await expect(owner).toHaveURL(`${workspace}/trainer-compensation?month=${month}`);
    await expect(ownerMain.getByRole('heading', { level: 1, name: t('Trainer Pay', 'مستحقات المدربين'), exact: true })).toBeVisible();
    await expect(ownerMain).toHaveCSS('direction', locale === 'ar' ? 'rtl' : 'ltr');
    await selectTrainer();
    await call(earner, { action: 'context', view: 'owner', month }, 403);
    await call(earner, { action: 'context', view: 'trainer', month, staff: other }, 422);
    await call(outsider, { action: 'context', view: 'owner', month }, 403);
    assert.equal((await context(earner, 'trainer')).run, null);

    for (const [start, rate] of [['2026-11-01', '100'], ['2026-11-16', '120']]) {
      await button(owner, 'Set pay terms', 'تعيين شروط الأجر').click();
      await field(owner, 'Start date', 'تاريخ البدء').fill(start);
      await field(owner, 'Session rate', 'أجر الحصة').fill(rate);
      const saveTerms = button(owner, 'Save pay terms', 'حفظ شروط الأجر');
      await clickCommand(owner, 'terms', saveTerms);
      await expect(saveTerms).toBeHidden();
    }
    if (s42VisualDir) {
      for (const id of Object.keys(sections)) {
        await showSection(id);
        await captureOwnerState(s42VisualDir, `task-${id}`);
      }
    }
    await showSection('run');
    await showSection('statement');
    await owner.goBack();
    await expect(owner).toHaveURL(/[?&]section=run(?:&|$)/);
    await expect(tab('run')).toHaveAttribute('aria-current', 'page');
    await owner.goForward();
    await expect(owner).toHaveURL(/[?&]section=statement(?:&|$)/);
    await expect(tab('statement')).toHaveAttribute('aria-current', 'page');
    await showSection('coverage');
    const coverageRegion = ownerMain.getByRole('region', { name: t(...sections.coverage), exact: true });
    await owner.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => ownerMain.evaluate(el => el.getBoundingClientRect().width)).toBe(390);
    await expect(coverageRegion).toHaveAttribute('tabindex', '0');
    await coverageRegion.focus();
    await expect(coverageRegion).toBeFocused();
    await expect.poll(() => coverageRegion.evaluate(el => el.scrollWidth - el.clientWidth)).toBeGreaterThan(0);
    await coverageRegion.evaluate(el => { el.scrollLeft = 0; });
    await coverageRegion.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect.poll(() => coverageRegion.evaluate(el => Math.abs(el.scrollLeft))).toBeGreaterThan(0);
    await owner.setViewportSize({ width: 1440, height: 900 });
    const coverageRow = day => ownerMain.getByRole('row').filter({ hasText: day });
    await call(owner, commandBody('coverage', { event: foreign.events.overnight.id, staff: trainer, status: 'present', version: 0 }), 403);
    await call(owner, commandBody('coverage', { event: events.cancelled.id, staff: trainer, status: 'present', version: 0 }), 403);
    const missingOriginal = randomUUID();
    assert.equal((await call(owner, commandBody('operation', {}, missingOriginal))).cancelled, true);
    await call(owner, commandBody('prepare', { staff: trainer, month }, missingOriginal), 409);
    await showSection('run');
    await clickCommand(owner, 'prepare', button(owner, 'Prepare run', 'تجهيز المسير'), 409);
    await showSection('coverage');

    for (const [key, status] of [['overnight', 'present'], ['short', 'present'], ['absent', 'absent']]) {
      const row = coverageRow(events[key].day);
      const action = status === 'present' ? t('Present', 'حاضر') : t('Absent', 'غائب');
      await clickCommand(owner, 'coverage', row.getByRole('button', { name: action, exact: true }));
      await expect(row).toContainText(status);
    }
    const substitute = coverageRow(events.substitute.day).getByRole('button', {name: t('Use substitute','تعيين بديل')});
    await clickCommand(owner,'coverage',substitute);
    await owner.reload();
    await selectTrainer();
    await showSection('run');
    const preparation = await recoverLostReply('prepare', button(owner, 'Prepare run', 'تجهيز المسير'));
    await selectTrainer();
    await captureRunState('prepared', 'draft');
    const earnings = runCard.getByRole('region', { name: t('Earning lines', 'تفاصيل المستحقات'), exact: true });
    await expect(earnings).toHaveAttribute('tabindex', '0');
    const earningAction = earnings.getByRole('row').filter({ hasText: events.overnight.day }).getByRole('button');
    await earningAction.focus();
    await earningAction.press('Enter');
    await expect(owner).toHaveURL(/[?&]section=coverage(?:&|$)/);
    const returnAction = coverageRow(events.overnight.day).getByRole('button', {
      name: t('Back to earnings review', 'العودة إلى مراجعة المستحقات'), exact: true,
    });
    await expect(returnAction).toBeFocused();
    await expect(coverageRow(events.overnight.day)).toHaveClass(/ao-payroll-source-row/);
    await returnAction.press('Enter');
    await expect(owner).toHaveURL(/[?&]section=run(?:&|$)/);
    await expect(earningAction).toBeFocused();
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
    await clickCommand(owner, 'prepare', button(owner, 'Refresh run', 'إعادة التجهيز'));
    snapshot = await context(owner, 'owner', trainer);
    assert.equal(snapshot.run.total, 34000);
    assert.notEqual(snapshot.run.review, approval.review);
    await button(owner, 'Approve run', 'اعتماد المسير').click();
    await field(owner, 'Approval note (required)', 'ملاحظة الاعتماد (مطلوبة)').fill(approval.reason);
    const approveControl = button(owner, 'Confirm approval', 'تأكيد الاعتماد');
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
    await expect(statementCard).toBeVisible();
    await expect(ownerMain.locator(`dl[aria-label="${t('Payroll totals', 'مجاميع المستحقات')}"]`)).toContainText('340.00');
    await showSection('run');
    await captureRunState('approved', 'approved');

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

    await showSection('statement');
    await button(owner, 'Record payout', 'تسجيل صرف').click();
    await field(owner, 'Payout amount', 'مبلغ الصرف').fill('200');
    await field(owner, 'Payout date', 'تاريخ الصرف').fill('2026-11-21');
    await combo(owner, 'Method', 'طريقة الصرف').selectOption('bank');
    await expect(button(owner, 'Confirm payout', 'تأكيد الصرف')).toBeDisabled();
    await field(owner, 'Reference / Handle (required)', 'المرجع / الحساب (مطلوب)').fill('Fictional internal bank reference');
    const payoutConfirmation = owner.getByRole('checkbox', { name: t('I confirm this payout', 'أؤكد هذا الصرف') });
    const payoutControl = button(owner, 'Confirm payout', 'تأكيد الصرف');
    await expect(payoutControl).toBeDisabled();
    await payoutConfirmation.check();
    await expect(payoutControl).toBeEnabled();
    await field(owner, 'Payout amount', 'مبلغ الصرف').fill('201');
    await expect(payoutConfirmation).not.toBeChecked();
    await expect(payoutControl).toBeDisabled();
    await field(owner, 'Payout amount', 'مبلغ الصرف').fill('200');
    await payoutConfirmation.check();
    const original = await recoverLostReply('payout', payoutControl);
    await selectTrainer();
    await call(owner, { ...original, amount: original.amount + 1 }, 409);
    assert.deepEqual(await fixture.db({ action: 'compensation_audit', academy, operation: original.operation }),
      { lines: 3, payouts: 1, operations: 1, audits: 1 });
    let posted = (await context(owner, 'owner', trainer)).run;
    assert.deepEqual([posted.approved, posted.payable, posted.payouts[0].amount], [34000, 14000, 20000]);
    await call(owner, commandBody('payout', { run: posted.id, amount: 14001, method: 'cash', date: '2026-11-21' }), 409);

    await button(owner, 'Record payout', 'تسجيل صرف').click();
    await field(owner, 'Payout date', 'تاريخ الصرف').fill('2026-11-21');
    await field(owner, 'Payout amount', 'مبلغ الصرف').fill('140.01');
    await expect(payoutControl).toBeDisabled();
    await expect(payoutConfirmation).toBeDisabled();
    await expect(owner.getByText(t('Amount exceeds the unpaid balance.', 'المبلغ يتجاوز الرصيد المستحق.'), { exact: true })).toBeVisible();
    await field(owner, 'Payout amount', 'مبلغ الصرف').fill('140.00');
    await payoutConfirmation.check();
    await expect(payoutControl).toBeEnabled();
    await owner.reload();
    await selectTrainer();
    await showSection('run');
    const requestRow = runCard.locator('.ao-alert > div').filter({ hasText: 'Fictional coverage clarification' });
    await requestRow.getByRole('button', { name: t('Adjust line', 'تعديل البند'), exact: true }).click();
    await expect(combo(owner, 'Line', 'البند')).toHaveValue(approved.lines[0].id);
    await field(owner, 'Signed adjustment amount (+/-)', 'مبلغ التعديل (+/-)').fill('-20');
    await field(owner, 'Reason (required)', 'السبب (مطلوب)').fill('Fictional internal reason');
    const adjustment = await clickCommand(owner, 'adjust', button(owner, 'Save adjustment', 'حفظ التعديل'));
    assert.ok(adjustment.id);
    assert.equal((await context(owner, 'owner', trainer)).run.requests.find(item => item.id === request.id)?.status, 'resolved');
    posted = (await context(owner, 'owner', trainer)).run;
    assert.deepEqual([posted.total, posted.approved, posted.payable], [34000, 32000, 12000]);
    assert.deepEqual(posted.lines, approved.lines, 'posted earning history stays immutable');
    assert.equal(posted.requests[0].status, 'resolved');
    const statement = await context(earner, 'trainer');
    assert.equal(statement.run.approved, statement.run.payable + statement.run.payouts.reduce((sum, p) => sum + p.amount, 0));
    assert.doesNotMatch(JSON.stringify(statement), /Fictional internal|Owner verified the sources/);
    await captureRunState('adjusted', 'approved');
    await showSection('statement');
    await expect(statementCard).toContainText('200.00');
    for (const amount of ['320.00', '120.00']) await expect(ownerMain.locator(`dl[aria-label="${t('Payroll totals', 'مجاميع المستحقات')}"]`)).toContainText(amount);
    await captureOwnerState(s42VisualDir, 'approved-statement');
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
