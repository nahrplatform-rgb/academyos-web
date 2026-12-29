// Case 548: a blocked public worker must not be presented as offline-ready.
// Keep the actual Owner route and synthetic signed route/database; only the
// browser's service-worker capability is blocked in this isolated context.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';

const root=resolve(import.meta.dirname,'../..');
const evidence=join(root,'docs/07-handoff/evidence/apex-register-shell-unavailable-2026-12-19');
const receipt=join(evidence,'case-548-shell-unavailable.json');
const sources=[
  'scripts/apex/test_register_shell_unavailable.mjs',
  'scripts/working-day/owner_fixture.mjs',
  'scripts/working-day/owner_db.py',
  'scripts/offline-register/dispatch_bridge.py',
  'apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx',
  'apps/web/src/app/api/register-dispatch/route.ts',
  'apps/web/src/components/prepared-register-panel.tsx',
  'apps/web/src/components/theme-toggle.tsx',
  'apps/web/src/lib/apex-appearance.ts',
  'apps/web/src/app/globals.css',
  'apps/web/src/lib/workspace-public-shell.ts',
  'apps/web/src/lib/owner-register-pilot.ts',
  'apps/web/src/lib/register-original-dispatch.ts',
  'apps/web/src/lib/register-device-slots.ts',
  'apps/web/src/lib/local-register-repository.ts',
  'apps/web/public/prepared-workspace-worker.js',
  'supabase/migrations/20261104013632_owner_register_bound_transport.sql',
];
const hashes=Object.fromEntries(await Promise.all(sources.map(async path=>[
  path,createHash('sha256').update(await readFile(join(root,path))).digest('hex'),
])));
if(process.argv.includes('--check')){
  const saved=JSON.parse(await readFile(receipt,'utf8'));
  assert.deepEqual(saved.hashes,hashes);
  assert.equal(saved.cases.length,8);
  assert.deepEqual([...new Set(saved.cases.map(item=>item.locale))],['en','ar']);
  assert.deepEqual([...new Set(saved.cases.map(item=>item.width))].sort((a,b)=>a-b),[390,1440]);
  assert.deepEqual([...new Set(saved.cases.map(item=>item.theme))],['light','dark']);
  assert.equal(saved.reloadReturns.length,2);
  assert.deepEqual(saved.reloadReturns.map(item=>item.locale),['en','ar']);
  assert.ok(saved.reloadReturns.every(item=>typeof item.offlineProcessRestart?.navigationSucceeded==='boolean'));
  assert.ok(saved.reloadReturns.every(item=>item.offlineProcessRestart?.canonicalWrites?.operations===0));
  assert.ok(saved.reloadReturns.every(item=>item.expiredSessionRecovery?.signInRequiredVisible===true));
  assert.ok(saved.reloadReturns.every(item=>item.expiredSessionRecovery?.noCanonicalWrites===true));
  console.log('PASS prepared-register shell-unavailable receipt matches current sources');
  process.exit(0);
}

