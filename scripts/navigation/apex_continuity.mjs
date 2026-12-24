import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// C5. Production Next page entries and handlers with local identity, read-only
// planning data and a separate in-memory appearance account for each case.
export async function checkApexContinuity(browser,origin,context,session,evidence) {
 const results=[];
 for(const locale of ['en','ar']) for(const width of [1440,360]) {
  const phone=width===360,ar=locale==='ar',other=ar?'en':'ar';
  const t=(en,arabic)=>ar?arabic:en;
  const page=await browser.newPage({viewport:{width,height:phone?844:960},hasTouch:phone});
  page.setDefaultTimeout(5500);
  const api=[],errors=[],documents=[],appearance=[];
  const base=lang=>`${origin}/${lang}/workspace/${context.academy_id}`;
  const plan=lang=>`${base(lang)}/programs/${session.program}/${session.day}?from=${session.date}&return=calendar`;
  const event=page.locator(`[data-occurrence="${session.program}:${session.day}"]`);
  const studio=page.locator('.signature-studio'),open=page.locator('.apex-appearance-btn');
  const confirm=page.locator('.confirm-dialog[open]'),language=page.locator('a[hreflang]:visible').first();
  const capacity=page.locator('#planning-capacity');
  const edit=lang=>page.getByRole('button',{name:lang==='ar'?'تخطيط هذا التاريخ':'Plan this date',exact:true});
  const activate=control=>phone?control.tap():control.press('Enter');
  const shot=async label=>{
   await expect(page.locator('nextjs-portal')).toHaveCount(0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.screenshot({path:join(evidence,`continuity-${locale}-${width}-${label}.png`)});
  };
  const pending=Promise.withResolvers();
  let profile=null,hold=true;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
   const path=new URL(r.url()).pathname;
   if(r.isNavigationRequest()&&r.resourceType()==='document')documents.push(path);
   if(path.startsWith('/api/')&&path!=='/api/appearance')api.push(r.postDataJSON()?.action??r.method());
  });
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin){errors.push('unexpected outbound request');return route.abort();}
   if(url.pathname!=='/api/appearance')return route.continue();
   const subject=req.headers()['x-academyos-original-subject'];
   if(subject!=='user_synthetic_navigation'){errors.push('unexpected appearance identity');return route.fulfill({status:403});}
   appearance.push(req.method());
   const earlier=profile;
   if(req.method()==='GET'&&hold){hold=false;await pending.promise;}
   if(req.method()==='PUT')profile=req.postDataJSON();
   return route.fulfill({json:{data:req.method()==='GET'?earlier:profile}});
  });
  try {
   await page.goto(`${base(locale)}/home`);
   await expect(page.locator('.experience-session')).toBeVisible();
   await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
   if(phone)await page.locator('.apex-topbar .search').tap();else await page.keyboard.press('Control+k');
   const command=page.locator('dialog.cmd').getByRole('combobox');
   await expect(command).toBeFocused();await command.fill(t('Calendar','التقويم'));await command.press('Enter');
   await expect(page).toHaveURL(`${base(locale)}/calendar?anchor=${session.day}`);
   const grouping=page.locator('.schedule-group select');
   await grouping.selectOption('program');await expect(page.locator('.schedule-resource')).toHaveCount(1);
   await expect(event).toBeVisible();await activate(event);
   await activate(page.getByRole('link',{name:t('Open this date','فتح هذا التاريخ'),exact:true}));
   await expect(page).toHaveURL(plan(locale));await expect(page).toHaveTitle(/Session Planning|تخطيط الجلسة/);
   await activate(edit(locale));await capacity.fill('17');
   const before=[...api];
   await activate(open);await expect(studio).toBeVisible();
   await expect.poll(()=>appearance.length).toBe(1);
   const dark=studio.getByRole('button',{name:t('Dark','داكن'),exact:true});
   await activate(dark);await expect(dark).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   pending.resolve();await expect.poll(()=>profile?.activeAppearance?.theme).toBe('dark');
   await expect(dark).toHaveAttribute('aria-pressed','true');
   await page.keyboard.press('Escape');await expect(open).toBeFocused();
   await expect(capacity).toHaveValue('17');
   await activate(language);await expect(confirm).toBeVisible();
   const keep=confirm.getByRole('button',{name:t('Keep editing','متابعة التعديل')});
   await expect(keep).toBeFocused();await activate(keep);
   await expect(language).toBeFocused();await expect(page).toHaveURL(plan(locale));
   await expect(capacity).toHaveValue('17');assert.deepEqual(api,before);
   await shot('kept');
   await activate(language);await expect(confirm).toBeVisible();
   await activate(confirm.getByRole('button',{name:t('Discard & leave','تجاهل ومغادرة')}));
   await expect(page).toHaveURL(plan(other));await expect(edit(other)).toBeEnabled();
   await expect(page.locator('html')).toHaveAttribute('dir',ar?'ltr':'rtl');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   const back=page.getByRole('button',{name:t('العودة إلى التقويم','Back to calendar'),exact:true});
   await activate(back);await expect(page).toHaveURL(base(other)+'/calendar');
   await expect(grouping).toHaveValue('program');await expect(page.locator('.schedule-resource')).toHaveCount(1);
   await expect(event).toHaveAttribute('aria-pressed','true');
   await activate(page.getByRole('link',{name:t('فتح هذا التاريخ','Open this date'),exact:true}));
   await expect(page).toHaveURL(plan(other));await expect(edit(other)).toBeEnabled();
   assert.equal(documents.length,1);
   await page.reload();await expect(page).toHaveURL(plan(other));await expect(edit(other)).toBeEnabled();
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   await activate(edit(other));await expect(capacity).toHaveValue('');
   await shot('reopened');
   assert.equal(documents.length,2);assert.deepEqual(appearance,['GET','PUT']);
   assert.ok(api.every(action=>['owner_home','owner_calendar','owner_current_calendar','read'].includes(action)));
   const reads=api.length;
   await page.evaluate(()=>dispatchEvent(new CustomEvent('fixture-identity',{detail:'user_other_synthetic'})));
   await expect(page.locator('.public-task [role=alert]')).toBeVisible();
   await expect(capacity).toHaveCount(0);await expect(page.locator('body')).not.toContainText(session.title);
   assert.equal(api.length,reads);assert.deepEqual(errors,[]);
   results.push({locale,width,documents:documents.length,api,appearance});
   console.log('PASS C5',locale,width,'held preference, draft, explicit discard, locale, calendar, reopen, account change');
  }catch(error){await page.screenshot({path:join(evidence,'c5-failure.png')});console.error({locale,width,api,appearance,errors});throw error;}
  finally{pending.resolve();await page.close();}
 }
 await writeFile(join(evidence,'continuity.json'),JSON.stringify(results,null,2)+'\n');
}
