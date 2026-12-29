import { test, expect } from "@playwright/test";
test("English and Arabic public pages render localized Apex content and accurate entry state", async ({
  page,
}) => {
  for (const [locale, title] of [
    ["en", "Different sports. One powerful system."],
    ["ar", "رياضات مختلفة. نظام واحد متكامل."],
  ]) {
    await page.goto(`/${locale}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(
      page.locator(`.app-scene[dir="${locale === "ar" ? "rtl" : "ltr"}"]`),
    ).toBeVisible();
    await expect(page.locator('.app-scene')).toHaveAttribute('lang', locale);
    await expect(page.locator('.app-scene')).toHaveCSS('direction', locale === 'ar' ? 'rtl' : 'ltr');
    await expect(page.locator("article")).toHaveCount(4);
    const signIn = page.locator(`a.apex-cta[href="/${locale}/sign-in"]`);
    const setup = page.locator('.apex-setup-badge');
    if (await signIn.count()) {
      await expect(signIn.first()).toBeVisible();
      await expect(setup).toHaveCount(0);
    } else {
      await expect(setup).toBeVisible();
      await expect(setup).toHaveText(locale === 'ar' ? 'جارٍ الإعداد' : 'Setup in progress');
      await expect(page.locator('.apex-film-notice')).toBeVisible();
    }
  }
});
test("phone layout does not overflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const locale of ["en", "ar"]) {
    await page.goto(`/${locale}`);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
test("unconfigured workspace fails closed and health is process only", async ({
  request,
}) => {
  expect((await request.get("/en/workspace")).status()).toBe(503);
  expect((await request.get("/ar/workspace")).status()).toBe(503);
  expect(await (await request.get("/api/health")).json()).toEqual({
    status: "ok",
    service: "academyos-web",
    scope: "process-only",
  });
  expect((await request.get("/fr")).status()).toBe(404);
  expect((await request.post("/api/setup/verify")).status()).toBe(404);
  expect((await request.post("/api/setup/email")).status()).toBe(404);
  expect((await request.post("/api/jobs/setup")).status()).toBe(404);
});

test("onboarding fails closed without identity and rejects forged callbacks", async ({request}) => {
  for(const path of ["/en/platform","/ar/platform","/en/workspace/00000000-0000-4000-8000-000000000001"])
    expect((await request.get(path)).status()).toBe(503);
  const denied = await request.post("/api/onboarding",{data:{action:"create"}});
  expect(denied.status()).toBe(403);
  expect(denied.headers()["cache-control"]).toBe("no-store");
  const timing = denied.headers()["server-timing"];
  expect(timing).toMatch(/^request;dur=\d+\.\d, total;dur=\d+\.\d$/);
  expect(timing.length).toBeLessThan(256);
  expect((await request.post("/api/jobs/invitations",{data:{invitation:"00000000-0000-4000-8000-000000000001",generation:1}})).status()).toBe(401);
  const invitation=await request.get("/en/invitation");
  expect(invitation.status()).toBe(200);
  expect(invitation.headers()["referrer-policy"]).toBe("no-referrer");
});

test("Clerk email callback denies unsigned requests without exposing payload or caching", async ({request}) => {
  const r=await request.post('/api/webhooks/clerk-email',{data:{type:'email.created',data:{otp_code:'synthetic-not-a-code'}}});
  expect(r.status()).toBe(401);
  expect(await r.json()).toEqual({outcome:'denied'});
  expect(r.headers()['cache-control']).toBe('no-store');
  expect(r.headers()['referrer-policy']).toBe('no-referrer');
});
test('guardian entry fails closed and unsigned delivery cannot send',async({request})=>{
 const result=await request.post('/api/guardians',{data:{action:'appoint'}});
 expect(result.status()).toBe(403);
 expect(result.headers()['cache-control']).toBe('no-store');
 expect((await request.post('/api/jobs/guardians',{data:{invitation:'00000000-0000-4000-8000-000000000001'}})).status()).toBe(401);
 const invitation=await request.get('/en/guardian-invitation');
 expect(invitation.status()).toBe(200);
 expect(invitation.headers()['referrer-policy']).toBe('no-referrer');
});

test('trainer entry fails closed and unsigned delivery cannot send',async({request})=>{
 const result=await request.post('/api/trainers',{data:{action:'appoint'}});
 expect(result.status()).toBe(403);
 expect(result.headers()['cache-control']).toBe('no-store');
 expect((await request.post('/api/jobs/trainers',{data:{invitation:'00000000-0000-4000-8000-000000000001'}})).status()).toBe(401);
 const invitation=await request.get('/en/trainer-invitation');
 expect(invitation.status()).toBe(200);
 expect(invitation.headers()['referrer-policy']).toBe('no-referrer');
});

test('draft program entry denies untrusted requests and an unconfigured page fails closed', async ({ request }) => {
  const response = await request.post('/api/programs', { data: { action: 'list', academy: '00000000-0000-4000-8000-000000000001' } });
  expect(response.status()).toBe(403);
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(await response.json()).toEqual({ error: 'denied' });
  expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/programs')).status()).toBe(503);
});

test('private dated planning rejects an untrusted caller and unconfigured access fails closed',async({request})=>{
 const response=await request.post('/api/planning',{data:{action:'save',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/programs/00000000-0000-4000-8000-000000000002/2026-11-01')).status()).toBe(503);
});

test('atomic program planning denies untrusted entry and unconfigured protected access',async({request})=>{
 const response=await request.post('/api/program-planning',{data:{action:'create',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/programs/00000000-0000-4000-8000-000000000002/plan')).status()).toBe(503);
});


test('publication and Trainer schedule reject untrusted entry and unconfigured access',async({request})=>{
 const response=await request.post('/api/publication',{data:{action:'create',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 for(const suffix of ['programs/00000000-0000-4000-8000-000000000002/publish','trainer/schedule'])expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/'+suffix)).status()).toBe(503);
});

test('session changes deny untrusted writes and unconfigured protected entry',async({request})=>{
 const response=await request.post('/api/session-changes',{data:{action:'save',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/programs/00000000-0000-4000-8000-000000000002/2026-11-01/change')).status()).toBe(503);
});

 test('attendance denies untrusted capture and unconfigured protected register',async({request})=>{
 const response=await request.post('/api/attendance',{data:{action:'mark',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/attendance/00000000-0000-4000-8000-000000000002')).status()).toBe(503);
 });

test('Guardian training denies untrusted reads and unconfigured protected entry',async({request})=>{
 const response=await request.post('/api/guardian-training',{data:{action:'links',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/guardian/training')).status()).toBe(503);
});

test('correction requests deny untrusted writes and unconfigured protected queue',async({request})=>{
 const response=await request.post('/api/attendance',{data:{action:'correction_submit',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/attendance/corrections')).status()).toBe(503);
});

test('QR capture and card/settings routes deny untrusted or unconfigured entry',async({request})=>{
 const response=await request.post('/api/qr',{data:{action:'capture',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);
 for(const path of ['attendance/scan','attendance/settings','players/00000000-0000-4000-8000-000000000002/card'])expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/'+path)).status()).toBe(503);
});

test('development feedback rejects untrusted writes and unconfigured staff/family entry',async({request})=>{
 const response=await request.post('/api/development',{data:{action:'command',academy:'00000000-0000-4000-8000-000000000001'}});
 expect(response.status()).toBe(403);expect(response.headers()['cache-control']).toBe('no-store');expect(await response.json()).toEqual({error:'denied'});
 for(const path of ['development','guardian/development'])expect((await request.get('/en/workspace/00000000-0000-4000-8000-000000000001/'+path)).status()).toBe(503);
});

test('Apex chapters, localized workflow controls and Back to the original language', async ({ page }) => {
  for (const locale of ['en', 'ar']) {
    const ar = locale === 'ar';
    for (const width of [1440, 390, 360, 320]) {
      const height = width === 1440 ? 960 : width === 390 ? 844 : width === 360 ? 800 : 700;
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/' + locale);
      const landing = page.locator('.apex-landing');
      await expect(landing).toHaveAttribute('lang', locale);
      const signIn = page.locator(`a.apex-cta[href="/${locale}/sign-in"]`);
      const setup = page.locator('.apex-setup-badge');
      if (await signIn.count()) {
        await expect(signIn.first()).toBeVisible();
        await expect(setup).toHaveCount(0);
      } else {
        await expect(setup).toBeVisible();
      }
      const labels = await page.locator('.apex-sport-pair span').evaluateAll(spans =>
        spans.map(span => span.getBoundingClientRect().toJSON()));
      expect(width > 767 ? labels[0].x < labels[1].x : labels[0].y < labels[1].y).toBeTruthy();
      const film = page.locator('.apex-film-stage');
      const chapters = page.locator('.apex-film-chapters button');
      if (width < 768) {
        if (width === 360) {
          await page.waitForTimeout(900);
          await expect(film).toHaveAttribute('data-chapter', '0');
        }
        const initialGeometry = await page.evaluate(() => {
          const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
          return {
            headerBottom: box('.apex-landing-top').bottom,
            headerHeight: box('.apex-landing-top').height,
            headlineTop: box('.apex-film-copy h1').top,
            filmTop: box('.apex-film').top,
            documentWidth: document.documentElement.scrollWidth,
            viewportWidth: innerWidth,
          };
        });
        expect(initialGeometry.headerHeight).toBeLessThanOrEqual(56);
        expect(initialGeometry.headlineTop).toBeGreaterThan(initialGeometry.headerBottom);
        expect(Math.abs(initialGeometry.filmTop)).toBeLessThanOrEqual(1);
        expect(initialGeometry.documentWidth).toBeLessThanOrEqual(initialGeometry.viewportWidth);
      }
      for (const index of [3, 1, 0]) {
        await chapters.nth(index).click();
        await expect(film).toHaveAttribute('data-chapter', String(index));
        await expect(chapters.nth(index)).toHaveAttribute('aria-pressed', 'true');
        await expect.poll(() => page.locator('.apex-film').evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const fraction = -rect.top / (rect.height - innerHeight);
          return Math.round(Math.max(0, fraction) * 100);
        })).toBe([0, 27, 56, 88][index]);
        if (width < 768) {
          const stageGeometry = await page.evaluate(() => {
            const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            return {
              headerBottom: box('.apex-landing-top').bottom,
              headlineTop: box('.apex-film-copy h1').top,
              controlsBottom: box('.apex-film-controls').bottom,
              viewportHeight: innerHeight,
              documentWidth: document.documentElement.scrollWidth,
              viewportWidth: innerWidth,
            };
          });
          expect(stageGeometry.headlineTop).toBeGreaterThan(stageGeometry.headerBottom);
          expect(stageGeometry.controlsBottom).toBeLessThanOrEqual(stageGeometry.viewportHeight);
          expect(stageGeometry.documentWidth).toBeLessThanOrEqual(stageGeometry.viewportWidth);
        }
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(landing).toHaveAttribute('data-motion', 'reduced');
      await page.locator('.apex-film-copy a[href="#workflows"]').click();
      await expect(page).toHaveURL(new RegExp(`/${locale}#workflows$`));
      await page.locator('.apex-arena-link').last().click();
      await expect(page.locator('.apex-sport-switch button').last()).toHaveAttribute('aria-pressed', 'true');
      const tabs = page.getByRole('tab');
      await tabs.first().press(ar ? 'ArrowLeft' : 'ArrowRight');
      await expect(tabs.nth(1)).toBeFocused();
      await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('.apex-player-controls button').first()).toBeDisabled();
      await page.locator('.apex-lang-btn').click();
      await expect(landing).toHaveAttribute('lang', ar ? 'en' : 'ar');
      await page.goBack();
      await expect(page).toHaveURL(new RegExp(`/${locale}#workflows$`));
      await expect(landing).toHaveAttribute('lang', locale);
      await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    }
  }
});
