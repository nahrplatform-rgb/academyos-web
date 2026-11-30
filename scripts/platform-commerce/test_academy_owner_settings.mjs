import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium, expect } from '@playwright/test';

const root = resolve(import.meta.dirname, '../..');
const component = resolve(root, 'apps/web/src/components/platform-academy-billing-settings.tsx');
const baseline = process.env.ACADEMY_SETTINGS_BASELINE;
const compiled = await build({
  stdin: {
    contents: `
      import React, {useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import Settings from ${JSON.stringify(component)};
      const reads = [], commands = [];
      const read = fields => new Promise((resolve, reject) => reads.push({fields, resolve, reject}));
      const command = (action, fields) => new Promise(resolve => commands.push({action, fields, resolve}));
      function Harness() {
        const [refresh, setRefresh] = useState(0);
        const [allowed, setAllowed] = useState(true);
        const [academy, setAcademy] = useState('academy-a');
        window.fixture = {
          reads: () => reads.map(({fields}) => fields),
          commands: () => commands.map(({action, fields}) => ({action, fields})),
          resolveRead: (index, value) => reads[index].resolve(value),
          rejectRead: index => reads[index].reject(new Error('unavailable')),
          resolveCommand: (index, result) => commands[index].resolve(result),
          refresh: () => setRefresh(value => value + 1), setAllowed, setAcademy,
        };
        const t = (en, ar) => window.testLocale === 'ar' ? ar : en;
        return <Settings {...{academy, t, allowed, refresh, read, command}} />;
      }
      createRoot(document.getElementById('root')).render(<Harness />);
    `,
    resolveDir: root,
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  jsx: 'automatic',
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: baseline ? [{ name: 'baseline-component', setup(builder) {
    builder.onLoad({ filter: /platform-academy-billing-settings\.tsx$/ }, async () => ({
      contents: await readFile(baseline, 'utf8'), loader: 'tsx', resolveDir: resolve(root, 'apps/web/src/components'),
    }));
  } }] : [],
});

const settings = (overrides = {}) => ({
  profile: { billingName: 'Saved academy', billingEmail: 'saved@example.invalid' },
  preferences: { billingReminders: true },
  revision: 1,
  cancellation: { paidThrough: '2027-03-14', canCancel: true, cancelledAt: null, effectiveOn: null },
  usage: { players: 12, branches: 2, staff: 5, storageBytes: null, storageLimitBytes: 1_000_000, storageMeasuredOn: null },
  ...overrides,
});
const planChanges = {
  academyId: 'academy-a',
  requests: [
    { id: 'accepted-1', status: 'accepted', changeType: 'price_increase', effectiveOn: '2027-03-15',
      acceptedAt: '2026-11-30T12:00:00Z', fromVersion: 1, toVersion: 2,
      currentPrice: 10000, newPrice: 12000, currentProgramLimit: 5, newProgramLimit: 5 },
    { id: 'pending-1', status: 'pending', effectiveOn: '2099-01-01',
      fromVersion: 2, toVersion: 3, currentPrice: 12000, newPrice: 90000,
      currentProgramLimit: 5, newProgramLimit: 2 },
  ],
};

const browser = await chromium.launch();
try {
  for (const locale of ['en', 'ar']) {
    const ar = locale === 'ar';
    const t = (en, arabic) => ar ? arabic : en;
    const page = await browser.newPage({ viewport: ar ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
    await page.setContent(`<html lang="${locale}" dir="${ar ? 'rtl' : 'ltr'}"><body><main id="root"></main></body></html>`);
    await page.evaluate(value => { window.testLocale = value; }, locale);
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    const button = (en, arabic) => page.getByRole('button', { name: t(en, arabic), exact: true });
    const field = (en, arabic) => page.getByLabel(t(en, arabic), { exact: true });
    const name = field('Billing name', 'اسم الفوترة');
    const email = field('Billing email', 'البريد الإلكتروني للفوترة');
    const save = button('Save billing settings', 'حفظ إعدادات الفوترة');
    const cancel = button('Cancel renewal', 'إلغاء التجديد');
    const reads = () => page.evaluate(() => window.fixture.reads());
    const commands = () => page.evaluate(() => window.fixture.commands());
    async function nextRead(action, start) {
      await expect.poll(async () => (await reads()).slice(start).some(item => item.action === action)).toBe(true);
      return (await reads()).findIndex((item, index) => index >= start && item.action === action);
    }
    async function refreshSettings(value) {
      const before = (await reads()).length;
      await page.evaluate(() => window.fixture.refresh());
      const index = await nextRead('owner_settings_context', before);
      if (value !== undefined) await page.evaluate(({ index, value }) => window.fixture.resolveRead(index, value), { index, value });
      return index;
    }
    async function resolveRead(index, value) {
      await page.evaluate(({ index, value }) => window.fixture.resolveRead(index, value), { index, value });
    }
    async function rejectRead(index) {
      await page.evaluate(index => window.fixture.rejectRead(index), index);
    }

    const first = await nextRead('owner_settings_context', 0);
    await resolveRead(first, settings());
    await expect(name).toHaveValue('Saved academy');
    assert.equal((await reads()).some(item => item.action === 'plan_change_context'), false, 'plan terms are loaded only on request');
    await expect(page.getByText(t('Measurement unavailable', 'بيانات القياس غير متاحة'))).toBeVisible();
    if (!baseline) await expect(page.getByText(t('This preference can be saved, but automatic notification delivery is not yet available. It does not control critical notices.',
      'يمكن حفظ هذا التفضيل، لكن إرسال الإشعارات تلقائياً غير متاح بعد. لا يتحكم هذا الخيار في الإشعارات الأساسية.'))).toBeVisible();

    await name.fill('My unsaved academy');
    await email.fill('mine@example.invalid');
    const unchangedRead = await refreshSettings();
    if (!baseline) {
      await expect(save).toBeDisabled();
      await expect(cancel).toBeDisabled();
    }
    await resolveRead(unchangedRead, settings());
    await expect(name).toHaveValue('My unsaved academy');
    await expect(email).toHaveValue('mine@example.invalid');
    await expect(save).toBeEnabled();

    const oldRead = await refreshSettings();
    const newestRead = await refreshSettings();
    const remote = settings({ revision: 2, profile: { billingName: 'Changed elsewhere', billingEmail: 'other@example.invalid' },
      preferences: { billingReminders: false } });
    await resolveRead(newestRead, remote);
    await expect(page.getByText('Changed elsewhere', { exact: true })).toBeVisible();
    await expect(name).toHaveValue('My unsaved academy');
    await expect(save).toBeDisabled();
    await resolveRead(oldRead, settings());
    await expect(page.getByText('Changed elsewhere', { exact: true })).toBeVisible();
    await button('Keep my edits', 'الاحتفاظ بتعديلاتي').click();
    await expect(save).toBeEnabled();
    await save.click();
    await expect.poll(async () => (await commands()).length).toBe(1);
    assert.deepEqual((await commands())[0], {
      action: 'owner_settings_save',
      fields: { revision: 2, profile: { billingName: 'My unsaved academy', billingEmail: 'mine@example.invalid' },
        preferences: { billingReminders: true } },
    });
    await page.evaluate(() => window.fixture.resolveCommand(0, true));
    const saved = settings({ revision: 3, profile: { billingName: 'My unsaved academy', billingEmail: 'mine@example.invalid' } });
    await refreshSettings(saved);
    await expect(save).toBeDisabled();

    await name.fill('Another draft');
    const review = settings({ revision: 4, profile: { billingName: 'Latest saved', billingEmail: 'latest@example.invalid' },
      preferences: { billingReminders: false } });
    await refreshSettings(review);
    await expect(button('Use saved settings', 'استخدام الإعدادات المحفوظة')).toBeVisible();
    await button('Use saved settings', 'استخدام الإعدادات المحفوظة').click();
    await expect(name).toHaveValue('Latest saved');
    await expect(save).toBeDisabled();

    await name.fill('Keep during retry');
    const failedRead = await refreshSettings();
    await rejectRead(failedRead);
    await expect(name).toHaveCount(0);
    await expect(button('Retry billing settings', 'إعادة تحميل إعدادات الفوترة')).toBeVisible();
    const beforeRetry = (await reads()).length;
    await button('Retry billing settings', 'إعادة تحميل إعدادات الفوترة').click();
    await resolveRead(await nextRead('owner_settings_context', beforeRetry), review);
    await expect(name).toHaveValue('Keep during retry');

    const beforeChanges = (await reads()).length;
    await button('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة').focus();
    await button('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة').press('Enter');
    await expect(button('Hide plan change terms', 'إخفاء تفاصيل تغييرات الخطة')).toHaveAttribute('aria-expanded', 'true');
    const changesRead = await nextRead('plan_change_context', beforeChanges);
    await resolveRead(changesRead, planChanges);
    await expect(page.getByText(/100\.00 → 120\.00/)).toBeVisible();
    await expect(page.getByText(/2027-03-15/)).toBeVisible();
    await expect(page.getByText(/120\.00 → 900\.00/)).toBeVisible();
    await expect(page.getByText(/2099-01-01/)).toBeVisible();
    await expect(page.getByText(t('Awaiting your decision', 'بانتظار قرارك'), { exact: false })).toBeVisible();

    const beforeRefresh = (await reads()).length;
    await page.evaluate(() => window.fixture.refresh());
    const settingsRead = await nextRead('owner_settings_context', beforeRefresh);
    const changesRefresh = await nextRead('plan_change_context', beforeRefresh);
    await expect(page.getByText(/100\.00 → 120\.00/)).toHaveCount(0);
    await resolveRead(settingsRead, review);
    await rejectRead(changesRefresh);
    await expect(page.getByText(t('Could not load plan change terms. Close and reopen this section to retry.',
      'تعذر تحميل تفاصيل تغييرات الخطة. أغلق هذا القسم وأعد فتحه للمحاولة مجدداً.'))).toBeVisible();
    await button('Hide plan change terms', 'إخفاء تفاصيل تغييرات الخطة').press('Enter');
    await expect(button('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة')).toHaveAttribute('aria-expanded', 'false');
    const beforeWrongScope = (await reads()).length;
    await button('Review plan change terms', 'مراجعة تفاصيل تغييرات الخطة').click();
    await resolveRead(await nextRead('plan_change_context', beforeWrongScope), { ...planChanges, academyId: 'academy-b' });
    await expect(page.getByText(t('Could not load plan change terms. Close and reopen this section to retry.',
      'تعذر تحميل تفاصيل تغييرات الخطة. أغلق هذا القسم وأعد فتحه للمحاولة مجدداً.'))).toBeVisible();
    await expect(page.getByText(/100\.00 → 120\.00/)).toHaveCount(0);

    await cancel.click();
    await expect(page.getByText(/2027-03-14/).first()).toBeVisible();
    await expect(page.getByText(t('Your unsaved billing settings will not be saved by this action.',
      'لن يحفظ هذا الإجراء إعدادات الفوترة غير المحفوظة.'))).toBeVisible();
    await expect(page.getByText(t('Invoices and payment history remain available. This action does not determine or issue a refund.',
      'تبقى الفواتير وسجل المدفوعات متاحين. لا يحدد هذا الإجراء استرداداً ولا يصرفه.'))).toBeVisible();
    await button('Confirm cancellation', 'تأكيد الإلغاء').click();
    await expect.poll(async () => (await commands()).length).toBe(2);
    assert.deepEqual((await commands())[1], { action: 'owner_cancel_renewal', fields: { revision: 4 } });
    await page.evaluate(() => { window.fixture.setAllowed(false); window.fixture.resolveCommand(1, false); });
    await expect(button('Confirm cancellation', 'تأكيد الإلغاء')).toBeDisabled();
    assert.equal((await commands()).length, 2, 'a failed or unknown operation is not resubmitted by this component');
    const cancelled = settings({ ...review, revision: 5, cancellation: {
      paidThrough: '2027-03-14', canCancel: false, cancelledAt: '2026-11-30T12:00:00Z', effectiveOn: '2027-03-15',
    } });
    await page.evaluate(() => window.fixture.setAllowed(true));
    await refreshSettings(cancelled);
    await expect(page.getByText(t('Renewal is cancelled. Access continues through', 'تم إلغاء التجديد. يستمر الوصول حتى'), { exact: false })).toBeVisible();
    await expect(page.getByText(t('Cancellation effective on', 'تاريخ سريان الإلغاء'), { exact: false })).toContainText('2027-03-15');
    await expect(name).toHaveValue('Keep during retry');
    await expect(cancel).toHaveCount(0);

    await page.evaluate(() => window.fixture.setAllowed(false));
    await expect(save).toBeDisabled();
    const beforeScope = (await reads()).length;
    await page.evaluate(() => window.fixture.setAcademy('academy-b'));
    await expect(name).toHaveCount(0);
    const otherScope = await nextRead('owner_settings_context', beforeScope);
    await resolveRead(otherScope, settings({ profile: { billingName: 'Other academy', billingEmail: 'b@example.invalid' },
      cancellation: { paidThrough: null, canCancel: false, cancelledAt: null, effectiveOn: null } }));
    await expect(name).toHaveValue('Other academy');
    await expect(cancel).toHaveCount(0);
    await expect(save).toBeDisabled();
    await page.close();
    console.log(`PASS ${locale}: actual billing settings component, draft refresh/review, plan change terms, paid-through cancellation and scoped recovery states`);
  }
} finally {
  await browser.close();
}
