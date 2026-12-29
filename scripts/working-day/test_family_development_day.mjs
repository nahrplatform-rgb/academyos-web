// Production Next routes and handlers, with isolated fictional actors and signed PG17 RPCs.
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {createHmac, randomUUID} from 'node:crypto';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academyos-family-day-'));
const dayChecks = [];
const phoneRegister = process.env.APEX_PHONE_REGISTER === '1';
const previousEnvironment = Object.fromEntries(['APP_ENV', 'ONBOARDING_PROOF_KEY', 'GUARDIAN_STAGING_RECIPIENTS']
  .map(name => [name, process.env[name]]));
process.env.APP_ENV = 'staging';
process.env.ONBOARDING_PROOF_KEY = 'a'.repeat(64);
process.env.GUARDIAN_STAGING_RECIPIENTS = 'guardian@example.invalid';
let fixture, browser;
try {
  fixture = await ownerFixture(root, temp, {reviews: true, familyDay: true});
  browser = await chromium.launch();
  for (const [index, locale] of ['en', 'ar'].entries()) {
    const {academy, program, day, child: seededChild, link: seededLink, invite: seededInvitation,
      branch, siblingLink, unrostered, staff} = fixture.data.familyDays[index];
    let child = seededChild;
    let link = seededLink;
    let invitation = seededInvitation;
    const base = `${fixture.origin}/${locale}/workspace/${academy}`;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const privateNote = 'FICTIONAL PRIVATE STAFF NOTE';
    const returnReason = 'FICTIONAL PRIVATE RETURN REASON';
    const correctionReason = 'FICTIONAL PRIVATE REQUEST REASON';
    const decisionReason = 'FICTIONAL PRIVATE DECISION REASON';
    const withdrawalReason = 'FICTIONAL PRIVATE WITHDRAWAL REASON';
    let s32CaptureDone = false;
    let s46CaptureDone = false;
    const first = t('Fictional first-touch strengths', 'نقاط قوة خيالية في اللمسة الأولى');
    const revised = t('Fictional passing strengths', 'نقاط قوة خيالية في التمرير');
    const amended = t('Fictional amended strengths', 'نقاط قوة خيالية بعد التعديل');
    const privateValues = [privateNote, returnReason, correctionReason, decisionReason, withdrawalReason];
    async function actor(role, touch = false) {
      const context = await browser.newContext({viewport: {width: 1440, height: 1000}, hasTouch: touch,
        reducedMotion: 'no-preference'});
      await context.addCookies([{name: 'family-day-actor', value: 'user_' + role, url: fixture.origin}]);
      return context.newPage();
    }
    const trainer = await actor('trainer', phoneRegister);
    const unassignedTrainer = await actor('other_trainer');
    const owner = await actor('owner');
    const guardian = await actor('guardian');
    const errors = [];
    for (const page of [trainer, unassignedTrainer, owner, guardian]) page.on('pageerror', error => errors.push(error.message));
    const button = (page, en, ar) => page.getByRole('button', {name: t(en, ar), exact: true});
    const nav = (page, en, ar) => page.locator('nav:visible').getByRole('link', {name: t(en, ar), exact: true});
    const pane = page => page.locator('.workspace-inspector');
    const body = page => page.locator('main:not(main main)');
    const family = `${base}/guardian`;
    async function api(page, route, payload, expected = 200) {
      const reply = await page.request.post(`${fixture.origin}/api/${route}`, {
        headers: {origin: fixture.origin}, data: {academy, ...payload},
      });
      const data = await reply.json();
      assert.equal(reply.status(), expected, JSON.stringify({route, action: payload.action, data}));
      return data;
    }
    async function command(page, route, action, click) {
      const result = page.waitForResponse(response => new URL(response.url()).pathname === '/api/' + route
        && (route === 'development' ? response.request().postDataJSON()?.command : response.request().postDataJSON()?.action) === action);
      await click.click();
      const response = await result;
      const data = await response.json();
      assert.ok(response.ok() && data.data && !data.data.error, JSON.stringify(data));
      return data.data;
    }
    async function fillFeedback(strengths) {
      const fields = trainer.locator('.development-workspace textarea');
      await expect(fields).toHaveCount(4);
      await fields.nth(0).fill(strengths);
      await fields.nth(1).fill(t('Fictional improvement focus', 'محور تحسين خيالي'));
      await fields.nth(2).fill(t('Fictional next practice', 'تدريب خيالي قادم'));
      await fields.nth(3).fill(privateNote);
    }
    async function submitFeedback() {
      await button(trainer, 'Review submission', 'مراجعة الإرسال').click();
      return command(trainer, 'development', 'submit', button(trainer, 'Submit for Owner review', 'إرسال لمراجعة المالك'));
    }
    async function followOwnerFeedback() {
      await owner.goto(base + '/home');
      await owner.getByRole('link', {name: t('Review submitted feedback', 'مراجعة الملاحظات المقدمة')}).click();
      await expect(owner).toHaveURL(url => url.pathname.endsWith('/development') && url.searchParams.get('player') === child);
    }
    async function publish() {
      await followOwnerFeedback();
      await button(owner, 'Review publication', 'مراجعة النشر').click();
      return command(owner, 'development', 'publish', button(owner, 'Confirm publication', 'تأكيد النشر'));
    }
    async function familyFeedback() {
      await guardian.goto(family + '/home?link=' + link);
      const capture = process.env.APEX_S32_CAPTURE === '1' && !s32CaptureDone;
      const captureHome = process.env.APEX_S46_CAPTURE === '1' && !s46CaptureDone;
      const homePicker = guardian.locator('.experience-player-picker select');
      const theme = guardian.locator('.theme-toggle:visible').first();
      async function setTheme(value) {
        if (await guardian.locator('html').getAttribute('data-theme') !== value) await theme.click();
        await expect(guardian.locator('html')).toHaveAttribute('data-theme', value);
      }
      await expect(homePicker).toHaveValue(link);
      await expect(homePicker.locator('option:checked')).toContainText(playerName);
      await expect(guardian.getByRole('heading', {name: t('Next session', 'التدريب القادم'), exact: true})).toBeVisible();
      await expect(body(guardian)).toContainText(t('No upcoming published session.', 'لا تدريب منشور قادم.'));
      await expect(guardian.getByRole('heading', {name: t('Latest session attendance', 'حضور آخر تدريب'), exact: true})).toBeVisible();
      await expect(guardian.getByRole('heading', {name: t('Latest published feedback', 'آخر ملاحظات منشورة'), exact: true})).toBeVisible();
      await expect(guardian.getByRole('link', {name: t('Open details', 'فتح التفاصيل'), exact: true})).toHaveCount(2);
      privateFieldsAbsent(await body(guardian).innerText());
      await expect(guardian.locator('.workspace-panes')).toHaveClass(/owner-today-empty-inspector/);
      await expect(pane(guardian)).not.toBeVisible();
      const homeSession = guardian.locator('button[data-occurrence]').first();
      await expect(homeSession).toBeVisible();
      await homeSession.click();
      await expect(pane(guardian)).toBeVisible();
      await expect(pane(guardian)).toContainText(t('Synthetic program', 'Synthetic program'));
      if (captureHome && locale === 'en') await mobileCapture(guardian, 's46-home-selected-desktop');
      await guardian.keyboard.press('Escape');
      await expect(pane(guardian)).not.toBeVisible();
      await expect(homeSession).toBeFocused();
      if (captureHome) {
        s46CaptureDone = true;
        await guardian.setViewportSize(locale === 'en' ? {width: 1440, height: 1000} : {width: 390, height: 844});
        if (locale === 'ar') {
          await expect(guardian.locator('.pane-controls .context-toggle')).toHaveCount(0);
          const phoneSession = guardian.locator('button[data-occurrence]').first();
          await phoneSession.click();
          await expect(guardian.locator('dialog.workspace-detail-dialog')).toBeVisible();
          await mobileCapture(guardian, 's46-home-selected-phone');
          await guardian.keyboard.press('Escape');
          await expect(guardian.locator('dialog.workspace-detail-dialog')).not.toBeVisible();
          await expect(phoneSession).toBeFocused();
        }
        await guardian.reload();
        await expect(homePicker).toHaveValue(link);
        await expect(pane(guardian)).not.toBeVisible();
        await setTheme('light');
        await mobileCapture(guardian, `s46-guardian-home-${locale}-light`);
        await setTheme('dark');
        await mobileCapture(guardian, `s46-guardian-home-${locale}-dark`);
        await setTheme('light');
        await guardian.setViewportSize({width: 1440, height: 1000});
      }
      async function openLatestDetail() {
        const latest = guardian.locator('.experience-task-card').filter({
          has: guardian.getByRole('heading', {name: t('Latest published feedback', 'آخر ملاحظات منشورة'), exact: true}),
        }).filter({has: guardian.getByRole('link', {name: t('Open details', 'فتح التفاصيل'), exact: true})});
        await latest.getByRole('link', {name: t('Open details', 'فتح التفاصيل'), exact: true}).click();
        await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/development') && url.searchParams.get('link') === link);
      // Direct entry loads the selected assessment in a second request after the
      // family listing. Wait for the public payload itself before visual capture.
      await expect(body(guardian)).toContainText(t('Strengths', 'نقاط القوة'), {timeout: 15000});
      }
      pass('Guardian home keeps the selected child, distinguishes no upcoming session from recent items, and excludes private staff fields');
      if (capture) await setTheme('light');
      await openLatestDetail();
      if (process.env.APEX_S32_CAPTURE === '1' && !s32CaptureDone) {
        s32CaptureDone = true;
        await expect(guardian.getByRole('button', {name: t('Internal revision history', 'سجل الإصدارات الداخلي'), exact: true})).toHaveCount(0);
        privateFieldsAbsent(await body(guardian).innerText());
        await guardian.setViewportSize({width: 1440, height: 900});
        await mobileCapture(guardian, 's32-family-detail-light-desktop');
        await guardian.goBack();
        await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/home') && url.searchParams.get('link') === link);
        await setTheme('dark');
        await openLatestDetail();
        await mobileCapture(guardian, 's32-family-detail-dark-desktop');
        await guardian.setViewportSize({width: 360, height: 844});
        await mobileCapture(guardian, 's32-family-detail-dark-phone');
        await guardian.goBack();
        await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/home') && url.searchParams.get('link') === link);
        await setTheme('light');
        await openLatestDetail();
        await guardian.setViewportSize({width: 360, height: 844});
        await mobileCapture(guardian, 's32-family-detail-light-phone');
        await guardian.setViewportSize({width: 1440, height: 900});
        await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/development') && url.searchParams.get('link') === link);
        await guardian.setViewportSize({width: 360, height: 844});
        await button(guardian, 'Back', 'رجوع').click();
        await expect(guardian.locator(`button[data-feedback-id="${assessment}"]`)).toBeFocused();
        await expect(body(guardian)).not.toContainText(revised);
        await guardian.goBack();
        await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/home') && url.searchParams.get('link') === link);
        await guardian.setViewportSize({width: 1440, height: 900});
        await openLatestDetail();
      }
    }
    function privateFieldsAbsent(value) {
      const serialized = JSON.stringify(value);
      for (const privateValue of [...privateValues, staff]) assert.ok(!serialized.includes(privateValue));
      for (const key of ['private', 'internal_reason', 'actor', 'author', 'publisher', 'reviewer', 'history']) {
        assert.ok(!serialized.includes(`"${key}":`), key);
      }
    }
    const pass = name => { dayChecks.push(`${locale} ${name}`); console.log(`PASS ${dayChecks.at(-1)}`); };

    // C2 starts by registering a fictional player through the real route, then accepts a
    // real Guardian invitation. The training and feedback opt-ins are fixture preconditions
    // because the product currently has no supported opt-in command. Check the real denial
    // before the fixture supplies those separate grants.
    const playerName = t('Fictional newly registered C2 player', 'لاعب خيالي جديد لاختبار C2');
    const candidates = await api(owner, 'people', {action: 'candidates', name: playerName});
    const registration = await api(owner, 'people', {action: 'create', branch, op: randomUUID(),
      name: playerName, contact: '', revision: candidates.data.revision, different: true});
    child = registration.data.player_id;
    assert.ok(child);
    const rosterPlayers = [child];
    for (let number = 1; number < 18; number++) {
      const suffix = String(number).padStart(2, '0');
      const name = number === 1 ? `Mohammed Abdulrahman Al-Hamadi Demo ${suffix}`
        : number === 2 ? `Mohammed Abdulrahman Al-Hamdi Demo ${suffix}`
        : number === 3 ? 'محمد عبد الرحمن الحمادي التجريبي ٠٣'
        : `Fictional C2 synthetic player ${suffix}`;
      const candidate = await api(owner, 'people', {action: 'candidates', name});
      const created = await api(owner, 'people', {action: 'create', branch, op: randomUUID(),
        name, contact: '', revision: candidate.data.revision, different: true});
      assert.ok(created.data.player_id);
      rosterPlayers.push(created.data.player_id);
    }
    invitation = randomUUID();
    await api(owner, 'guardians', {action: 'appoint', player: child, invitation, op: randomUUID(),
      email: 'guardian@example.invalid', confirmed: true});
    const token = createHmac('sha256', process.env.ONBOARDING_PROOF_KEY)
      .update(`guardian-invitation:v1:${invitation}:1`).digest('hex');
    const exchange = await guardian.request.post(`${fixture.origin}/api/guardians`, {
      headers: {origin: fixture.origin}, data: {action: 'exchange', invitation, token},
    });
    assert.equal(exchange.status(), 200, await exchange.text());
    const acceptance = await guardian.request.post(`${fixture.origin}/api/guardians`, {
      headers: {origin: fixture.origin}, data: {action: 'accept', op: randomUUID()},
    });
    assert.equal(acceptance.status(), 200, await acceptance.text());
    link = (await acceptance.json()).data.link_id;
    assert.ok(link);
    const linked = await api(guardian, 'guardians', {action: 'links', link});
    assert.ok(linked.data.items.some(item => item.id === link));
    await api(guardian, 'guardian-training', {
      action: 'schedule', link, from: day, after_at: null, after_event: null,
    }, 403);
    await api(guardian, 'development', {action: 'family_list', link}, 403);
    pass('accepted Guardian invitation alone does not grant training or development access');
    assert.equal(await fixture.db({action: 'family_link_access', link}), true);
    pass('Owner registers a new player and the linked Guardian accepts through the real routes');

    // Use the Owner schedule workflow to add the newly registered player and remove the
    // original seeded player. No direct roster write is used for the acceptance path.
    const beforePlan = (await api(owner, 'planning', {action: 'read', program, day})).data;
    const scheduleDelta = {academy, program, day, schedule_version: beforePlan.schedule_version,
      version: beforePlan.version, capacity: Math.max(beforePlan.capacity, rosterPlayers.length), trainer: beforePlan.trainer.id,
      add: rosterPlayers, remove: [seededChild]};
    const reviewed = (await api(owner, 'planning', {action: 'review', ...scheduleDelta})).data;
    assert.equal(reviewed.reviewed, true);
    const savedPlan = (await api(owner, 'planning', {action: 'save', ...scheduleDelta, op: randomUUID()})).data;
    assert.equal(savedPlan.version, beforePlan.version + 1);
    const afterPlan = (await api(owner, 'planning', {action: 'read', program, day})).data;
    assert.deepEqual(afterPlan.players.map(player => player.id).sort(), [...rosterPlayers].sort());
    pass('Owner reviews and saves the new player on the dated schedule');

    // C2 continues from a real directory read, with a new player and a scheduled plan.
    await owner.goto(base + '/players');
    const person = owner.locator('.ao-row').filter({has:owner.getByText(playerName,{exact:true})})
      .getByRole('button',{name:t('Profile','الملف'),exact:true});
    await expect(person).toBeVisible();
    const profile = await command(owner, 'people', 'profile', person);
    assert.equal(profile.id, child);
    const inspector = owner.getByRole('dialog',{name:profile.display_name,exact:true});
    await expect(inspector).toBeVisible();
    await inspector.getByRole('button',{name:t('Close','إغلاق'),exact:true}).click();
    await expect(person).toBeFocused();
    await nav(owner, 'Calendar', 'التقويم').click();
    const occurrence = `[data-occurrence="${program}:${day}"]`;
    await owner.locator(occurrence).click();
    const date = await command(owner, 'planning', 'read',
      owner.getByRole('link', {name: t('Open this date', 'فتح هذا التاريخ'), exact: true}));
    assert.deepEqual(date.players.map(p => p.id).sort(), [...rosterPlayers].sort());
    assert.equal(date.trainer.id, staff);
    assert.equal(date.trainer.eligible, true);
    await expect(body(owner)).toContainText(profile.display_name);
    await owner.getByRole('link', {name: t('Publication and withdrawal', 'النشر والسحب')}).click();
    const calendar = async (page, role) => (await api(page, 'experience', {action: role + '_calendar',
      from: day, to: day, ...(role === 'guardian' ? {link} : {})})).data.items;
    const activated = [];
    owner.on('request', request => {
      if (new URL(request.url()).pathname !== '/api/publication') return;
      const payload = request.postDataJSON();
      if (payload?.action === 'change' && payload.act === 'activate') activated.push(payload);
    });
    const confirmation = owner.getByRole('dialog', {
      name: t('Publish to coaches & families', 'نشر للمدربين والأسر'),
    });
    async function assertPrivatePublicationReview() {
      await expect(confirmation).toContainText(day);
      await expect(confirmation).toContainText('18/18');
      assert.deepEqual(activated, []);
      assert.deepEqual(await calendar(trainer, 'trainer'), []);
      assert.deepEqual(await calendar(guardian, 'guardian'), []);
    }
    const bulkPublish = owner.getByRole('button', {
      name: t('Publish ready (1) →', 'نشر الجاهز (1) ←'), exact: true,
    });
    await bulkPublish.click();
    const range = owner.getByRole('dialog', {
      name: t('Publish ready sessions', 'نشر الحصص الجاهزة'),
    });
    await expect(range.getByLabel(t('From date', 'من تاريخ'))).toHaveValue(day);
    await expect(range.getByLabel(t('To date', 'إلى تاريخ'))).toHaveValue(day);
    await range.getByRole('button', {name: t('Review sessions →', 'مراجعة الحصص ←'), exact: true}).click();
    await assertPrivatePublicationReview();
    const cancelled = await command(owner, 'publication', 'change',
      confirmation.getByRole('button', {name: t('Cancel', 'إلغاء'), exact: true}));
    assert.equal(cancelled.state, 'cancelled');
    await expect(confirmation).toHaveCount(0);
    const datedRow = owner.getByRole('row').filter({hasText: day});
    await datedRow.getByRole('button', {name: t('Publish', 'نشر'), exact: true}).click();
    await assertPrivatePublicationReview();
    const publishDate = confirmation.getByRole('button', {
      name: t('Confirm & publish', 'تأكيد ونشر'), exact: true,
    });
    await expect(publishDate).toBeEnabled();
    const activation = await command(owner, 'publication', 'change', publishDate);
    assert.equal(activated.length, 1);
    assert.equal(activation.state, 'committed');
    const assigned = await calendar(trainer, 'trainer');
    assert.deepEqual(assigned.map(row => [row.program, row.day, row.published]), [[program, day, true]]);
    const event = assigned[0].id;
    assert.deepEqual((await calendar(guardian, 'guardian')).map(row => row.id), [event]);
    assert.equal(await fixture.db({action: 'family_attendance_window', index, event}), true);
    const ref = `event=${event}&player=${child}`;
    const details = `${base}/development?${ref}`;
    pass('Owner abandons a private range review, confirms the exact date and exposes one assigned event');

    // C2. This is the same roster and event used below for feedback and correction.
    async function mobileCapture(page, step) {
      await expect(page.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), false,
        'Reference workflow must be inspected with normal motion enabled');
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
      });
      if (process.env.UI_EVIDENCE_DIR) {
        await page.screenshot({path:join(process.env.UI_EVIDENCE_DIR, `${step}-${locale}.png`)});
      }
      const layout = await page.evaluate(() => ({
        viewport: innerWidth,
        root: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        registerRows: document.querySelectorAll('.register-roster li').length,
        completeRowsAboveDock: [...document.querySelectorAll('.register-roster li')].filter(element => {
          const row = element.getBoundingClientRect();
          const dock = document.querySelector('.workspace-dock:not([hidden])')?.getBoundingClientRect();
          return row.top >= 0 && row.bottom <= Math.min(innerHeight, dock?.top ?? innerHeight);
        }).length,
        dockFullyVisible: (() => {
          const dock = document.querySelector('.workspace-dock:not([hidden])')?.getBoundingClientRect();
          return !dock || dock.top >= 0 && dock.bottom <= innerHeight;
        })(),
        overflowing: [...document.querySelectorAll('body *')].map(element => {
          const box = element.getBoundingClientRect();
          return {tag: element.tagName, className: typeof element.className === 'string' ? element.className : '',
            text: element.textContent?.trim().slice(0, 72), left: Math.round(box.left), right: Math.round(box.right)};
        }).filter(item => item.left < -1 || item.right > innerWidth + 1).slice(0, 12),
      }));
      assert.ok(layout.root <= layout.viewport + 1, `${step} ${JSON.stringify(layout)}`);
      if ((step === 'trainer-roster' || step === 'trainer-roster-360') && phoneRegister) {
        assert.equal(layout.registerRows, 18);
        assert.ok(layout.completeRowsAboveDock >= 2, `Fewer than two complete actionable roster rows are visible ${JSON.stringify(layout)}`);
        assert.equal(layout.dockFullyVisible, true, JSON.stringify(layout));
        console.log(`trainer-phone-rows ${locale} ${JSON.stringify(layout)}`);
      }
    }
    const firstRoster = (await api(trainer, 'attendance', {action: 'roster', event})).data;
    assert.equal(firstRoster.owner, false);
    assert.equal(firstRoster.open, true);
    assert.equal(firstRoster.saved, 0);
    assert.equal(firstRoster.players.length, 18);
    assert.ok(firstRoster.players.every(p => p.status === null));
    assert.ok(firstRoster.players.some(p => p.id === child));
    const longSimilarPlayers = firstRoster.players.filter(p => p.name.startsWith('Mohammed Abdulrahman Al-Ham'));
    assert.equal(longSimilarPlayers.length, 2, JSON.stringify(firstRoster.players.map(p => p.name)));
    assert.ok(longSimilarPlayers[0].name !== longSimilarPlayers[1].name);
    assert.ok(firstRoster.players.some(p => p.name === 'محمد عبد الرحمن الحمادي التجريبي ٠٣'));
    await api(unassignedTrainer, 'attendance', {action: 'roster', event}, 403);
    await api(guardian, 'attendance', {action: 'roster', event}, 403);
    const familyStatus = async () => (await api(guardian, 'guardian-training', {action: 'detail', link, event})).data.item.status;
    assert.equal(await familyStatus(), null);
    const requests = [];
    let committed;
    const loseFirstReply = async route => {
      const body = route.request().postDataJSON();
      if (body.action !== 'register' && body.action !== 'reconcile') return route.continue();
      requests.push(body);
      if (body.action !== 'register' || committed) return route.continue();
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      committed = (await response.json()).data;
      await route.fulfill({status: 503, json: {error: 'unavailable'}});
    };
    await trainer.route('**/api/attendance', loseFirstReply);
    if (phoneRegister) {
      await trainer.goto(base + '/trainer/home');
      await expect(trainer.locator(occurrence)).toBeVisible();
      await expect(trainer.locator('.workspace-panes')).toHaveClass(/owner-today-empty-inspector/);
      await expect(trainer.locator('.workspace-inspector')).not.toBeVisible();
      await mobileCapture(trainer, 'trainer-home-desktop');
      const desktopOccurrence = trainer.locator(occurrence);
      await desktopOccurrence.click();
      await expect(trainer.locator('.workspace-inspector')).toBeVisible();
      await trainer.getByRole('link', {name: t('Open register', 'فتح سجل الحضور'), exact: true}).click();
      await expect(trainer).toHaveURL(`${base}/attendance/${event}?from=trainer`);
      await mobileCapture(trainer, 'trainer-roster-desktop');
      await trainer.setViewportSize({width: 390, height: 844});
    }
    await trainer.goto(base + '/trainer/home');
    await expect(trainer.locator(occurrence)).toBeVisible();
    if (phoneRegister) {
      const restoredDetail = trainer.locator('.workspace-detail-dialog[open]');
      if (await restoredDetail.count()) {
        await trainer.keyboard.press('Escape');
        await expect(restoredDetail).toHaveCount(0);
      }
      await trainer.locator(occurrence).tap();
      await expect(trainer.locator('.workspace-detail-dialog[open]')).toBeVisible();
      await mobileCapture(trainer,'trainer-session');
    } else await trainer.locator(occurrence).click();
    await trainer.getByRole('link', {name: t('Open register', 'فتح سجل الحضور'), exact: true}).click();
    await expect(trainer).toHaveURL(`${base}/attendance/${event}?from=trainer`);
    const childEntry = firstRoster.players.find(p => p.id === child);
    assert.ok(childEntry);
    const firstRow = trainer.locator('.register-roster li').filter({hasText: childEntry.name});
    await expect(trainer.locator('.register-roster li')).toHaveCount(18);
    await expect(firstRow).toHaveCount(1);
    await expect(firstRow).toContainText(childEntry.name);
    const present = firstRow.getByRole('button', {name: t('Present', 'حاضر'), exact: true});
    if (phoneRegister) {
      await mobileCapture(trainer, 'trainer-roster-light');
      await trainer.locator('.theme-toggle:visible').first().tap();
      await expect(trainer.locator('html')).toHaveAttribute('data-theme','dark');
      await mobileCapture(trainer,'trainer-roster');
      await trainer.setViewportSize({width: 360, height: 844});
      await mobileCapture(trainer,'trainer-roster-360');
      for (const player of longSimilarPlayers) {
        await expect(trainer.locator('.register-roster li').filter({hasText: player.name})).toHaveCount(1);
      }
      await expect(trainer.locator('.register-roster li').filter({hasText: 'محمد عبد الرحمن الحمادي التجريبي ٠٣'})).toHaveCount(1);
      const lastRow = trainer.locator('.register-roster li').last();
      await lastRow.scrollIntoViewIfNeeded();
      await expect(lastRow).toBeVisible();
      await mobileCapture(trainer,'trainer-last-row');
      const fixedControls = await trainer.locator('.workspace-dock:not([hidden])').evaluate(element => {
        const rect = element.getBoundingClientRect();
        return {top: rect.top, bottom: rect.bottom, viewport: innerHeight};
      });
      const lastRowBounds = await lastRow.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return {top: rect.top, bottom: rect.bottom};
      });
      assert.ok(fixedControls.top >= 0 && fixedControls.bottom <= fixedControls.viewport,
        `Fixed phone controls leave the viewport ${JSON.stringify(fixedControls)}`);
      assert.ok(lastRowBounds.bottom <= fixedControls.top,
        `The last roster row is obscured by fixed controls ${JSON.stringify({fixedControls,lastRowBounds})}`);
      await firstRow.scrollIntoViewIfNeeded();
      await present.tap();
    } else await present.click();
    await expect(present).toHaveAttribute('aria-pressed', 'true');
    await trainer.locator('.register-savebar button').click();
    await expect(trainer.locator('.register-dialog[open]')).toContainText(childEntry.name);
    const [lost] = await Promise.all([
      trainer.waitForResponse(response => new URL(response.url()).pathname === '/api/attendance'
        && response.request().postDataJSON()?.action === 'register'),
      button(trainer, 'Save selected marks', 'حفظ التسجيلات المختارة').click(),
    ]);
    assert.equal(lost.status(), 503);
    const recover = button(trainer, 'Check original save', 'التحقق من الحفظ الأصلي');
    await expect(recover).toBeVisible();
    await expect(trainer.locator('.register-savebar')).toHaveCount(0);
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0].marks, [{player: child, status: 'present', version: 0}]);
    assert.deepEqual(committed, {kind: 'register', count: 1, event, op: requests[0].op});
    await trainer.reload();
    await expect(recover).toBeEnabled();
    if (phoneRegister) await mobileCapture(trainer,'trainer-original');
    const recovered = await command(trainer, 'attendance', 'reconcile', recover);
    assert.deepEqual(recovered, committed);
    assert.deepEqual(requests.map(r => [r.action, r.op]), [['register', committed.op], ['reconcile', committed.op]]);
    await expect(firstRow.locator('.register-saved')).toContainText(t('Present', 'حاضر'));
    const afterRecovery = (await api(trainer, 'attendance', {action: 'roster', event})).data;
    assert.equal(afterRecovery.players.length, 18);
    assert.deepEqual(afterRecovery.players.reduce((counts, player) => {
      counts[player.status ?? 'unmarked']++;
      return counts;
    }, {present: 0, absent: 0, unmarked: 0}), {present: 1, absent: 0, unmarked: 17});
    assert.equal(await familyStatus(), 'present');
    const initialHistory = (await api(trainer, 'attendance', {action: 'history', event, player: child})).data;
    assert.deepEqual(initialHistory.items.map(row => row.status), ['present']);
    await trainer.unroute('**/api/attendance', loseFirstReply);
    await trainer.goBack();
    await expect(trainer).toHaveURL(url => url.pathname.endsWith('/trainer/home'));
    await expect(trainer.locator(occurrence)).toBeVisible();
    await expect(trainer.locator(occurrence)).toHaveAttribute('aria-pressed', 'true');
    const restoredDetails = phoneRegister
      ? trainer.locator('.workspace-detail-dialog[open]')
      : trainer.getByRole('complementary', {name: t('Contextual details and actions', 'التفاصيل والإجراءات السياقية')});
    await expect(restoredDetails.getByRole('heading', {name: 'Synthetic program', exact: true})).toBeVisible();
    if (phoneRegister) {
      await mobileCapture(trainer, 'trainer-saved');
      await trainer.setViewportSize({width: 1440, height: 1000});
    }
    pass('Trainer recovers the original register after reload, returns to the same assigned day, and the linked Guardian sees Present');

    // Enter Trainer Today, open assigned feedback, then resume the exact saved draft from Today.
    await expect(trainer.getByRole('heading', {name: t('Tasks and reviews', 'المهام والمراجعات'), exact: true})).toBeVisible();
    await trainer.goto(details);
    await button(trainer, 'Write feedback', 'كتابة الملاحظات').click();
    await fillFeedback(first);
    const draft = await command(trainer, 'development', 'save', button(trainer, 'Save draft', 'حفظ المسودة'));
    await trainer.goto(base + '/trainer/home');
    await trainer.getByRole('link', {name: t('Continue feedback', 'متابعة الملاحظات'), exact: true}).click();
    await expect(trainer).toHaveURL(url => url.searchParams.get('event') === event && url.searchParams.get('player') === child);
    await button(trainer, 'Continue draft', 'متابعة المسودة').click();
    await expect(trainer.locator('.development-workspace textarea').first()).toHaveValue(first);
    const submission = await submitFeedback();
    assert.equal(submission.id, draft.id);
    const assessment = submission.id;
    assert.equal((await api(guardian, 'development', {action: 'family_list', link})).data.items.length, 0);
    await api(trainer, 'development', {action: 'detail', event, player: unrostered}, 403);
    const unrelated = await actor('other_owner');
    await api(unrelated, 'development', {action: 'detail', event, player: child}, 403);
    await unrelated.context().close();
    pass('Trainer Today resumes the assigned draft and rejects out-of-scope feedback');

    await followOwnerFeedback();
    await expect(body(owner)).toContainText(privateNote);
    await button(owner, 'Request changes', 'طلب تعديلات').click();
    await owner.locator('.development-workspace textarea').fill(returnReason);
    await command(owner, 'development', 'return', button(owner, 'Confirm return', 'تأكيد الإعادة'));
    await trainer.goto(base + '/trainer/home');
    await trainer.getByRole('link', {name: t('Continue feedback', 'متابعة الملاحظات'), exact: true}).click();
    await expect(body(trainer)).toContainText(returnReason);
    await button(trainer, 'Continue draft', 'متابعة المسودة').click();
    await fillFeedback(revised);
    await submitFeedback();
    await publish();
    await familyFeedback();
    await expect(pane(guardian)).toContainText(revised);
    await expect(pane(guardian)).not.toContainText(privateNote);
    const current = await api(guardian, 'development', {action: 'family_detail', link, assessment});
    assert.deepEqual(Object.keys(current.data.fields).sort(), ['focus', 'next', 'strengths']);
    privateFieldsAbsent(current);
    assert.equal((await api(guardian, 'development', {action: 'family_list', link: siblingLink})).data.items.length, 0);
    await api(guardian, 'development', {action: 'family_detail', link: siblingLink, assessment}, 403);
    await api(guardian, 'development', {action: 'detail', event, player: child}, 403);
    pass('different Owner returns and publishes only three public fields to the linked child');

    // Switch explicitly from the sibling and follow the actual sidebar links.
    await guardian.goto(family + '/home?link=' + siblingLink);
    const homePicker = guardian.locator('.experience-player-picker select');
    await expect(homePicker).toHaveValue(siblingLink);
    await expect(homePicker.locator('option:checked')).toContainText('Fictional second child');
    await expect(body(guardian)).not.toContainText(revised);
    await expect(body(guardian)).not.toContainText('Synthetic program');
    await homePicker.selectOption(link);
    await expect(homePicker).toHaveValue(link);
    await expect(body(guardian)).toContainText('Synthetic program');
    await expect(homePicker.locator('option:checked')).toContainText(playerName);
    await expect(guardian.getByRole('heading', {name: t('Latest published feedback', 'آخر ملاحظات منشورة'), exact: true})).toBeVisible();
    await expect(nav(guardian, 'Calendar', 'التقويم')).toHaveAttribute('href', new RegExp(`link=${link}$`));
    await nav(guardian, 'Calendar', 'التقويم').click();
    await expect(guardian.locator('.experience-player-picker select')).toHaveValue(link);
    await guardian.locator('button[data-occurrence]').click();
    await guardian.getByRole('link', {name: t('Open player training', 'فتح تدريبات اللاعب')}).click();
    await expect(guardian).toHaveURL(url => url.searchParams.get('link') === link && url.searchParams.get('event') === event);
    await expect(pane(guardian)).toContainText(t('Present', 'حاضر'));
    await nav(guardian, 'Development', 'التطور').click();
    await expect(guardian).toHaveURL(url => url.pathname.endsWith('/guardian/development') && url.searchParams.get('link') === link);
    await expect(guardian.getByRole('heading', {name: t('Published feedback', 'ملاحظات منشورة'), exact: true})).toBeVisible();
    await expect(body(guardian)).not.toContainText('Fictional second child');
    await nav(guardian, 'Home', 'الرئيسية').click();
    await expect(guardian.locator('.experience-player-picker select')).toHaveValue(link);
    await api(guardian, 'guardian-training', {action: 'detail', link: siblingLink, event}, 403);
    pass('Guardian navigation keeps selected-child Calendar, Attendance, Progress, and Home');

    await trainer.goto(`${base}/attendance/corrections?${ref}`);
    await button(trainer, 'Request correction', 'طلب تصحيح').click();
    await trainer.locator('.correction-workspace textarea, .workspace-inspector textarea').fill(correctionReason);
    await button(trainer, 'Review exact change', 'مراجعة التغيير المحدد').click();
    await trainer.getByRole('checkbox', {name: t('I reviewed this player, session and consequence.', 'راجعت اللاعب والتدريب والنتيجة.')}).check();
    const request = await command(trainer, 'attendance', 'correction_submit', button(trainer, 'Submit request', 'إرسال الطلب'));
    await expect(pane(trainer)).toContainText(t('Waiting for the Owner. Attendance remains unchanged.', 'بانتظار المالك. لم يتغير الحضور.'));
    await nav(trainer, 'Today', 'اليوم').click();
    await expect(trainer).toHaveURL(base + '/trainer/home');
    await trainer.getByRole('link', {name: t('Review requested correction', 'مراجعة التصحيح المطلوب'), exact: true}).click();
    await expect(trainer).toHaveURL(url => url.searchParams.get('request') === request.request);
    await expect(body(trainer)).toContainText(correctionReason);
    await expect(body(trainer)).not.toContainText(t('Review decision', 'مراجعة القرار'));
    await owner.goto(base + '/home');
    await owner.getByRole('link', {name: t('Review requested correction', 'مراجعة التصحيح المطلوب'), exact: true}).click();
    await button(owner, 'Review decision', 'مراجعة القرار').click();
    await owner.locator('.workspace-inspector textarea, .workspace-task-body textarea').fill(decisionReason);
    await button(owner, 'Review exact change', 'مراجعة التغيير المحدد').click();
    await owner.getByRole('checkbox', {name: t('I reviewed this player, session and consequence.', 'راجعت اللاعب والتدريب والنتيجة.')}).check();
    await command(owner, 'attendance', 'correction_decide', button(owner, 'Confirm decision', 'تأكيد القرار'));
    await guardian.goto(`${family}/training?link=${link}&event=${event}&from=${fixture.data.familyDays[index].day}`);
    await expect(pane(guardian)).toContainText(t('Absent', 'غائب'));
    const attendance = await api(guardian, 'guardian-training', {action: 'detail', link, event});
    assert.equal(attendance.data.item.status, 'absent');
    assert.equal(attendance.data.item.corrected, true);
    privateFieldsAbsent(attendance);
    await api(guardian, 'attendance', {action: 'correction_detail', event, request: request.request}, 403);
    pass('Trainer resumes the exact pending request, Owner decides, Guardian sees only corrected attendance');

    await trainer.goto(details);
    await command(trainer, 'development', 'amend', button(trainer, 'Propose an amendment', 'اقتراح تعديل'));
    await button(trainer, 'Continue draft', 'متابعة المسودة').click();
    await fillFeedback(amended);
    await submitFeedback();
    await familyFeedback();
    await expect(pane(guardian)).toContainText(revised);
    await expect(pane(guardian)).not.toContainText(amended);
    await publish();
    await button(guardian, 'Refresh', 'تحديث').click();
    await expect(pane(guardian)).toContainText(amended);
    await owner.goto(details);
    await button(owner, 'Withdraw publication', 'سحب المنشور').click();
    await owner.locator('.development-workspace textarea').fill(withdrawalReason);
    await command(owner, 'development', 'withdraw', button(owner, 'Confirm withdrawal', 'تأكيد السحب'));
    await button(guardian, 'Refresh', 'تحديث').click();
    await expect(guardian.getByRole('heading', {name: t('Nothing to show in this selection', 'لا توجد نتائج ضمن هذا الاختيار')})).toBeVisible();
    await expect(body(guardian)).not.toContainText(amended);
    await expect(nav(guardian, 'Calendar', 'التقويم')).toHaveAttribute('href', new RegExp(`link=${link}$`));
    await api(guardian, 'development', {action: 'family_detail', link, assessment}, 403);
    const history = await api(owner, 'development', {action: 'history', event, player: child});
    assert.equal(history.data.items[0].reason, withdrawalReason);
    assert.deepEqual(await fixture.db({action: 'family_day_audit', assessment}),
      {publications: 2, submissions: 3, currentPublication: null});
    const mobile = await actor('guardian', true);
    mobile.on('pageerror', error => errors.push(error.message));
    await mobile.setViewportSize({width: 360, height: 844});
    await mobile.goto(`${family}/training?link=${link}&event=${event}&from=${day}`);
    const sheet = mobile.locator('.workspace-detail-dialog[open]');
    const row = mobile.locator('.family-session-list button');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText(t('Absent', 'غائب'));
    await expect(sheet).toContainText(t('Updated by the academy', 'عدّلته الأكاديمية'));
    privateFieldsAbsent(await sheet.innerText());
    await mobileCapture(mobile, 'guardian-result');
    await button(mobile, 'Back', 'رجوع').tap();
    await expect(sheet).toHaveCount(0);
    await expect(row).toHaveCount(1);
    if (locale === 'en') await expect(body(mobile)).toContainText('1 session on this page');
    await row.tap();
    await expect(sheet).toContainText(t('Absent', 'غائب'));
    await mobile.keyboard.press('Escape');
    await expect(row).toBeFocused();
    await mobileCapture(mobile, 'guardian-return');
    await api(owner, 'guardians', {action: 'end', invitation, op: randomUUID(), version: 2,
      reason: 'Fictional C2 test link ended'});
    await mobile.reload();
    await expect(mobile.locator('.family-training [role=alert]')).toContainText(t('Access unavailable', 'الوصول غير متاح'));
    await expect(row).toHaveCount(0);
    await expect(sheet).toHaveCount(0);
    await expect(body(mobile)).not.toContainText(profile.display_name);
    await mobileCapture(mobile, 'guardian-ended');
    await mobile.context().close();
    await api(guardian, 'guardian-training', {action: 'detail', link, event}, 403);
    await api(guardian, 'attendance', {action: 'roster', event}, 403);
    pass('Ending the original Guardian link fences the corrected event');
    assert.deepEqual(errors, []);
    pass('prior publication survives amendment review and withdrawal clears family view while retaining history');
    for (const page of [trainer, unassignedTrainer, owner, guardian]) await page.context().close();
  }
  assert.equal(dayChecks.length, 26);
  console.log('PASS EX-20: 26 connected EN/AR verifications on one local production build');
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp, {recursive: true, force: true});
  for (const [name, value] of Object.entries(previousEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}
