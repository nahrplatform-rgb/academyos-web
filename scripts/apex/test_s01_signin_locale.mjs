// Read-only sign-in UI and locale smoke check. No credentials or form submissions.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const base = process.env.APEX_S01_BASE_URL ?? 'http://localhost:3100';
const origin = new URL(base).origin;
const allowedOrigins = new Set([
  origin,
  'https://immune-grizzly-7875.clerk.accounts.dev',
]);
const evidenceDir = resolve(
  process.env.APEX_S01_EVIDENCE_DIR ??
    'docs/07-handoff/evidence/apex-phase11-s01-entry-current-2026-12-21/after-provider-localized',
);
await mkdir(evidenceDir, { recursive: true });
const rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);
const luminance = value => {
  const [r, g, b] = rgb(value).map(channel => channel / 255).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (foreground, background) => {
  const [a, b] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

const result = {
  status: 'running',
  route: '/{locale}/sign-in',
  allowedOrigins: [...allowedOrigins],
  cases: [],
  blockedNonGetRequests: 0,
  blockedExternalGetOrigins: new Set(),
  noCredentialsEntered: true,
  noFormSubmitted: true,
};
const browser = await chromium.launch();
try {
  for (const locale of ['en', 'ar']) {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.route('**/*', async route => {
        const request = route.request();
        const requestUrl = new URL(request.url());
        if (request.method() !== 'GET') {
          result.blockedNonGetRequests++;
          await route.abort('blockedbyclient');
          return;
        }
        if (!allowedOrigins.has(requestUrl.origin)) {
          result.blockedExternalGetOrigins.add(requestUrl.origin);
          await route.abort('blockedbyclient');
          return;
        }
        await route.continue();
      });
      const response = await page.goto(`${base}/${locale}/sign-in`, { waitUntil: 'domcontentloaded' });
      assert.equal(response?.status(), 200, `${locale} ${width}px route should respond 200`);
      assert.equal(await page.locator('html').getAttribute('lang'), locale);
      assert.equal(await page.locator('html').getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr');
      assert.equal(await page.locator(`body div[lang="${locale}"]`).first().getAttribute('dir'), locale === 'ar' ? 'rtl' : 'ltr');

      const themeButton = page.getByRole('button', { name: locale === 'ar' ? 'الوضع الداكن' : 'Dark mode', exact: true });
      const body = page.locator('body');
      const dark = await body.evaluate(node => node.classList.contains('dark'));
      if (dark) await page.getByRole('button', { name: locale === 'ar' ? 'الوضع الفاتح' : 'Light mode', exact: true }).click();
      assert.equal(await body.evaluate(node => node.classList.contains('dark')), false, `${locale} light theme is available`);

      const emailLabel = locale === 'ar' ? 'العنوان الإلكتروني' : 'Email address';
      const emailPlaceholder = locale === 'ar' ? 'أدخل عنوان بريدك الإلكتروني' : 'Enter your email address';
      const continueLabel = locale === 'ar' ? 'متابعة' : 'Continue';
      await page.getByText(emailLabel, { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
      await page.getByPlaceholder(emailPlaceholder, { exact: true }).waitFor({ state: 'visible', timeout: 30000 });
      await page.getByRole('button', { name: continueLabel, exact: true }).waitFor({ state: 'visible', timeout: 30000 });
      const signUpLink = page.getByRole('link', { name: locale === 'ar' ? 'إنشاء حساب جديد' : 'Sign up', exact: true });
      await signUpLink
        .waitFor({ state: 'visible', timeout: 30000 });
      assert.equal(await page.locator('input').evaluateAll(nodes => nodes.some(node => node.value.length > 0)), false);

      const returnLink = page.getByRole('link', { name: locale === 'ar' ? /العودة إلى البداية/ : /Back to Overview/ });
      assert.equal(await returnLink.getAttribute('href'), `/${locale}`);
      assert.equal(await page.locator('body').evaluate(node => node.scrollWidth <= window.innerWidth), true,
        `${locale} ${width}px has no horizontal document overflow`);
      await page.screenshot({ path: `${evidenceDir}/sign-in-${locale}-${width}-light.png`, fullPage: true });
      await themeButton.click();
      await page.waitForFunction(() => document.body.classList.contains('dark'));
      await page.evaluate(async () => {
        const transitions = document.getAnimations({ subtree: true });
        await Promise.all(transitions.map(animation => animation.finished.catch(() => undefined)));
      });
      assert.equal(await page.getByText(emailLabel, { exact: true }).isVisible(), true);
      assert.equal(await page.getByPlaceholder(emailPlaceholder, { exact: true }).isVisible(), true);
      assert.equal(await page.getByRole('button', { name: continueLabel, exact: true }).isVisible(), true);
      const darkColors = await page.evaluate(() => {
        const card = document.querySelector('.cl-card');
        const input = document.querySelector('.cl-formFieldInput');
        const samples = [
          ['heading', document.querySelector('.cl-headerTitle'), card],
          ['subtitle', document.querySelector('.cl-headerSubtitle'), card],
          ['field label', document.querySelector('.cl-formFieldLabel'), card],
          ['input placeholder', input, input],
        ];
        return samples.map(([name, foregroundNode, backgroundNode]) => ({
          name,
          foreground: name === 'input placeholder'
            ? getComputedStyle(foregroundNode, '::placeholder').color
            : getComputedStyle(foregroundNode).color,
          background: getComputedStyle(backgroundNode).backgroundColor,
        }));
      });
      for (const sample of darkColors) {
        const ratio = contrast(sample.foreground, sample.background);
        assert.ok(ratio >= 4.5, `${locale} dark ${sample.name} contrast ${ratio.toFixed(2)}:1`);
        sample.contrast = Number(ratio.toFixed(2));
      }
      assert.equal(await page.locator('body').evaluate(node => node.scrollWidth <= window.innerWidth), true,
        `${locale} ${width}px dark theme has no horizontal document overflow`);
      await page.screenshot({ path: `${evidenceDir}/sign-in-${locale}-${width}-dark.png`, fullPage: true });
      await page.getByRole('button', { name: locale === 'ar' ? 'الوضع الفاتح' : 'Light mode', exact: true }).click();
      await page.waitForFunction(() => !document.body.classList.contains('dark'));
      await page.evaluate(async () => {
        const transitions = document.getAnimations({ subtree: true });
        await Promise.all(transitions.map(animation => animation.finished.catch(() => undefined)));
      });
      let signUpUnobscuredAfterScroll = 'not checked at desktop';
      if (width === 390) {
        await signUpLink.scrollIntoViewIfNeeded();
        const [signUpBox, dockBox] = await Promise.all([
          signUpLink.boundingBox(),
          page.locator('.workspace-dock').boundingBox(),
        ]);
        assert.ok(signUpBox, `${locale} mobile sign-up control has geometry`);
        if (dockBox) {
          const overlapsDock = signUpBox.y < dockBox.y + dockBox.height && signUpBox.y + signUpBox.height > dockBox.y;
          assert.equal(overlapsDock, false, `${locale} mobile sign-up link is reachable above the sticky shell dock after scroll`);
        } else {
          assert.equal(signUpBox.y >= 0 && signUpBox.y + signUpBox.height <= 844, true,
            `${locale} mobile sign-up link fits cleanly inside the viewport with hidden empty dock`);
        }
        signUpUnobscuredAfterScroll = true;
        await page.screenshot({ path: `${evidenceDir}/sign-in-${locale}-390-return-visible.png`, fullPage: false });
      }
      await returnLink.click();
      await page.waitForURL(url => url.pathname === `/${locale}`);
      assert.equal(await page.locator('main h1').first().isVisible(), true,
        `${locale} return link reaches the overview screen`);
      assert.deepEqual(pageErrors, [], `${locale} ${width}px has no browser runtime errors`);
      result.cases.push({
        locale,
        width,
        height: width === 390 ? 844 : 900,
        direction: locale === 'ar' ? 'rtl' : 'ltr',
        providerEmailLabel: emailLabel,
        providerEmailPlaceholder: emailPlaceholder,
        continueLabel,
        darkContrast: darkColors,
        providerPasswordStep: 'not reached; no identity submitted',
        signUpUnobscuredAfterScroll,
        returnHref: `/${locale}`,
        returnedToOverview: true,
        noCredentialsEntered: true,
        noFormSubmitted: true,
      });
      await context.close();
    }
  }
  result.status = 'passed';
} catch (error) {
  result.status = 'failed';
  result.failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  result.blockedExternalGetOrigins = [...result.blockedExternalGetOrigins];
  await (await import('node:fs/promises')).writeFile(`${evidenceDir}/result.json`, JSON.stringify(result, null, 2) + '\n');
  await browser.close();
}
console.log(JSON.stringify(result, null, 2));
