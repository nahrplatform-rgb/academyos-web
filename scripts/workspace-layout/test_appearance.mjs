// Real academy shell, route handlers, signed gateway and disposable Postgres.
// The existing isolated working-day fixture supplies identities and RPC transport.
import assert from 'node:assert/strict';
import {mkdtemp, rm, mkdir, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';
import {checkAppearanceMatrix} from './appearance_matrix.mjs';

const root=resolve(import.meta.dirname,'../..');
const temp=await mkdtemp(join(tmpdir(),'academyos-appearance-'));
const out=process.env.UI_EVIDENCE_DIR ?? await mkdtemp(join(tmpdir(),'appearance-evidence-'));
await mkdir(out,{recursive:true});
let fixture,browser;
try {
  fixture=await ownerFixture(root,temp,{commerce:true,reviews:true,familyDay:true,billing:true});
  const {origin,state,data}=fixture;
  const api=origin+'/api/appearance';
  browser=await chromium.launch();
  console.log('Evidence',out);
  const context=await browser.newContext({reducedMotion:'reduce'});
  const page=await context.newPage();
  const errors=[],unexpected=[],cases=[],missingPrefetch=new Set(),consoleIssues=[];
  page.on('pageerror',error=>errors.push(error.message));
  // This deliberately narrow Next fixture serves commerce routes only. Correlate
  // each diagnostic with a known omitted prefetch. Never exclude a task request.
  page.on('response',reply=>{
    if(reply.status()<400)return;
    const path=new URL(reply.url()).pathname;
    if(reply.status()===404 && reply.request().headers()['next-router-prefetch']==='1' &&
        /\/(workspace|players|staff|trainer-compensation|billing|development|support)$/.test(path)){
      missingPrefetch.add(reply.url());
    }else unexpected.push([reply.status(),path.split('/').at(-1)]);
  });
  page.on('console',m=>{if(['error','warning'].includes(m.type()))consoleIssues.push([m.location().url,m.text()]);});
  await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const actor=value=>context.addCookies([{name:'family-day-actor',value,url:origin}]);
  const scoped=subject=>({'x-academyos-original-subject':subject});
  const read=async subject=>{
    const response=await context.request.get(api,{headers:scoped(subject)});
    assert.equal(response.status(),200);
    assert.equal(response.headers()['cache-control'],'no-store');
    return (await response.json()).data;
  };
  const wait=(method,trigger)=>Promise.all([
    page.waitForResponse(r=>r.url()===api && r.request().method()===method && r.status()===200,{timeout:8000}),trigger(),
  ]);
  page.setDefaultTimeout(6500);
  const studio=page.locator('.signature-studio');
  const trigger=page.locator('.apex-topbar .apex-appearance-btn');
  const open=()=>wait('GET',()=>trigger.click());
  const names=studio.locator('.personal-row');
  const choose=async i=>studio.locator('.preset-tile').nth(i).click();
  const close=async()=>{await page.keyboard.press('Escape');await expect(trigger).toBeFocused()};
  for(const [index,subject] of ['user_owner','user_other_owner'].entries()) {
    const locale=index?'ar':'en',width=index?360:1440,height=index?844:900;
    const route=`${origin}/${locale}/workspace/${data.commerceAcademies[index]}/platform-plan`;
    await actor(subject);
    await page.setViewportSize({width,height});
    assert.equal(await read(subject),null);
    console.log('Opening',locale);
    await page.goto(route);
    await expect(page).toHaveURL(route);
    await expect(page).toHaveTitle(index?'خطة المنصة · AcademyOS':'Platform plan · AcademyOS');
    await expect(page.locator('html')).toHaveAttribute('dir',index?'rtl':'ltr');
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('nextjs-portal')).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-preset','signature');
    const noPlanMessage=index?'لم تُعيَّن خطة لهذه الأكاديمية بعد.':'No plan has been assigned to this academy yet.';
    await expect(page.getByText(noPlanMessage,{exact:true})).toBeVisible();
    await open();
    await expect(names).toHaveCount(0);
    const name=`Fictional ${locale}`;
    const input=studio.locator('.personal-save input');
    await choose(3);
    await input.fill(name);
    await wait('PUT',()=>studio.locator('.personal-save button').click());
    await expect(names).toHaveCount(1);
    const expected=async()=>{
      const saved=await read(subject);
      assert.equal(saved.activeAppearance.key,'midnight');
      assert.deepEqual(saved.savedAppearances.map(item=>[item.name,item.appearance.key]),[[name,'midnight']]);
    };
    await expect.poll(async()=> (await read(subject))?.savedAppearances.length).toBe(1);
    await expected();
    await close();
    const held=Promise.withResolvers();
    const scripts='**/_next/static/**/*.js*';
    let blocked=0;
    await page.route(scripts,async route=>{blocked++;await held.promise;await route.continue()});
    try {
      await page.reload({waitUntil:'commit'});
      await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
      await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
      assert.ok(blocked>0);
    } finally {held.resolve();await page.unrouteAll({behavior:'wait'});}
    await page.waitForLoadState('load');
    await expect(page.locator('.app-scene').first()).toBeVisible();
    await expect(page.getByText(noPlanMessage,{exact:true})).toBeVisible();
    const billingPath=`${origin}/${locale}/workspace/${data.commerceAcademies[index]}/billing`;
    const financeNav=page.getByRole('navigation',{name:index?'علامات تبويب مساحة العمل':'Workspace tabs'});
    const financeLink=financeNav.locator(`a[href="${new URL(billingPath).pathname}"]`);
    await expect(financeLink).toHaveAttribute('href',new URL(billingPath).pathname);
    await financeLink.click();
    await expect(page).toHaveURL(billingPath);
    await expect(page.getByRole('heading',{name:index?'فواتير الأسر':'Family billing',level:1})).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await page.reload();
    await expect(page).toHaveURL(billingPath);
    await expect(page.getByRole('heading',{name:index?'فواتير الأسر':'Family billing',level:1})).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await expect(page.locator('.app-scene').first()).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(route);
    await expect(page.getByText(noPlanMessage,{exact:true})).toBeVisible();
    await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await expect(page.locator('.app-scene').first()).toBeVisible();
    await page.setViewportSize({width:index?320:720,height:900});
    await page.evaluate(()=>document.documentElement.style.setProperty('font-size','200%','important'));
    const zoomLayout=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
    assert.ok(zoomLayout.document<=zoomLayout.viewport+1,`${locale} 200% text size overflows at ${zoomLayout.viewport}px: ${JSON.stringify(zoomLayout)}`);
    await expect(page.getByText(noPlanMessage,{exact:true})).toBeVisible();
    await expect(trigger).toBeInViewport();
    await page.screenshot({path:join(out,`text-zoom-${locale}.png`)});
    await page.evaluate(()=>document.documentElement.style.removeProperty('font-size'));
    await page.setViewportSize({width,height});
    await expect(page.getByText(noPlanMessage,{exact:true})).toBeVisible();
    await open();
    await expect(names).toContainText(name);
    await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
    await page.screenshot({path:join(out,`account-${locale}.png`)});
    await close();
    const other=index?'user_owner':'user_other_owner';
    const baseline=state.rpcs.filter(n=>n.startsWith('x_appearance_')).length;
    assert.equal((await context.request.get(api,{headers:scoped(other)})).status(),403);
    assert.equal((await context.request.put(api,{headers:{origin,...scoped(other)},data:{activeAppearance:{key:'light'},savedAppearances:[]}})).status(),403);
    state.sessionValid=false;
    try {assert.equal((await context.request.get(api,{headers:scoped(subject)})).status(),401);}
    finally {state.sessionValid=true;}
    assert.equal(state.rpcs.filter(n=>n.startsWith('x_appearance_')).length,baseline);
    await expected();
    cases.push({locale,width,height,firstVisit:true,saved:true,preHydration:true,routeNavigation:true,
      destinationRendered:true,noPlanEmptyState:true,reload:true,return:true,textZoom:true,sessionFence:true});
  }
  await actor('user_owner');
  assert.deepEqual((await read('user_owner')).savedAppearances.map(row=>row.name),['Fictional en']);
  if(process.env.APEX_APPEARANCE_MATRIX==='1') {
    for(const locale of ['en','ar']) for(const width of [1440,360]) {
      await actor('user_owner');
      await page.setViewportSize({width,height:900});
      const route=`${origin}/${locale}/workspace/${data.commerceAcademies[0]}/platform-plan`;
      await page.goto(route);
      await expect(page.locator('.app-scene').first()).toBeVisible();
      await open();
      const combinations=await checkAppearanceMatrix(page,studio);
      await close();
      await expect.poll(async()=> (await read('user_owner'))?.activeAppearance?.key).toBeTruthy();
      cases.push({locale,width,combinations,coverage:'pairwise'});
      console.log('Pairwise studio',locale,width,combinations);
    }
  }
  assert.deepEqual(errors,[]);
  for(const [url,text] of consoleIssues){
    if(!missingPrefetch.has(url)||!text.includes('404 (Not Found)'))unexpected.push(text.slice(0,90));
  }
  assert.deepEqual(unexpected,[]);
  await writeFile(join(out,'account.json'),JSON.stringify({cases,errors,unexpected,omittedPrefetches:missingPrefetch.size},null,2));
  console.log('PASS isolated appearance account workflow',out);
}finally{
  await browser?.close();await fixture?.close();await rm(temp,{recursive:true,force:true});
}
