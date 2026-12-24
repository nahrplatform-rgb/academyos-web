// Case 548: exercise the real prepared-register route and signed disposable
// PostgreSQL transport when the selected session is withdrawn after local save.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';

const root=resolve(import.meta.dirname,'../..');
const evidence=join(root,'docs/07-handoff/evidence/apex-register-withdrawal-2026-12-19');
const receipt=join(evidence,'case-548.json');
const sources=[
  'scripts/apex/test_register_withdrawal_recovery.mjs',
  'scripts/working-day/owner_fixture.mjs',
  'scripts/working-day/owner_db.py',
  'scripts/offline-register/dispatch_bridge.py',
  'apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx',
  'apps/web/src/app/api/register-dispatch/route.ts',
  'apps/web/src/components/prepared-register-panel.tsx',
  'apps/web/src/lib/owner-register-pilot.ts',
  'apps/web/src/lib/register-original-dispatch.ts',
  'apps/web/src/lib/register-device-slots.ts',
  'apps/web/src/lib/local-register-repository.ts',
  'supabase/migrations/20261104013632_owner_register_bound_transport.sql',
];
const hashes=Object.fromEntries(await Promise.all(sources.map(async path=>[
  path,createHash('sha256').update(await readFile(join(root,path))).digest('hex'),
])));

if(process.argv.includes('--check')){
  const saved=JSON.parse(await readFile(receipt,'utf8'));
  assert.deepEqual(saved.hashes,hashes);
  assert.equal(saved.cases.length,2);
  assert.deepEqual(saved.cases.map(item=>item.locale),['en','ar']);
  console.log('PASS prepared-register withdrawal receipt matches current sources');
  process.exit(0);
}

