import assert from 'node:assert/strict';
import {join} from 'node:path';
import {expect} from '@playwright/test';
import {checkPhoneRegister} from './register_geometry.mjs';

const cases = [
  {
    locale: 'en', width: 1440, source: 'calendar',
    homeHeading: 'Academy operations', openCalendar: 'Open calendar', month: 'Month', date: 'Go to date',
    search: 'Search this loaded page', details: 'Session details', openDate: 'Open this date',
    attendance: 'Open attendance', actions: 'Session actions', backSession: 'Back to session',
    direct: 'Back to calendar', present: 'Present', backSource: 'Back to calendar',
  },
  {
    locale: 'ar', width: 390, source: 'home',
    homeHeading: 'عمليات الأكاديمية', search: 'البحث في هذه الصفحة المحملة',
    details: 'تفاصيل التدريب', openDate: 'فتح هذا التاريخ', attendance: 'فتح الحضور',
    actions: 'إجراءات التدريب', backSession: 'الرجوع إلى التدريب', present: 'حاضر',
    direct: 'العودة إلى اليوم', backSource: 'العودة إلى رئيسية الأكاديمية',
  },
];

/** Real Owner reads over the signed fixture, with a fresh browser context per locale. */
export async function checkOwnerDayReturn(fixture, browser, captures) {
  const {origin, state, data} = fixture;
  const {day, event} = data.events[0];
  const results = [];
  for (const test of cases) {
    const {locale, width, source} = test;
    const context = await browser.newContext({viewport: {width, height: width < 768 ? 844 : 900}});
    try {
      const page = await context.newPage();
      const documents = [], errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents.push(request.url());
      });
      const button = name => page.getByRole('button', {name, exact: true});
      const link = name => page.getByRole('link', {name, exact: true});
      const calls = start => state.events.slice(start).map(({route, action, status}) => [route, action, status]);
      const base = `/${locale}/workspace/${data.academy}`;
      const dated = `${base}/programs/${data.program}/${day}`;
      const attendance = `${base}/attendance/${event}`;
      const hint = `?from=${day}&return=${source}`;
      const fragment = '#' + hint.slice(1);
      const selected = page.locator(`[data-occurrence="${data.program}:${day}"][data-state="published"]`).first();
      const position = () => page.evaluate(() => [
        document.querySelector('.workspace-center')?.scrollTop ?? 0, window.scrollY,
      ]);
      await page.goto(origin + base + '/home');
      await expect(page.getByRole('heading', {name: test.homeHeading, exact: true})).toBeVisible();
      let date;
      if (source === 'calendar') {
        await link(test.openCalendar).click();
        await expect(selected).toBeVisible();
        await button(test.month).click();
        await expect(button(test.month)).toBeEnabled();
        date = await page.getByLabel(test.date, {exact: true}).inputValue();
      }
      const filter = 'Fictional working-day';
      await expect(selected).toBeVisible();
      await page.getByRole('searchbox', {name: test.search, exact: true}).fill(filter);
      await selected.click();
      const openDate = link(test.openDate);
      await expect(openDate).toHaveAttribute('href', dated + hint);
      await openDate.scrollIntoViewIfNeeded();
      if (source === 'calendar') {
        await page.evaluate(() => {
          const pane = document.querySelector('.workspace-center');
          if (pane) pane.scrollTop = 96;
          else window.scrollTo(0, 96);
        });
        await expect.poll(async () => Math.max(...await position())).toBe(96);
      }
      const sourceScroll = await position();
      const departure = state.events.length;
      await openDate.click();
      await expect(link(test.attendance)).toHaveAttribute('href', attendance + fragment);
      await link(test.attendance).click();
      await expect(page.locator('.register-roster > li')).toHaveCount(18);
      await expect(page.locator('.ao-shell, .app-scene').first()).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
      const direct = link(test.direct);
      const directHref=source==='calendar'?`${base}/calendar?anchor=${day}`:`${base}/home`;
      await expect(direct).toHaveAttribute('href', directHref);
      const handoff = calls(departure);
      assert.deepEqual(handoff, [['planning', 'read', 200], ['attendance', 'roster', 200]]);
      if (captures&&width>=768) await page.screenshot({path: join(captures, `attendance-${locale}-${width}.png`)});
      const phone = await checkPhoneRegister(page,'canonical',locale,captures);
      const actions=page.locator('.register-action-menu > summary');
      await expect(actions).toHaveText(test.actions);
      await actions.click();
      await expect(link(test.backSession)).toHaveAttribute('href',dated+hint);
      await link(test.backSession).focus();
      await page.keyboard.press('Escape');
      await expect(actions).toBeFocused();
      await expect(link(test.backSession)).toBeHidden();
      let datedRead;
      if(locale==='en'){
        await actions.click();
        const datedStart=state.events.length;
        await link(test.backSession).click();
        await expect(button(test.backSource)).toBeEnabled();
        // The retained Back control can render before the fixture records the
        // completed read. Wait for that exact response, retaining the budget.
        await expect.poll(()=>calls(datedStart)).toEqual([]);
        datedRead=calls(datedStart);
        assert.deepEqual(datedRead,[]);
        await link(test.attendance).click();
        await expect(direct).toBeEnabled();
      }
      const firstMark=page.locator('.register-options').first().getByRole('button',{name:test.present,exact:true});
      await firstMark.click();
      await direct.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').first().click();
      assert.equal(page.url(),origin+attendance+fragment);
      await expect(firstMark).toHaveAttribute('aria-pressed','true');
      const returnStart = state.events.length;
      await direct.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').last().click();
      await page.waitForURL(url => url.pathname === `${base}/${source}`);
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('searchbox', {name: test.search, exact: true})).toHaveValue(filter);
      if (date) {
        await expect(button(test.month)).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByLabel(test.date, {exact: true})).toHaveValue(date);
      }
      await expect(page.getByRole('heading', {name: test.details, exact: true})).toBeFocused();
      await expect.poll(position).toEqual(sourceScroll);
      if (captures) await page.screenshot({path: join(captures, `returned-${locale}-${width}.png`)});
      const returned = calls(returnStart);
      assert.deepEqual(returned, []);
      assert.equal(documents.length, 1);
      results.push({locale, width, source, players: 18, documents: documents.length,
        handoff, returned, datedRead, dirtyCancelPreservedChoice:true, sourceRestored:true, sourceScroll, phone});
      // Exercise independent departures after measuring the source-return budget.
      await page.goto(origin+attendance+fragment);
      await expect(page.locator('.register-roster > li')).toHaveCount(18);
      await firstMark.click();
      await actions.click();
      await page.evaluate(()=>{
        window.__scanCameraRequests=0;
        Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:()=>{
          window.__scanCameraRequests++;return Promise.reject(new Error('Camera disabled in local test'));
        }});
      });
      const scan=link(locale==='ar'?'مسح بطاقات اللاعبين':'Scan player cards');
      await scan.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').first().click();
      assert.equal(page.url(),origin+attendance+fragment);
      await expect(firstMark).toHaveAttribute('aria-pressed','true');
      await scan.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').last().click();
      await page.waitForURL(url=>url.pathname===`${base}/attendance/scan`&&url.searchParams.get('event')===event);
      assert.equal(await page.evaluate(()=>window.__scanCameraRequests),0,'Opening the scanner must not start the camera');
      await page.goBack();await expect(page).toHaveURL(origin+attendance+fragment);
      await expect(page.locator('.register-roster > li')).toHaveCount(18);
      await expect(page.locator('.register-savebar button')).toBeDisabled();
      await firstMark.click();await actions.click();
      const corrections=link(locale==='ar'?'طلبات التصحيح':'Correction requests');
      await corrections.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').first().click();
      assert.equal(page.url(),origin+attendance+fragment);
      await expect(firstMark).toHaveAttribute('aria-pressed','true');
      await corrections.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').last().click();
      await page.waitForURL(url=>url.pathname===`${base}/attendance/corrections`);
      await page.goBack();await expect(page).toHaveURL(origin+attendance+fragment);
      await expect(page.locator('.register-roster > li')).toHaveCount(18);
      await expect(page.locator('.register-savebar button')).toBeDisabled();
      await firstMark.click();await actions.click();
      const sessionBack=link(test.backSession);
      await sessionBack.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').first().click();
      assert.equal(page.url(),origin+attendance+fragment);
      await expect(firstMark).toHaveAttribute('aria-pressed','true');
      await sessionBack.click();await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('dialog').getByRole('button').last().click();
      await expect(page).toHaveURL(origin+dated+hint);
      await expect(button(test.backSource)).toBeEnabled();
      await page.goBack();await expect(page).toHaveURL(origin+attendance+fragment);
      await expect(page.locator('.register-roster > li')).toHaveCount(18);
      await expect(page.locator('.register-savebar button')).toBeDisabled();
      if (locale === 'en') {
        await page.goto(origin + attendance + '#return=home&return=%2Fplatform&from=invalid');
        await expect(direct).toHaveCount(0);
        await actions.click();
        await expect(link(test.backSession)).toHaveAttribute('href', dated);
      }
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  return results;
}

