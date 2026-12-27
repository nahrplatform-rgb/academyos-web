// EX-21: real product components and API, signed disposable PostgreSQL RPCs.
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(),'academy-desk-'));
let browser,fixture;
try {
  fixture = await ownerFixture(root, temp, {reviews:true, familyDay:true, billing:true});
  browser = await chromium.launch();
  const index=0;
  const {academy,child}=fixture.data.familyDays[index];
  const ownerContext=await browser.newContext();
  const page=await ownerContext.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>console.log(e.message));
  page.on('response',async r=>{if(r.status()>=400 && r.url().includes("/api/")) console.log(r.status(),r.url(),r.request().postDataJSON()?.action,(await r.text()).slice(0,120))});
  await page.context().addCookies([{name:'family-day-actor',value:'user_owner',url:fixture.origin}]);
  const base=fixture.origin+'/en/workspace/'+academy;

  const btn=name=>page.getByRole('button',{name,exact:true});
  const field=name=>page.getByLabel(name,{exact:true});
  async function submit(tab,api,action,button){
    const saved=tab.waitForResponse(r=>r.url().endsWith('/api/'+api)&&r.request().postDataJSON()?.action===action);
    await button.click();
    const r=await saved;
    assert.equal(r.status(),200,await r.text());
    return (await r.json()).data;
  }
  const url=base+'/players?player='+child;
  const tab=name=>page.getByRole('tab',{name,exact:true}).click();
  const started=Promise.withResolvers(), release=Promise.withResolvers();
  await page.route('**/api/people',async route=>{
    if(route.request().postDataJSON().action==='extendedPrivateProfile'){
      started.resolve();
      await release.promise;
    }
    await route.continue();
  });
  await page.goto(url);
  try {
    await Promise.race([started.promise,page.waitForTimeout(10000).then(()=>assert.fail('Missing private read'))]);
    await tab('Participation');
    await expect(page.getByText('Open programs')).toHaveAttribute('href',new URL(base+'/programs').pathname);
    await expect(page.getByText('Open calendar')).toHaveAttribute('href',new URL(base+'/calendar').pathname);
    await tab('Finance');
    await expect(page.getByText('Open player billing')).toBeVisible();
  } finally {release.resolve()}
  await page.unrouteAll({behavior:'wait'});
  await page.getByText('Open player billing').click();
  await expect(page.getByRole('dialog',{name:'Alex Demo'})).toBeVisible();
  console.log('PASS billing handoff');
  await page.goto(url);
  await tab('Actions');
  await page.getByText('Guardian appointments',{exact:true}).click();
  await expect(page.getByText(/Alex Demo/).first()).toBeVisible();
  console.log('PASS guardian screen');
  await page.goto(url);
  await tab('Actions');
  await page.getByText('Player QR card',{exact:true}).click();
  await expect(page.getByText(/Alex Demo/).first()).toBeVisible();
  console.log('PASS card screen');
  for(const choice of ['Issue card','Replace card','Revoke card']){
    await btn(choice).click();
    await field('I reviewed this player and card consequence.').check();
    await submit(page,'qr','card_change',btn('Confirm card change'));
    await page.reload();
    await expect(btn(choice==='Revoke card'?'Issue card':'Replace card')).toBeVisible();
    console.log('PASS',choice);
  }
  await page.goto(base+'/players');
  await btn('Register player').click();
  await field('Player display name (required)').fill('Fictional River');
  await btn('Continue to duplicate review').click();
  const created=await submit(page,'people','create',btn('Save registration'));
  assert.ok(created.player_id);
  const fresh=base+'/players?player='+created.player_id;
  await page.goto(fresh);
  await field('School name').fill('River School');
  await submit(page,'people','saveExtendedPrivateProfile',btn('Save private details'));
  await page.reload();
  await expect(field('School name')).toHaveValue('River School');
  console.log('PASS registration and private details');
  await btn('Correct player names').click();
  await field('Display name').fill('Fictional Delta');
  await btn('Review matching players').click();
  await submit(page,'people','correctNames',btn('Save name correction'));
  await expect(page.getByText('Fictional Delta',{exact:true}).first()).toBeVisible();
  console.log('PASS name correction');
  for(const action of ['Archive player','Restore player']){
    await page.goto(fresh);
    await tab('Actions');
    await btn(action).click();
    await btn('Cancel').click();
    await btn(action).click();
    const result=await submit(page,'people','setArchived',btn('Confirm'));
    assert.equal(result.archived,action==='Archive player');
    await expect(btn(action==='Archive player'?'Restore player':'Archive player')).toBeVisible();
    await page.reload();
    await tab('Actions');
    await expect(btn(action==='Archive player'?'Restore player':'Archive player')).toBeVisible();
    console.log('PASS',action);
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto(fresh.replace('/en/','/ar/'));
  await tab('المالية');
  await expect(page.getByText('فتح فواتير اللاعب')).toBeVisible();
  console.log('PASS Arabic mobile finance');
  for(const actor of ['user_guardian','user_trainer']){
    const context=await browser.newContext();
    await context.addCookies([{name:'family-day-actor',value:actor,url:fixture.origin}]);
    const response=await context.request.post(fixture.origin+'/api/people',{
      headers:{origin:fixture.origin},data:{academy,action:'extendedPrivateProfile',player:created.player_id}
    });
    assert.equal(response.status(),403,actor);
    await context.close();
    console.log('PASS private details denied',actor);
  }
} finally {await browser?.close();await fixture?.close();await rm(temp,{recursive:true,force:true})}
