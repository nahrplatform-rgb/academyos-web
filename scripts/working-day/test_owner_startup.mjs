// Actual Next attendance entry, public startup worker and account cleanup.
// Clerk session and PostgREST link are fictional. The handlers and PG are real.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root=resolve(import.meta.dirname,'../..');
const evidence=join(root,'docs/07-handoff/evidence/owner-register-workspace-2026-11-04.json');
const sources=['apps/web/src/components/workspace-launch.tsx','apps/web/src/lib/workspace-launch.ts','apps/web/src/lib/workspace-device-slots.ts','apps/web/src/lib/experience-format.ts','apps/web/src/lib/owner-session-navigation.ts',
  'scripts/working-day/test_owner_startup.mjs','scripts/working-day/owner_fixture.mjs','scripts/working-day/owner_db.py',
  'apps/web/next.config.ts','apps/web/public/prepared-register-worker.js','apps/web/public/prepared-workspace-worker.js','apps/web/src/lib/workspace-public-shell.ts','apps/web/src/components/prepared-workspace-startup.tsx','apps/web/src/app/prepared-workspace/page.tsx','apps/web/src/app/layout.tsx',
  'apps/web/src/app/[locale]/layout.tsx','apps/web/src/app/prepared-register/page.tsx',
  'apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx',
  ...['attendance-workspace','workspace-shell','prepared-register-panel','prepared-register-session','prepared-register-startup','register-account-context','register-account-boundary']
    .map(name=>`apps/web/src/components/${name}.tsx`),
  ...['owner-register-pilot','register-session','register-device-account','register-device-slots','register-public-shell','local-register-repository','config',
    'workspace-device-slots','local-workspace-repository']
    .map(name=>`apps/web/src/lib/${name}.ts`),
  'supabase/migrations/20261104013632_owner_register_bound_transport.sql',
];
const hashes=Object.fromEntries(await Promise.all(sources.map(async file=>[file,
  createHash('sha256').update(await readFile(join(root,file))).digest('hex')])));
