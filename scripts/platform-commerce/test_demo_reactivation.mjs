// Exercise the real components in an isolated browser. The parent command and
// preview reader are controlled doubles; server authority and operation replay
// are covered separately by the connected commerce and PostgreSQL suites.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '../..');
const previewPath = resolve(root, 'apps/web/src/components/platform-demo-preview.tsx');
const actionsPath = resolve(root, 'apps/web/src/components/platform-demo-lifecycle-actions.tsx');
const source = await readFile(actionsPath, 'utf8');
const css = await readFile(resolve(root, 'apps/web/src/app/globals.css'), 'utf8');
const evidence = process.env.DEMO_UI_EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive: true });

// The double records exactly what the actual component hands to its parent.
// Deferred reads let the test settle old and new requests in a chosen order.
const harness = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import Actions from ${JSON.stringify(actionsPath)};
  import Preview from ${JSON.stringify(previewPath)};
  const operations = [], reads = [], pending = new Map();
  function read(fields) {
    const id = reads.length + 1;
    reads.push({ id, ...fields });
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  }
  function sample(name) {
    return { academyName: name, branch: { en: 'Main branch', ar: 'الفرع الرئيسي' },
      players: [{ id: 1, en: 'Fictional player', ar: 'لاعب افتراضي', age: 10, group: 1, status: 'active', gender: 'male' }],
      classes: [], sessions: [], attendance: [], staff: [], invoices: [],
      reports: { roster: 1, present: 0, absent: 0, late: 0 } };
  }
  function App() {
    const [state, setState] = React.useState({ academy: 'demo-a', status: 'active', allowed: true, canReactivate: true, locale: 'en' });
    React.useEffect(() => { window.__patchDemo = value => setState(current => ({ ...current, ...value })); }, []);
    const t = (en, ar) => state.locale === 'ar' ? ar : en;
    return <main dir={state.locale === 'ar' ? 'rtl' : 'ltr'}>
      <p data-testid="scope">{state.academy}</p>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <Actions demo={{ academyId: state.academy, status: state.status }} allowed={state.allowed}
          canReactivate={state.canReactivate} t={t}
          run={(action, operation, academy) => operations.push({ action, operation, academy })} />
      </div>
      {state.status === 'active' && <Preview academy={state.academy} read={read} t={t} />}
    </main>;
  }
  window.__demo = {
    operations: () => operations, reads: () => reads,
    resolve: (id, name) => { const item = pending.get(id); if (!item) throw Error('unknown read'); pending.delete(id); item.resolve(sample(name)); },
    reject: id => { const item = pending.get(id); if (!item) throw Error('unknown read'); pending.delete(id); item.reject(Error('denied')); },
  };
  createRoot(document.getElementById('root')).render(<App />);
