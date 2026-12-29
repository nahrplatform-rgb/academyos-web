import assert from 'node:assert/strict';
import {expect} from '@playwright/test';

// Actual Calendar component in isolated Next. Planning transport is controlled.
export async function checkCalendarRoster(browser,origin,context,evidence) {
  const cases=[];
  for(const locale of ['en','ar']) for(const width of [1440,360]) for(const dark of [false,true]) {
    const ar=locale==='ar', t=(en,a)=>ar?a:en;
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const calls=[],errors=[];
    let mode='normal', release;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/api/experience',async route=>{
      const response=await route.fetch(),json=await response.json();
      if(Array.isArray(json.data?.items))json.data.items=json.data.items.map(item=>({...item,roster_count:2}));
      await route.fulfill({response,json});
    });
    await page.route('**/api/planning',async route=>{
      const b=route.request().postDataJSON();
      calls.push(b);
      assert.equal(b.action,'read');assert.equal(b.academy,context.academy_id);
      if(mode==='held') await new Promise(resolve=>{release=resolve;});
      try {
        if(mode==='denied')return await route.fulfill({status:403,json:{error:'denied'}});
        const second=Boolean(b.after);
        return await route.fulfill({json:{data:{
          program:b.program,day:b.day,version:mode==='changed'&&second?2:1,schedule_version:1,
          count:2,players:[{id:second?'00000000-0000-4000-8000-000000000002':'00000000-0000-4000-8000-000000000001',name:second?'Fictional B':'Fictional A'}],more:!second,
        }}});
      } catch(e) { if(!route.request().failure()) throw e; }
    });
    const button=(en,a)=>page.getByRole('button',{name:t(en,a),exact:true});
    try {
      await page.goto(`${origin}/${locale}/workspace/${context.academy_id}/calendar?anchor=2026-11-01`);
      await expect(page.locator('.experience-session')).toHaveCount(1);
      if(dark) await page.locator('.theme-toggle:visible').first().click();
      await expect(page.locator('html')).toHaveAttribute('data-theme',dark?'dark':'light');
      await page.locator('.experience-session').click();
      const view=button('View roster','عرض قائمة اللاعبين');
      const hide=button('Hide roster','إخفاء قائمة اللاعبين');
      await expect(view).toBeVisible();
      assert.equal(calls.length,0,'no private roster preload');
      mode='held';await view.click();
      await expect.poll(()=>Boolean(release)).toBe(true);
      await expect(page.getByRole('status').filter({hasText:t('Loading authorized roster…','جارٍ تحميل قائمة اللاعبين المصرح بها…')})).toBeVisible();
      await hide.click();
      mode='normal';release();release=null;
      await expect(view).toBeFocused();
      await view.click();await expect(page.getByText('Fictional A',{exact:true})).toBeVisible();
      mode='changed';await button('More roster members','لاعبون آخرون').click();
      await expect(page.locator('.calendar-roster-disclosure').getByRole('alert')).toContainText(t('The roster changed.','تغيرت القائمة.'));
      await expect(page.getByText('Fictional A',{exact:true})).toHaveCount(0);
      mode='denied';await button('Reload roster','إعادة تحميل القائمة').click();
      await expect(page.locator('.calendar-roster-disclosure').getByRole('alert')).toHaveText(t('Roster access is no longer available.','لم تعد قائمة اللاعبين متاحة لهذه الصلاحية.'));
      mode='normal';await button('Reload roster','إعادة تحميل القائمة').click();
      await expect(page.getByText('Fictional A',{exact:true})).toBeVisible();
      await button('More roster members','لاعبون آخرون').click();
      await expect(page.getByText('Fictional B',{exact:true})).toBeVisible();
      await expect(page.getByText('Fictional A',{exact:true})).toBeVisible();
      assert.equal(calls.at(-1).after,'00000000-0000-4000-8000-000000000001');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      if((locale==='en'&&width===1440&&!dark)||(locale==='ar'&&width===360&&dark)) {
        const {join}=await import('node:path');
        await page.screenshot({path:join(evidence,`calendar-roster-${locale}-${width}.png`)});
      }
      await hide.click();await expect(view).toBeFocused();
      await button('Back','رجوع').click();
      await expect(page.locator('.experience-session')).toBeFocused();
      await expect(page.getByText('Fictional A',{exact:true})).toHaveCount(0);
      assert.deepEqual(errors,[]);
      cases.push({locale,width,dark,heldDiscarded:true,versionFence:true,denial:true,paging:true,returnFocus:true,calls:calls.length});
    } finally {release?.();await page.close();}
  }
  const {writeFile}=await import('node:fs/promises');
  const {join}=await import('node:path');
  await writeFile(join(evidence,'calendar-roster.json'),JSON.stringify({scope:'Actual Next Calendar with controlled fictional planning responses; no SQL or hosted proof',cases},null,2));
  console.log('PASS Calendar roster',cases.length);
}
