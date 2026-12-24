import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from '@playwright/test';

const root = resolve(import.meta.dirname, '../..');
const origin = process.env.ACADEMYOS_ORIGIN ?? 'http://localhost:3000';
const clerkAssetOrigin = process.env.CLERK_ASSET_ORIGIN ?? '';
const output = resolve(
  root,
  process.env.UI_EVIDENCE_DIR ??
    'docs/07-handoff/evidence/apex-guardian-ui-refresh-2026-12-19/entry-layout/theme-matrix',
);
await mkdir(output, {recursive: true});

const browser = await chromium.launch({headless: true});
const results = [];
const blockedOrigins = new Set();
const blockedRequests = [];
const failures = [];

function relativeLuminance(color) {
  const channels = color.match(/\d+(?:\.\d+)?/g)?.slice(0, 3).map(Number);
  assert.ok(channels?.length === 3, `Expected an RGB color, received ${color}`);
  const linear = channels.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground, background) {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

try {
  for (const locale of ['en', 'ar']) {
    const arabic = locale === 'ar';
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: {width, height: width === 390 ? 844 : 1000},
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      page.on('pageerror', error => failures.push(`${locale}/${width}: ${error.message}`));
      await page.route('**/*', async route => {
        const request = route.request();
        const requestUrl = new URL(request.url());
        if (
          requestUrl.origin === origin ||
          (clerkAssetOrigin && requestUrl.origin === clerkAssetOrigin && request.method() === 'GET')
        ) {
          await route.continue();
          return;
        }
        blockedOrigins.add(requestUrl.origin);
        blockedRequests.push({method: request.method(), path: requestUrl.pathname});
        await route.abort('blockedbyclient');
      });

      await page.goto(`${origin}/${locale}/guardian-invitation?academy=not-a-uuid&player=not-a-uuid`, {
        waitUntil: 'domcontentloaded',
      });
      await page.getByRole('heading', {
        name: arabic ? 'دعوة ولي الأمر' : 'Your guardian invitation',
        exact: true,
      }).waitFor({state: 'visible'});

      const art = page.locator('.apex-guardian-entry-art');
      const task = page.locator('.apex-guardian-entry-card');
      const artBox = await art.boundingBox();
      const taskBox = await task.boundingBox();
      assert.ok(artBox && taskBox, `${locale}/${width}: both entry panels render`);
      if (width === 390) {
        assert.ok(artBox.y + artBox.height <= taskBox.y + 1, `${locale}: phone panels stack`);
      } else {
        assert.ok(Math.abs(artBox.y - taskBox.y) < 2, `${locale}: desktop panels share a row`);
      }

      const direction = await page.locator('.app-scene').evaluate(node =>
        getComputedStyle(node).direction,
      );
      assert.equal(direction, arabic ? 'rtl' : 'ltr');
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        `${locale}/${width}: no horizontal overflow`,
      );
      for (const action of ['sign-in', 'sign-up']) {
        const label = action === 'sign-in'
          ? (arabic ? 'تسجيل الدخول' : 'Sign in')
          : (arabic ? 'إنشاء حساب' : 'Create account');
        await page.getByRole('button', {name: label, exact: true}).waitFor({state: 'visible'});
      }
      assert.equal(await page.getByText('Alex Demo', {exact: true}).count(), 0);
      await page.waitForFunction(() => new URL(location.href).search === '');

      const themeButton = page.locator('.theme-toggle');
      const lightLabel = arabic ? 'الوضع الداكن' : 'Dark mode';
      const darkLabel = arabic ? 'الوضع الفاتح' : 'Light mode';
      assert.equal(await themeButton.getAttribute('aria-label'), lightLabel);
      const lightCanvas = await page.evaluate(() =>
        getComputedStyle(document.body).getPropertyValue('--canvas').trim(),
      );
      const lightButtonBackground = await page.locator('.journey-actions button').first().evaluate(node =>
        getComputedStyle(node).backgroundColor,
      );
      await page.screenshot({
        path: resolve(output, `${locale}-${width}-light.png`),
        fullPage: true,
      });

      await themeButton.click();
      await page.waitForFunction(() => document.body.classList.contains('dark'));
      assert.equal(await themeButton.getAttribute('aria-label'), darkLabel);
      const darkSurface = await page.evaluate(() => {
        const marker = document.createElement('span');
        marker.style.backgroundColor = getComputedStyle(document.body).getPropertyValue('--surface').trim();
        document.body.append(marker);
        const color = getComputedStyle(marker).backgroundColor;
        marker.remove();
        return color;
      });
      await page.waitForFunction(expectedBackground => {
        const buttons = [...document.querySelectorAll('.journey-actions button')];
        return buttons.length === 2 && buttons.every(button =>
          getComputedStyle(button).backgroundColor === expectedBackground,
        );
      }, darkSurface);
      const darkCanvas = await page.evaluate(() =>
        getComputedStyle(document.body).getPropertyValue('--canvas').trim(),
      );
      assert.notEqual(darkCanvas, lightCanvas, `${locale}/${width}: theme visibly changes`);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        `${locale}/${width}: dark theme has no horizontal overflow`,
      );
      const darkButtonStyles = await page.locator('.journey-actions button').evaluateAll(nodes =>
        nodes.map(node => ({
          color: getComputedStyle(node).color,
          background: getComputedStyle(node).backgroundColor,
        })),
      );
      const darkButtonContrast = darkButtonStyles.map(style => contrastRatio(style.color, style.background));
      assert.ok(darkButtonContrast.every(ratio => ratio >= 4.5), `${locale}/${width}: dark theme button contrast`);
      await page.screenshot({
        path: resolve(output, `${locale}-${width}-dark.png`),
        fullPage: true,
      });

      await themeButton.click();
      await page.waitForFunction(() => !document.body.classList.contains('dark'));
      await page.waitForFunction(lightBackground => {
        const buttons = [...document.querySelectorAll('.journey-actions button')];
        return buttons.length === 2 && buttons.every(button =>
          getComputedStyle(button).backgroundColor === lightBackground,
        );
      }, lightButtonBackground);
      assert.equal(await themeButton.getAttribute('aria-label'), lightLabel);
      const lightButtonStyles = await page.locator('.journey-actions button').evaluateAll(nodes =>
        nodes.map(node => ({
          color: getComputedStyle(node).color,
          background: getComputedStyle(node).backgroundColor,
        })),
      );
      const lightButtonContrast = lightButtonStyles.map(style => contrastRatio(style.color, style.background));
      assert.ok(lightButtonContrast.every(ratio => ratio >= 4.5), `${locale}/${width}: light theme button contrast`);
      results.push({
        locale,
        width,
        direction,
        layout: width === 390 ? 'stacked' : 'two-column',
        lightButtonContrast,
        darkButtonContrast,
      });
      await context.close();
    }
  }

  assert.deepEqual(failures, []);
  const sources = [
    'apps/web/src/components/guardian-workspace.tsx',
    'apps/web/src/app/globals.css',
    'apps/web/src/app/[locale]/guardian-invitation/page.tsx',
    'scripts/guardians/test_entry_route.mjs',
  ];
  const sourceSha256 = {};
  for (const source of sources) {
    sourceSha256[source] = createHash('sha256').update(await readFile(resolve(root, source))).digest('hex');
  }
  const routeSource = await readFile(resolve(root, 'apps/web/src/components/guardian-workspace.tsx'), 'utf8');
  assert.match(routeSource, /<SignInButton forceRedirectUrl=\{`\/\$\{props\.locale\}\/guardian-invitation`\}>/);
  assert.match(routeSource, /<SignUpButton forceRedirectUrl=\{`\/\$\{props\.locale\}\/guardian-invitation`\}>/);
  const receipt = {
    recordedAtUtc: new Date().toISOString(),
    candidate: execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim(),
    origin,
    scope: 'Actual signed-out Next route; fresh local browser contexts; only local requests and read-only GETs to the configured Clerk asset origin allowed; all other external requests blocked before transmission; no sign-in or invitation action.',
    results,
    sourceReturnContract: 'Both real provider controls specify the same-locale invitation route. Provider sign-in and return were not clicked or exercised.',
    themeToggle: 'Actual Appearance theme control switched light to dark and back for every locale and viewport.',
    blockedExternalOrigins: [...blockedOrigins],
    blockedRequests,
    pageErrors: failures,
    sourceSha256,
  };
  await writeFile(resolve(output, 'route-theme-receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(JSON.stringify({guardianEntryRoute: 'passed', variants: results.length, themes: results.length * 2, blockedExternalOrigins: blockedOrigins.size, pageErrors: failures.length}));
} finally {
  await browser.close();
}