const temp=await mkdtemp(join(tmpdir(),'academyos-apex-shell-unavailable-'));
let fixture,context,page;
const errors=[];
const cases=[];
const labels={
  en:{setup:'Use a personal-device register',personal:'This is my personal device',
    prepare:'Prepare register on this device',warning:'The register is prepared here. Offline reopening after browser restart is unavailable on this device.',
    ready:'Ready for offline reopening',present:'Present',review:'Review register',
    save:'Save selected marks',local:'Saved on this device · Awaiting sync',retry:'Retry original save',
    unknown:'Outcome unknown · Check the original save',auth:'Sign in to sync. Your saved work stays on this device.',
    signIn:'Sign in to continue'},
  ar:{setup:'استخدم سجل الجهاز الشخصي',personal:'هذا جهازي الشخصي',
    prepare:'حضّر السجل على هذا الجهاز',warning:'السجل محضّر هنا. إعادة فتحه دون اتصال بعد تشغيل المتصفح غير متاحة على هذا الجهاز.',
    ready:'جاهز لإعادة الفتح دون اتصال',present:'حاضر',review:'راجع الحضور',
    save:'حفظ التسجيلات المختارة',local:'محفوظ على هذا الجهاز · بانتظار المزامنة',retry:'أعد محاولة الحفظ الأصلي',
    unknown:'النتيجة غير معروفة · تحقّق من الحفظ الأصلي',auth:'سجّل الدخول للمزامنة. يبقى عملك المحفوظ على هذا الجهاز.',
    signIn:'سجّل الدخول للمتابعة'},
};
try{
  fixture=await ownerFixture(root,join(temp,'app'),{pilot:true});
  const reloadReturns=[];
  for(const locale of ['en','ar']) for(const width of [1440,390]) for(const theme of ['light','dark']){
    const text=labels[locale];
    const scope=await fixture.db({action:'future_fixture'});
    const dispatchStart=fixture.state.dispatchBodies.length;
    const contextEvents=fixture.state.events.length;
    const profile=join(temp,`profile-${locale}-${width}-${theme}`);
    context=await chromium.launchPersistentContext(profile,{
      viewport:{width,height:1000},serviceWorkers:'block',
    });
    page=context.pages()[0]??await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',error=>errors.push(`${locale}:${error.message}`));
    await page.clock.install({time:Date.now()});
    await page.goto(`${fixture.origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`);
    if(theme==='dark'){
      await page.getByRole('button',{name:locale==='ar'?'الوضع الداكن':'Dark mode',exact:true}).click();
      await expect(page.locator('body')).toHaveClass(/dark/);
    }else await expect(page.locator('body')).not.toHaveClass(/dark/);
    await page.locator('.register-action-menu > summary').click();
    await page.getByRole('button',{name:text.setup,exact:true}).click();
    await page.getByLabel(text.personal,{exact:true}).check();
    await page.getByRole('button',{name:text.prepare,exact:true}).click();
    await expect(page.locator('.register-roster li').first()).toBeVisible({timeout:30000});
    await expect(page.getByText(text.warning,{exact:true})).toBeVisible({timeout:15000});
    await expect(page.getByText(text.ready,{exact:true})).toHaveCount(0);
    await page.clock.fastForward(120000);
    if(process.argv.includes('--record')){
      await mkdir(evidence,{recursive:true});
      await page.screenshot({path:join(evidence,`unavailable-${locale}-${width}-${theme}.png`),fullPage:true});
    }

    await context.setOffline(true);
    const present=page.locator('.register-options').first().getByRole('button',{name:text.present,exact:true});
    await present.click();
    await expect(present).toHaveAttribute('aria-pressed','true');
    await page.getByRole('button',{name:text.review,exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:text.save,exact:true}).click();
    await expect(page.getByText(text.local,{exact:true})).toBeVisible();
    assert.equal(fixture.state.dispatchBodies.length,dispatchStart,
      'offline local save must not attempt a server dispatch');
    await expect(page.getByText(text.warning,{exact:true})).toBeVisible();
    await expect(page.getByText(text.ready,{exact:true})).toHaveCount(0);
    const packet=await page.evaluate(async()=>{
      const request=indexedDB.open('academyos-owner-register-v1');
      const database=await new Promise((resolve,reject)=>{
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
      });
      try{
        const read=database.transaction('originals').objectStore('originals').getAll();
        const rows=await new Promise((resolve,reject)=>{
          read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);
        });
        return rows.map(({event,op,protected:sealed,revision,state})=>({event,op,protected:sealed,revision,state}));
      }finally{database.close();}
    });
    assert.equal(packet.length,1,'one local original remains recoverable');
    assert.equal(packet[0].event,scope.event);
    assert.ok(packet[0].protected,'the original payload remains encrypted');
    const counts=await fixture.db({action:'counts',...scope,op:packet[0].op});
    assert.deepEqual(counts,{marks:0,history:0,operations:0,audit:0});
    const calls=fixture.state.events.slice(contextEvents);
    assert.equal(calls.filter(item=>item.route==='register-dispatch').length,0);
    assert.equal(errors.length,0,`page errors: ${errors.join(', ')}`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
      `${locale} page must fit ${width}px`);
    if(process.argv.includes('--record'))
      await page.screenshot({path:join(evidence,`saved-local-${locale}-${width}-${theme}.png`),fullPage:true});
    const reloadReturn=locale==='en'&&width===1440&&theme==='light'||locale==='ar'&&width===390&&theme==='dark';
    if(reloadReturn){
      // Relaunch Chromium with the same synthetic profile. With the worker
      // blocked, first test a cold offline route open, then reconnect and
      // exercise the existing same-original recovery flow.
      await context.close();context=undefined;page=undefined;
      context=await chromium.launchPersistentContext(profile,{viewport:{width,height:1000},serviceWorkers:'block'});
      page=context.pages()[0]??await context.newPage();page.setDefaultTimeout(20000);
      page.on('pageerror',error=>errors.push(`${locale}:reload:${error.message}`));
      const retryWires=[];
      const offlineWires=[];
      let dispatchMode='unavailable';
      await page.route('**/api/register-dispatch',async route=>{
        if(dispatchMode==='offline'){
          offlineWires.push(route.request().postData());
          await route.abort('internetdisconnected');
          return;
        }
        retryWires.push(route.request().postData());
        await route.fulfill(dispatchMode==='denied'?
          {status:401,contentType:'application/json',body:'{"error":"denied"}'}:
          {status:503,contentType:'application/json',body:'{"error":"unavailable"}'});
      });
      dispatchMode='offline';
      await context.setOffline(true);
      let offlineStatus=null,offlineNavigationError=null;
      try{
        const offlineResponse=await page.goto(`${fixture.origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`,{waitUntil:'domcontentloaded',timeout:10000});
        offlineStatus=offlineResponse?.status()??null;
      }catch(error){
        const code=String(error.message).match(/net::ERR_[A-Z_]+/)?.[0];
        if(!code)throw error;
        offlineNavigationError=code;
      }
      const offlineShellAvailable=await page.getByText(text.warning,{exact:true}).isVisible().catch(()=>false);
      const offlineReadyClaim=await page.getByText(text.ready,{exact:true}).isVisible().catch(()=>false);
      assert.equal(offlineReadyClaim,false,'blocked-worker cold start must not claim offline readiness');
      assert.ok(offlineNavigationError||offlineStatus===200,
        'cold offline navigation either opens the app or returns a Chromium network error');
      assert.equal(fixture.state.dispatchBodies.length,dispatchStart,
        'offline process restart must not write canonical attendance');
      assert.ok(offlineWires.length<=1,'offline process restart must not loop dispatch attempts');
      const offlineProcessRestart={navigationSucceeded:offlineStatus===200,
        status:offlineStatus,errorCode:offlineNavigationError,serviceWorkerBlocked:true,
        recoveryWarningVisible:offlineShellAvailable,offlineReadyClaim,dispatchAttempts:offlineWires.length,
        canonicalWrites:{marks:0,history:0,operations:0,audit:0}};
      dispatchMode='unavailable';
      await context.setOffline(false);
      await page.clock.install({time:Date.now()+120000});
      await page.goto(`${fixture.origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`);
      await expect(page.getByText(text.warning,{exact:true})).toBeVisible({timeout:15000});
      await expect.poll(()=>retryWires.length,{timeout:20000}).toBe(1);
      await expect(page.getByText(text.unknown,{exact:true})).toBeVisible();
      await expect(page.getByText(text.ready,{exact:true})).toHaveCount(0);
      const originalAfterReload=await page.evaluate(async()=>{
        const request=indexedDB.open('academyos-owner-register-v1');
        const database=await new Promise((resolve,reject)=>{
          request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        });
        try{
          const read=database.transaction('originals').objectStore('originals').getAll();
          const rows=await new Promise((resolve,reject)=>{
            read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);
          });
          return rows.map(({event,op,protected:sealed,revision,state})=>({event,op,protected:sealed,revision,state}));
        }finally{database.close();}
      });
      assert.equal(originalAfterReload.length,1);
      assert.equal(originalAfterReload[0].event,packet[0].event);
      assert.equal(originalAfterReload[0].op,packet[0].op,
        'the same original operation survives the browser restart');
      assert.ok(originalAfterReload[0].protected,'the original remains encrypted');
      assert.ok(originalAfterReload[0].revision>packet[0].revision,
        'the unavailable response advances only the protected recovery state');
      assert.deepEqual(await fixture.db({action:'counts',...scope,op:packet[0].op}),
        {marks:0,history:0,operations:0,audit:0});
      await page.waitForTimeout(250);
      assert.equal(retryWires.length,1,'the automatic resume must not loop or duplicate');
      await page.getByRole('button',{name:text.retry,exact:true}).click();
      await expect.poll(()=>retryWires.length,{timeout:10000}).toBe(2);
      assert.equal(retryWires[0],retryWires[1],'the explicit retry must resend the same original bytes');
      await expect(page.getByText(text.warning,{exact:true})).toBeVisible();
      await expect(page.getByText(text.unknown,{exact:true})).toBeVisible();
      await page.waitForTimeout(250);
      assert.equal(retryWires.length,2,'one explicit retry must not trigger another automatic send');
      assert.equal(fixture.state.dispatchBodies.length,dispatchStart,
        'both synthetic 503 replies are intercepted before any server write');
      if(process.argv.includes('--record'))
        await page.screenshot({path:join(evidence,`reloaded-${locale}-${width}-${theme}.png`),fullPage:true});
      dispatchMode='denied';
      const refreshBefore=fixture.state.sessionRefreshes;
      await page.getByRole('button',{name:text.retry,exact:true}).click();
      await expect.poll(()=>retryWires.length,{timeout:15000}).toBe(3);
      await expect(page.getByText(text.auth,{exact:true})).toBeVisible();
      await expect(page.getByRole('link',{name:text.signIn,exact:true}))
        .toHaveAttribute('href',new URL(`${fixture.origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`).pathname);
      await expect(page.getByText(text.warning,{exact:true})).toBeVisible();
      await expect(page.getByText(text.unknown,{exact:true})).toBeVisible();
      const originalAfter401=await page.evaluate(async()=>{
        const request=indexedDB.open('academyos-owner-register-v1');
        const database=await new Promise((resolve,reject)=>{
          request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
        });
        try{
          const read=database.transaction('originals').objectStore('originals').getAll();
          return await new Promise((resolve,reject)=>{
            read.onsuccess=()=>resolve(read.result.map(({event,op,protected:sealed})=>({event,op,protected:sealed})));
            read.onerror=()=>reject(read.error);
          });
        }finally{database.close();}
      });
      assert.equal(originalAfter401.length,1);
      assert.equal(originalAfter401[0].event,packet[0].event);
      assert.equal(originalAfter401[0].op,packet[0].op);
      assert.ok(originalAfter401[0].protected,'authentication refusal must retain the encrypted original');
      assert.equal(fixture.state.sessionRefreshes-refreshBefore,0,
        'the normal Attendance route does not claim public-shell SDK refresh when that provider is unavailable');
      assert.ok(retryWires.every(wire=>wire===retryWires[0]),
        '503 and 401 retries must retain the same original operation bytes');
      assert.deepEqual(await fixture.db({action:'counts',...scope,op:packet[0].op}),
        {marks:0,history:0,operations:0,audit:0});
      await page.waitForTimeout(250);
      assert.equal(retryWires.length,3,'an expired session must not trigger an automatic retry loop');
      assert.equal(fixture.state.dispatchBodies.length,dispatchStart,
        'all denied attempts are intercepted before any server write');
      reloadReturns.push({locale,width,theme,automaticAttempts:1,explicitRetryAttempts:1,
        sameOperationRetained:true,encryptedOriginalRetained:true,
        recoveryStateVisibleInUi:'unknown',ciphertextStateNotReadFromStorage:true,
        revisionAdvanced:true,byteIdenticalRetry:true,offlineProcessRestart,
        expiredSessionRecovery:{automatic401s:0,explicit401s:1,sessionChecks:0,
          signInRequiredVisible:true,encryptedOriginalRetained:true,noCanonicalWrites:true},
        canonicalWrites:{marks:0,history:0,operations:0,audit:0}});
      if(process.argv.includes('--record'))
        await page.screenshot({path:join(evidence,`expired-session-${locale}-${width}-${theme}.png`),fullPage:true});
      console.log(`PASS ${locale.toUpperCase()} relaunched browser retains the protected original across unavailable and expired-session retries`);
    }
    cases.push({locale,width,theme,shellWarningVisible:true,offlineReadyClaim:false,
      rosterAvailable:true,offlineCaptureStayedLocal:true,
      protectedOriginalRetained:true,canonicalWrites:counts,
      shellWarningPersistsAfterLocalSave:true,dispatchesWhileOffline:0,
      reloadReturn:reloadReturn?reloadReturns.at(-1):null,
      screenshots:process.argv.includes('--record')?[
        `unavailable-${locale}-${width}-${theme}.png`,
        `saved-local-${locale}-${width}-${theme}.png`,
        ...(reloadReturn?[`reloaded-${locale}-${width}-${theme}.png`,`expired-session-${locale}-${width}-${theme}.png`]:[]),
      ]:[],pageErrors:errors.length});
    console.log(`PASS ${locale.toUpperCase()} ${width}px ${theme} worker refusal stays visible and the encrypted original remains local without a false offline-ready claim`);
    await context.close();context=undefined;page=undefined;
  }
  assert.deepEqual(reloadReturns.map(item=>item.locale),['en','ar']);
  assert.deepEqual(errors,[]);
  if(process.argv.includes('--record')){
    await writeFile(receipt,JSON.stringify({recordedAt:new Date().toISOString(),cases,reloadReturns,hashes,
      scope:'Actual current Next Attendance route, service worker blocked only in an isolated Playwright context, disposable PostgreSQL 17 and fictional identity; no shared data, hosted account, provider or device effects.',
      limits:['Synthetic browser/database only','Chromium relaunched online with the same test profile. Cold disconnected startup with the worker unavailable remains unverified.','No hosted identity, physical device or Owner acceptance claim','The registered worker success path remains covered by existing separate tests']
    },null,2)+'\n');
  }
}catch(error){
  if(page)console.error('Shell-unavailable check failed',new URL(page.url()).pathname,
    (await page.locator('body').innerText({timeout:1500}).catch(()=>'' )).slice(0,2500));
  if(fixture)console.error('Sanitized fixture calls',fixture.state.events.map(({route,action,status})=>({route,action,status})));
  throw error;
}finally{
  await context?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