`;

async function bundle(negative = false) {
  const result = await build({
    stdin: { contents: harness, resolveDir: root, loader: 'tsx' },
    tsconfig: resolve(root, 'apps/web/tsconfig.json'),
    bundle: true, write: false, format: 'iife', jsx: 'automatic',
    plugins: negative ? [{ name: 'previous-scope-behaviour', setup(builder) {
      builder.onLoad({ filter: /platform-demo-preview\.tsx$/ }, async args => {
        const original = await readFile(args.path, 'utf8');
        const marker = 'key={academy}';
        assert.equal(original.split(marker).length, 2, 'scope negative control must change exactly one key');
        return { contents: original.replace(marker, 'key="previous-behaviour"'), loader: 'tsx', resolveDir: dirname(args.path) };
      });
    } }] : [],
  });
  return result.outputFiles[0].text;
}

const labels = {
  en: { hold: 'Hold demo', reactivate: 'Reactivate demo', remove: 'Delete demo', open: 'Preview fictional demo',
    close: 'Close preview', refresh: 'Refresh preview', retry: 'Try again', region: 'Fictional demo preview' },
  ar: { hold: 'إيقاف العرض', reactivate: 'إعادة تفعيل العرض', remove: 'حذف العرض', open: 'معاينة العرض التجريبي الافتراضي',
    close: 'إغلاق المعاينة', refresh: 'تحديث المعاينة', retry: 'إعادة المحاولة', region: 'معاينة العرض الافتراضي' },
};

test('synthetic demo components: lifecycle, preview and scope', async t => {
  const [currentBundle, negativeBundle] = await Promise.all([bundle(), bundle(true)]);
  const server = createServer((request, response) => {
    if (request.url === '/current.js' || request.url === '/previous.js') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(request.url === '/previous.js' ? negativeBundle : currentBundle);
      return;
    }
    response.setHeader('Content-Type', 'text/html');
    response.end(`<!doctype html><html><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style><div id="root"></div><script src="${request.url === '/previous' ? '/previous.js' : '/current.js'}"></script></html>`);
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  let browser;
  try {
    browser = await chromium.launch();
    const origin = `http://127.0.0.1:${server.address().port}`;
    const openPage = async (path = '/') => {
      const page = await browser.newPage();
      await page.goto(origin + path);
      await expect(page.getByTestId('scope')).toHaveText('demo-a');
      return page;
    };
    const patch = (page, value) => page.evaluate(value => window.__patchDemo(value), value);
    const reads = page => page.evaluate(() => window.__demo.reads());
    const operations = page => page.evaluate(() => window.__demo.operations());
    const settle = (page, id, name) => page.evaluate(({ id, name }) => window.__demo.resolve(id, name), { id, name });
    const button = (page, name) => page.getByRole('button', { name, exact: true });

    await t.test('component does not initiate delivery or conversion', () => {
      assert.doesNotMatch(source, /fetch\(|\b(?:convert_demo|use_invitation|set_demo_delivery|create_demo)\b/);
    });

    for (const locale of ['en', 'ar']) {
      await t.test(`${locale}: state-specific actions, permissions and consequences`, async () => {
        const page = await openPage();
        const text = labels[locale];
        try {
          await page.setViewportSize(locale === 'ar' ? { width: 390, height: 844 } : { width: 1280, height: 900 });
          await patch(page, { locale, allowed: false });
          await expect(page.locator('main')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
          const hold = button(page, text.hold);
          await expect(hold).toBeDisabled();
          await expect(hold).toHaveAccessibleDescription(locale === 'ar'
            ? 'يوقف التعليق المعاينة ويحفظ البيانات الافتراضية.'
            : 'Holding pauses the preview and preserves the fictional snapshot.');
          await hold.evaluate(element => element.click());
          assert.deepEqual(await operations(page), []);
          await patch(page, { allowed: true });
          await hold.focus();
          await expect(hold).toBeFocused();
          await page.keyboard.press('Enter');
          await expect.poll(() => operations(page).then(items => items.length)).toBe(1);
          await patch(page, { status: 'held' });
          await expect(button(page, text.hold)).toHaveCount(0);
          const reactivate = button(page, text.reactivate);
          const remove = button(page, text.remove);
          await expect(reactivate).toBeVisible();
          await expect(remove).toBeVisible();
          await expect(reactivate).toHaveAccessibleDescription(locale === 'ar'
            ? /لا تمنح المهتم صلاحية الوصول أو ترسل رسالة/ : /does not give a prospect access or send a message/);
          await expect(remove).toHaveAccessibleDescription(locale === 'ar'
            ? /إزالة البيانات الافتراضية مع الاحتفاظ بسجل العمليات/ : /Deleting removes the snapshot and keeps the lifecycle audit/);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
          if (evidence) await page.screenshot({ path: join(evidence, `demo-held-${locale}.png`) });
          await reactivate.click();
          await remove.click();
          const sent = await operations(page);
          assert.deepEqual(sent.map(item => [item.action, item.academy]), [
            ['hold_demo', 'demo-a'], ['reactivate_demo', 'demo-a'], ['delete_demo', 'demo-a'],
          ]);
          assert.equal(new Set(sent.map(item => item.operation)).size, 3);
          for (const item of sent) assert.match(item.operation, /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
          await patch(page, { allowed: false });
          await expect(reactivate).toBeDisabled();
          await expect(remove).toBeDisabled();
          await reactivate.evaluate(element => element.click());
          await remove.evaluate(element => element.click());
          assert.equal((await operations(page)).length, 3);
          await patch(page, { allowed: true, canReactivate: false });
          await expect(reactivate).toHaveCount(0);
          await expect(remove).toBeEnabled();
          await expect(page.locator('main')).toContainText(locale === 'ar' ? 'إعادة التفعيل غير متاحة حالياً.' : 'Reactivation is currently unavailable.');
          await patch(page, { status: 'deleted', canReactivate: true });
          await expect(remove).toHaveCount(0);
          await expect(reactivate).toHaveCount(0);
          await expect(page.locator('main')).toContainText(locale === 'ar' ? 'حُذفت البيانات الافتراضية.' : 'The fictional snapshot has been deleted.');
          assert.equal((await operations(page)).length, 3);
        } finally { await page.close(); }
      });

      await t.test(`${locale}: preview refresh masks old data and restores focus on close`, async () => {
        const page = await openPage();
        const text = labels[locale];
        try {
          await page.setViewportSize(locale === 'ar' ? { width: 390, height: 844 } : { width: 1280, height: 900 });
          await patch(page, { locale });
          const open = button(page, text.open);
          await open.click();
          const region = page.getByRole('region', { name: text.region });
          await expect(region).toHaveAttribute('aria-busy', 'true');
          assert.deepEqual(await reads(page), [{ id: 1, action: 'demo_preview', academy: 'demo-a' }]);
          await settle(page, 1, 'Fictional A');
          await expect(region).toContainText('Fictional A');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
          if (evidence) await page.screenshot({ path: join(evidence, `demo-preview-${locale}.png`) });
          const refresh = button(page, text.refresh);
          await refresh.focus();
          await page.keyboard.press('Enter');
          await expect(region).toHaveAttribute('aria-busy', 'true');
          await expect(region).not.toContainText('Fictional A');
          await expect(refresh).toHaveAttribute('aria-disabled', 'true');
          await expect(refresh).toBeFocused();
          await page.keyboard.press('Enter');
          assert.equal((await reads(page)).length, 2, 'pending refresh must not issue another read');
          await page.evaluate(() => window.__demo.reject(2));
          await expect(region.getByRole('alert')).toBeVisible();
          await expect(region).not.toContainText('Fictional A');
          await expect(refresh).toBeFocused();
          await button(page, text.retry).click();
          await settle(page, 3, 'Fictional A refreshed');
          await expect(region).toContainText('Fictional A refreshed');
          assert.deepEqual((await reads(page)).map(({ action, academy }) => [action, academy]),
            Array(3).fill(['demo_preview', 'demo-a']));
          await button(page, text.close).focus();
          await page.keyboard.press('Enter');
          await expect(region).toHaveCount(0);
          await expect(open).toBeFocused();
          await expect(open).toHaveAttribute('aria-expanded', 'false');
        } finally { await page.close(); }
      });
    }

    await t.test('a changed scope cannot reopen a prior preview without a new read', async () => {
      const page = await openPage();
      try {
        await button(page, labels.en.open).click();
        await settle(page, 1, 'Fictional A');
        await expect(page.getByRole('region')).toContainText('Fictional A');
        await patch(page, { academy: 'demo-b' });
        await expect(page.getByTestId('scope')).toHaveText('demo-b');
        await expect(page.getByRole('region')).toHaveCount(0);
        await patch(page, { academy: 'demo-a' });
        await expect(page.getByTestId('scope')).toHaveText('demo-a');
        await expect(page.getByRole('region')).toHaveCount(0);
        await expect(button(page, labels.en.open)).toHaveAttribute('aria-expanded', 'false');
        assert.equal((await reads(page)).length, 1);
        await button(page, labels.en.open).click();
        assert.deepEqual(await reads(page), [
          { id: 1, action: 'demo_preview', academy: 'demo-a' },
          { id: 2, action: 'demo_preview', academy: 'demo-a' },
        ]);
        await settle(page, 2, 'Fresh A');
        await expect(page.getByRole('region')).toContainText('Fresh A');
      } finally { await page.close(); }
    });

    await t.test('negative control reproduces the previous scope-return bug', async () => {
      const page = await openPage('/previous');
      try {
        await button(page, labels.en.open).click();
        await settle(page, 1, 'Stale A');
        await expect(page.getByRole('region')).toContainText('Stale A');
        await patch(page, { academy: 'demo-b' });
        await expect(page.getByTestId('scope')).toHaveText('demo-b');
        await expect(page.getByRole('region')).toHaveCount(0);
        await patch(page, { academy: 'demo-a' });
        await expect(page.getByTestId('scope')).toHaveText('demo-a');
        await expect(page.getByRole('region')).toContainText('Stale A');
        assert.equal((await reads(page)).length, 1);
      } finally { await page.close(); }
    });

    await t.test('late reads after close, scope change and unmount cannot restore an obsolete preview', async () => {
      const page = await openPage();
      try {
        await button(page, labels.en.open).click();
        await button(page, labels.en.close).click();
        await button(page, labels.en.open).click();
        await settle(page, 1, 'Closed A');
        await expect(page.getByRole('region')).not.toContainText('Closed A');
        await settle(page, 2, 'Current A');
        await expect(page.getByRole('region')).toContainText('Current A');
        await button(page, labels.en.close).click();
        await button(page, labels.en.open).click();
        await patch(page, { academy: 'demo-b' });
        await expect(page.getByTestId('scope')).toHaveText('demo-b');
        await button(page, labels.en.open).click();
        await settle(page, 3, 'Late A');
        await expect(page.getByRole('region')).not.toContainText('Late A');
        await settle(page, 4, 'Current B');
        await expect(page.getByRole('region')).toContainText('Current B');
        await button(page, labels.en.refresh).click();
        await patch(page, { status: 'held' });
        await expect(button(page, labels.en.open)).toHaveCount(0);
        await settle(page, 5, 'Unmounted B');
        await patch(page, { status: 'active' });
        await expect(button(page, labels.en.open)).toHaveAttribute('aria-expanded', 'false');
        await expect(page.getByRole('region')).toHaveCount(0);
        assert.deepEqual((await reads(page)).map(item => item.academy), ['demo-a', 'demo-a', 'demo-a', 'demo-b', 'demo-b']);
      } finally { await page.close(); }
    });
  } finally {
    if (browser) await browser.close();
    await new Promise(done => server.close(done));
  }
});
