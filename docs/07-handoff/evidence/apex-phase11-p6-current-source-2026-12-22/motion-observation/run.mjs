import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { ownerFixture } from '../../../../../scripts/working-day/owner_fixture.mjs';

const root = resolve(process.cwd());
const out = join(dirname(fileURLToPath(import.meta.url)), 'run-04');
const temp = await mkdtemp(join(tmpdir(), 'apex-uiux-motion-'));
await mkdir(out, { recursive: true });
let fixture;
let browser;
let context;
const results = [];
const requests = [];
const errors = [];
const metrics = (page, label, duration = 900) => page.evaluate(({ label, duration }) => new Promise(resolve => {
  const start = performance.now();
  const gaps = [];
  const shifts = [];
  const animations = new Map();
  const observer = PerformanceObserver.supportedEntryTypes.includes('layout-shift')
    ? new PerformanceObserver(entries => {
      for (const entry of entries.getEntries()) shifts.push({ value: entry.value, hadRecentInput: entry.hadRecentInput });
    }) : null;
  observer?.observe({ type: 'layout-shift', buffered: true });
  let previous;
  function frame(now) {
    if (previous !== undefined) gaps.push(now - previous);
    previous = now;
    for (const animation of document.getAnimations({ subtree: true })) {
      const timing = animation.effect?.getComputedTiming();
      const target = animation.effect?.target;
      const pseudoElement = animation.effect?.pseudoElement ?? null;
      const style = target instanceof Element ? getComputedStyle(target, pseudoElement || null) : null;
      const animationName = style?.animationName ?? null;
      const selector = target instanceof Element
        ? `${target.tagName.toLowerCase()}${target.className && typeof target.className === 'string' ? `.${target.className.trim().replace(/\s+/g, '.')}` : ''}${pseudoElement ?? ''}`
        : null;
      const id = animation.id || `${selector}:${animationName}:${timing?.duration}`;
      animations.set(id, {
        playState: animation.playState,
        target: selector,
        animationName,
        duration: timing?.duration ?? null,
        iterations: timing?.iterations ?? null,
      });
    }
    if (now - start < duration) requestAnimationFrame(frame);
    else {
      observer?.disconnect();
      const sorted = [...gaps].sort((a, b) => a - b);
      resolve({
        label,
        durationMs: Math.round(performance.now() - start),
        frames: gaps.length,
        medianFrameMs: sorted.length ? Number(sorted[Math.floor(sorted.length * 0.5)].toFixed(2)) : null,
        p95FrameMs: sorted.length ? Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(2)) : null,
        maxFrameMs: sorted.length ? Number(Math.max(...sorted).toFixed(2)) : null,
        over32ms: gaps.filter(gap => gap > 32).length,
        layoutShifts: shifts,
        animationsObserved: [...animations.values()],
      });
    }
  }
  requestAnimationFrame(frame);
}), { label, duration });