const temp=await mkdtemp(join(tmpdir(),'academyos-apex-withdrawal-'));
let fixture,context,page;
const errors=[];
const cases=[];
const labels={
  en:{
    setup:'Use a personal-device register',personal:'This is my personal device',
    prepare:'Prepare register on this device',ready:'Ready for offline reopening',
    present:'Present',review:'Review register',save:'Save selected marks',
    prepareLabel:'Prepare register on this device',
    local:'Saved on this device · Awaiting sync',withdrawn:'This session was withdrawn. Pending work can be recovered separately.',
    recover:'Recover saved work',needsReview:'Needs review · Original work retained',
    pendingTitle:'Pending local original',online:'Use the online register',
  },
  ar:{
    setup:'استخدم سجل الجهاز الشخصي',personal:'هذا جهازي الشخصي',
    prepare:'حضّر السجل على هذا الجهاز',ready:'جاهز لإعادة الفتح دون اتصال',
    present:'حاضر',review:'راجع الحضور',save:'حفظ التسجيلات المختارة',
    prepareLabel:'حضّر السجل على هذا الجهاز',
    local:'محفوظ على هذا الجهاز · بانتظار المزامنة',withdrawn:'سُحب هذا التدريب. يمكن استعادة العمل المعلّق بشكل منفصل.',
    recover:'استعد العمل المحفوظ',needsReview:'تحتاج مراجعة · العمل الأصلي محفوظ',
    pendingTitle:'عمل أصلي معلّق على الجهاز',online:'استخدم السجل عبر الإنترنت',
  },
};
const pass=(message)=>console.log('PASS '+message);
try{
  fixture=await ownerFixture(root,join(temp,'app'),{pilot:true});
  for(const [locale,width] of [['en',1440],['ar',390]]){
    const text=labels[locale];
    const scope=await fixture.db({action:'future_fixture'});
    const dispatchStart=fixture.state.dispatchBodies.length;
    const eventStart=fixture.state.events.length;
    context=await chromium.launchPersistentContext(join(temp,`profile-${locale}`),{
      viewport:{width,height:1000},
    });
    page=context.pages()[0]??await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror',error=>errors.push(`${locale}:${error.message}`));
    await page.clock.install({time:Date.now()});
    await page.goto(`${fixture.origin}/${locale}/workspace/${scope.academy}/attendance/${scope.event}`);
    await page.locator('.register-action-menu > summary').click();
    await page.getByRole('button',{name:text.setup,exact:true}).click();
    await page.getByLabel(text.personal,{exact:true}).check();
    await page.getByRole('button',{name:text.prepare,exact:true}).click();
    await expect(page.getByText(text.ready,{exact:true})).toBeVisible({timeout:30000});
    pass(`${locale.toUpperCase()} current Owner register prepares in its localized route`);

    fixture.disconnect();
    await context.setOffline(true);
    await page.clock.fastForward(120000);
    const present=page.locator('.register-options').first().getByRole('button',{name:text.present,exact:true});
    await present.click();
    await expect(present).toHaveAttribute('aria-pressed','true');
    await page.getByRole('button',{name:text.review,exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:text.save,exact:true}).click();
    await expect(page.getByText(text.local,{exact:true})).toBeVisible();
    assert.equal(fixture.state.dispatchBodies.length,dispatchStart,'offline device save must not send the original');

    const before=await page.evaluate(async()=>{
      const request=indexedDB.open('academyos-owner-register-v1');
      const database=await new Promise((resolve,reject)=>{
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
      });
      try{
        const read=database.transaction('originals').objectStore('originals').getAll();
        return await new Promise((resolve,reject)=>{
          read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);
        });
      }finally{database.close();}
    });
    assert.equal(before.length,1,'one encrypted original should be stored');
    const originalBefore=before[0];
    assert.equal(originalBefore.event,scope.event);
    assert.ok(originalBefore.protected,'original payload must remain encrypted in IndexedDB');

    await fixture.db({action:'withdraw',...scope});
    fixture.reconnect();
    await context.setOffline(false);
    await expect(page.getByText(text.withdrawn,{exact:true})).toBeVisible();
    await expect(page.locator('.register-roster')).toHaveCount(0);
    await expect(page.getByRole('button',{name:text.online,exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:text.prepareLabel,exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:text.recover,exact:true})).toBeVisible();
    await expect.poll(()=>fixture.state.dispatchBodies.length).toBe(dispatchStart+1);

    const body=fixture.state.dispatchBodies.at(-1);
    const packet=JSON.parse(body);
    assert.equal(packet.event,scope.event);
    assert.equal(packet.marks.length,1);
    const request=fixture.state.events.slice(eventStart).filter(item=>item.route==='register-dispatch');
    assert.equal(request.length,1,'withdrawal must not trigger a second send');
    assert.equal(request[0].status,410,'the real route must translate the canonical withdrawal to 410');

    if(process.argv.includes('--record')){
      await mkdir(evidence,{recursive:true});
      await page.screenshot({path:join(evidence,`withdrawal-refused-${locale}-${width}.png`),fullPage:true});
    }

    // The visible recovery action must be inspected against the actual route.
    const recoveryStart=fixture.state.events.length;
    await page.getByRole('button',{name:text.recover,exact:true}).click();
    await expect(page.getByText(text.pendingTitle,{exact:true})).toBeVisible();
    await expect(page.getByText(text.needsReview,{exact:true})).toBeVisible();
    await expect(page.locator('.register-roster')).toHaveCount(0);
    await expect(page.getByRole('button',{name:text.online,exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:text.prepareLabel,exact:true})).toHaveCount(0);
    const recoveryCalls=fixture.state.events.slice(recoveryStart);
    const recoveryKey=recoveryCalls.filter(item=>item.route==='register-key'&&item.action==='recover');
    assert.equal(recoveryKey.length,1,
      'same-account recovery must reopen the protected original');
    assert.equal(recoveryKey[0].status,200);
    assert.equal(recoveryCalls.filter(item=>item.route==='register-download').length,0,
      'a withdrawn session must not reload its roster during pending-original recovery');
    assert.equal(fixture.state.dispatchBodies.length,dispatchStart+1,
      'the recovery check must not resend the original attendance operation');
    const unchangedCounts=await fixture.db({action:'counts',...scope,op:packet.op});
    assert.deepEqual(unchangedCounts,{marks:0,history:0,operations:0,audit:0});

    const after=await page.evaluate(async op=>{
      const request=indexedDB.open('academyos-owner-register-v1');
      const database=await new Promise((resolve,reject)=>{
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
      });
      try{
        const read=database.transaction('originals').objectStore('originals').getAll();
        const rows=await new Promise((resolve,reject)=>{
          read.onsuccess=()=>resolve(read.result);read.onerror=()=>reject(read.error);
        });
        return rows.find(row=>row.op===op);
      }finally{database.close();}
    },packet.op);
    assert.ok(after,'the original must remain available for recovery');
    assert.equal(after.event,originalBefore.event);
    assert.deepEqual(after.active,originalBefore.active);
    assert.ok(after.protected,'the retained original remains encrypted');
    assert.ok(after.revision>originalBefore.revision,'the denial is recorded in the protected original');
    assert.ok(!JSON.stringify(after).includes(packet.marks[0].player),'the raw local record must not expose player data');
    assert.ok(!JSON.stringify(after).includes(packet.marks[0].status),'the raw local record must not expose marks');
    assert.equal(errors.length,0,`page errors: ${errors.join(', ')}`);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${locale} page must fit ${width}px`);

    if(process.argv.includes('--record')){
      await mkdir(evidence,{recursive:true});
      await page.screenshot({path:join(evidence,`withdrawal-recovered-${locale}-${width}.png`),fullPage:true});
    }
    cases.push({locale,width,localizedWithdrawal:true,rosterMasked:true,
      onlineFallbackHidden:true,dispatches:request.length,responseStatus:request[0].status,
      canonicalAttendanceWrites:unchangedCounts,encryptedOriginalRetained:true,
      screenshots:process.argv.includes('--record')?[
        `withdrawal-refused-${locale}-${width}.png`,
        `withdrawal-recovered-${locale}-${width}.png`,
      ]:[],
      sameAccountRecovery:{keyReleaseStatus:recoveryKey[0].status,pendingState:'needs_review',
        rosterRequests:recoveryCalls.filter(item=>item.route==='register-download').length,
        originalResends:fixture.state.dispatchBodies.length-dispatchStart-1},
      consoleErrors:errors.length});
    pass(`${locale.toUpperCase()} withdrawal masks the roster, retains the encrypted original, prevents fallback and records no attendance write`);
    pass(`${locale.toUpperCase()} same-account recovery exposes the retained original as needs-review without restoring a roster or resending it`);
    await context.close();context=undefined;page=undefined;
  }
  assert.deepEqual(errors,[]);
  if(process.argv.includes('--record')){
    await writeFile(receipt,JSON.stringify({
      recordedAt:new Date().toISOString(),cases,hashes,
      scope:'Actual current Next Attendance route and register-dispatch handler, disposable PostgreSQL 17 and fictional account; withdrawal is a test-only deletion of the synthetic publication head; no shared data, hosted account, provider or device effects.',
      limits:['Synthetic transport and disposable database only','Same-device same-account recovery was checked; no path to apply the original to a different event is inferred','No hosted identity, physical-device or Owner-acceptance claim'],
    },null,2)+'\n');
  }
}catch(error){
  if(page)console.error('Withdrawal recovery failed',new URL(page.url()).pathname,
    (await page.locator('body').innerText({timeout:1500}).catch(()=>'' )).slice(0,2500));
  if(fixture)console.error('Sanitized fixture calls',fixture.state.events.map(({route,action,status})=>({route,action,status})));
  throw error;
}finally{
  await context?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