/** One supported Owner route from Today through a saved register and back from a player profile. */
export async function checkOwnerFullWorkingDay(fixture, browser, captures) {
  const {origin, data, state} = fixture;
  const {day, event} = data.events[0];
  const academy = data.academy;
  const base = `/en/workspace/${academy}`;
  const context = await browser.newContext({viewport: {width: 390, height: 844}});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const button = name => page.getByRole('button', {name, exact: true});
    const link = name => page.getByRole('link', {name, exact: true});
    await page.emulateMedia({reducedMotion: 'no-preference'});
    const capture = async name => {
      if (!captures) return;
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
      await page.screenshot({path: join(captures, name), fullPage: false});
    };
    const position = () => page.evaluate(() => [
      document.querySelector('.workspace-center')?.scrollTop ?? 0, window.scrollY,
    ]);
    await page.goto(origin + base + '/home');
    await expect(page.getByRole('heading', {name: 'Academy operations', exact: true})).toBeVisible();
    await capture('owner-day-today-en-390.png');
    const calendarLink = link('Open calendar →');
    await expect(calendarLink).toHaveAttribute('href', `${base}/calendar?anchor=${day}`);
    await calendarLink.click();
    await expect.poll(() => {const url = new URL(page.url()); return [url.pathname, url.searchParams.get('anchor')];}).toEqual([`${base}/calendar`, day]);
    await capture('owner-day-calendar-en-390.png');
    const selected = page.locator(`[data-occurrence="${data.program}:${day}"][data-state="published"]`).first();
    await expect(selected).toBeVisible();
    const calendarSearch = page.getByPlaceholder('Search program, branch…', {exact: true});
    await calendarSearch.fill('Fictional working-day');
    await selected.click();
    const openDate = link('Open this date');
    await expect(openDate).toBeVisible();
    await openDate.scrollIntoViewIfNeeded();
    const calendarPosition = await position();
    await openDate.click();
    await expect(page).toHaveURL(origin + `${base}/programs/${data.program}/${day}?from=${day}&return=calendar`);
    const sessionUrl = page.url();
    await capture('owner-day-session-en-390.png');
    const attendanceLink = link('Open attendance →');
    await expect(attendanceLink).toBeVisible();
    await attendanceLink.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`${base}/attendance/${event}`);
    await expect(page).toHaveURL(origin + `${base}/attendance/${event}#from=${day}&return=calendar`);
    const attendanceUrl = page.url();
    await expect(page.locator('.register-roster > li')).toHaveCount(18);
    const rowCollisions = await page.locator('.register-roster > li').evaluateAll(rows => rows.flatMap((row, index) => {
      const person = row.querySelector('.register-person');
      const name = person?.querySelector('button');
      const options = row.querySelector('.register-options');
      if (!person || !name || !options) return [`row ${index + 1}: missing person or action group`];
      const actions = options.getBoundingClientRect();
      const rowBounds = row.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(name);
      const textRects = [...range.getClientRects()].map(rect => [rect.left, rect.top, rect.right, rect.bottom]);
      const overlap = textRects.some(([left, top, right, bottom]) => right > actions.left + 1 && left < actions.right - 1 && bottom > actions.top + 1 && top < actions.bottom - 1);
      const clipped = actions.left < rowBounds.left - 1 || actions.right > rowBounds.right + 1;
      const nameBounds = name.getBoundingClientRect();
      const style = getComputedStyle(name);
      return overlap || clipped ? [`row ${index + 1}: text/action overlap=${overlap}, actions clipped=${clipped}, text=${JSON.stringify(textRects)}, name=${JSON.stringify([nameBounds.left, nameBounds.right, style.display, style.width, style.whiteSpace])}, actions=${JSON.stringify([actions.left, actions.top, actions.right, actions.bottom])}, person=${JSON.stringify([person.getBoundingClientRect().left, person.getBoundingClientRect().right])}`] : [];
    }));
    assert.ok(rowCollisions.length === 0, `attendance player names and controls must not overlap or clip: ${rowCollisions.slice(0, 3).join('; ')}`);
    const playerName = await page.locator('.register-person button').evaluateAll(buttons =>
      buttons.map(button => (button.textContent ?? '').trim()).find(name => name.endsWith('18')) ?? null,
    );
    assert.ok(playerName, 'synthetic player with unique searchable suffix is present on the register');
    const playerRow = page.locator('.register-roster > li').filter({has: page.getByRole('button', {name: playerName, exact: true})});
    await playerRow.locator('.register-options').getByRole('button', {name: 'Present', exact: true}).click();
    await button('Review register').click();
    await button('Save selected marks').click();
    await expect(playerRow.locator('small')).toHaveText('Saved');
    await capture('owner-day-saved-register-en-390.png');
    const savedEvents = state.events.filter(({route, action, status}) => route === 'attendance' && action === 'register' && status === 200);
    assert.ok(savedEvents.length > 0, 'one synthetic Owner register write committed');
    await page.reload();
    await expect(page.locator('.register-roster > li')).toHaveCount(18);
    const savedPlayer = page.locator('.register-roster > li').filter({has: page.getByRole('button', {name: playerName, exact: true})});
    await expect(savedPlayer.locator('.register-person small')).toHaveText('Saved');
    await expect(savedPlayer.locator('.register-saved .attendance-status')).toHaveText('Present');
    await capture('owner-day-reloaded-register-en-390.png');

    await page.getByRole('navigation', {name: 'Mobile navigation'}).getByRole('link', {name: 'Players', exact: true}).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`${base}/players`);
    const rows = page.locator('.ao-row').filter({has: button('Profile')});
    await expect(rows).toHaveCount(18);
    const query = page.getByPlaceholder('Instant search name, plan, #ID…', {exact: true});
    await query.fill(playerName);
    await expect(rows).toHaveCount(1);
    await capture('owner-day-player-search-en-390.png');
    const player = rows.getByRole('button', {name: 'Profile', exact: true});
    await player.scrollIntoViewIfNeeded();
    const directoryPosition = await position();
    await player.click();
    await expect(page.getByRole('dialog').getByRole('heading', {name: playerName, exact: true})).toBeVisible();
    await capture('owner-day-player-profile-en-390.png');
    await page.getByRole('dialog').getByRole('button', {name: 'Close', exact: true}).click();
    await expect(rows).toHaveCount(1);
    await expect(query).toHaveValue(playerName);
    await expect(player).toBeFocused();
    assert.deepEqual(await position(), directoryPosition, 'profile return preserves directory scroll position');
    await page.goBack();
    await expect(page).toHaveURL(attendanceUrl);
    const returnedPlayer = page.locator('.register-roster > li').filter({has: page.getByRole('button', {name: playerName, exact: true})});
    await expect(returnedPlayer.locator('.register-person small')).toHaveText('Saved');
    await expect(returnedPlayer.locator('.register-saved .attendance-status')).toHaveText('Present');
    await capture('owner-day-returned-to-session-en-390.png');
    await link('Back to calendar').click();
    await expect.poll(() => {const url = new URL(page.url()); return [url.pathname, url.searchParams.get('anchor')];}).toEqual([`${base}/calendar`, day]);
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    await expect(calendarSearch).toHaveValue('Fictional working-day');
    const restored = page.getByRole('dialog', {name: 'Fictional working-day program', exact: true});
    await expect(restored.getByRole('button', {name: 'Close inspector'})).toBeFocused();
    await expect.poll(position).toEqual(calendarPosition);
    await restored.getByRole('button', {name: 'Close inspector'}).click();
    await page.getByRole('navigation', {name: 'Mobile navigation'}).getByRole('link', {name: 'Home', exact: true}).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`${base}/home`);
    await expect(page.getByRole('heading', {name: 'Academy operations', exact: true})).toBeVisible();
    await capture('owner-day-returned-today-en-390.png');
    assert.deepEqual(errors, []);
    return {locale: 'en', width: 390, motionPreference: 'no-preference', sessionUrl, attendanceUrl,
      players: 18, filteredPlayer: playerName, savedBeforeAndAfterReload: true,
      profileReturn: 'browser history restored the exact Attendance session and confirmed saved mark',
      returnedToCalendarAndToday: true, errors};
  } finally {
    await context.close();
  }
}