try {
  fixture = await ownerFixture(root, temp, { commerce: true });
  assert.equal(await fixture.db({ action: 'commerce_enable_prepaid' }), true);
  const selected = await fixture.db({ action: 'commerce_seed_attention' });
  await fixture.db({ action: 'commerce_seed_covered' });
  browser = await chromium.launch();

  for (const variant of [
    { locale: 'en', width: 1440, height: 960, theme: 'light' },
    { locale: 'ar', width: 390, height: 844, theme: 'light' },
  ]) {
    context = await browser.newContext({
      viewport: { width: variant.width, height: variant.height },
      reducedMotion: 'no-preference',
      recordVideo: { dir: out, size: { width: variant.width, height: variant.height } },
    });
    await context.addCookies([{ name: 'family-day-actor', value: 'user_platform', url: fixture.origin }]);
    const page = await context.newPage();
    await page.addInitScript(() => { window.__uiuxPageStart = performance.now(); });
    page.on('request', request => requests.push({ locale: variant.locale, method: request.method(), path: new URL(request.url()).pathname }));
    page.on('pageerror', error => errors.push(`${variant.locale}: ${error.message}`));
    await page.goto(`${fixture.origin}/${variant.locale}/platform/commerce#commercial-overview`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: variant.locale === 'ar' ? 'نظرة عامة على الأعمال' : 'Business overview' })).toBeVisible();
    await expect(page.locator(`#commercial-portfolio a[data-portfolio-academy="${selected.academy}"]`)).toBeVisible();
    const coldReadyMs = await page.evaluate(() => Number((performance.now() - window.__uiuxPageStart).toFixed(1)));
    const direction = await page.locator('.app-scene').first().getAttribute('dir');
    assert.equal(direction, variant.locale === 'ar' ? 'rtl' : 'ltr');
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false);
    const shell = await page.locator('.app-scene').first().elementHandle();
    await page.screenshot({ path: join(out, `before-${variant.locale}-${variant.width}.png`) });

    const row = page.locator(`#commercial-portfolio a[data-portfolio-academy="${selected.academy}"]`);
    await page.evaluate(() => { window.__uiuxStarted = performance.now(); });
    const selectFrames = metrics(page, `${variant.locale}-${variant.width}-select-academy`);
    await row.click();
    const inspector = page.locator('.workspace-inspector:visible, .workspace-detail-dialog:visible');
    await expect(inspector).toBeVisible();
    const firstFeedbackMs = await page.evaluate(() => Number((performance.now() - window.__uiuxStarted).toFixed(1)));
    const status = variant.locale === 'ar' ? 'فترة السماح' : 'Grace period';
    await expect(inspector.locator('dd').first()).toContainText(status);
    const dataReadyMs = await page.evaluate(() => Number((performance.now() - window.__uiuxStarted).toFixed(1)));
    const selectMetrics = await selectFrames;
    await page.screenshot({ path: join(out, `selected-${variant.locale}-${variant.width}.png`) });

    const openBilling = inspector.getByRole('button', { name: variant.locale === 'ar' ? 'فتح تفاصيل الفوترة كاملة' : 'Open full billing details' });
    const billingFrames = metrics(page, `${variant.locale}-${variant.width}-open-full-billing`);
    await openBilling.click();
    await expect(page.locator('main#academy-billing')).toBeVisible();
    await expect(page.locator('main#academy-billing')).toContainText(selected.name);
    const billingMetrics = await billingFrames;
    await page.screenshot({ path: join(out, `billing-${variant.locale}-${variant.width}.png`) });

    const returnLink = page.getByRole('link', { name: variant.locale === 'ar' ? 'العودة إلى نظرة الأعمال' : 'Back to business overview', exact: true });
    const returnFrames = metrics(page, `${variant.locale}-${variant.width}-return`);
    await returnLink.click();
    await expect(page).toHaveURL(/#commercial-overview$/);
    await expect(row).toBeFocused();
    const returnMetrics = await returnFrames;
    const shellRetained = await shell.evaluate(node => node.isConnected && node === document.querySelector('.app-scene'));
    assert.equal(shellRetained, true, 'same-scope navigation retains the workspace shell node');
    await page.screenshot({ path: join(out, `returned-${variant.locale}-${variant.width}.png`) });

    await page.evaluate(() => { window.__uiuxStarted = performance.now(); });
    const repeatFrames = metrics(page, `${variant.locale}-${variant.width}-repeat-select-return`);
    await row.click();
    await expect(inspector).toBeVisible();
    await expect(inspector.locator('dd').first()).toContainText(status);
    const repeatReadyMs = await page.evaluate(() => Number((performance.now() - window.__uiuxStarted).toFixed(1)));
    await inspector.getByRole('button', { name: variant.locale === 'ar' ? 'فتح تفاصيل الفوترة كاملة' : 'Open full billing details' }).click();
    await expect(page.locator('main#academy-billing')).toContainText(selected.name);
    await page.getByRole('link', { name: variant.locale === 'ar' ? 'العودة إلى نظرة الأعمال' : 'Back to business overview', exact: true }).click();
    await expect(page).toHaveURL(/#commercial-overview$/);
    await expect(row).toBeFocused();
    const repeatMetrics = await repeatFrames;

    results.push({
      variant,
      direction,
      reducedMotion: false,
      coldReadyMs,
      firstFeedbackMs,
      dataReadyMs,
      repeatReadyMs,
      shellRetained,
      samples: [selectMetrics, billingMetrics, returnMetrics, repeatMetrics],
    });
    await page.close();
    await context.close();
    context = undefined;
  }

  await browser.close();
  browser = undefined;
  const videoFiles = (await import('node:fs/promises')).readdir(out).then(names => names.filter(name => name.endsWith('.webm')));
  const videos = [];
  for (const name of await videoFiles) {
    const path = join(out, name);
    const bytes = await readFile(path);
    videos.push({ name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), size: (await stat(path)).size });
  }
  const receipt = {
    date: new Date().toISOString(),
    sourceSha256: createHash('sha256').update(await readFile(join(root, 'apps/web/src/app/globals.css'))).digest('hex'),
    environment: 'local production-mode Next fixture; Chromium; disposable PostgreSQL and fictional Platform Owner; no external writes',
    normalMotion: true,
    results,
    videos,
    requestPaths: requests,
    pageErrors: errors,
    outcome: 'P6 overview select → billing → return observed with normal motion in English desktop and Arabic phone. Cold and repeat task timings, settled screenshots and local playback recordings retained. This is P6 evidence only; the other seven reference journeys and full motion/accessibility gates remain open.',
  };
  const shimmerRuns = results.flatMap(result => result.samples)
    .flatMap(sample => sample.animationsObserved)
    .filter(animation => animation.target?.endsWith('.skeleton::after'));
  assert.ok(shimmerRuns.length > 0, 'the selected-academy loading pseudo-element is observed during the normal-motion replay');
  assert.ok(shimmerRuns.every(animation => animation.iterations === 1),
    `the rendered shared shimmer completes one pass: ${JSON.stringify(shimmerRuns)}`);
  await writeFile(join(out, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
  assert.deepEqual(errors, []);
  assert.equal(videos.length, 2, 'one normal-speed playback recording per reference locale/device variant');
  console.log(JSON.stringify({ outcome: receipt.outcome, variants: results.map(({ variant, firstFeedbackMs, shellRetained }) => ({ variant, firstFeedbackMs, shellRetained })), videos: videos.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })), pageErrors: errors }, null, 2));
} finally {
  await context?.close().catch(() => {});
  await browser?.close().catch(() => {});
  await fixture?.close().catch(() => {});
  await import('node:fs/promises').then(fs => fs.rm(temp, { recursive: true, force: true }));
}
