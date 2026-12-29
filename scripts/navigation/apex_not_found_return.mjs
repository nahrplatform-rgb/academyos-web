import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium, expect } from '@playwright/test';

const root = resolve(import.meta.dirname, '../..');
const origin = process.env.APEX_NOT_FOUND_ORIGIN ?? 'http://localhost:3100';
if (!['http://localhost:3100', 'http://localhost:3000'].includes(origin)) {
  throw new Error('Use one of the approved local browser origins.');
}
const evidence = resolve(process.env.APEX_NOT_FOUND_EVIDENCE ?? process.env.UI_EVIDENCE_DIR ?? join(root, 'docs/07-handoff/evidence/apex-not-found-return-2026-12-19'));
await mkdir(evidence, { recursive: true });
const inputs = {};
for (const file of [
  'apps/web/src/app/not-found.tsx',
  'apps/web/src/app/[locale]/not-found.tsx',
  'apps/web/src/app/[locale]/[...unknown]/page.tsx',
  'apps/web/src/app/layout.tsx',
  'apps/web/src/app/[locale]/layout.tsx',
  'apps/web/src/components/locale-context.tsx',
  'scripts/navigation/apex_not_found_return.mjs',
]) {
  inputs[file] = createHash('sha256').update(await readFile(join(root, file))).digest('hex');
}

const browser = await chromium.launch();
const cases = [];
try {
  for (const locale of ['en', 'ar']) {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        const missingPath = `/${locale}/apex-missing-route-165-167`;
        const response = await page.goto(origin + missingPath, { waitUntil: 'domcontentloaded' });
        assert.equal(response?.status(), 404, `unknown route should render the actual 404 page (${locale}, ${width})`);
        const heading = page.getByRole('heading', { level: 1, name: locale === 'ar' ? 'الصفحة غير موجودة' : 'Page not found', exact: true });
        await expect(heading).toBeVisible();
        const before = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
          mainLocale: {
            lang: document.querySelector('main')?.getAttribute('lang'),
            dir: document.querySelector('main')?.getAttribute('dir'),
          },
          horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
          heading: document.querySelector('h1')?.textContent?.trim(),
          localeContainer: [...document.querySelectorAll('[lang], [dir]')].map(element => ({ lang: element.getAttribute('lang'), dir: element.getAttribute('dir') })),
        }));
        assert.deepEqual(before.mainLocale, { lang: locale, dir: locale === 'ar' ? 'rtl' : 'ltr' });
        assert.equal(before.horizontalOverflow, false, `no horizontal overflow on 404 (${locale}, ${width})`);
        const returnLink = page.getByRole('link', { name: 'AcademyOS', exact: true });
        const href = await returnLink.getAttribute('href');
        assert.equal(href, `/${locale}`);
        await page.screenshot({ path: join(evidence, `not-found-${locale}-${width}.png`), fullPage: true });
        await returnLink.click();
        await page.waitForURL(url => url.pathname === `/${locale}`);
        await expect(page.locator('h1').first()).toBeVisible();
        const after = {
          path: new URL(page.url()).pathname,
          title: await page.title(),
          homeHeading: (await page.locator('h1').first().textContent())?.trim(),
        };
        assert.equal(after.path, `/${locale}`);
        assert.equal(after.title, 'AcademyOS · Staging');
        assert.ok(after.homeHeading && !after.homeHeading.includes('Page not found'), 'return reaches the actual public home route');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, `no horizontal overflow on returned home (${locale}, ${width})`);
        await page.screenshot({ path: join(evidence, `not-found-return-${locale}-${width}.png`), fullPage: true });
        assert.deepEqual(errors, [], `no browser errors (${locale}, ${width})`);
        cases.push({ locale, width, missingPath, notFoundStatus: response.status(), before, returnHref: href, after, errors });
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

const receipt = {
  status: 'passed',
  runtime: process.version,
  origin,
  scope: 'actual current local production routes; anonymous browser context; no credentials or private API data',
  cases,
  limitations: ['No signed-in route or hosted identity was exercised.'],
  inputs,
};
await writeFile(join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
console.log('PASS actual local 404 screen and AcademyOS return in EN/AR at desktop/phone widths');
