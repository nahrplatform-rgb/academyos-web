// Real React component; synthetic identity and transport only. No product bypass.
import {build} from 'esbuild';
import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {checkProgramFollowup} from './save_followup.mjs';
const root=resolve(import.meta.dirname,'../..'),reactMode=process.env.UI_REACT_MODE==='development'?'development':'production';
const adapter=`import React from 'react';let subject='user_A';const listeners=new Set();window.addEventListener('synthetic-session',e=>{subject=e.detail;listeners.forEach(f=>f());});export function useUser(){const id=React.useSyncExternalStore(f=>{listeners.add(f);return()=>listeners.delete(f)},()=>subject);return{isLoaded:!new URLSearchParams(location.search).has('authPending'),user:id?{id}:null}}export function UserButton(){return <span>Test account</span>}`;
const compiled=await build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import Workspace from '${root}/apps/web/src/components/program-workspace.tsx';import{ToastProvider}from'${root}/apps/web/src/components/ui/toast.tsx';import{ConfirmDialogProvider}from'${root}/apps/web/src/components/ui/confirm-dialog.tsx';const locGet=()=>(location.pathname.startsWith('/ar')||new URLSearchParams(location.search).get("locale")==="ar")?"ar":"en";function App(){const loc=React.useSyncExternalStore(cb=>{window.addEventListener('test-route',cb);window.addEventListener('popstate',cb);return()=>{window.removeEventListener('test-route',cb);window.removeEventListener('popstate',cb);};},locGet);return <ToastProvider locale={loc}><ConfirmDialogProvider locale={loc}><Workspace initialProgram={new URLSearchParams(location.search).get("program")||undefined} locale={loc} academy="00000000-0000-4000-8000-000000000001"/></ConfirmDialogProvider></ToastProvider>;}createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`,resolveDir:root,loader:'tsx'},bundle:true,write:false,jsx:'automatic',format:'iife',plugins:[{name:'synthetic-ui-only',setup(b){b.onResolve({filter:/^@clerk\/nextjs$/},()=>({path:'clerk',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='clerk'?adapter:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]||'en'});export function useRouter(){return{push:url=>{history.pushState({},'',url);window.dispatchEvent(new Event('test-route'))},replace:url=>window.location.replace(url),refresh:()=>{}}}`:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]});export function useRouter(){return {push:href=>location.assign(href)}}`:`import React from 'react';export default function Link({children,prefetch,...props}){return <a {...props}>{children}</a>}`,loader:'tsx',resolveDir:root}));}}],define:{'process.env.NODE_ENV':JSON.stringify(reactMode)}});
const css=await readFile(root+'/apps/web/src/app/globals.css','utf8');
const server=createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript':'text/html');res.end(req.url==='/bundle.js'?compiled.outputFiles[0].text:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div lang="en" dir="ltr"><div id="root"></div></div><script src="/bundle.js"></script></html>`);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const academy='00000000-0000-4000-8000-000000000001',branch='00000000-0000-4000-8000-000000000002';
let failPreviewWindow=false,driftPreview=false;
const swimming={id:'00000000-0000-4000-8000-000000000004',label_en:'Swimming',label_ar:'السباحة',catalog_key:'swimming'};
let records=[],version=3,denied=false,lostCreate=false,dropBefore=false,lostStep=false,holdStep=false,releaseStep=null,readFail=false,failList=true,limitedStep=false,creates=0;
const calls=[],operations=new Map();
const context={academy_id:academy,academy_name:'Synthetic A',branch_id:branch,branch_name:'Main Demo Branch',sport_id:'00000000-0000-4000-8000-000000000003',sport_name:'Football',sport_name_ar:'كرة القدم',timezone:'Africa/Cairo',version};
function generated(def,window=0){const first=Date.parse(def.from+'T00:00:00Z')+window*28*86400000,last=Math.min(Date.parse(def.to+'T00:00:00Z'),first+27*86400000),dates=[];for(let v=first;v<=last;v+=86400000){const r=def.rules.find(r=>r.day===new Date(v).getUTCDay());if(r){const d=new Date(v).toISOString().slice(0,10);dates.push({date:d,start:r.start,end:r.end,utcStart:d+'T15:00:00Z',utcEnd:d+'T16:00:00Z'});}}return dates;}
function counts(def){const windows=Math.ceil((Date.parse(def.to)-Date.parse(def.from)+86400000)/(28*86400000));return{windows,total:Array.from({length:windows},(_,i)=>generated(def,i).length).reduce((a,b)=>a+b,0)};}
await page.route('**/api/programs',async route=>{const b=route.request().postDataJSON();calls.push(b);if(denied){await route.fulfill({status:403,json:{error:'denied'}});return;}let data;
 if(b.action==='list'&&failList){failList=false;await route.fulfill({status:503,json:{error:'unavailable'}});return;}
 if(b.action==='list')data={context:{...context,version},items:records,more:false};
 else if(b.action==='preview'){if(failPreviewWindow&&b.window===2){await route.fulfill({status:503,json:{error:'unavailable'}});return;}if(driftPreview&&b.window===1){driftPreview=false;version++;}if(b.context!==version){await route.fulfill({status:409,json:{error:'conflict'}});return;}data={dates:generated(b.definition,b.window),...counts(b.definition),receipt:{through:Math.max(b.window,b.receipt?.through??-1),digest:'a'.repeat(64),signature:'b'.repeat(64)}};}
 else if(b.action==='create'){if(dropBefore){dropBefore=false;await route.abort('failed');return;}creates++;const p={id:'00000000-0000-4000-8000-'+String(creates+200).padStart(12,'0'),definition:b.definition,timezone:'Africa/Cairo',state:'preparing',completed:0,prepared:0,version:1,context_version:version,failure:null,failure_date:null,...counts(b.definition)};const sport=context.sports?.find(s=>s.id===b.definition.sport_id)??{id:context.sport_id,label_en:context.sport_name,label_ar:context.sport_name_ar};Object.assign(p,{sport_id:sport.id,sport_name:sport.label_en,sport_name_ar:sport.label_ar});records.push(p);operations.set(b.op,p);data=p;if(lostCreate){lostCreate=false;await route.abort('failed');return;}}
 else if(b.action==='read'){if(readFail){readFail=false;await route.fulfill({status:503,json:{error:'unavailable'}});return;}const p=records.find(p=>p.id===b.program);data={program:p,context:{...context,version},dates:p.state==='ready'?generated(p.definition,b.window):[]};}
 else if(b.action==='reconcile')data=operations.has(b.op)?{program:operations.get(b.op)}:{cancelled:true};
 else if(b.action==='step'){if(limitedStep){limitedStep=false;await route.fulfill({status:429,json:{error:'limited'}});return;}if(holdStep)await new Promise(r=>releaseStep=r);const p=records.find(p=>p.id===b.program);if(b.version===p.version){if(b.step==='prepare'){p.prepared+=generated(p.definition,p.completed).length;p.completed++;}if(b.step==='pause')p.state='paused';if(b.step==='resume')p.state='preparing';if(b.step==='finalize')p.state='ready';p.version++;}data=p;if(lostStep){lostStep=false;await route.abort('failed');return;}}
 else if(b.action==='dates'){let list=records.filter(p=>p.state==='ready').flatMap(p=>generated({...p.definition,from:b.from,to:new Date(Date.parse(b.from)+27*86400000).toISOString().slice(0,10)},0).filter(d=>d.date>=p.definition.from&&d.date<=p.definition.to).map(d=>({...d,program_id:p.id,window:Math.floor((Date.parse(d.date)-Date.parse(p.definition.from))/(28*86400000)),name:p.definition.name,timezone:p.timezone})));data={items:list,more:false};}
 else throw new Error('Unexpected action '+b.action);
 await route.fulfill({json:{data:structuredClone(data)}});
});
const button=name=>page.getByRole('button',{name,exact:true});
async function start(name='Program Demo'){await button('New program').click();await page.getByLabel('Fictional program name',{exact:true}).fill(name);await page.getByLabel('First date (inclusive)',{exact:true}).fill('2026-11-01');await page.getByLabel('Last date (inclusive)',{exact:true}).fill('2027-01-31');for(const day of ['Sunday','Tuesday','Thursday']){await page.getByRole('checkbox',{name:day,exact:true}).check();await page.getByLabel(day+' start time',{exact:true}).fill(day==='Tuesday'?'19:00':'17:00');await page.getByLabel(day+' end time',{exact:true}).fill(day==='Tuesday'?'20:00':'18:00');}}
async function preview(){await button('Preview every date').click();await expect(page.getByRole('heading',{name:'Review program summary',exact:true})).toBeVisible();await expect(button('Continue to confirmation')).toBeEnabled();assert.equal(calls.filter(c=>c.action==='preview').slice(-4).map(c=>c.window).join(','),'0,1,2,3');assert.ok(calls.filter(c=>c.action==='preview').slice(-3).every(c=>c.receipt),'Every subsequent window carries its predecessor receipt');await button('Continue to confirmation').click();await page.getByRole('checkbox',{name:'I reviewed the weekly summary, exceptions and branch timezone.',exact:true}).check();}
async function save(){await button('Save draft program').click();}
async function finish(){await expect(page.getByRole('heading',{name:'Saved program',exact:true})).toBeVisible({timeout:15000});await expect(page.locator('.workspace-inspector, .workspace-task-body')).toContainText('40 saved draft dates');await expect(page.locator('.workspace-task .program-dates tbody tr')).toHaveCount(12);}
const evidence=resolve(root,process.env.UI_EVIDENCE_DIR??'docs/07-handoff/evidence/i3a-local-2026-10-26',reactMode);await mkdir(evidence,{recursive:true});
try{
 await page.goto(`http://127.0.0.1:${server.address().port}`);await expect(page.getByRole('alert')).toContainText('Could not load the current view');await expect(button('New program')).toBeDisabled();await expect(page.getByText('No draft programs yet.',{exact:false})).toHaveCount(0);assert.equal(calls.filter(c=>c.action==='list').length,1,'StrictMode initialization coalesces one request');await button('Refresh view').click();await expect(button('New program')).toBeEnabled();assert.equal(calls.filter(c=>c.action==='list').length,2);

 await start();await expect(page.locator('.workspace-inspector, .workspace-task-body')).toContainText('40 proposed dates');await page.screenshot({path:resolve(evidence,'form-en-1440.png'),fullPage:true});await preview();await save();await finish();assert.equal(creates,1);assert.equal(records[0].prepared,40);assert.equal(calls.filter(c=>c.action==='step'&&c.step==='prepare').length,4);await page.screenshot({path:resolve(evidence,'ready-en-1440.png'),fullPage:true});
 await page.getByRole('link',{name:'العربية',exact:true}).click();{const d=page.getByRole('dialog');if(await d.isVisible().catch(()=>false))await d.getByRole('button',{name:'Discard & leave',exact:true}).click();}await expect(page.getByText('40 تواريخ مسودة محفوظة',{exact:true})).toBeVisible();await expect(page.getByText('40 saved draft dates',{exact:true})).toHaveCount(0);await page.getByRole('link',{name:'English',exact:true}).click();await expect(page.getByText('40 saved draft dates',{exact:true})).toBeVisible();
 await button('Back to programs').click();await button('Draft dates').click();await expect(page.getByRole('button',{name:'Program Demo',exact:true})).toHaveCount(12);await page.getByRole('button',{name:'Program Demo',exact:true}).first().click();await finish();await button('Back to programs').click();await button('Programs').click();
 await start('Lost response');await preview();lostCreate=true;await save();await expect(button('Check original operation')).toBeVisible();const unknownUrl=page.url();await page.getByRole('link',{name:'Today',exact:true}).click();assert.equal(page.url(),unknownUrl,'unknown outcome blocks app navigation');await expect(button('Check original operation')).toBeVisible();assert.equal(await button('New program').count(),0);assert.equal(creates,2);await page.reload();await expect(button('Check original operation')).toBeVisible();await button('Check original operation').click();await expect(button('Resume original program')).toBeVisible();await expect(page.getByRole('heading',{name:'Saved program',exact:true})).toHaveCount(0);await button('Resume original program').click();await finish();assert.equal(creates,2);await button('Back to programs').click();
 await start('Paused Demo');await preview();holdStep=true;await save();await expect(button('Pause preparation')).toBeVisible();await button('Pause preparation').click();holdStep=false;if(releaseStep)releaseStep();await expect(button('Resume original program')).toBeVisible({timeout:10000});assert.equal(records.at(-1).state,'paused');await page.screenshot({path:resolve(evidence,'paused-en-1440.png'),fullPage:true});await button('Back to programs').click();await button('Paused Demo').click();await expect(button('Resume original program')).toBeVisible();await button('Resume original program').click();await finish();await button('Back to programs').click();
 await start('Before send');await preview();dropBefore=true;await save();await expect(button('Check original operation')).toBeVisible();const count=creates;await button('Check original operation').click();await expect(page.getByLabel('Fictional program name',{exact:true})).toHaveValue('Before send');assert.equal(creates,count);await expect(page.getByRole('status').filter({hasText:'The original request did not commit'})).toBeVisible();await button('Back to programs').click();
 await start('Step reply lost');await preview();lostStep=true;await save();await expect(button('Check original operation')).toBeVisible();const prepared=records.at(-1).prepared;assert.equal(prepared,12);await button('Check original operation').click();await expect(button('Resume original program')).toBeVisible();await button('Resume original program').click();await finish();assert.equal(records.at(-1).prepared,40);await button('Back to programs').click();
 await start('Ready, read unavailable');await preview();readFail=true;await save();await expect(button('Load saved dates')).toBeVisible({timeout:15000});assert.equal(records.at(-1).state,'ready');assert.equal(await button('Check original operation').count(),0);const committed=creates;await button('Load saved dates').click();await finish();assert.equal(creates,committed);await button('Back to programs').click();
 await start('Budget stop');await preview();limitedStep=true;await save();await expect(button('Resume original program')).toBeVisible({timeout:15000});await expect(page.getByRole('alert')).toContainText('Request limit reached');assert.equal(records.at(-1).completed,0);await button('Resume original program').click();await finish();await button('Back to programs').click();
 await start('Stale context');version++;await button('Preview every date').click();await expect(page.getByRole('alert')).toContainText('changed');await expect(page.getByLabel('Fictional program name',{exact:true})).toHaveValue('Stale context');assert.equal(await button('Save draft program').count(),0);await button('Back to programs').click();
 await start('Arabic demo');await page.getByRole('link',{name:'العربية',exact:true}).click();{const d=page.getByRole('dialog');if(await d.isVisible().catch(()=>false))await d.getByRole('button',{name:'Discard & leave',exact:true}).click();}for(const width of[320,360,926,1440]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'AR form '+width);}await page.setViewportSize({width:360,height:900});await page.screenshot({path:resolve(evidence,'form-ar-360.png'),fullPage:true});await expect(page.getByLabel('اسم البرنامج الخيالي',{exact:true})).toHaveValue('Arabic demo');
 // Current authority revalidation clears the retained private draft on focus.
 denied=true;await page.reload();await expect(page.getByRole('alert').first()).toContainText('غير متاحة');assert.equal(await page.locator('input[value="Arabic demo"]').count(),0);
 denied=false;await page.evaluate(()=>window.dispatchEvent(new CustomEvent('synthetic-session',{detail:'user_B'})));await expect(page.getByRole('button',{name:'برنامج جديد',exact:true})).toBeEnabled();assert.equal(await page.getByRole('textbox').count(),0);
 await page.getByRole('link',{name:'English',exact:true}).click();
 const beforeFailedPreview=creates;await start('Incomplete checks');failPreviewWindow=true;await button('Preview every date').click();await expect(button('Continue to confirmation')).toBeDisabled();await expect(page.getByRole('alert').first()).toBeVisible();assert.equal(creates,beforeFailedPreview);failPreviewWindow=false;await button('Retry all date checks').click();await expect(button('Continue to confirmation')).toBeEnabled();await button('Edit program details').click();driftPreview=true;await button('Preview every date').click();await expect(button('Continue to confirmation')).toBeDisabled();await expect(page.getByRole('alert').first()).toContainText('changed');assert.equal(creates,beforeFailedPreview);
 const writesBeforeDirectOpen=creates;await page.goto(`http://127.0.0.1:${server.address().port}/?program=${records[0].id}#program-return=${records[0].id}`);await expect(page.getByRole('heading',{name:'Saved program',exact:true})).toBeVisible();assert.equal(creates,writesBeforeDirectOpen,'Direct task entry reads the original; it never creates a replacement');
 await expect(page.getByRole('link',{name:'Back to Today',exact:true})).toHaveAttribute('href',`/en/workspace/${academy}/home#program-return=${records[0].id}`);
 // AR: toggle to Arabic and verify Back to Today label and href switch locale.
 await page.goto(`http://127.0.0.1:${server.address().port}/?program=${records[0].id}&locale=ar#program-return=${records[0].id}`);
 await expect(page.getByRole('link',{name:'العودة إلى اليوم',exact:true})).toHaveAttribute('href',`/ar/workspace/${academy}/home#program-return=${records[0].id}`);
 await page.getByRole('link',{name:'English',exact:true}).click();
 // Completed program: Back to Today still links to Today with the program-return marker.
 // Today owns the completed-vs-unfinished focus decision, not Program.
 await page.goto(`http://127.0.0.1:${server.address().port}/?program=${records[0].id}#program-return=${records[0].id}`);
 await expect(page.getByRole('heading',{name:'Saved program',exact:true})).toBeVisible({timeout:15000});
 await expect(page.getByRole('link',{name:'Back to Today',exact:true})).toHaveAttribute('href',`/en/workspace/${academy}/home#program-return=${records[0].id}`);
 // Same visible return, with signals in separate browser tasks. Count actual API starts.
 const resumeBefore=calls.length;
 await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
 await page.waitForTimeout(40);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForTimeout(100);
 const resumeReads=calls.length-resumeBefore;assert.ok(resumeReads<=(process.env.EX02_BASELINE==='1'?2:1),'at most one visible return read, even after its fast response');
 await expect(page.getByRole('heading',{name:'Saved program',exact:true})).toBeVisible();
 await button('Back to programs').click();await start('Retained after visible return');await preview();
 const writesBeforeResume=creates;
 await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
 await expect(page.getByRole('heading',{name:'Retained after visible return',exact:true})).toBeVisible();
 assert.equal(creates,writesBeforeResume,'resume never replaces the draft');
 await checkProgramFollowup({browser,origin:`http://127.0.0.1:${server.address().port}`,out:evidence});
 context.sports=[{id:context.sport_id,label_en:context.sport_name,label_ar:context.sport_name_ar,catalog_key:'football'},swimming];
 for(const locale of ['en','ar']){
  const ar=locale==='ar', origin=`http://127.0.0.1:${server.address().port}`;
  const label=(en,arabic)=>ar?arabic:en;
  await page.goto(`${origin}/?locale=${locale}`);
  await button(label('New program','برنامج جديد')).click();
  const picker=page.getByLabel(label('Sport','الرياضة'),{exact:true});
  await expect(picker.locator('option:not([disabled])')).toHaveText(ar?['كرة القدم','السباحة']:['Football','Swimming']);
  await picker.selectOption(swimming.id);
  await page.locator('#program-name').fill('Multisport '+locale);
  await page.locator('#program-from').fill('2026-11-01');
  await page.locator('#program-to').fill('2026-11-01');
  await page.getByRole('checkbox',{name:label('Sunday','الأحد'),exact:true}).check();
  await page.locator('#program-start-0').fill('17:00');
  await page.locator('#program-end-0').fill('18:00');
  await button(label('Preview every date','معاينة جميع التواريخ')).click();
  await button(label('Continue to confirmation','المتابعة إلى التأكيد')).click();
  await page.getByRole('checkbox',{name:label('I reviewed the weekly summary, exceptions and branch timezone.','راجعت الملخص الأسبوعي والاستثناءات والمنطقة الزمنية للفرع.'),exact:true}).check();
  await button(label('Save draft program','حفظ مسودة البرنامج')).click();
  const saved=page.getByRole('heading',{name:label('Saved program','البرنامج المحفوظ'),exact:true});
  await expect(saved).toBeVisible({timeout:15000});
  const program=records.at(-1);
  assert.equal(program.sport_id,swimming.id);
  assert.equal(calls.filter(c=>c.action==='preview').at(-1).definition.sport_id,swimming.id);
  await page.goto(`${origin}/?locale=${locale}&program=${program.id}`);
  await expect(saved).toBeVisible();
  await expect(page.getByText(label('Swimming','السباحة'),{exact:true}).first()).toBeVisible();
 }
 const previouslySaved=[records.find(p=>p.state==='ready'&&p.sport_id===context.sport_id),records.find(p=>p.sport_id===swimming.id)];
 assert.ok(previouslySaved.every(Boolean),'fixture saved programs in both sports');
 context.sports=[{id:context.sport_id,label_en:'Swimming',label_ar:'سباحه',catalog_key:null},swimming];
 for(const locale of ['en','ar']){
  await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${locale}`);
  const ar=locale==='ar';
  await button(ar?'برنامج جديد':'New program').click();
  const picker=page.getByLabel(ar?'الرياضة':'Sport',{exact:true});
  await expect(picker.locator('option:not([disabled])')).toHaveText(ar
   ?['سباحه (رياضة الأكاديمية الأصلية)','السباحة (دليل الرياضات)']
   :['Swimming (Original academy sport)','Swimming (Sport catalog)']);
  await expect(picker).toHaveValue(context.sport_id);
  await picker.selectOption({label:ar?'السباحة (دليل الرياضات)':'Swimming (Sport catalog)'});
  await expect(picker).toHaveValue(swimming.id);
  const writesBeforeReopen=creates;
  for(const [index,program] of previouslySaved.entries()){
   await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${locale}&program=${program.id}`);
   await expect(page.getByRole('heading',{name:ar?'البرنامج المحفوظ':'Saved program',exact:true})).toBeVisible();
   const storedLabel=index===0?(ar?program.sport_name_ar:program.sport_name):(ar?'السباحة':'Swimming');
   await expect(page.getByText(storedLabel,{exact:true}).first()).toBeVisible();
   assert.equal(calls.filter(c=>c.action==='read').at(-1).program,program.id);
   assert.equal(program.sport_id,index===0?context.sport_id:swimming.id);
  }
  assert.equal(creates,writesBeforeReopen);
 }
 assert.deepEqual(errors,[]);await writeFile(resolve(evidence,'ui-receipt.json'),JSON.stringify({status:'passed',scope:'Actual product React component; synthetic identity/HTTP state adapters. Not SQL/hosted proof.',reactMode,resumeReads,creates,apiCalls:calls.length,cases:['StrictMode one initial read','failed directory is not empty and offers retry','full period and weekday times','4 automatic authoritative preview windows with carried receipts','intermediate preview failure blocks create','changed context during preview blocks create','4 preparation chunks and separate finalization','confirmation follows current language after save','confirmed ready with failed read never becomes unknown','429 stops before another chunk','ready date read','ready-only bounded date directory','lost create reply recovers incomplete original','pause/reopen/resume','pre-send fence and retained draft','lost chunk reply no duplicate dates','stale context invalidates preview','EN/AR320/360/926/1440','focus authority denial wipes draft','identity remount clears fields','Back to Today EN/AR href on unfinished program','Back to Today on completed program preserves program-return marker'],errors},null,2)+'\n');console.log('PASS: product program UI '+reactMode);
}catch(error){await writeFile(resolve(evidence,'ui-receipt.json'),JSON.stringify({status:'failed',reactMode,error:String(error)},null,2)+'\n');throw error;}finally{await browser.close();await new Promise(r=>server.close(r));}