if(process.argv.includes('--check')){
  const receipt=JSON.parse(await readFile(evidence,'utf8'));
  assert.deepEqual(receipt.hashes,hashes);assert.equal(receipt.checks.length,8);
  console.log('PASS Owner workspace startup evidence matches sources');
  process.exit(0);
}
const temp=await mkdtemp(join(tmpdir(),'academyos-owner-startup-'));
let fixture,context,page;
const checks=[], metrics={};
const pass=name=>{checks.push(name);console.log('PASS '+name);};
try {
  fixture=await ownerFixture(root,join(temp,'app'),{pilot:true});
  const {origin,state,data}=fixture;
  const [a,b]=data.events;
  const url=(scope,locale='en')=>`${origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`;
  const accountKey='academyos.register-account.v1';
  async function browser(offline=false){
    context=await chromium.launchPersistentContext(join(temp,'profile'),{viewport:{width:1200,height:900}});
    if(offline)fixture.disconnect();else fixture.reconnect();
    await context.setOffline(offline);
    // Keep cleanup-test originals unresolved across process restarts.
    await context.route('**/api/register-dispatch',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'}));
    return context.pages()[0]??context.newPage();
  }
  function button(name,tab=page){return tab.getByRole('button',{name,exact:true});}
  const openActions=(tab=page)=>tab.locator('.register-action-menu > summary').click();
  async function recordMark(tab=page){
    await tab.getByRole('group').filter({has:button('Present',tab)}).first().getByRole('button',{name:'Present',exact:true}).click();
    await button('Review register',tab).click();
    await button('Save selected marks',tab).click();
    await expect(tab.getByText(/Saved on this device · Awaiting sync|Outcome unknown · Check the original save/)).toBeVisible();
  }
  async function prepare(scope,tab=page){
    await tab.goto(url(scope));
    await openActions(tab);
    await button('Use a personal-device register',tab).click();
    const prepare=button('Prepare register on this device',tab);
    await expect(prepare).toBeDisabled();
    await tab.getByLabel('This is my personal device',{exact:true}).check();
    const before=state.events.length;
    await prepare.click();
    await expect(tab.getByText('18 / 18 loaded from this device',{exact:true})).toBeVisible();
    assert.deepEqual(state.events.slice(before).map(x=>x.route),['register-key','register-download','register-download','register-download']);
    await expect(tab.getByText('Ready for offline reopening',{exact:true})).toBeVisible({timeout:20000});
  }

  page=await browser();
  await page.goto(url(a));
  await openActions();
  await expect(button('Use a personal-device register')).toBeVisible();
  const before=state.events.length;
  await button('Use a personal-device register').click();
  await button('Use the online register').click();
  await expect(page.getByRole('heading',{name:'Session attendance',exact:true})).toBeVisible();
  assert.equal(state.events.length,before);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),accountKey),null);
  assert.equal(await page.evaluate(async()=>Boolean(await navigator.serviceWorker.getRegistration('/prepared-register'))),false);
  pass('Authorized Owner can choose the online path without key, download, locator or worker preparation');

  await prepare(a);
  // Hold transport unavailable in this retained cleanup scenario. No canonical
  // commit is expected; the original is durable even after an unknown send.
  await context.route('**/api/register-dispatch',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'}));
  await recordMark();
  await prepare(b);
  const cache=await page.evaluate(async()=>{
    const keys=await caches.keys(), paths=[];
    let privateDocument=false;
    for(const key of keys){
      const cache=await caches.open(key);
      for(const request of await cache.keys()){
        const url=new URL(request.url);paths.push(url.pathname);
        if(url.pathname==='/prepared-workspace'){
          const html=await (await cache.match(request)).text();
          privateDocument||=/user_owner|لاعب خيالي|Synthetic second|accounts\.dev/.test(html);
        }
      }
    }
    return {paths,privateDocument};
  });
  assert.equal(cache.privateDocument,false);
  assert.ok(cache.paths.includes('/prepared-workspace'));
  assert.ok(cache.paths.every(path=>path==='/prepared-workspace'||path==='/prepared-workspace/cache-pointer'||path==='/brand/academy-mark.svg'||path.startsWith('/_next/static/')));
  const mark=await page.evaluate(async()=>{const response=await caches.match(new URL('/brand/academy-mark.svg',location.origin).href);return response?{type:response.headers.get('content-type'),svg:/<svg\b/.test(await response.clone().text())}:null;});
  assert.deepEqual(mark,{type:'image/svg+xml',svg:true});
  metrics.cachedPublicEntries=cache.paths.length;
  pass('Explicit personal-device choice uses four scoped requests and caches only a public shell and its static assets');

  await page.evaluate(async()=>{const worker=await navigator.serviceWorker.register('/prepared-register-worker.js',{scope:'/prepared-register'});await navigator.serviceWorker.ready;while(worker.installing)await new Promise(r=>setTimeout(r,10));await new Promise((resolve,reject)=>{const c=new MessageChannel();c.port1.onmessage=e=>e.data==='ready'?resolve():reject(new Error('legacy preparation'));worker.active.postMessage('prepare-public-shell',[c.port2]);});});
  await context.close();
  page=await browser(true);
  const recorded=state.events.length, start=performance.now();
  const response=await page.goto(origin+'/prepared-register#ar');
  assert.ok(response.fromServiceWorker());
  await expect(page.getByRole('heading',{name:'سجل الحضور المحضّر'})).toBeVisible();
  await expect(page.getByText('١٨ / ١٨ محمّلون من هذا الجهاز',{exact:true})).toBeVisible();
  assert.equal(state.events.length,recorded);
  metrics.offlineProcessReopenMs=Math.round(performance.now()-start);
  pass('Actual public worker reopens the latest prepared Arabic register after a full browser restart with zero API calls');

  const present=page.getByRole('group').filter({has:button('حاضر')}).first().getByRole('button',{name:'حاضر',exact:true});
  await present.click();
  fixture.reconnect();await context.setOffline(false);
  await expect(page.getByText(/عاد الاتصال/)).toBeVisible();
  await expect(present).toHaveAttribute('aria-pressed','true');
  const online=await context.newPage();
  await online.goto(origin+'/prepared-register#ar');
  await expect(online.getByText(/افتح مساحة العمل بعد الاتصال/)).toBeVisible();
  await expect(online.getByText('١٨ / ١٨ محمّلون من هذا الجهاز',{exact:true})).toHaveCount(0);
  await button('راجع الحضور').click();
  await button('احفظ على هذا الجهاز').click();
  await expect(page.getByText('محفوظ على هذا الجهاز · بانتظار المزامنة',{exact:true})).toBeVisible();
  assert.equal(state.events.length,recorded);
  pass('Reconnect preserves unsaved choices in the open offline task, while direct online startup exposes no prepared rows');

  await online.goto(url(a));
  await expect(online.getByText(/Saved on this device · Awaiting sync|Outcome unknown · Check the original save/)).toBeVisible();
  await online.evaluate(()=>{
    const old=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(value,...args){
      if(this.name==='control'&&value.mode==='quarantined'){
        IDBObjectStore.prototype.put=old;this.transaction.abort();throw new Error('test_cleanup_failure');
      }
      return old.call(this,value,...args);
    };
  });
  const signOutBefore=state.events.filter(x=>x.route==='fixture-signout').length;
  await online.locator('.workspace-dock').getByLabel('Account',{exact:true}).click();
  await button('Sign out',online).click();
  await expect(online.locator('main').getByRole('alert')).toHaveText('Downloads could not be cleared. Pending work remains protected.');
  await expect(page.getByText('١٨ / ١٨ محمّلون من هذا الجهاز',{exact:true})).toHaveCount(0);
  assert.equal(state.events.filter(x=>x.route==='fixture-signout').length,signOutBefore);
  assert.equal(await online.evaluate(key=>JSON.parse(localStorage.getItem(key)).mode,accountKey),'ending');

  let clean;
  await online.route('**/api/fixture-signout',async route=>{
    clean=await online.evaluate(async scopes=>{
      const opening=indexedDB.open('academyos-owner-register-v1');
      const db=await new Promise((resolve,reject)=>{opening.onsuccess=()=>resolve(opening.result);opening.onerror=()=>reject(opening.error);});
      try {
        const t=db.transaction(['rows','originals','keys']);
        const modes=scopes.map(({academy,event})=>{
          const legacy=JSON.parse(localStorage.getItem('academyos.register-slot.v1:user_owner:'+academy)??'null');
          const current=JSON.parse(localStorage.getItem('academyos.register-slot.v2:user_owner:'+academy+':'+event)??'null');
          const matches=[legacy,current].filter(slot=>slot?.event===event);
          return matches.length===1?matches[0].mode:null;
        });
        const counts=await Promise.all(['rows','originals','keys'].map(name=>new Promise((resolve,reject)=>{
          const request=t.objectStore(name).count();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        })));
        return {modes,counts};
      } finally {db.close();}
    },[a,b].map(({academy,event})=>({academy,event})));
    await route.continue();
  });
  await button('Retry cleanup',online).click();
  await expect(online.getByRole('heading',{name:'Fictional signed-out landing'})).toBeVisible();
  assert.deepEqual(clean,{modes:['sealed','sealed'],counts:[0,2,2]});
  assert.equal(state.events.filter(x=>x.route==='fixture-signout').length,signOutBefore+1);
  pass('Account-wide logout masks another tab, retries a failed cleanup and clears both replicas before Clerk sign-out');

  state.subject='user_other_owner';
  await online.evaluate(()=>{
    sessionStorage.removeItem('fixture-signed-out');sessionStorage.setItem('fixture-subject','user_other_owner');
  });
  const keyBefore=state.events.filter(x=>x.route==='register-key').length;
  await online.goto(url(a));
  await expect(online.getByText('You signed out or switched accounts in another tab. Sign in again to continue safely.',{exact:true})).toBeVisible();
  assert.equal(state.events.filter(x=>x.route==='register-key').length,keyBefore);
  pass('A mismatched Clerk account and protected-route principal cannot open or recover the device register');

  state.subject='user_owner';
  await online.evaluate(()=>sessionStorage.removeItem('fixture-subject'));
  await online.goto(url(a));
  await button('Recover saved work',online).click();
  await expect(online.getByText(/Saved on this device · Awaiting sync|Outcome unknown · Check the original save/)).toBeVisible();
  await expect(online.getByText('18 / 18 loaded from this device',{exact:true})).toHaveCount(0);
  await online.goto(url(b));
  await button('Recover saved work',online).click();
  await expect(online.getByText(/Saved on this device · Awaiting sync|Outcome unknown · Check the original save/)).toBeVisible();
  await expect(online.getByText('18 / 18 loaded from this device',{exact:true})).toHaveCount(0);
  pass('Normal same-account sign-in recovers both pending originals without restoring cleared downloads');
  const future=await fixture.db({action:'future_fixture'});
  const boundary=await context.newPage();
  await boundary.clock.install({time:Date.now()});
  await boundary.goto(url(future));
  await openActions(boundary);
  await button('Use a personal-device register',boundary).click();
  await boundary.getByLabel('This is my personal device',{exact:true}).check();
  await button('Prepare register on this device',boundary).click();
  await expect(boundary.getByText('Ready for offline reopening',{exact:true})).toBeVisible({timeout:20000});
  const localOnly=state.events.length;
  fixture.disconnect();await context.setOffline(true);
  await boundary.goto(url(future));
  const choice=boundary.locator('.register-options').first().getByRole('button',{name:'Present',exact:true});
  await expect(choice).toBeDisabled();
  await boundary.clock.fastForward(120000);
  await expect(choice).toBeEnabled();
  await choice.click();
  await boundary.clock.fastForward(26*3600000);
  await expect(choice).toBeDisabled();
  await expect(choice).toHaveAttribute('aria-pressed','true');
  await expect(button('Review register',boundary)).toBeDisabled();
  await expect(boundary.getByText('The recording window has closed. Unsaved choices are retained.')).toBeVisible();
  assert.equal(state.events.length,localOnly);
  pass('Future-prepared offline UI opens at start and closes at deadline without network or losing unsaved choices');
  if(process.argv.includes('--record'))await writeFile(evidence,JSON.stringify({checks,metrics,hashes},null,2)+'\n');
} catch(error) {
  if(page) console.error('Fixture failed at',new URL(page.url()).pathname,await page.locator('body').innerText({timeout:1500}).catch(()=>''));
  if(fixture) console.error('Fixture calls',fixture.state.events,'RPCs',fixture.state.rpcs);
  throw error;
} finally {
  await context?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
