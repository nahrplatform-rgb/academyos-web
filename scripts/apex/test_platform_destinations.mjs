// Isolated Platform Owner destination checks. Uses disposable PostgreSQL and fictional identity.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { ownerFixture } from '../working-day/owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const rgb = value => value.match(/[\d.]+/g).slice(0,3).map(Number);
const luminance = value => {
  const [r,g,b] = rgb(value).map(channel => channel / 255).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126*r + 0.7152*g + 0.0722*b;
};
async function assertStableControl(locator, label) {
  const colors = await locator.evaluate(node => {
    const style = getComputedStyle(node);
    return {
      foreground: style.color,
      background: style.backgroundColor,
      transition: style.transitionProperty,
    };
  });
  const [a,b] = [luminance(colors.foreground), luminance(colors.background)].sort((x,y) => y-x);
  const ratio = (a + 0.05) / (b + 0.05);
  assert.ok(ratio >= 4.5, `${label} contrast ${ratio.toFixed(2)}:1 (${colors.foreground} on ${colors.background})`);
  assert.equal(colors.transition, 'none', `${label} changes theme without a contrasting transition flash`);
}
const temp = await mkdtemp(join(tmpdir(), 'apex-platform-nav-'));
const routes = [
  ['overview', '#commercial-overview', '#commercial-overview'],
  ['academies', '#commercial-academies', '#commercial-academies'],
  ['payment-review', '#commercial-payment-review', '#commercial-payment-review'],
  ['finance', '#commercial-finance', '#commercial-finance'],
  ['catalog', '#commercial-catalog', '#commercial-catalog'],
  ['demos-audit', '#commercial-demos-audit', '#commercial-demos-audit'],
];
const platformViewportWidths = [1440, 1024, 768, 390, 320];
let fixture, browser;
try {
  fixture = await ownerFixture(root, temp, { commerce: true });
  assert.equal(await fixture.db({ action: 'commerce_enable_prepaid' }), true);
  const attention = await fixture.db({ action: 'commerce_seed_attention' });
  const coverage = await fixture.db({ action: 'commerce_seed_covered' });
  assert.equal(await fixture.db({ action: 'commerce_seed_audit', academy: coverage.academy, otherAcademy: attention.academy }), true);
  browser = await chromium.launch();
  const exportOwnerContext = await browser.newContext();
  await exportOwnerContext.addCookies([{ name: 'family-day-actor', value: 'user_other_owner', url: fixture.origin }]);
  const exportResponse = await exportOwnerContext.request.post(`${fixture.origin}/api/platform-commerce`, {
    data: { action: 'owner_request_export', academy: coverage.academy, operation: randomUUID(), scopes: ['billing', 'staff'] },
    headers: { origin: fixture.origin },
  });
  assert.equal(exportResponse.status(), 200, 'Academy Owner can request the allowed synthetic export in their academy');
  const exportJob = (await exportResponse.json()).data;
  assert.equal(exportJob.status, 'queued');
  await exportOwnerContext.close();
  for (const locale of ['en', 'ar']) {
    // The same commerce summaries stay private to Platform Owner. The fixture
    // uses an Academy Owner session and verifies that the signed handler and
    // PostgreSQL read gate return no projection and perform no write.
    const ownerContext = await browser.newContext();
    await ownerContext.addCookies([{ name: 'family-day-actor', value: 'user_owner', url: fixture.origin }]);
    const ownerPage = await ownerContext.newPage();
    for (const [action, rpcName, extra = {}] of [
      ['platform_finance_summary', 'x23_context_v1'],
      ['platform_overview', 'x23_context_v1'],
      ['commercial_audit', 'x30_commercial_audit', { academy: coverage.academy }],
      ['context', 'x23_context_v1', { view: 'platform', academy: attention.academy }],
    ]) {
      const rpcStart = fixture.state.rpcs.length;
      const gateStart = fixture.state.limits.length;
      const response = await ownerPage.request.post(`${fixture.origin}/api/platform-commerce`, {
        data: { action, ...extra }, headers: { origin: fixture.origin },
      });
      assert.equal(response.status(), 403, `${locale} Academy Owner cannot read ${action}`);
      const body = await response.json();
      assert.equal(body.error, 'denied');
      assert.equal('data' in body, false, `${action} denial returns no private projection`);
      assert.deepEqual(fixture.state.rpcs.slice(rpcStart), [rpcName], `${action} uses only its guarded read RPC`);
      assert.deepEqual(fixture.state.limits.slice(gateStart), ['gateway-read'], `${action} performs no gateway write`);
    }
    const demoCreateRpcStart = fixture.state.rpcs.length;
    const demoCreate = await ownerPage.request.post(`${fixture.origin}/api/platform-commerce`, {
      data: { action: 'create_demo', operation: randomUUID(), name: `Denied Academy Owner demo ${locale}` },
      headers: { origin: fixture.origin },
    });
    assert.equal(demoCreate.status(), 403, `${locale} Academy Owner cannot create a Platform Owner demo`);
    const demoCreateBody = await demoCreate.json();
    assert.equal(demoCreateBody.error, 'denied');
    assert.equal('data' in demoCreateBody, false, 'denied demo creation returns no demo data');
    assert.deepEqual(fixture.state.rpcs.slice(demoCreateRpcStart), ['x30_create_demo'],
      'demo creation reaches only the guarded Platform Owner RPC');
    await ownerContext.close();

    const motionDir = process.env.APEX_PLATFORM_MOTION_EVIDENCE ? resolve(root, process.env.APEX_PLATFORM_MOTION_EVIDENCE) : null;
    if (motionDir && locale === 'en') await mkdir(motionDir, { recursive: true });
    const context = await browser.newContext({
      reducedMotion: 'no-preference',
      ...(motionDir && locale === 'en' ? { viewport: { width: 1440, height: 960 }, recordVideo: { dir: motionDir } } : {}),
    });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: fixture.origin });
    await context.addCookies([{ name: 'family-day-actor', value: 'user_platform', url: fixture.origin }]);
    const page = await context.newPage();
    const motionVideo = motionDir && locale === 'en' ? page.video() : null;
    const base = `${fixture.origin}/${locale}/platform/commerce`;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const exportResponseForAcademy = await page.request.post(`${fixture.origin}/api/platform-commerce`, {
      data: { action: 'owner_export_status', academy: coverage.academy }, headers: { origin: fixture.origin },
    });
    assert.equal(exportResponseForAcademy.status(), 200);
    const exportStatus = (await exportResponseForAcademy.json()).data;
    assert.equal(exportStatus.exports.some(job => job.id === exportJob.id && job.status === 'queued'), true,
      `${locale} Platform Owner reads the selected synthetic export request`);
    const exportOtherAcademy = await page.request.post(`${fixture.origin}/api/platform-commerce`, {
      data: { action: 'owner_export_status', academy: attention.academy }, headers: { origin: fixture.origin },
    });
    assert.equal(exportOtherAcademy.status(), 200);
    assert.equal((await exportOtherAcademy.json()).data.exports.some(job => job.id === exportJob.id), false,
      `${locale} export status remains scoped to the selected academy`);
    let auditReads = 0;
    const auditRequests = [];
    let retentionReads = 0;
    let financeSummaryReads = 0;
    let failFirstFinanceSummary = true;
    let failFirstSelectedAudit = true;
    let failFirstFilteredAudit = true;
    const admissionMutations = [];
    page.on('request', request => {
      if (request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
          request.postDataJSON()?.action === 'commercial_audit') {
        auditReads++;
        auditRequests.push(request.postDataJSON());
      }
      if (request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
          request.postDataJSON()?.action === 'owner_export_status') retentionReads++;
      if (request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
          request.postDataJSON()?.action === 'platform_finance_summary') financeSummaryReads++;
      if (new URL(request.url()).pathname === '/api/onboarding' && request.method() === 'POST' &&
          request.postDataJSON()?.action !== 'platform') admissionMutations.push(request.postDataJSON()?.action ?? 'unknown');
    });
    const failOnce = async route => {
      if (route.request().url().endsWith('/api/platform-commerce') &&
          route.request().postDataJSON()?.action === 'commercial_audit' &&
          route.request().postDataJSON()?.academy === coverage.academy && failFirstSelectedAudit) {
        failFirstSelectedAudit = false;
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) });
        return;
      }
      if (route.request().url().endsWith('/api/platform-commerce') &&
          route.request().postDataJSON()?.action === 'commercial_audit' &&
          route.request().postDataJSON()?.filter === 'platform_commerce.owner_request_export' && failFirstFilteredAudit) {
        failFirstFilteredAudit = false;
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) });
        return;
      }
      if (route.request().url().endsWith('/api/platform-commerce') &&
          route.request().postDataJSON()?.action === 'platform_finance_summary' && failFirstFinanceSummary) {
        failFirstFinanceSummary = false;
        await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) });
        return;
      }
      await route.continue();
    };
    await page.route('**/api/platform-commerce', failOnce);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base);
    let nav = page.locator('.workspace-nav-body .workspace-navigation');
    const openNav = async width => {
      nav = width <= 1279
        ? page.locator('.workspace-drawer .workspace-navigation')
        : page.locator('.workspace-nav-body .workspace-navigation');
      if (width <= 1279 && !(await page.locator('.workspace-drawer').isVisible())) {
        await page.getByRole('button', { name: t('Menu', 'القائمة') }).click();
      }
      await expect(nav).toBeVisible();
      return nav;
    };
    nav = await openNav(1440);
    const expectedLabels = [
      t('Academy admission', 'قبول الأكاديمية'),
      t('Business overview', 'نظرة عامة على الأعمال'),
      t('Academies', 'الأكاديميات'),
      t('Payment review', 'مراجعة الدفع'),
      t('Finance', 'المالية'),
      t('Product catalog', 'كتالوج المنتجات'),
      t('Demos and audit', 'العروض والتدقيق'),
    ];
    await expect(nav.getByRole('link')).toHaveCount(7);
    await expect(nav.locator('.nav-group').filter({ hasText: t('Workspace', 'مساحة العمل') })).toHaveCount(1);
    await expect(nav.locator('.nav-group').filter({ hasText: t('Business', 'الأعمال') })).toHaveCount(1);
    await expect(nav.getByRole('link').first()).toHaveAttribute('href', `/${locale}/platform`);
    for (let i = 0; i < routes.length; i++) {
      await expect(nav.getByRole('link').nth(i + 1)).toContainText(expectedLabels[i + 1]);
      await expect(nav.getByRole('link').nth(i + 1)).toHaveAttribute('href', `/${locale}/platform/commerce${routes[i][1]}`);
    }
    const financeSummaryCard = page.locator('.portfolio-counts').getByRole('link', { name: t('Contracted MRR', 'الإيراد الشهري المتكرر المتعاقد عليه') }).locator('xpath=../..');
    await expect(financeSummaryCard).toContainText(t('Financial summary unavailable', 'ملخص المالية غير متاح'));
    await financeSummaryCard.getByRole('button', { name: t('Try again', 'حاول مجدداً') }).click();
    await expect(financeSummaryCard).toContainText(t('Contracted MRR', 'الإيراد الشهري المتكرر المتعاقد عليه'));
    await expect(page.locator('.portfolio-counts')).toContainText(t('Outstanding balance', 'الرصيد المستحق'));
    assert.ok(financeSummaryReads >= 2, 'overview retries its permitted finance summary after a failed read');
    await expect(page.locator('.app-scene').first()).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator('#commercial-overview')).toContainText(t('Academy portfolio', 'محفظة الأكاديميات'));
    await expect(page.locator('#commercial-portfolio tbody tr')).toHaveCount(3);
    await expect(page.locator('#commercial-portfolio thead')).toContainText(t('Status', 'الحالة'));
    await expect(page.locator('#commercial-portfolio thead')).toContainText(t('Monthly price', 'السعر الشهري'));
    await expect(page.locator('#commercial-portfolio thead')).toContainText(t('Due date', 'تاريخ الاستحقاق'));
    const viewIds = ['#commercial-overview', '#commercial-academies', '#commercial-payment-review',
      '#commercial-finance', '#commercial-catalog', '#commercial-demos-audit'];

    // Cover the narrow and intermediate breakpoints called for by Phase 11.7,
    // while retaining the two detailed task runs at desktop and phone sizes.
    for (const width of platformViewportWidths) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : width === 1440 ? 960 : 900 });
      nav = await openNav(width);
      const toggle = page.locator('.theme-toggle:visible').first();
      for (let theme = 0; theme < 2; theme++) {
        if (width <= 1279 && await page.locator('.workspace-drawer').isVisible()) {
          await page.getByRole('dialog').getByRole('button', { name: t('Close', 'إغلاق') }).click();
        }
        const expectedTheme = theme === 1 ? 'dark' : 'light';
        const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
        if (currentTheme !== expectedTheme) await toggle.click();
        assert.equal(await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light'), expectedTheme,
          `${locale} ${width} destination matrix applies its ${expectedTheme} theme`);
        const themeImmediatelyAfterToggle = await page.evaluate(() => ({
          root: document.documentElement.dataset.theme,
          body: document.body.classList.contains('dark') ? 'dark' : 'light',
        }));
        for (let i = 0; i < routes.length; i++) {
          const [key, href] = routes[i];
          await page.evaluate(() => {
            window.__apexSceneBeforeDestination = document.querySelector('.app-scene');
            window.__apexThemeControlBeforeDestination = document.querySelector('.theme-toggle');
          });
          nav = await openNav(width);
          await nav.locator(`a[href$="${href}"]`).click();
          await expect(page).toHaveURL(new RegExp(`${href.replace('#', '\\#')}$`));
          nav = await openNav(width);
          await expect(nav.locator(`a[href$="${href}"]`)).toHaveAttribute('aria-current', 'page');
          await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', `/${locale}/platform/commerce${href}`);
          await assertStableControl(page.locator('.apex-topbar .apex-appearance-btn'), `${locale} ${expectedTheme} appearance control`);
          if (theme === 1) await assertStableControl(page.locator('.apex-topbar .tab.active'), `${locale} dark Platform Owner workspace tab`);
          await expect(page.getByRole('heading', { level: 1, name: expectedLabels[i + 1] })).toBeVisible();
          await expect(page.locator(viewIds[i])).toBeVisible();
          const themeAfterNavigation = await page.evaluate(() => ({
            root: document.documentElement.dataset.theme,
            body: document.body.classList.contains('dark') ? 'dark' : 'light',
            toggles: [...document.querySelectorAll('.theme-toggle')].map(node => node.getAttribute('aria-label')),
            scenePreserved: window.__apexSceneBeforeDestination === document.querySelector('.app-scene'),
            themeControlPreserved: window.__apexThemeControlBeforeDestination === document.querySelector('.theme-toggle'),
            shellCount: document.querySelectorAll('.workspace-window').length,
            location: `${location.pathname}${location.search}${location.hash}`,
          }));
          assert.equal(themeAfterNavigation.root, expectedTheme,
            `${locale} ${width} ${key} retains its root ${expectedTheme} theme after destination navigation: ${JSON.stringify({ ...themeAfterNavigation, themeImmediatelyAfterToggle })}`);
          assert.equal(themeAfterNavigation.body, expectedTheme,
            `${locale} ${width} ${key} retains its ${expectedTheme} theme after destination navigation: ${JSON.stringify({ ...themeAfterNavigation, themeImmediatelyAfterToggle })}`);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false,
            `${locale} ${width} ${expectedTheme} ${key} has no horizontal document overflow`);
          if (width <= 1279) {
            await page.getByRole('dialog').getByRole('button', { name: t('Close', 'إغلاق') }).click();
            await expect(page.locator('.workspace-drawer')).toBeHidden();
          }
          if (key === 'overview') {
            const overview = page.locator('#commercial-overview');
            const snapshotMeta = page.locator('.commercial-heading-meta');
            await expect(snapshotMeta).toContainText(t('Current snapshot', 'البيانات الحالية'));
            await expect(snapshotMeta).toContainText(t('Response received at', 'استُلم الرد الساعة'));
            const receivedTime = snapshotMeta.locator('time');
            await expect(receivedTime).toBeVisible();
            const receivedDateTime = await receivedTime.getAttribute('datetime');
            assert.ok(receivedDateTime && Number.isFinite(Date.parse(receivedDateTime)),
              `${locale} overview exposes the browser-observed successful response time as a valid machine-readable datetime`);
            await expect(page.locator('.commercial-heading a[href="#commercial-payment-review"]')).toHaveCount(0,
              'the overview does not repeat the payment destination beside its linked KPI and attention records');
            await expect(overview.locator('.portfolio-attention-summary a[href="#commercial-claims"], .portfolio-attention-summary a[href="#commercial-invoices"]'))
              .toHaveCount(0, 'the attention list does not repeat queue links already provided by the linked count cards');
            await expect(overview).toContainText(attention.name);
            await expect(overview).toContainText('1000.00');
            await expect(overview).toContainText(attention.due);
            await expect(overview).toContainText(attention.submitted);
            await expect(overview).toContainText(coverage.name);
            await expect(overview.locator('#commercial-portfolio')).toContainText(t('Due', 'مستحقة'));
            const coveredRow = overview.locator('#commercial-portfolio tbody tr').filter({ hasText: coverage.name });
          if (width === 1440) await expect(coveredRow).toContainText('1000.00');
            await expect(coveredRow).toContainText(coverage.due);
            const claim = overview.getByRole('link', {
              name: t(`Review payment for ${attention.name}`, `مراجعة دفعة ${attention.name}`), exact: true,
            });
            await expect(claim).toHaveAttribute('href', new RegExp(`academy=${attention.academy}.*from=overview#academy-billing$`));
            await expect(overview.getByRole('link', {
              name: t(`Open invoice for ${attention.name}`, `فتح فاتورة ${attention.name}`), exact: true,
            })).toHaveCount(0, 'an invoice with a claim is presented once through its review path');
            if (width === 1440 && theme === 0) {
              const statusSelect = overview.locator('#commercial-portfolio select');
              await statusSelect.selectOption('due');
              await expect(overview.locator('#commercial-portfolio tbody tr')).toHaveCount(1);
              await expect(overview.locator('#commercial-portfolio')).toContainText(coverage.name);
              await statusSelect.selectOption('all');
              await expect(overview.locator('#commercial-portfolio tbody tr')).toHaveCount(3);
              const searchInput = overview.locator('#commercial-portfolio input[type="search"]');
              await searchInput.fill('NoMatchingAcademyXYZ');
              const clearBtn = overview.getByRole('button', { name: t('No matches · Clear filters', 'لا توجد نتائج · مسح التصفية') });
              await expect(clearBtn).toBeVisible();
              await clearBtn.click();
              await expect(overview.locator('#commercial-portfolio tbody tr')).toHaveCount(3);

              // Filtered payment queue path: Overview KPI -> #commercial-claims -> claim -> Back to #commercial-claims -> Overview
              await overview.locator('.portfolio-counts a[href="#commercial-claims"]').click();
              await expect(page).toHaveURL(/#commercial-claims$/);
              await expect(page.locator('#commercial-claims')).toBeVisible();
              await expect(page.locator('#commercial-invoices')).toBeHidden();
              const queueClaimLink = page.locator('#commercial-claims [data-queue-key]').first();
              await expect(queueClaimLink).toBeVisible();
              await queueClaimLink.click();
              await expect(page).toHaveURL(new RegExp(`academy=${attention.academy}.*from=claims&section=plan#academy-billing$`));
              await page.getByRole('link', { name: t('Review pending payment claim', 'مراجعة طلب الدفع المعلّق'), exact: true }).click();
              await expect(page).toHaveURL(/#academy-payment-claims$/);
              await page.getByRole('link', { name: t('Back to payment review', 'العودة إلى مراجعة الدفع'), exact: true }).click();
              await expect(page).toHaveURL(/#commercial-claims$/);
              await expect(page.locator('#commercial-invoices')).toBeHidden();
              await expect(queueClaimLink).toBeFocused();
              await page.locator('#commercial-payment-review .portfolio-queue-bar a[href="#commercial-overview"]').click();
              await expect(page).toHaveURL(/#commercial-overview$/);
            }
            if (width === 390 || width === 1440) {
              if (width === 390) {
                await page.evaluate(() => {
                  window.scrollTo(0, 0);
                  for (const node of document.querySelectorAll('*')) {
                    if (node.scrollTop) node.scrollTop = 0;
                  }
                });
                const firstAttentionRow = overview.locator('.portfolio-attention-summary li').first();
                const firstRowBounds = await firstAttentionRow.evaluate(node => {
                  const bounds = node.getBoundingClientRect();
                  return { top: bounds.top, bottom: bounds.bottom, viewport: innerHeight };
                });
                assert.ok(firstRowBounds.top >= 0 && firstRowBounds.bottom <= firstRowBounds.viewport - 72,
                  `${locale} phone shows the academy, amount and dates in the first attention row above the fixed bottom bar: ${JSON.stringify(firstRowBounds)}`);
              }
              await claim.click();
              await expect(page).toHaveURL(new RegExp(`academy=${attention.academy}.*from=overview&section=plan#academy-billing$`));
              const selectedBilling = page.locator('main#academy-billing');
              await expect(selectedBilling).toBeVisible();
              const detailReturn = selectedBilling.getByRole('link', {
                name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true,
              });
              await expect(detailReturn).toBeVisible();
              const detailReturnTop = await detailReturn.evaluate(node => node.getBoundingClientRect().top);
              await expect(selectedBilling.locator('#commercial-capacity')).toBeHidden();
              const planTop = await selectedBilling.getByRole('heading', { name: t('Current plan', 'الخطة الحالية') }).evaluate(node => node.getBoundingClientRect().top);
              assert.ok(detailReturnTop < planTop,
                `${locale} ${width} returns to the business overview before selected plan details`);
              await expect(selectedBilling.getByRole('heading', { name: t('Current plan', 'الخطة الحالية') })).toBeVisible();
              await expect(selectedBilling).toContainText(attention.name);
              await expect(selectedBilling).toContainText(attention.due);
              await expect(selectedBilling).toContainText(t('Balance due', 'الرصيد المستحق'));
              await expect(selectedBilling).toContainText('1000.00');
              const reviewClaim = selectedBilling.getByRole('link', { name: t('Review pending payment claim', 'مراجعة طلب الدفع المعلّق'), exact: true });
              await expect(reviewClaim).toBeVisible();
              if (width === 390) {
                const sectionLayout = await page.getByRole('group', {
                  name: t('Academy billing sections', 'أقسام فوترة الأكاديمية'),
                }).evaluate(node => {
                  const style = getComputedStyle(node);
                  return { display: style.display, columns: style.gridTemplateColumns.split(/\s+/).length };
                });
                assert.deepEqual(sectionLayout, { display: 'grid', columns: 2 },
                  `${locale} phone uses two readable columns for the selected academy sections`);
                await page.evaluate(() => {
                  window.scrollTo(0, 0);
                  for (const node of document.querySelectorAll('*')) if (node.scrollTop) node.scrollTop = 0;
                });
                const summary = selectedBilling.getByRole('heading', { name: t('Current plan', 'الخطة الحالية') }).locator('xpath=..');
                const summaryBounds = await summary.evaluate(node => {
                  const bounds = node.getBoundingClientRect();
                  return { top: bounds.top, bottom: bounds.bottom, viewport: innerHeight };
                });
                if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
                  await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
                  const appearance = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
                  await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `selected-summary-${locale}-${width}-${appearance}.png`), animations: 'disabled' });
                }
                assert.ok(summaryBounds.top >= 0 && summaryBounds.bottom <= summaryBounds.viewport - 72,
                  `${locale} phone keeps selected agreement, price, balance, dates and next action visible: ${JSON.stringify(summaryBounds)}`);
              }
              if (process.env.APEX_PLATFORM_NAV_EVIDENCE && width === 390) {
                await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
                await page.evaluate(() => {
                  window.scrollTo(0, 0);
                  for (const node of document.querySelectorAll('*')) if (node.scrollTop) node.scrollTop = 0;
                });
                const appearance = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
                await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `selected-summary-${locale}-${width}-${appearance}.png`), animations: 'disabled' });
              }
              await reviewClaim.click();
              await expect(page).toHaveURL(/section=billing#academy-payment-claims$/);
              await expect(page.getByRole('button', { name: t('Invoices and payments', 'الفواتير والمدفوعات'), exact: true }))
                .toHaveAttribute('aria-pressed', 'true');
              const paymentClaims = page.locator('#academy-payment-claims');
              await expect(paymentClaims).toBeVisible();
              await expect(paymentClaims).toContainText('Synthetic fixture reference');
              await expect(paymentClaims.getByRole('combobox', { name: t('Claim to review', 'الطلب المراد مراجعته') })).toBeVisible();
              await expect(paymentClaims.getByRole('button', { name: t('Confirm review', 'تأكيد المراجعة') })).toBeDisabled();
              await page.getByRole('link', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true }).click();
              await expect(page).toHaveURL(/#commercial-overview$/);
              await expect(claim).toBeFocused();
            }
          }
          if (key === 'finance') await expect(page.locator(viewIds[i])).toContainText(t('Net MRR', 'صافي الإيراد الشهري المتكرر'));
          if (key === 'catalog') {
            const catalog = page.locator(viewIds[i]);
            const catalogKinds = catalog.getByRole('group', { name: t('Catalog type', 'نوع الكتالوج'), exact: true });
            const plans = catalogKinds.getByRole('button', { name: t('Plans', 'الخطط'), exact: true });
            const addons = catalogKinds.getByRole('button', { name: t('Add-ons', 'الإضافات'), exact: true });
            const snapshotResponse = await page.request.post(`${fixture.origin}/api/platform-commerce`, {
              data: { action: 'platform_catalog' }, headers: { origin: fixture.origin },
            });
            assert.equal(snapshotResponse.status(), 200);
            const snapshot = (await snapshotResponse.json()).data;
            const loadedPlanCount = snapshot.items.filter(item => item.kind === 'plan').length;
            const loadedAddonCount = snapshot.items.filter(item => item.kind === 'addon').length;
            assert.ok(loadedPlanCount + loadedAddonCount > 0, `${locale} catalog fixture includes versions`);
            await expect(catalog.getByRole('heading', { name: t('Offer versions', 'إصدارات العروض'), exact: true })).toBeVisible();
            await expect(catalog).toContainText(t('Publish new terms without rewriting accepted agreements.', 'انشر شروطاً جديدة دون تغيير الاتفاقيات المقبولة.'));
            await expect(catalog).toContainText(t('Published', 'منشور'));
            const initialKind = loadedPlanCount > 0 ? 'plan' : 'addon';
            const initialTab = initialKind === 'plan' ? plans : addons;
            const otherTab = initialKind === 'plan' ? addons : plans;
            await expect(initialTab).toHaveAttribute('aria-pressed', 'true');
            await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(initialKind === 'plan' ? loadedPlanCount : 0);
            await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(initialKind === 'addon' ? loadedAddonCount : 0);
            const tableDisplay = await catalog.locator('.platform-catalog-table').evaluate(node => getComputedStyle(node).display);
            if (width === 1440) assert.equal(tableDisplay, 'table', `${locale} desktop catalog keeps aligned comparison columns`);
            if (width === 390) {
              assert.equal(tableDisplay, 'block', `${locale} phone catalog exposes stacked row information`);
              await expect(catalog.locator('td[data-label]').first()).toBeVisible();
            }
            await otherTab.focus();
            await otherTab.press('Enter');
            await expect(otherTab).toHaveAttribute('aria-pressed', 'true');
            await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(initialKind === 'plan' ? 0 : loadedPlanCount);
            await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(initialKind === 'addon' ? 0 : loadedAddonCount);
            await initialTab.focus();
            await initialTab.press('Enter');
            await expect(initialTab).toHaveAttribute('aria-pressed', 'true');
            await expect(page).toHaveURL(new RegExp(`catalogKind=${initialKind}`));
            await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(initialKind === 'plan' ? loadedPlanCount : 0);
            await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(initialKind === 'addon' ? loadedAddonCount : 0);
            await page.evaluate(() => window.history.back());
            await expect(page).toHaveURL(new RegExp(`catalogKind=${initialKind === 'plan' ? 'addon' : 'plan'}`));
            await expect(otherTab).toHaveAttribute('aria-pressed', 'true');
            await page.evaluate(() => window.history.forward());
            await expect(page).toHaveURL(new RegExp(`catalogKind=${initialKind}`));
            await expect(initialTab).toHaveAttribute('aria-pressed', 'true');
            await page.reload();
            await expect(initialTab).toHaveAttribute('aria-pressed', 'true');
            if (locale === 'en' && width === 1440 && theme === 0) {
              let catalogProjection = 'addons';
              const filterCatalogProjection = async route => {
                const request = route.request().postDataJSON();
                if (request?.action !== 'platform_catalog') return route.continue();
                const response = await route.fetch();
                const body = await response.json();
                const items = catalogProjection === 'empty' ? [] : body.data.items.filter(item => item.kind === 'addon');
                await route.fulfill({ response, json: { ...body, data: { ...body.data, items, total: items.length } } });
              };
              await page.route('**/api/platform-commerce', filterCatalogProjection);
              try {
                await page.goto(`${fixture.origin}/${locale}/platform/commerce?catalogKind=addon#commercial-catalog`);
                const addonOnly = page.locator('#commercial-catalog');
                await expect(addonOnly.getByRole('button', { name: t('Add-ons', 'الإضافات'), exact: true })).toHaveAttribute('aria-pressed', 'true');
                await expect(addonOnly.locator('tr[data-catalog-kind="plan"]')).toHaveCount(0);
                await expect(addonOnly.locator('tr[data-catalog-kind="addon"]')).toHaveCount(loadedAddonCount);
                const emptyPlanTab = addonOnly.getByRole('button', { name: t('Plans', 'الخطط'), exact: true });
                await emptyPlanTab.click();
                await expect(page).toHaveURL(/catalogKind=plan/);
                await expect(addonOnly.getByRole('button', { name: t('Plans', 'الخطط'), exact: true })).toHaveAttribute('aria-pressed', 'true');
                await expect(addonOnly).toContainText(t('No plan versions are present in the loaded catalog results.', 'لا توجد إصدارات للخطط ضمن نتائج الكتالوج المحمّلة.'));
                await addonOnly.getByRole('button', { name: t('Add-ons', 'الإضافات'), exact: true }).click();
                await expect(page).toHaveURL(/catalogKind=addon/);
                await expect(addonOnly.locator('tr[data-catalog-kind="addon"]')).toHaveCount(loadedAddonCount);
                await page.evaluate(() => window.history.back());
                await expect(page).toHaveURL(/catalogKind=plan/);
                await expect(addonOnly.getByRole('button', { name: t('Plans', 'الخطط'), exact: true })).toHaveAttribute('aria-pressed', 'true');
                await page.evaluate(() => window.history.forward());
                await expect(page).toHaveURL(/catalogKind=addon/);
                await expect(addonOnly.getByRole('button', { name: t('Add-ons', 'الإضافات'), exact: true })).toHaveAttribute('aria-pressed', 'true');
                catalogProjection = 'empty';
                await page.reload();
                const emptyCatalog = page.locator('#commercial-catalog');
                await expect(emptyCatalog).toContainText(t('No catalog versions yet.', 'لا توجد إصدارات في الكتالوج بعد.'));
                await expect(emptyCatalog.locator('.platform-catalog-table')).toHaveCount(0);
              } finally {
                await page.unroute('**/api/platform-commerce', filterCatalogProjection);
                await page.goto(`${fixture.origin}/${locale}/platform/commerce#commercial-catalog`);
                await expect(page.locator('#commercial-catalog')).toBeVisible();
              }
            }
          }
          const visible = await page.locator(viewIds.map(id => `${id}:visible`).join(', ')).count();
          assert.equal(visible, 1, `${locale} ${width} ${key} should show one work area`);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
            `${locale} ${width} ${key} should not overflow the viewport`);
          if (key === 'demos-audit') {
            const placement = await page.evaluate(() => {
              const canvas = document.querySelector('.commercial-canvas');
              const demos = document.querySelector('#commercial-demos-audit');
              const audit = document.querySelector('.commercial-destinations');
              if (!canvas || !demos || !audit) return null;
              return {
                columns: getComputedStyle(canvas).gridTemplateColumns.trim().split(/\s+/).length,
                demosTop: demos.getBoundingClientRect().top,
                demosBottom: demos.getBoundingClientRect().bottom,
                auditTop: audit.getBoundingClientRect().top,
              };
            });
            assert.ok(placement, `${locale} ${width} demo and audit areas should be present`);
            if (width >= 1100) {
              assert.equal(placement.columns, 2, `${locale} desktop demo and audit use the two-column workspace`);
              assert.ok(Math.abs(placement.demosTop - placement.auditTop) < 8,
                `${locale} desktop audit begins beside demo management`);
            } else {
              assert.equal(placement.columns, 1, `${locale} narrow demo and audit use one readable column`);
              assert.ok(placement.auditTop >= placement.demosBottom - 2,
                `${locale} narrow audit follows demo management`);
            }
          }
          if (key === 'academies') {
            // The unselected directory owns the desktop canvas. Keep the
            // shared inspector closed until an actual academy is selected.
            if (width >= 1280) {
              const layout = await page.locator('.workspace-panes').evaluate(node => ({
                collapsed: node.classList.contains('owner-today-empty-inspector'),
                columns: getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length,
                inspectorDisplay: getComputedStyle(node.querySelector('.workspace-inspector')).display,
              }));
              assert.deepEqual(layout, { collapsed: true, columns: 1, inspectorDisplay: 'none' },
                `${locale} desktop directory uses full width until an academy is selected`);
            } else {
              await expect(page.locator('.workspace-panes .context-toggle')).toHaveCount(0,
                `${locale} narrow directory does not show an empty details control`);
              await expect(page.locator('dialog.workspace-detail-dialog')).toBeHidden();
            }
          }
          if (key === 'overview' && width === 390) {
            const headerLines = await page.locator('#commercial-portfolio thead th').evaluateAll(headers => headers.map(header => {
              const range = document.createRange();
              range.selectNodeContents(header);
              return range.getClientRects().length;
            }));
            assert.ok(headerLines.every(lines => lines <= 2), `${locale} phone overview headers should remain easy to scan`);
          }
          if (width <= 1279) nav = await openNav(width);
          const activeVisible = await nav.locator('[aria-current="page"]').evaluate(el => {
            const a = el.getBoundingClientRect(), b = el.parentElement.getBoundingClientRect();
            return a.left >= b.left - 2 && a.right <= b.right + 2;
          });
          assert.equal(activeVisible, true, `${locale} ${width} ${key} active navigation`);
          const destinationsVisible = await nav.evaluate(node => {
            const bounds = node.getBoundingClientRect();
            return [...node.querySelectorAll('a')].every(link => {
              const item = link.getBoundingClientRect();
              return item.left >= bounds.left - 1 && item.right <= bounds.right + 1 &&
                item.top >= bounds.top - 1 && item.bottom <= bounds.bottom + 1;
            });
          });
          assert.equal(destinationsVisible, true, `${locale} ${width} ${key} all destination links visible`);
          if (width <= 1279) await page.getByRole('dialog').getByRole('button', { name: t('Close', 'إغلاق') }).click();
          if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
            await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
            await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
            const appearance = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
            await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `${key}-${locale}-${width}-${appearance}.png`), animations: 'disabled' });
          }
        }
      }
    }

    // The original overview selects an academy into a contextual summary, then
    // offers the full billing workspace as a separate action.
    for (const width of platformViewportWidths) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : width === 1440 ? 960 : 900 });
      for (const theme of ['light', 'dark']) {
        const toggle = page.locator('.theme-toggle:visible').first();
        const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
        if (currentTheme !== theme) await toggle.click();
        await page.goto(`${base}#commercial-overview`);
        const portfolioLink = page.locator(`#commercial-portfolio tbody a[data-portfolio-academy="${coverage.academy}"]`);
        const academyId = coverage.academy;
        assert.ok(academyId, 'overview row has a stable synthetic academy identity');
        await portfolioLink.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp(`academy=${academyId}.*from=overview#academy-billing$`));
        await expect(page.locator('#commercial-overview')).toBeVisible();
        const overviewInspector = page.locator('.workspace-inspector:visible, .workspace-detail-dialog:visible');
        await expect(overviewInspector.getByRole('heading', { name: await portfolioLink.innerText() })).toBeVisible();
        await expect(overviewInspector).toContainText(t('Commercial status', 'الحالة التجارية'));
        await expect(overviewInspector.getByRole('button', { name: t('Open full billing details', 'فتح تفاصيل الفوترة كاملة') })).toBeVisible();
        await expect(page.locator('.commercial-heading-meta')).toBeVisible();
        await expect(page.locator(`#commercial-portfolio a[data-portfolio-academy="${academyId}"]`)).toHaveAttribute('aria-current', 'page');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
          `${locale} ${width} selected overview does not overflow`);
        if (process.env.APEX_PLATFORM_NAV_EVIDENCE && (width === 390 || width === 1440)) {
          await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `overview-inspector-${locale}-${width}-${theme}.png`), animations: 'disabled' });
        }
        const businessOverviewReturn = overviewInspector.getByRole('button', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true });
        await expect(businessOverviewReturn).toBeVisible();
        if (width === 1440) {
          const returnLayout = await businessOverviewReturn.evaluate(node => ({
            whiteSpace: getComputedStyle(node).whiteSpace,
            height: node.getBoundingClientRect().height,
            bottom: node.getBoundingClientRect().bottom,
          }));
          assert.equal(returnLayout.whiteSpace, 'nowrap', `${locale} inspector return label stays on one line`);
          assert.ok(returnLayout.height <= 48, `${locale} inspector return control stays compact (${returnLayout.height}px)`);
          const actionRects = await overviewInspector.locator('.inspector-actions > .workspace-icon-button').evaluateAll(nodes =>
            nodes.map(node => {
              const rect = node.getBoundingClientRect();
              return { y: rect.y, width: rect.width, height: rect.height };
            }));
          assert.equal(actionRects.length, 3, `${locale} inspector retains all three controls`);
          assert.ok(Math.max(...actionRects.map(rect => rect.y)) - Math.min(...actionRects.map(rect => rect.y)) <= 1,
            `${locale} inspector controls stay grouped on one row`);
          assert.ok(actionRects.every(rect => rect.width >= 44 && rect.height >= 44),
            `${locale} inspector controls retain 44px touch targets`);
          assert.ok(returnLayout.bottom <= Math.min(...actionRects.map(rect => rect.y)), `${locale} return action stays above the tool controls`);
        }
        await businessOverviewReturn.click();
        await expect(page).toHaveURL(/#commercial-overview$/);
        await expect(page.locator('#commercial-overview')).toBeVisible();
        await expect(portfolioLink).toBeFocused();
        if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
          await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
          await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `overview-return-keyboard-${locale}-${width}-${theme}.png`), animations: 'disabled' });
        }

        await portfolioLink.click();
        await expect(page).toHaveURL(new RegExp(`academy=${academyId}.*from=overview#academy-billing$`));
        await expect(page.locator('.workspace-inspector:visible, .workspace-detail-dialog:visible')).toBeVisible();
        await page.getByRole('button', { name: t('Open full billing details', 'فتح تفاصيل الفوترة كاملة') }).click();
        await expect(page).toHaveURL(new RegExp(`academy=${academyId}.*from=overview&view=billing&section=plan#academy-billing$`));
        await expect(page.locator('#academy-billing')).toBeVisible();
        const fullBillingReturn = page.getByRole('link', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true });
        await expect(fullBillingReturn).toBeVisible();
        await fullBillingReturn.click();
        await expect(page).toHaveURL(/#commercial-overview$/);
        await expect(page.locator('#commercial-overview')).toBeVisible();
        await expect(portfolioLink).toBeFocused();
      }
    }

    // A separate due account can be opened on desktop and shows its own
    // agreement, balance and coverage dates before returning to the same row.
    if (locale === 'en') {
      await page.setViewportSize({ width: 1440, height: 900 });
      const toggle = page.locator('.theme-toggle:visible').first();
      const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
      if (currentTheme !== 'light') await toggle.click();
      await page.goto(`${base}#commercial-overview`);
      const coveredLink = page.locator(`#commercial-portfolio a[data-portfolio-academy="${coverage.academy}"]`);
      await expect(coveredLink).toBeVisible();
      await coveredLink.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`academy=${coverage.academy}.*from=overview#academy-billing$`));
      const overviewInspector = page.locator('.workspace-inspector:visible');
      await expect(overviewInspector).toContainText(t('Due', 'مستحقة'));
      await expect(overviewInspector).toContainText('1000.00');
      await expect(overviewInspector).toContainText('2000.00');
      await overviewInspector.getByRole('button', { name: t('Open full billing details', 'فتح تفاصيل الفوترة كاملة') }).click();
      await expect(page).toHaveURL(new RegExp(`academy=${coverage.academy}.*from=overview&view=billing&section=plan#academy-billing$`));
      await expect(page.locator('main#academy-billing')).toContainText(coverage.name);
      const coveredSummary = page.locator('main#academy-billing')
        .getByRole('heading', { name: t('Current plan', 'الخطة الحالية') }).locator('xpath=..');
      await expect(coveredSummary).toContainText(t('Due', 'مستحقة'));
      await expect(coveredSummary).toContainText(coverage.periodStart);
      await expect(coveredSummary).toContainText(coverage.periodEnd);
      await expect(coveredSummary).toContainText('1000.00');
      await expect(coveredSummary).toContainText('2000.00');
      await expect(coveredSummary).not.toContainText(t('Review pending payment claim', 'مراجعة طلب الدفع المعلّق'));
      if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
        await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
        await page.evaluate(() => {
          window.scrollTo(0, 0);
          for (const node of document.querySelectorAll('*')) if (node.scrollTop) node.scrollTop = 0;
        });
        await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, 'selected-billing-detail-en-1440-light.png'), animations: 'disabled' });
      }
      await page.getByRole('link', { name: t('Back to business overview', 'العودة إلى نظرة الأعمال'), exact: true }).click();
      await expect(page).toHaveURL(/#commercial-overview$/);
      await expect(coveredLink).toBeFocused();
    }

    // Audit is available on the combined destination and loads only when opened.
    await page.goto(`${base}#commercial-demos-audit`);
    const auditDisclosure = page.locator('#commercial-audit');
    await expect(page.locator('#commercial-demos-audit')).toBeVisible();
    await expect(auditDisclosure).not.toHaveAttribute('open', '');
    assert.equal(auditReads, 0, 'collapsed audit does not request audit records');
    await auditDisclosure.locator(':scope > summary').click();
    await expect(auditDisclosure).toHaveAttribute('open', '');
    await expect(auditDisclosure).toContainText(t('Commercial events', 'الأحداث التجارية'));
    assert.ok(auditReads > 0, 'opening audit loads the authorized audit view');
    const auditFilter = auditDisclosure.getByRole('combobox', {
      name: t('Filter commercial events by type', 'تصفية الأحداث التجارية حسب النوع'),
    });
    await expect(auditFilter).toBeVisible();
    const filteredRequest = page.waitForResponse(response => {
      const request = response.request();
      return request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
        request.postDataJSON()?.action === 'commercial_audit' &&
        request.postDataJSON()?.filter === 'platform_commerce.owner_request_export';
    });
    await auditFilter.selectOption('platform_commerce.owner_request_export');
    const failedFilteredResponse = await filteredRequest;
    assert.equal(failedFilteredResponse.status(), 503, `${locale} event filter shows a recoverable read failure`);
    await expect(auditDisclosure).toContainText(t('Audit history is unavailable.', 'سجل التدقيق غير متاح.'));
    const filteredRetry = page.waitForResponse(response => {
      const request = response.request();
      return request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
        request.postDataJSON()?.action === 'commercial_audit' &&
        request.postDataJSON()?.filter === 'platform_commerce.owner_request_export';
    });
    await auditDisclosure.getByRole('button', { name: t('Try again', 'حاول مجدداً') }).click();
    const filteredRetryResponse = await filteredRetry;
    assert.equal(filteredRetryResponse.status(), 200, `${locale} audit retry succeeds with the same event filter`);
    const filteredPayload = (await filteredRetryResponse.json()).data;
    assert.ok(Array.isArray(filteredPayload.items) && filteredPayload.items.length > 0,
      `${locale} filtered audit returns matching synthetic events`);
    assert.ok(filteredPayload.items.every(item => item.event === 'platform_commerce.owner_request_export'),
      `${locale} filtered audit contains only the selected event type`);
    assert.ok(filteredPayload.items.every(item => typeof item.operation === 'string' && item.operation.length > 0),
      `${locale} filtered audit preserves the available operation reference`);
    const exportEvent = auditDisclosure.locator('li').filter({ hasText: t('Export requested', 'طُلب تصدير البيانات') }).first();
    await exportEvent.locator('details > summary').click();
    const operationCode = exportEvent.locator('code');
    await expect(operationCode).toHaveText(filteredPayload.items[0].operation);
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
      const copyReference = exportEvent.getByRole('button', { name: t('Copy reference', 'نسخ المرجع') });
      await copyReference.scrollIntoViewIfNeeded();
      const copyBox = await copyReference.boundingBox();
      assert.ok(copyBox && copyBox.width >= 44 && copyBox.height >= 44 && copyBox.x >= 0 && copyBox.x + copyBox.width <= 390 && copyBox.y >= 0 && copyBox.y + copyBox.height <= 844,
        `${locale} phone exposes the copy reference control as a visible touch target`);
      await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `audit-filtered-operation-${locale}-390.png`), animations: 'disabled' });
    }
    await exportEvent.getByRole('button', { name: t('Copy reference', 'نسخ المرجع') }).click();
    await expect(auditDisclosure).toContainText(t('Operation reference copied.', 'تم نسخ مرجع العملية.'));
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      filteredPayload.items[0].operation,
      `${locale} copy action places the exact displayed operation reference on the clipboard`,
    );
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
        await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `audit-open-${locale}-${width}.png`), animations: 'disabled' });
      }
    }
    await auditDisclosure.locator(':scope > summary').click();
    await expect(auditDisclosure).not.toHaveAttribute('open', '');

    // Old entry points continue to resolve to the new focused destinations.
    await page.setViewportSize({ width: 1440, height: 900 });
    nav = await openNav(1440);
    for (const [legacy, href, id] of [
      ['commercial-customers', '#commercial-academies', '#commercial-academies'],
      ['commercial-claims', '#commercial-payment-review', '#commercial-payment-review'],
      ['commercial-invoices', '#commercial-payment-review', '#commercial-payment-review'],
      ['commercial-demos', '#commercial-demos-audit', '#commercial-demos-audit'],
    ]) {
      await page.goto(`${base}#${legacy}`);
      await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', `/${locale}/platform/commerce${href}`);
      await expect(page.locator(id)).toBeVisible();
    }
    await page.goto(`${base}#commercial-audit`);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', `/${locale}/platform/commerce#commercial-demos-audit`);
    await expect(page.locator('#commercial-audit')).toHaveAttribute('open', '');

    // Search state and browser Back/Forward survive moving between focused panels.
    await page.goto(base);
    nav = await openNav(1440);
    await nav.locator('a[href$="#commercial-academies"]').click();
    const search = page.getByRole('searchbox', { name: t('Search listed academies', 'البحث في الأكاديميات المعروضة') });
    await search.fill('fictional query');
    await nav.locator('a[href$="#commercial-catalog"]').click();
    await expect(page.locator('#commercial-catalog')).toBeVisible();
    await page.goBack();
    await expect(search).toHaveValue('fictional query');
    await page.goForward();
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', `/${locale}/platform/commerce#commercial-catalog`);

    // Academy detail returns to the actual Academies destination that launched it.
    await page.goto(`${base}#commercial-academies`);
    await page.getByRole('searchbox', { name: t('Search listed academies', 'البحث في الأكاديميات المعروضة') }).fill('');
    await expect(page.locator('#commercial-academies')).toContainText(t(
      'Commercial records exclude synthetic demo accounts.',
      'تستبعد السجلات التجارية الحسابات التجريبية الافتراضية.',
    ));
    await expect(page.locator('#commercial-academies a[href$="/platform"]')).toBeVisible();
    await page.locator('#commercial-academies select').first().selectOption('due');
    await expect(page.locator('#commercial-customers tbody tr')).toHaveCount(1);
    await expect(page.locator('#commercial-customers')).toContainText(coverage.name);
    const directoryCoverage = page.locator('#commercial-customers tbody tr').filter({ hasText: coverage.name });
    await expect(directoryCoverage).toContainText('1000.00');
    await expect(directoryCoverage).toContainText(coverage.due);
    const academyLink = page.locator(`#commercial-customers a[data-portfolio-academy="${coverage.academy}"]`);
    await expect(academyLink).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await academyLink.click();
    await expect(page).toHaveURL(new RegExp(`academy=${coverage.academy}.*from=academies#academy-billing$`));
    const selectedRowLink = page.locator(`#commercial-customers a[data-portfolio-academy="${coverage.academy}"]`);
    await expect(selectedRowLink).toHaveAttribute('aria-current', 'page');
    const selectedInspector = page.locator('.workspace-inspector');
    await expect(selectedInspector).toBeVisible();
    await expect(selectedInspector.getByRole('heading', { name: coverage.name })).toBeVisible();
    await expect(selectedInspector).toContainText(t('Commercial status', 'الحالة التجارية'));
    const selectedHistory = selectedInspector.locator('#academy-commercial-history');
    await expect(selectedHistory).toBeVisible();
    await expect(selectedHistory).not.toHaveAttribute('open', '');
    const historyRequestStart = auditRequests.length;
    await selectedHistory.locator('summary').click();
    await expect(selectedHistory).toContainText(t('Audit history is unavailable.', 'سجل التدقيق غير متاح.'));
    assert.equal(auditRequests.at(-1)?.academy, coverage.academy, `${locale} selected history read is scoped to the selected academy`);
    const historyRetryResponse = page.waitForResponse(response => {
      const request = response.request();
      return request.url().endsWith('/api/platform-commerce') && request.method() === 'POST' &&
        request.postDataJSON()?.action === 'commercial_audit' && request.postDataJSON()?.academy === coverage.academy;
    });
    await selectedHistory.getByRole('button', { name: t('Try again', 'حاول مجدداً') }).click();
    const historyResponse = await historyRetryResponse;
    assert.equal(historyResponse.status(), 200, `${locale} filtered history retry succeeds`);
    const historyPayload = await historyResponse.json();
    assert.ok(Array.isArray(historyPayload.data?.items), `${locale} filtered history returns a record list`);
    assert.deepEqual(historyPayload.data.items.map(item => [item.academy, item.event]).sort((a, b) => a[1].localeCompare(b[1])),
      [[coverage.academy, 'platform_commerce.issue'], [coverage.academy, 'platform_commerce.owner_request_export']],
      `${locale} filtered history returns selected synthetic events and excludes the other academy event`);
    assert.ok(historyPayload.data.items.every(item => item.academy === coverage.academy),
      `${locale} selected history contains only the selected academy events`);
    assert.deepEqual(auditRequests.slice(historyRequestStart).map(request => request.academy),
      [coverage.academy, coverage.academy], `${locale} retry preserves the academy filter`);
    await page.unroute('**/api/platform-commerce', failOnce);
    await expect(selectedHistory).toContainText(t('Commercial events', 'الأحداث التجارية'));
    await expect(selectedHistory).toContainText(t('Invoice issued', 'أُصدرت فاتورة'));
    await expect(selectedInspector).toContainText('1000.00');
    const detailResizer = page.getByRole('separator', { name: t('Resize details', 'تغيير عرض التفاصيل'), exact: true });
    await expect(detailResizer).toBeVisible();
    const originalWidth = Number(await detailResizer.getAttribute('aria-valuenow'));
    await detailResizer.focus();
    await detailResizer.press(locale === 'ar' ? 'ArrowRight' : 'ArrowLeft');
    assert.notEqual(Number(await detailResizer.getAttribute('aria-valuenow')), originalWidth, `${locale} inspector width responds to keyboard resize`);
    const hideDetails = selectedInspector.getByRole('button', { name: t('Hide details', 'إخفاء التفاصيل') });
    await hideDetails.click();
    await expect(selectedInspector).toBeHidden();
    await page.getByRole('button', { name: t('Show details', 'إظهار التفاصيل') }).click();
    await expect(selectedInspector).toBeVisible();
    await expect(selectedInspector.getByRole('button', { name: t('Open full billing details', 'فتح تفاصيل الفوترة كاملة') })).toBeVisible();
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
      await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-inspector-${locale}-1440-light.png`), animations: 'disabled' });
    }
    await selectedInspector.getByRole('button', { name: t('Open full billing details', 'فتح تفاصيل الفوترة كاملة') }).click();
    await expect(page).toHaveURL(/section=plan/);
    const sectionButton = (en, ar) => page.getByRole('button', { name: t(en, ar), exact: true });
    const planSection = sectionButton('Plan and subscription', 'الخطة والاشتراك');
    const billingSection = sectionButton('Invoices and payments', 'الفواتير والمدفوعات');
    const usageSection = sectionButton('Usage and limits', 'الاستخدام والحدود');
    const financeSection = sectionButton('Finance and records', 'المالية والسجلات');
    await expect(planSection).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: t('Current plan', 'الخطة الحالية'), exact: true })).toBeVisible();
    await expect(page.locator('#prepaid-billing')).toBeHidden();
    await billingSection.click();
    await expect(billingSection).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/section=billing/);
    await expect(page.locator('#prepaid-billing')).toBeVisible();
          await expect(page.locator('#prepaid-billing').getByText(t('Prepaid cycle', 'الدفع المسبق'), { exact: true })).toBeVisible();
    await usageSection.click();
    await expect(usageSection).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#commercial-capacity')).toBeVisible();
    await financeSection.click();
    await expect(financeSection).toHaveAttribute('aria-pressed', 'true');
    const retentionDisclosure = page.locator('#commercial-retention');
    await expect(retentionDisclosure).toBeVisible();
    for (const width of platformViewportWidths) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
      for (const theme of ['light', 'dark']) {
        const toggle = page.locator('.theme-toggle:visible').first();
        const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
        if (currentTheme !== theme) await toggle.click();
        const sections = [
          ['plan', planSection, page.getByRole('heading', { name: t('Current plan', 'الخطة الحالية'), exact: true })],
          ['billing', billingSection, page.locator('#prepaid-billing')],
          ['usage', usageSection, page.locator('#commercial-capacity')],
          ['finance', financeSection, page.locator('#commercial-retention')],
        ];
        for (const [key, button, content] of sections) {
          await button.click();
          await expect(button).toHaveAttribute('aria-pressed', 'true');
          await expect(content).toBeVisible();
          if (key === 'plan') {
            const operationGroup = page.locator('main#academy-billing .platform-owner-plan-operations');
            const operationCards = page.locator('main#academy-billing .platform-owner-operation-card');
            await expect(operationGroup).toHaveCount(1);
            await expect(operationCards).toHaveCount(2);
            await expect(page.locator('main#academy-billing .platform-owner-operation-fields')).toHaveCount(2);
            assert.equal(await operationCards.locator('.apex-focus-card').count(), 0,
              `${locale} ${width} ${theme} plan forms do not add a redundant nested card`);
            const positions = await operationCards.evaluateAll(nodes => nodes.map(node => {
              const rect = node.getBoundingClientRect();
              return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width };
            }));
            if (width >= 1280) {
              const separatedAcrossRow = positions[0].right <= positions[1].left || positions[1].right <= positions[0].left;
              const followsLocaleDirection = locale === 'ar'
                ? positions[0].left > positions[1].left
                : positions[0].left < positions[1].left;
              assert(Math.abs(positions[0].top - positions[1].top) <= 1 && separatedAcrossRow && followsLocaleDirection,
                `${locale} ${width} ${theme} plan operations use the available row in locale order: ${JSON.stringify(positions)}`);
              assert(positions.every(item => item.width >= 450),
                `${locale} ${width} ${theme} plan operations remain readable in two columns: ${JSON.stringify(positions)}`);
            } else if (width <= 768) {
              assert(positions[1].top >= positions[0].bottom,
                `${locale} ${width} ${theme} plan operations stack at narrow widths: ${JSON.stringify(positions)}`);
            }
            if (width >= 1024) {
              const widths = positions.map(item => item.width);
              assert(widths.every(value => value <= 705),
                `${locale} ${width} ${theme} plan actions stay compact instead of stretching across the workspace: ${widths.join(',')}`);
            }
            if (process.env.APEX_PLATFORM_NAV_EVIDENCE && width <= 390) {
              await operationGroup.scrollIntoViewIfNeeded();
              await page.screenshot({
                path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-detail-plan-operations-${locale}-${width}-${theme}.png`),
                animations: 'disabled',
              });
            }
          }
          if (key === 'billing') {
            await expect(page.locator('#prepaid-billing').getByText(t('Prepaid cycle', 'الدفع المسبق'), { exact: true })).toBeVisible();
          }
          if (key === 'billing' && width <= 390) {
            const invoiceSummary = page.locator('#current-invoice');
            await expect(invoiceSummary).toBeVisible();
            await invoiceSummary.scrollIntoViewIfNeeded();
            const bounds = await invoiceSummary.evaluate(node => {
              const rect = node.getBoundingClientRect();
              const dock = document.querySelector('.workspace-bottom-nav')?.getBoundingClientRect();
              return { top: rect.top, bottom: rect.bottom, dockTop: dock?.top ?? innerHeight };
            });
            assert(bounds.top >= 0 && bounds.bottom <= bounds.dockTop + 1,
              `${locale} billing invoice summary remains reachable above the phone navigation: ${JSON.stringify(bounds)}`);
            if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
              await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-detail-billing-bottom-${locale}-${theme}.png`), animations: 'disabled' });
            }
          }
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
            `${locale} ${width} ${theme} selected academy ${key} section does not overflow`);
          if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
            await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
            await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
            await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-detail-${key}-${locale}-${width}-${theme}.png`), animations: 'disabled' });
          }
        }
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    nav = await openNav(1440);
    await expect(nav.getByRole('link')).toHaveCount(7, 'all Platform Owner destinations remain available in selected academy context');
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', `/${locale}/platform/commerce#commercial-academies`);
    await nav.locator('a[href$="#commercial-demos-audit"]').click();
    await expect(page).toHaveURL(`${base}#commercial-demos-audit`);
    await expect(page.locator('#commercial-demos-audit')).toBeVisible();
    await expect(page.locator('main#academy-billing')).toHaveCount(0, 'switching destination clears selected academy detail');
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`academy=.*from=academies&view=billing&section=finance#academy-billing$`));
    const restoredRetention = page.locator('#commercial-retention');
    await expect(restoredRetention).toBeVisible();
    await expect(financeSection).toHaveAttribute('aria-pressed', 'true', 'Back restores the selected academy finance section');
    await expect(restoredRetention).not.toHaveAttribute('open', '');
    const disclosureStyle = await restoredRetention.evaluate(node => {
      const style = getComputedStyle(node);
      return {
        radius: style.borderRadius,
        shadow: style.boxShadow,
        separator: style.borderBlockStartStyle,
        summaryDisplay: getComputedStyle(node.querySelector('summary')).display,
      };
    });
    assert.deepEqual(disclosureStyle, { radius: '0px', shadow: 'none', separator: 'solid', summaryDisplay: 'list-item' }, 'optional academy billing details stay flat with a visible disclosure marker');
    assert.equal(retentionReads, 0, 'collapsed retention does not request lifecycle records');
    await restoredRetention.locator('summary').click();
    await expect(restoredRetention).toHaveAttribute('open', '');
    await expect(restoredRetention).toContainText(t('Current state', 'الحالة الحالية'));
    const exportRequests = restoredRetention.locator('#commercial-export-requests');
    await expect(exportRequests.getByRole('heading', { name: t('Recent data export requests', 'طلبات تصدير البيانات الأخيرة') })).toBeVisible();
    const exportRequestRow = exportRequests.locator('.apex-checklist-row');
    await expect(exportRequestRow).toHaveCount(1);
    await expect(exportRequestRow).toContainText(t('Queued', 'في الانتظار'));
    await expect(exportRequestRow).toContainText(t('Billing', 'الفوترة'));
    await expect(exportRequestRow).toContainText(t('Staff', 'الموظفون'));
    const themeToggle = page.locator('.theme-toggle:visible').first();
    const expandedTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
    if (expandedTheme !== 'light') await themeToggle.click();
    await restoredRetention.scrollIntoViewIfNeeded();
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-data-requests-${locale}-1440-light.png`), animations: 'disabled' });
    }
    await page.setViewportSize({ width: 320, height: 844 });
    await expect(exportRequestRow).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
      `${locale} selected-academy export requests fit at 320px`);
    await exportRequestRow.scrollIntoViewIfNeeded();
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-data-requests-${locale}-320-light.png`), animations: 'disabled' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    assert.equal(retentionReads, 1, 'opening retention loads its authorized lifecycle view');
    const returnLink = page.getByRole('link', { name: t('Back to academies', 'العودة إلى الأكاديميات') });
    await expect(returnLink).toBeVisible();
    await returnLink.click();
    await expect(page).toHaveURL(/#commercial-academies$/);
    await expect(page.locator('#commercial-academies')).toBeVisible();
    if (await page.evaluate(() => innerWidth >= 1280)) {
      await expect(page.locator('.workspace-panes')).toHaveClass(/owner-today-empty-inspector/);
      await expect(page.locator('.workspace-inspector')).toBeHidden();
    } else {
      await expect(page.locator('.workspace-panes .context-toggle')).toHaveCount(0);
    }
    const academyPicker = page.getByRole('combobox', { name: t('Open academy billing', 'فتح فواتير الأكاديمية') });
    await expect(academyPicker).toBeFocused();
    await expect(page.locator('#commercial-academies select').first()).toHaveValue('due', 'status filter survives selected academy and billing return');
    await page.locator('#commercial-academies select').first().selectOption('all');

    // A direct selected URL recovers if its separate directory projection fails.
    let failDirectoryOnce = true;
    await page.route('**/api/platform-commerce', route => {
      if (route.request().postDataJSON()?.action === 'platform_overview' && failDirectoryOnce) {
        failDirectoryOnce = false;
        return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'unavailable' }) });
      }
      return route.continue();
    });
    await page.goto(`${base}?academy=${coverage.academy}&from=academies#academy-billing`);
    const directoryError = page.locator('.workspace-center .apex-recovery-panel[role="alert"]');
    await expect(directoryError).toContainText(t('The academy directory could not be loaded.', 'تعذر تحميل دليل الأكاديميات.'));
    await page.unroute('**/api/platform-commerce');
    await directoryError.getByRole('button', { name: t('Retry academy directory', 'إعادة محاولة تحميل دليل الأكاديميات') }).click();
    await expect(page.locator(`#commercial-customers a[data-portfolio-academy="${coverage.academy}"]`)).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.workspace-inspector')).toContainText('1000.00');
    await page.getByRole('button', { name: t('Back to academies', 'العودة إلى الأكاديميات'), exact: true }).click();
    await expect(page).toHaveURL(/#commercial-academies$/);
    await expect(page.locator('#commercial-academies')).toBeVisible();

    // Narrow selection opens a focused detail dialog and Escape returns to the same directory.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(`#commercial-customers a[data-portfolio-academy="${coverage.academy}"]`).click();
    const mobileInspector = page.locator('dialog.workspace-detail-dialog');
    await expect(mobileInspector).toBeVisible();
    await expect(mobileInspector.getByRole('heading', { name: coverage.name })).toBeVisible();
    await expect(mobileInspector).toContainText('1000.00');
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-inspector-${locale}-390-light.png`), animations: 'disabled' });
    }
    await page.keyboard.press('Escape');
    await expect(mobileInspector).not.toBeVisible();
    await expect(page).toHaveURL(/#commercial-academies$/);
    await expect(page.locator('#commercial-academies')).toBeVisible();

    // The compact selector remains a real route into any academy beyond the visible list.
    await search.fill('Synthetic');
    await academyPicker.selectOption({ index: 1 });
    const pickerReturn = page.getByRole('button', { name: t('Back to academies', 'العودة إلى الأكاديميات') });
    await expect(pickerReturn).toBeVisible();
    await pickerReturn.click();
    await expect(page).toHaveURL(/#commercial-academies$/);
    await expect(page.locator('#commercial-academies')).toBeVisible();
    await expect(search).toHaveValue('Synthetic');
    await expect(academyPicker).toBeFocused();
    await page.goBack();
    await expect(page.locator('dialog.workspace-detail-dialog')).toBeVisible();
    await page.goForward();
    await expect(page.locator('#commercial-academies')).toBeVisible();

    // Recheck the selected-directory pattern across the full EN/AR viewport/theme matrix.
    for (const width of platformViewportWidths) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
      for (const theme of ['light', 'dark']) {
        nav = await openNav(width);
        if (width <= 1279) {
          await page.getByRole('dialog').getByRole('button', { name: t('Close', 'إغلاق') }).click();
        }
        const toggle = page.locator('.theme-toggle:visible').first();
        const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
        if (currentTheme !== theme) {
          await toggle.click();
          await expect.poll(() => page.locator('body').evaluate(node => node.classList.contains('dark')))
            .toBe(theme === 'dark');
          assert.equal(
            await page.locator('body').evaluate(node => node.classList.contains('dark')),
            theme === 'dark',
            `${locale} ${width} theme toggle should set ${theme}`,
          );
        }
        if (width <= 1279) {
          const drawer = page.getByRole('dialog');
          if (await drawer.isVisible()) {
            await drawer.getByRole('button', { name: t('Close', 'إغلاق') }).click();
          }
        }
        await page.goto(`${base}#commercial-academies`);
        await page.getByRole('searchbox', { name: t('Search listed academies', 'البحث في الأكاديميات المعروضة') }).fill('');
        await page.locator('#commercial-academies select').first().selectOption('all');
        const variantLink = page.locator(`#commercial-customers a[data-portfolio-academy="${coverage.academy}"]`);
        await expect(variantLink).toBeVisible();
        await variantLink.click();
        const variantPane = width > 1279 ? page.locator('.workspace-inspector') : page.locator('dialog.workspace-detail-dialog');
        await expect(variantPane).toBeVisible();
        await expect(variantPane).toContainText('1000.00');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
          `${locale} ${width} ${theme} selected academy does not overflow`);
        if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
          await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
          await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
          await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `academy-inspector-${locale}-${width}-${theme}.png`), animations: 'disabled' });
        }
        await page.keyboard.press('Escape');
        await expect(page).toHaveURL(/#commercial-academies$/);
        await expect(page.locator('#commercial-academies')).toBeVisible();
      }
    }

    // Admission details stay focused, localized and return to the initiating row.
    // Selection uses the existing authorized read and must not invoke a mutation.
    await page.goto(`${fixture.origin}/${locale}/platform`);
    const admissionRows = page.locator('.admission-table tbody tr');
    await expect(admissionRows.first()).toBeVisible();
    for (const width of platformViewportWidths) {
      await page.setViewportSize({ width, height: width <= 390 ? 844 : 900 });
      for (const theme of ['light', 'dark']) {
        const toggle = page.locator('.theme-toggle:visible').first();
        const currentTheme = await page.locator('body').evaluate(node => node.classList.contains('dark') ? 'dark' : 'light');
        if (currentTheme !== theme) await toggle.click();
        const row = page.locator('.admission-table tbody tr').first();
        const open = row.getByRole('button').first();
        await open.focus();
        await page.keyboard.press('Enter');
        const detail = page.locator('#admission-details');
        await expect(detail).toBeVisible();
        await expect(page.locator('#admission-detail-heading')).toBeFocused();
        await expect(detail).toContainText(t('Owner invitation', 'دعوة المالك'));
        const pane = width > 1279 ? page.locator('.workspace-inspector') : page.locator('.workspace-detail-dialog');
        await expect(pane).toBeVisible();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true,
          `${locale} ${width} admission detail should not overflow the viewport`);
        if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
          await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE, { recursive: true });
          await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
          await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `admission-selected-${locale}-${width}-${theme}.png`), animations: 'disabled' });
        }
        const back = page.getByRole('button', { name: t('Back to list', 'العودة للقائمة'), exact: true });
        await back.click();
        await expect(open).toBeFocused();
        await open.click();
        await expect(page.locator('#admission-detail-heading')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(open).toBeFocused();
        await expect(detail).toHaveCount(0);
        if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
          await page.evaluate(() => { window.scrollTo(0, 0); for (let el = document.querySelector('main'); el; el = el.parentElement) el.scrollTop = 0; });
          await page.screenshot({ path: join(process.env.APEX_PLATFORM_NAV_EVIDENCE, `admission-return-${locale}-${width}-${theme}.png`), animations: 'disabled' });
        }
      }
    }
    assert.deepEqual(admissionMutations, [], 'Opening and closing admission details must remain read-only');

    // Proven identity link from Admission detail opens the exact commercial billing record and returns.
    await page.locator('.admission-table tbody tr').first().getByRole('button').first().click();
    const billingLink = page.locator('#admission-details').getByRole('link', { name: t('Open commercial billing', 'فتح الفوترة التجارية'), exact: true });
    await expect(billingLink).toBeVisible();
    await expect(billingLink).toHaveAttribute('href', /\/platform\/commerce\?academy=[a-f0-9-]+&from=admission#academy-billing$/i);
    await billingLink.click();
    await expect(page).toHaveURL(/\/platform\/commerce\?academy=[a-f0-9-]+&from=admission#academy-billing$/i);
    await expect(page.locator('main#academy-billing')).toBeVisible();
    await page.getByRole('link', { name: t('Back to academy admission', 'العودة إلى قبول الأكاديمية'), exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/platform$`));
    await expect(page.locator('.admission-table tbody tr').first()).toBeVisible();

    // Finance failures keep an explicit retry inside the focused panel.
    await page.goto(`${base}#commercial-finance`);
    await page.route('**/api/platform-commerce', route => route.request().postDataJSON()?.action === 'platform_finance_summary'
      ? route.abort('failed') : route.continue());
    await page.reload();
    await expect(page.locator('#commercial-finance').getByRole('alert')).toBeVisible();
    await page.unroute('**/api/platform-commerce');
    await page.locator('#commercial-finance').getByRole('button', { name: t('Try again', 'حاول مجدداً') }).click();
    await expect(page.locator('#commercial-finance')).toContainText(t('Net MRR', 'صافي الإيراد الشهري المتكرر'));

    // Overview failed read recovers safely via Try again.
    await page.route('**/api/platform-commerce', route => route.request().postDataJSON()?.action === 'platform_overview'
      ? route.abort('failed') : route.continue());
    await page.goto(`${base}#commercial-overview`);
    await page.reload();
    const overviewAlert = page.locator('main .apex-recovery-panel[role="alert"]');
    await expect(overviewAlert).toBeVisible();
    await page.unroute('**/api/platform-commerce');
    await overviewAlert.getByRole('button', { name: t('Try again', 'حاول مجدداً') }).click();
    await expect(page.locator('#commercial-portfolio tbody tr')).toHaveCount(3);
    await expect(page.locator('.commercial-heading-meta')).toContainText(t('Current snapshot', 'البيانات الحالية'));
    await expect(page.locator('.commercial-heading-meta time')).toBeVisible();

    // Overview and filtered payment queue show clear empty states when no records exist.
    await page.route('**/api/platform-commerce', route => {
      if (route.request().postDataJSON()?.action === 'platform_overview') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              customerCount: 0, activeCount: 0, outstandingCount: 0, pendingCount: 0,
              customers: [], outstanding: [], claims: [], audit: [],
              demos: { active: 0, held: 0, deleted: 0 },
            },
          }),
        });
      }
      return route.continue();
    });
    await page.goto(`${base}#commercial-overview`);
    await page.reload();
    await expect(page.locator('#commercial-portfolio')).toContainText(t('No academies to show.', 'لا توجد أكاديميات للعرض.'));
    await expect(page.locator('.portfolio-attention-summary')).toContainText(t('No payment claims or outstanding invoices.', 'لا توجد طلبات دفع أو فواتير غير مسددة.'));
    await page.locator('.portfolio-counts a[href="#commercial-claims"]').click();
    await expect(page.locator('#commercial-claims')).toContainText(t('No claims awaiting review.', 'لا توجد طلبات تنتظر المراجعة.'));
    await page.unroute('**/api/platform-commerce');

    await context.close();
    if (motionVideo && motionDir) await motionVideo.saveAs(join(motionDir, 'payment-review-queue-en-normal-motion.webm'));
    console.log('PASS Platform destinations', locale, 'six work areas, RTL, desktop/mobile, themes, legacy links, history, return, empty states and recovery');
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, { recursive: true, force: true });
}
