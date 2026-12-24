import {expect} from '@playwright/test';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function checkAppointmentDirectory({browser,origin,out,domain}) {
 const trainer=domain==='trainers',results=[];
 for (const [lang,width] of [['en',1440],['ar',360]]) {
  const ar=lang==='ar', t=(en,arabic)=>ar?arabic:en;
  const page=await browser.newPage({viewport:{width,height:width===360?844:960}});
  const calls=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const branch={branch_id:'00000000-0000-4000-8000-000000000002',branch_name:'Main Demo Branch'};
  const player={id:branch.branch_id,display_name:'Alex Demo',branch_name:branch.branch_name};
  const items=Array.from({length:26},(_,i)=>({
   id:`00000000-0000-4000-8000-${String(8700+i).padStart(12,'0')}`,version:3,
   ...(trainer?{display_name:i===0?'Casey Demo':i===1?'اسم المدرب الافتراضي الطويل للاختبار':`Team ${i}`,branch_name:branch.branch_name}:{}),
   recipient:'f***@example.invalid',state:['pending','accepted','ended','expired','revoked'][i%5],
   delivery:i%5===0?'queued':'accepted',expires_at:'2026-12-31T15:00:00Z',
  }));
  let deny=false,hold=false;
  const release=Promise.withResolvers();
  await page.route(`**/api/${domain}`,async r=>{
   const body=r.request().postDataJSON();calls.push(body.action);assert.equal(body.action,'owner-list');
   if(!trainer)assert.equal(body.player,player.id);
   if(deny)return r.fulfill({status:403,json:{error:'denied'}});
   if(hold&&body.inspect)await release.promise;
   if(body.after)assert.equal(body.after,items[24].id);
   const list=body.inspect?[{...items.find(v=>v.id===body.inspect),recipient:'fiction@example.invalid'}]:body.after?items.slice(25):items.slice(0,25);
   return r.fulfill({json:{data:{...(trainer?{branch}:{player}),items:list,more:!body.inspect&&!body.after}}});
  });
  try {
   const rows=page.locator('tbody tr');
   const button=(en,arabic)=>page.getByRole('button',{name:t(en,arabic),exact:true});
   const next=button('Next page','الصفحة التالية');
   const inspect=button('Inspect exact recipient','فحص المستلم المحدد').first();
   const exact=page.getByText('fiction@example.invalid',{exact:true});
   await page.goto(`${origin}/?locale=${lang}&mode=owner`);await expect(rows).toHaveCount(25);
   await expect(exact).toHaveCount(0);await expect(next).toBeAttached();
   await page.screenshot({path:join(out,`appointments-${lang}.png`)});
   hold=true;await inspect.press('Enter');await expect.poll(()=>calls.length).toBe(2);
   await expect(exact).toHaveCount(0);await expect(rows).toHaveCount(25);release.resolve();
   await expect(exact).toBeVisible();await button('Back','رجوع').click();await expect(inspect).toBeFocused();
   await expect(next).toBeAttached();
   const filter=page.getByLabel(t('Appointment status','حالة التعيين'),{exact:true});
   await filter.selectOption('pending');await expect(rows).toHaveCount(5);
   if(trainer){
    const search=page.getByRole('searchbox',{name:t('Search trainers on this page','البحث عن مدرب في هذه الصفحة')});
    await search.fill('NOT THERE');await expect(rows).toHaveCount(0);
    await search.fill('caseY');await expect(rows).toHaveCount(1);await search.fill('');
   }
   await rows.first().getByRole('button').first().click();await expect(exact).toHaveCount(0);
   await button('Back','رجوع').click();await expect(rows.first().getByRole('button').first()).toBeFocused();
   await expect(filter).toHaveValue('pending');assert.equal(calls.length,2);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await next.click();await expect(rows).toHaveCount(1);
   await button('First page','الصفحة الأولى').click();await expect(rows).toHaveCount(5);
   deny=true;await inspect.click();await expect(page.getByRole('alert').first()).toBeVisible();
   await expect(rows).toHaveCount(0);await expect(exact).toHaveCount(0);await expect(filter).toHaveCount(0);
   assert.deepEqual(errors,[]);results.push({lang,width,calls});
  }finally {release.resolve();await page.close();}
 }
 await writeFile(join(out,'appointment-directory.json'),JSON.stringify(results,null,2));
}
