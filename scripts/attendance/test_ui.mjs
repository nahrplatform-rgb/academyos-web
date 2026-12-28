import {checkAttendanceFollowup} from './save_followup.mjs';
// Actual product React with test-only identity/HTTP adapters. No product bypass.
import{build}from'esbuild';import{chromium,expect}from'@playwright/test';import{createServer}from'node:http';import{readFile,mkdir,writeFile}from'node:fs/promises';import{resolve}from'node:path';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'../..'),reactMode=process.env.UI_REACT_MODE==='development'?'development':'production';const adapter=`import React from'react';let subject='user_A';const listeners=new Set();window.addEventListener('synthetic-session',e=>{subject=e.detail;listeners.forEach(f=>f());});export function useUser(){const id=React.useSyncExternalStore(f=>{listeners.add(f);return()=>listeners.delete(f)},()=>subject);return{isLoaded:true,user:id?{id}:null}}export function UserButton(){return <span>Test account</span>}`;
const reference=process.env.ATTENDANCE_FOLLOWUP_REFERENCE;if(reference&&process.env.ATTENDANCE_FOLLOWUP_BASELINE!=='1')throw Error('Reference requires explicit baseline mode');
const compiled=await build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import Workspace from'${root}/apps/web/src/components/attendance-workspace.tsx';import{ToastProvider}from'${root}/apps/web/src/components/ui/toast.tsx';import{ConfirmDialogProvider}from'${root}/apps/web/src/components/ui/confirm-dialog.tsx';const locGet=()=>(location.pathname.startsWith('/ar')||new URLSearchParams(location.search).get("locale")==="ar")?"ar":"en";function App(){const loc=React.useSyncExternalStore(cb=>{window.addEventListener('test-route',cb);window.addEventListener('popstate',cb);return()=>{window.removeEventListener('test-route',cb);window.removeEventListener('popstate',cb);};},locGet);return <ToastProvider locale={loc}><ConfirmDialogProvider locale={loc}><Workspace event="00000000-0000-4000-8000-000000000002" locale={loc} academy="00000000-0000-4000-8000-000000000001"/></ConfirmDialogProvider></ToastProvider>;}createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`,resolveDir:root,loader:'tsx'},bundle:true,write:false,jsx:'automatic',format:'iife',define:{'process.env.NODE_ENV':JSON.stringify(reactMode)},plugins:[{name:'synthetic-ui-only',setup(b){if(reference)b.onLoad({filter:/attendance-workspace\.tsx$/},async()=>({contents:await readFile(resolve(reference),'utf8'),loader:'tsx',resolveDir:resolve(root,'apps/web/src/components')}));b.onResolve({filter:/^@clerk\/nextjs$/},()=>({path:'clerk',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='clerk'?adapter:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]||'en'});export function useRouter(){return{push:url=>{history.pushState({},'',url);window.dispatchEvent(new Event('test-route'))},replace:url=>window.location.replace(url),refresh:()=>{}}}`:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]});export function useRouter(){return {push:url=>{history.pushState({},'',url);window.dispatchEvent(new Event('test-route'))}}}`:`import React from'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}`,loader:'tsx',resolveDir:root}));}}]});
const css=await readFile(root+'/apps/web/src/app/globals.css','utf8'),server=createServer((req,res)=>{res.setHeader('content-type',req.url==='/bundle.js'?'text/javascript':'text/html');res.end(req.url==='/bundle.js'?compiled.outputFiles[0].text:`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script src="/bundle.js"></script></html>`);});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const out=resolve(root,process.env.UI_EVIDENCE_DIR??'docs/07-handoff/evidence/attendance-refresh-local-2026-10-29');await mkdir(out,{recursive:true});
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const initial=()=>({event:id(2),program:id(3),day:'2026-11-01',scheduled_day:'2026-11-01',starts_at:'2026-11-01T17:00:00Z',ends_at:'2026-11-01T18:00:00Z',closes_at:'2026-11-02T18:00:00Z',server_now:'2026-11-01T17:15:00Z',projection:{name:'Synthetic Program',branch:'Main Demo Branch',timezone:'Africa/Cairo'},owner:false,open:true,count:3,saved:0,players:[{id:id(4),name:'Alex Demo',status:null,version:0},{id:id(5),name:'Sam Demo',status:null,version:0},{id:id(6),name:'Taylor Demo',status:null,version:0}],more:false,protected:false});
let fullFixture=false,data=initial(),domain='',badReply=false,lost=false,drop=false,readFail=false,denied=false,saves=0,history=[],historyPaged=false,historyGate=null,historyStarted=null,historyUnavailable=false,rosterGate=null,rosterStarted=null,authMissing=false;const ops=new Map();
await page.route('**/api/attendance',async route=>{const body=route.request().postDataJSON();calls.push(body);if(authMissing)return route.fulfill({status:401,contentType:'application/json',body:'{"error":"denied"}'});const respond=data=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data})});if(denied)return route.fulfill({status:403,contentType:'application/json',body:'{"error":"denied"}'});
if(body.action==='roster'){rosterStarted?.();if(rosterGate)await rosterGate;if(denied)return route.fulfill({status:403,contentType:'application/json',body:'{"error":"denied"}'});if(readFail)return route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'});return respond(fullFixture?data:{...data,players:body.after?data.players.slice(2):data.players.slice(0,2),more:!body.after});}
if(body.action==='history'){historyStarted?.();if(historyGate)await historyGate;if(denied)return route.fulfill({status:403,contentType:'application/json',body:'{"error":"denied"}'});if(historyUnavailable)return route.fulfill({status:503,contentType:'application/json',body:'{"error":"unavailable"}'});const entries=history.filter(x=>x.player===body.player&&(!body.before||x.version<body.before)).toReversed();return respond({items:historyPaged?entries.slice(0,1):entries,more:historyPaged&&entries.length>1});}if(body.action==='reconcile'){if(!ops.has(body.op))ops.set(body.op,{cancelled:true});return respond(ops.get(body.op));}if(domain)return respond({error:domain});if(drop){drop=false;return route.abort();}
const marks=body.action==='register'?body.marks:[body];for(const mark of marks){const who=mark.player,old=data.players.find(x=>x.id===who);data.players=data.players.map(x=>x.id===who?{...old,status:mark.status,version:old.version+1}:x);history.push({player:who,version:old.version+1,before_status:old.status,status:mark.status,actor_role:data.owner?'owner':'trainer',reason:body.reason,received_at:'2026-11-01T17:15:00Z',captured_at:body.captured_at});}
data.saved=data.players.filter(x=>x.version).length;data.protected=true;saves++;const receipt=body.action==='register'?{kind:'register',event:body.event,op:body.op,count:marks.length}:{event:body.event,player:body.player,status:body.status,version:data.players.find(x=>x.id===body.player).version};ops.set(body.op,receipt);if(badReply){badReply=false;return respond({});}if(lost){lost=false;return route.abort();}return respond(receipt);});
const b=name=>page.getByRole('button',{name,exact:true}),ins=()=>page.locator('.workspace-inspector, .workspace-detail-dialog');
const row=name=>page.locator('.register-roster li').filter({has:page.getByRole('button',{name,exact:true})});
async function choose(){await row('Alex Demo').getByRole('button',{name:'Present',exact:true}).click();await row('Sam Demo').getByRole('button',{name:'Absent',exact:true}).click();}
async function chooseLocalized(lang){
 const phone=page.locator('.workspace-detail-dialog[open]');
 if(await phone.count()){await page.keyboard.press('Escape');await expect(phone).toHaveCount(0);}
 const reviewButton=b(lang==='ar'?'مراجعة الحضور':'Review register');
 if(await reviewButton.isEnabled())return;
 await row('Sam Demo').getByRole('button',{name:lang==='ar'?'حاضر':'Present',exact:true}).click();
 await row('Jordan Demo').getByRole('button',{name:lang==='ar'?'غائب':'Absent',exact:true}).click();
}
async function review(expected=['Alex Demo','Sam Demo']){await b('Review register').click();for(const name of expected)await expect(page.getByRole('dialog')).toContainText(name);await expect(page.getByRole('dialog').locator('li')).toHaveCount(expected.length);}
async function reset(){data=initial();domain='';history=[];readFail=false;denied=false;await page.reload();await expect(b('Alex Demo')).toBeVisible();}
try{
await page.goto(`http://127.0.0.1:${server.address().port}`);await expect(b('Alex Demo')).toBeVisible();assert.equal(calls.filter(c=>c.action==='roster').length,1);await choose();await b('Load next players — keep choices').click();await expect(b('Taylor Demo')).toBeVisible();await page.getByLabel('Find a loaded player').fill('Taylor');await expect(page.locator('.register-savebar')).toContainText('Selected: 2 changes');await page.getByLabel('Find a loaded player').fill('');await review();await b('Keep editing').click();await expect(b('Review register')).toBeFocused();
const beforeLeaveUrl=page.url(),beforeLeaveSaves=saves;
await page.getByRole('link',{name:'العربية',exact:true}).click();
await expect(page.getByRole('dialog').getByText('Discard unsaved attendance choices?',{exact:true})).toBeVisible();
await page.getByRole('button',{name:'Stay',exact:true}).click();
assert.equal(page.url(),beforeLeaveUrl);assert.equal(saves,beforeLeaveSaves);
await expect(page.locator('.register-savebar')).toContainText('Selected: 2 changes');
for(const lang of ['en','ar']){if(lang==='ar'){await page.getByRole('link',{name:'العربية',exact:true}).click();const confirmSwitch=page.getByRole('dialog').getByRole('button').last();await expect(confirmSwitch).toBeVisible();await confirmSwitch.click();await expect.poll(()=>new URL(page.url()).pathname.startsWith('/ar/workspace/')).toBe(true);await expect(page.locator('.register-savebar button')).toBeDisabled();assert.equal(saves,beforeLeaveSaves);}for(const width of [360,1440]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:resolve(out,`register-${lang}-${width}.png`),fullPage:true});}}await page.getByRole('link',{name:'English',exact:true}).click();const confirmEn=page.getByRole('dialog').getByRole('button').last();if(await confirmEn.isVisible().catch(()=>false))await confirmEn.click();await expect.poll(()=>new URL(page.url()).pathname.startsWith('/en/workspace/')).toBe(true);await expect(page.locator('.register-savebar button')).toBeDisabled();await choose();await review();lost=true;await b('Save selected marks').click();await expect(b('Check original save')).toBeVisible();await expect(page.locator('.register-roster')).toHaveCount(0);await page.reload();await b('Check original save').click();assert.equal(saves,1);await b('Alex Demo').click();await expect(ins().getByRole('link',{name:'Request correction',exact:true})).toHaveAttribute('href',/attendance\/corrections\?event=.*player=/);assert.equal(await b('Correct saved mark').count(),0);await b('View history').click();await expect(ins().locator('ol li')).toHaveCount(1);
data.owner=true;await page.reload();await b('Alex Demo').click();await expect(b('Correct saved mark')).toBeVisible();await b('Correct saved mark').click();await expect(b('Review attendance')).toBeDisabled();await page.getByLabel('Reason for correction',{exact:true}).fill('Synthetic correction');
await b('Sam Demo').click();
await expect(page.getByRole('dialog').getByText('Discard unsaved choice?',{exact:true})).toBeVisible();
await b('Keep editing').click();
await expect(page.getByLabel('Reason for correction',{exact:true})).toHaveValue('Synthetic correction');
await b('Sam Demo').click();await b('Discard').click();
await expect(ins().getByRole('heading',{name:'Sam Demo',exact:true})).toBeVisible();
await b('Alex Demo').click();await b('Correct saved mark').click();
await page.getByLabel('Reason for correction',{exact:true}).fill('Synthetic back draft');
await b('Back').click();await b('Keep editing').click();
await expect(page.getByLabel('Reason for correction',{exact:true})).toHaveValue('Synthetic back draft');
await b('Back').click();await b('Discard').click();
await expect(b('Alex Demo')).toBeFocused();
await b('Alex Demo').click();await b('Correct saved mark').click();
await page.getByLabel('Reason for correction',{exact:true}).fill('Synthetic correction');await b('Review attendance').click();await ins().getByRole('checkbox').check();await b('Confirm attendance').click();await b('View history').click();await expect(ins().locator('ol li')).toHaveCount(2);await expect(ins()).toContainText('Synthetic correction');
await reset();await choose();await review();
const savesBefore401=saves;authMissing=true;await b('Save selected marks').click();await expect(b('Check original save')).toBeVisible();
const rejectedOriginal=calls.findLast(c=>c.action==='register').op;assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),'attendance:user_A:'+id(1)+':'+id(2)),rejectedOriginal);assert.equal(saves,savesBefore401);
authMissing=false;await b('Check original save').click();await expect(page.locator('.register-savebar')).toContainText('Selected: 2 changes');assert.equal(saves,savesBefore401);await review();domain='stale';await b('Save selected marks').click();await expect(page.getByRole('alert')).toContainText('newer mark');await expect(page.locator('.register-savebar')).toContainText('Selected: 2 changes');domain='';await review();drop=true;await b('Save selected marks').click();await b('Check original save').click();await expect(b('Check original save')).toHaveCount(0);assert.equal(saves,2);await review();readFail=true;await b('Save selected marks').click();await expect(page.getByRole('alert').filter({hasText:'Save confirmed'})).toBeVisible();
await expect(page.getByRole('alert').filter({hasText:'Could not load the requested view. Try again.'})).toBeVisible();
await expect(page.getByRole('alert').filter({hasText:'No success is assumed'})).toHaveCount(0);
const confirmedReads=calls.length;await page.getByRole('link',{name:'العربية',exact:true}).click();
await expect(page.getByRole('alert').filter({hasText:'تعذّر تحميل العرض المطلوب. أعد المحاولة.'})).toBeVisible();
assert.equal(calls.length,confirmedReads,'language changes preserve confirmed-save/read-failure without another request');
await page.getByRole('link',{name:'English',exact:true}).click();await expect(page.locator('.register-roster')).toHaveCount(0);assert.equal(await b('Save selected marks').count(),0);readFail=false;await b('Load roster').click();assert.equal(saves,3);
await reset();await choose();await review();badReply=true;await b('Save selected marks').click();await expect(b('Check original save')).toBeVisible();await b('Check original save').click();assert.equal(saves,4);await expect(b('Alex Demo')).toBeVisible();
// A second register intent must not inherit the earlier successful-save notice.
await reset();await choose();await review();await b('Save selected marks').click();
await expect(page.getByText('Attendance recorded: date, roster and publication are protected from changes.',{exact:true})).toBeVisible();
await b('Load next players — keep choices').click();await row('Taylor Demo').getByRole('button',{name:'Present',exact:true}).click();
await review(['Taylor Demo']);lost=true;await b('Save selected marks').click();await expect(b('Check original save')).toBeVisible();
await expect(page.getByRole('status').filter({hasText:'Saved. Current result shown below.'})).toHaveCount(0);
await expect(page.getByRole('alert')).toContainText('The save is not confirmed');
await b('Check original save').click();await expect(b('Alex Demo')).toBeVisible();
for(const lang of ['en','ar']){if(lang==='ar')await page.getByRole('link',{name:'العربية',exact:true}).click();for(const width of [320,360,926,1440]){await page.setViewportSize({width,height:1000});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);if(width===360)assert.equal(await page.locator('.register-options button').evaluateAll(buttons=>buttons.every(button=>{const range=document.createRange();range.selectNodeContents(button);return range.getClientRects().length===1&&button.scrollWidth<=button.clientWidth+1;})),true,`${lang} register controls stay single-line and inside their buttons at 360px`);await b('Alex Demo').click();await expect(ins()).toContainText('Alex Demo');await expect(ins().locator('.register-time-range bdi')).toHaveCount(2);assert.equal(await ins().locator('.register-time-range bdi').evaluateAll(nodes=>nodes.every(n=>{const r=document.createRange();r.selectNodeContents(n);const ys=Array.from(r.getClientRects(),v=>v.y);return ys.length>0&&Math.max(...ys)-Math.min(...ys)<=2;})),true,'localized session times stay together');if([360,1440].includes(width))await page.screenshot({path:resolve(out,`attendance-${lang}-${width}.png`),fullPage:true});if(width<=1279){await page.keyboard.press('Escape');await expect(page.locator('.workspace-detail-dialog')).not.toBeVisible();}else await b(lang==='ar'?'رجوع':'Back').click();}}
await page.getByRole('link',{name:'English',exact:true}).click();await reset();data.open=false;await page.reload();await expect(page.locator('.workspace-center').getByRole('status').first()).toContainText('Attendance recording is unavailable now');await expect(row('Alex Demo').getByRole('button',{name:'Present',exact:true})).toBeDisabled();denied=true;await page.reload();await expect(page.getByRole('alert').first()).toContainText('Access unavailable');assert.equal(await page.getByText('Alex Demo',{exact:true}).count(),0);denied=false;data=initial();await page.evaluate(()=>window.dispatchEvent(new CustomEvent('synthetic-session',{detail:'user_B'})));await expect(b('Alex Demo')).toBeVisible();assert.deepEqual(errors,[]);
fullFixture=true;const names=['Alex Demo','Sam Demo','Jordan Demo','Casey Demo','Taylor Demo','Robin Demo','Jamie Demo','Riley Demo','Morgan Demo','Drew Demo','Avery Demo','Quinn Demo','Blair Demo','Cameron Demo','Reese Demo','Mohammed Abdulrahman Al-Hamadi Demo','Mohammed Abdulrahman Al-Hamdi Demo','لاعب خيالي طويل متعدد الأجزاء Demo'];data={...initial(),count:18,saved:2,players:names.map((name,i)=>({id:id(i+10),name,status:i===0?'present':i===3?'absent':null,version:i===0||i===3?1:0})),more:false};await page.reload();await expect(page.locator('.register-roster li')).toHaveCount(18);await row('Sam Demo').getByRole('button',{name:'Present',exact:true}).click();await row('Jordan Demo').getByRole('button',{name:'Absent',exact:true}).click();
const visual=[];for(const lang of ['en','ar']){if(lang==='ar'){await page.getByRole('link',{name:'العربية',exact:true}).click();const confirmSwitch=page.getByRole('dialog').getByRole('button').last();if(await confirmSwitch.isVisible().catch(()=>false))await confirmSwitch.click();await chooseLocalized('ar');}for(const width of [390,1440]){await page.setViewportSize({width,height:1000});await expect(page.locator('.register-roster li')).toHaveCount(18);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);visual.push(await page.evaluate(()=>({width:innerWidth,lang:document.querySelector('.app-scene').lang,heading:getComputedStyle(document.querySelector('h1')).fontSize,canvas:getComputedStyle(document.querySelector('.attendance-theme')).getPropertyValue('--canvas').trim(),sidebar:getComputedStyle(document.querySelector('.workspace-sidebar')).width,phoneNav:getComputedStyle(document.querySelector('.workspace-bottom-nav')).display})));await page.screenshot({path:resolve(out,`parity-${lang}-${width}.png`),fullPage:true});if(width===390){await page.getByRole('button',{name:lang==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo',exact:true}).click();await expect(page.locator('.workspace-detail-dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('.workspace-detail-dialog')).not.toBeVisible();await expect(page.getByRole('button',{name:lang==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo',exact:true})).toBeFocused();}}}
assert.ok(visual.every(v=>v.canvas==='#fff'&&v.heading===(v.width===390?'25px':'28px')));assert.ok(visual.filter(v=>v.width===1440).every(v=>v.sidebar==='220px'));assert.ok(visual.filter(v=>v.width===390).every(v=>v.phoneNav==='flex'));await writeFile(resolve(out,'visual-parity.json'),JSON.stringify({scope:'Actual React, synthetic18-player fixture; same role/viewport/selection as approved preview; token/geometry assertions, not pixel or hosted proof',visual},null,2)+'\n');

// Save all 18 assignments from the actual Trainer component, lose the reply,
// and reconcile the same original before checking the Owner correction trail.
data={...initial(),count:18,saved:0,players:names.map((name,i)=>({id:id(i+10),name,status:null,version:0})),more:false};await page.reload();await expect(page.locator('.register-roster li')).toHaveCount(18);
const markForIndex=i=>i%2?'absent':'present',labelForMark=mark=>({en:mark==='present'?'Present':'Absent',ar:mark==='present'?'حاضر':'غائب'});
for(let i=0;i<names.length;i++){
 const target=markForIndex(i),label=labelForMark(target)[new URL(page.url()).pathname.startsWith('/ar')?'ar':'en'];
 await page.locator('.register-roster li').nth(i).getByRole('button',{name:label,exact:true}).click();
}
const lang18=new URL(page.url()).pathname.startsWith('/ar')?'ar':'en';
await expect(page.locator('.register-savebar')).toContainText(lang18==='ar'?'١٨':'18');
await b(lang18==='ar'?'مراجعة الحضور':'Review register').click();
await expect(page.getByRole('dialog').locator('li')).toHaveCount(18);
const savesBefore18=saves,historyBefore18=history.length,operationsBefore18=ops.size;
lost=true;await b(lang18==='ar'?'حفظ التسجيلات المختارة':'Save selected marks').click();
await expect(b(lang18==='ar'?'التحقق من الحفظ الأصلي':'Check original save')).toBeVisible();
await expect(page.locator('.register-roster')).toHaveCount(0);
await page.reload();await b(lang18==='ar'?'التحقق من الحفظ الأصلي':'Check original save').click();
await expect(page.locator('.register-roster li')).toHaveCount(18);
assert.equal(saves,savesBefore18+1);assert.equal(history.length-historyBefore18,18);assert.equal(ops.size,operationsBefore18+1);
const localizeDigits=value=>value.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
assert.equal(localizeDigits(await page.locator('.register-summary .present strong').innerText()),'9');
assert.equal(localizeDigits(await page.locator('.register-summary .absent strong').innerText()),'9');
assert.equal(localizeDigits(await page.locator('.register-summary .unmarked strong').innerText()),'0');
for(let i=0;i<names.length;i++){
 const mark=markForIndex(i),label=labelForMark(mark)[lang18];
 await expect(page.locator('.register-roster li').nth(i).locator('.attendance-status')).toContainText(label);
}
const trainer18={locale:lang18,players:18,counts:{present:9,absent:9,unmarked:0},uncertainOriginalReconciled:true,distinctOperation:1,historyRows:18,errors};
await writeFile(resolve(out,'trainer-18-lost-reply.json'),JSON.stringify(trainer18,null,2)+'\n');
await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.scrollTo(0,0));
await page.screenshot({path:resolve(out,'trainer-18-saved-ar-390.png')});

// A Trainer can read the recorded outcome and history but cannot correct it.
await page.locator('.register-roster li').first().getByRole('button',{name:lang18==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo',exact:true}).click();
await expect(ins().getByRole('link',{name:lang18==='ar'?'طلب تصحيح':'Request correction',exact:true})).toBeVisible();
await expect(b(lang18==='ar'?'تصحيح التسجيل المحفوظ':'Correct saved mark')).toHaveCount(0);
await b(lang18==='ar'?'عرض السجل':'View history').click();await expect(ins().locator('ol li')).toHaveCount(1);
await expect(ins()).toContainText(lang18==='ar'?'المدرب المعيّن':'Assigned Trainer');

// The separate Owner correction appends one reasoned row without replacing
// the original Trainer mark or duplicating any of the other 17 outcomes.
data.owner=true;await page.reload();await expect(page.locator('.register-roster li')).toHaveCount(18);
await page.locator('.register-roster li').first().getByRole('button',{name:lang18==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo',exact:true}).click();
await b(lang18==='ar'?'تصحيح التسجيل المحفوظ':'Correct saved mark').click();
await page.getByLabel(lang18==='ar'?'سبب التصحيح':'Reason for correction',{exact:true}).fill('Synthetic 18-player correction');
await ins().getByRole('button',{name:lang18==='ar'?'مراجعة الحضور':'Review attendance',exact:true}).click();await ins().getByRole('checkbox').check();
const savesBeforeCorrection=saves;await b(lang18==='ar'?'تأكيد الحضور':'Confirm attendance').click();
await expect(b(lang18==='ar'?'تصحيح التسجيل المحفوظ':'Correct saved mark')).toBeVisible();
await b(lang18==='ar'?'عرض السجل':'View history').click();await expect(ins().locator('ol li')).toHaveCount(2);
await expect(ins().locator('ol li').first()).toContainText('Synthetic 18-player correction');
await expect(ins().locator('ol li').first()).toContainText(lang18==='ar'?'مالك الأكاديمية':'Academy Owner');
await expect(ins().locator('ol li').nth(1)).toContainText(lang18==='ar'?'المدرب المعيّن':'Assigned Trainer');
await page.screenshot({path:resolve(out,'trainer-18-correction-history-ar-390.png')});
assert.equal(saves,savesBeforeCorrection+1);assert.equal(history.length-historyBefore18,19);assert.equal(ops.size,operationsBefore18+2);
assert.equal(localizeDigits(await page.locator('.register-summary .present strong').innerText()),'8');
assert.equal(localizeDigits(await page.locator('.register-summary .absent strong').innerText()),'10');
await writeFile(resolve(out,'trainer-18-correction-history.json'),JSON.stringify({locale:lang18,initialTrainerMarks:18,correctedMarks:1,finalCounts:{present:8,absent:10,unmarked:0},historyRows:19,oneAdditionalCorrection:true,correctionReason:'Synthetic 18-player correction',originalTrainerEntryRetained:true,errors},null,2)+'\n');


// A secondary history read keeps the checked task in place; denial still fences it.
history=[];data={...initial(),count:18,saved:2,players:names.map((name,i)=>({id:id(i+10),name,status:i===0?'present':i===3?'absent':null,version:i===0||i===3?1:0})),more:false};await page.reload();await expect(page.locator('.register-roster li')).toHaveCount(18);
const historyContinuity=[];
for(const [lang,width] of [['ar',1440],['en',1440],['en',390],['ar',390]]){
 await page.setViewportSize({width,height:1000});
 if(await page.getByRole('link',{name:lang==='ar'?'العربية':'English',exact:true}).count()){await page.getByRole('link',{name:lang==='ar'?'العربية':'English',exact:true}).click();const confirmBtn=page.getByRole('dialog').getByRole('button').last();if(await confirmBtn.isVisible().catch(()=>false))await confirmBtn.click();}
 await page.getByLabel(lang==='ar'?'البحث في اللاعبين المحمّلين':'Find a loaded player',{exact:true}).fill('Demo');
 await page.locator('.register-filters select').selectOption('all');
 await chooseLocalized(lang);
 await b(lang==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo').click();
 const center=page.locator('.workspace-center'),roster=page.locator('.register-roster');
 await center.evaluate(el=>{el.scrollTop=420;});
 const beforeScroll=await center.evaluate(el=>el.scrollTop),beforeCalls=calls.length;
 await roster.evaluate(el=>{window.syntheticHistoryRoster=el;});
 let release,started;historyGate=new Promise(r=>release=r);const entered=new Promise(r=>started=r);historyStarted=started;
 await expect(ins().getByRole('button',{name:lang==='ar'?'عرض السجل':'View history',exact:true})).toBeVisible();await b(lang==='ar'?'عرض السجل':'View history').click();await entered;
 const sample={lang,width,rows:await roster.locator('li').count(),sameNode:await roster.count()===1&&await roster.evaluate(el=>el===window.syntheticHistoryRoster),beforeScroll,heldScroll:await center.evaluate(el=>el.scrollTop),rosterRequests:calls.slice(beforeCalls).filter(c=>c.action==='roster').length,historyRequests:calls.slice(beforeCalls).filter(c=>c.action==='history').length};
 console.log('history-held '+JSON.stringify(sample));
 await writeFile(resolve(out,`history-held-${lang}-${width}-${reactMode}.json`),JSON.stringify(sample,null,2)+'\n');
 try{
  await expect(roster.locator('li')).toHaveCount(18);assert.equal(sample.sameNode,true);assert.ok(Math.abs(sample.heldScroll-beforeScroll)<=2);
  await expect(ins().getByRole('status').filter({hasText:lang==='ar'?'جارٍ تحميل سجل الحضور…':'Loading attendance history…'})).toBeVisible();
  await expect(ins().getByRole('button',{name:lang==='ar'?'عرض السجل':'View history',exact:true})).toBeDisabled();
  await expect(page.getByLabel(lang==='ar'?'البحث في اللاعبين المحمّلين':'Find a loaded player',{exact:true})).toHaveValue('Demo');
  await expect(page.locator('.register-filters select')).toHaveValue('all');
  await expect(ins()).toContainText('Alex Demo');await expect(page.locator('.register-savebar')).toContainText(lang==='ar'?'المحدد: تغييران':'Selected: 2 changes');
  await page.screenshot({path:resolve(out,`history-held-${lang}-${width}.png`),fullPage:false});
 }finally{release();historyGate=null;historyStarted=null;}
 await expect(ins().getByText(lang==='ar'?'لا سجل حضور محفوظ.':'No saved attendance history.',{exact:true})).toBeVisible();
 assert.equal(calls.slice(beforeCalls).filter(c=>c.action==='history').length,1);assert.equal(calls.slice(beforeCalls).filter(c=>c.action==='roster').length,0);
 historyContinuity.push({...sample,outcome:'passed',extraRosterReads:0});
 await expect(b(lang==="ar"?"تفاصيل Alex Demo":"Details for Alex Demo")).toBeEnabled();
 if(width<1280)await page.keyboard.press('Escape');else await b(lang==='ar'?'رجوع':'Back').click();
 await expect(ins().getByText(lang==="ar"?"لا سجل حضور محفوظ.":"No saved attendance history.",{exact:true})).toBeHidden();
 await expect(b(lang==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo')).toBeFocused();
}
await page.setViewportSize({width:1440,height:1000});await page.getByRole('link',{name:'English',exact:true}).click();const confirmEn2=page.getByRole('dialog').getByRole('button').last();if(await confirmEn2.isVisible().catch(()=>false))await confirmEn2.click();await chooseLocalized('en');await b('Details for Alex Demo').click();
historyUnavailable=true;await b('View history').click();await expect(ins().getByRole('alert').filter({hasText:'History unavailable'})).toBeVisible();await expect(page.locator('.register-roster li')).toHaveCount(18);await expect(page.locator('.register-savebar')).toContainText('Selected: 2 changes');
historyUnavailable=false;await b('View history').click();await expect(ins().getByText('No saved attendance history.',{exact:true})).toBeVisible();
let releaseDenied,startedDenied;historyGate=new Promise(r=>releaseDenied=r);const deniedEntered=new Promise(r=>startedDenied=r);historyStarted=startedDenied;const writesBeforeDenial=saves;
await b('View history').click();await deniedEntered;await expect(page.locator('.register-roster li')).toHaveCount(18);denied=true;releaseDenied();historyGate=null;historyStarted=null;
await expect(page.getByRole('alert').first()).toContainText('Access unavailable');await expect(page.locator('.register-roster')).toHaveCount(0);await expect(page.getByText('Alex Demo',{exact:true})).toHaveCount(0);assert.equal(saves,writesBeforeDenial);
await writeFile(resolve(out,`history-continuity-${reactMode}.json`),JSON.stringify({scope:'Actual React with fictional held history transport;not hosted or database evidence',historyContinuity,unavailableRetry:'passed;roster and2dirtychoices retained',denial:'passed;private roster and player removed;0writes'},null,2)+'\n');


// A clean return checks current access without dismantling the checked task.
denied=false;await page.reload();await expect(page.locator('.register-roster li')).toHaveCount(18);
const resumeContinuity=[],unselectedResume=[];
for(const [lang,width] of [['en',1440],['ar',1440],['en',390],['ar',390]]){
 await page.setViewportSize({width,height:1000});
 if(await page.getByRole('link',{name:lang==='ar'?'العربية':'English',exact:true}).count()){await page.getByRole('link',{name:lang==='ar'?'العربية':'English',exact:true}).click();const confirmBtn=page.getByRole('dialog').getByRole('button').last();if(await confirmBtn.isVisible().catch(()=>false))await confirmBtn.click();}
 await page.getByLabel(lang==='ar'?'البحث في اللاعبين المحمّلين':'Find a loaded player',{exact:true}).fill('Demo');
 await page.locator('.register-filters select').selectOption('all');await b(lang==='ar'?'تفاصيل Alex Demo':'Details for Alex Demo').click();
 // Choose a stable keyboard target before measuring focus across resume.
 const title = ins().getByRole('heading',{name:lang==='ar'?'حضور اللاعب':'Player attendance',exact:true});
 await expect(title).toBeVisible();
 await title.focus();
 await expect(title).toBeFocused();
 const center=page.locator('.workspace-center'),roster=page.locator('.register-roster');await center.evaluate(el=>{el.scrollTop=420;});
 const beforeScroll=await center.evaluate(el=>el.scrollTop),beforeCalls=calls.length;
 await roster.evaluate(el=>{window.syntheticResumeRoster=el;window.syntheticResumeFocus=document.activeElement;});
 let release,started;rosterGate=new Promise(r=>release=r);const entered=new Promise(r=>started=r);rosterStarted=started;
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('focus'));});await entered;
 const sample={lang,width,rows:await roster.locator('li').count(),sameNode:await roster.count()===1&&await roster.evaluate(el=>el===window.syntheticResumeRoster),beforeScroll,heldScroll:await center.evaluate(el=>el.scrollTop),rosterRequests:calls.slice(beforeCalls).filter(c=>c.action==='roster').length};
 console.log('resume-held '+JSON.stringify(sample));await writeFile(resolve(out,`resume-held-${lang}-${width}-${reactMode}.json`),JSON.stringify(sample,null,2)+'\n');
 try{
  await expect(roster.locator('li')).toHaveCount(18);assert.equal(sample.sameNode,true);assert.ok(Math.abs(sample.heldScroll-beforeScroll)<=2);
  await expect(ins().getByRole('status').filter({hasText:lang==='ar'?'التحقق من الصلاحية والحالة المحفوظة…':'Checking current access and saved state…'})).toBeVisible();
  await expect(ins().getByRole('button',{name:lang==='ar'?'عرض السجل':'View history',exact:true})).toBeDisabled();
  await expect(page.getByLabel(lang==='ar'?'البحث في اللاعبين المحمّلين':'Find a loaded player',{exact:true})).toHaveValue('Demo');await expect(page.locator('.register-filters select')).toHaveValue('all');
  await expect(page.locator('.register-person button[aria-pressed=true]')).toHaveText('Alex Demo');assert.equal(await page.evaluate(()=>document.activeElement===window.syntheticResumeFocus),true);
  assert.equal(sample.rosterRequests,1);await page.screenshot({path:resolve(out,`resume-held-${lang}-${width}.png`),fullPage:false});
 }finally{release();rosterGate=null;rosterStarted=null;}
 await expect(page.locator('.register-person button[aria-pressed=true]')).toBeEnabled();assert.equal(calls.slice(beforeCalls).filter(c=>c.action==='roster').length,1);
 resumeContinuity.push({...sample,outcome:'passed'});if(width<1280)await page.keyboard.press('Escape');else await b(lang==='ar'?'رجوع':'Back').click();
 const queryField=page.getByLabel(lang==='ar'?'البحث في اللاعبين المحمّلين':'Find a loaded player',{exact:true});
 await page.waitForTimeout(80);
 const beforeTop=await queryField.evaluate(el=>el.getBoundingClientRect().top),plainStart=calls.length;
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForTimeout(80);
 const heldTop=await queryField.evaluate(el=>el.getBoundingClientRect().top);assert.ok(Math.abs(heldTop-beforeTop)<=2,'Unselected resume must not shift the task with inserted progress');
 assert.equal(calls.slice(plainStart).filter(c=>c.action==='roster').length,0);
 unselectedResume.push({lang,width,beforeTop,heldTop,rosterReads:0,rows:18});
}
await page.setViewportSize({width:1440,height:1000});await page.getByRole('link',{name:'English',exact:true}).click();
await row('Sam Demo').getByRole('button',{name:'Present',exact:true}).click();const dirtyStart=calls.length;
await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'));});await expect(page.locator('.register-savebar')).toContainText('Selected: 1 change');assert.equal(calls.length,dirtyStart);
await row('Sam Demo').getByRole('button',{name:'Unmarked',exact:true}).click();
// A changed result is applied; a failed check and a denied check still mask.
data.players=data.players.map(p=>p.name==='Sam Demo'?{...p,status:'present',version:1}:p);data.saved=3;
await page.reload();await expect(row('Sam Demo')).toContainText('Saved');await expect(row('Sam Demo').getByText('Present',{exact:true})).toBeVisible();
readFail=true;await page.reload();await expect(page.locator('.register-roster')).toHaveCount(0);await expect(b('Load roster')).toBeVisible();readFail=false;await b('Load roster').click();await expect(page.locator('.register-roster li')).toHaveCount(18);
authMissing=true;await page.reload();await expect(page.locator('.register-roster')).toHaveCount(0);
await writeFile(resolve(out,`resume-auth-${reactMode}.json`),JSON.stringify({alerts:await page.getByRole('alert').allTextContents(),rosterRows:await page.locator('.register-roster li').count()},null,2)+'\n');
await expect(page.getByRole('alert').first()).toContainText('Sign in again to check this register');await expect(page.getByRole('alert').first()).not.toContainText('Access unavailable');authMissing=false;await b('Load roster').click();await expect(page.locator('.register-roster li')).toHaveCount(18);
// Repeat the individual correction discard in RTL.
data=initial();data.owner=true;data.players[0]={...data.players[0],status:'present',version:1};data.saved=1;data.protected=true;
await page.goto(`http://127.0.0.1:${server.address().port}/?locale=ar`);
await b('Alex Demo').click();await b('تصحيح التسجيل المحفوظ').click();
const arabicReason=page.getByLabel('سبب التصحيح',{exact:true});await arabicReason.fill('سبب تجريبي');
await b('Sam Demo').click();
await expect(page.getByRole('dialog').getByText('تجاهل الاختيار غير المحفوظ؟',{exact:true})).toBeVisible();
await b('متابعة التعديل').click();await expect(arabicReason).toHaveValue('سبب تجريبي');
await b('Sam Demo').click();await b('تجاهل').click();
await expect(ins().getByRole('heading',{name:'Sam Demo',exact:true})).toBeVisible();
await b('Alex Demo').click();await b('تصحيح التسجيل المحفوظ').click();await arabicReason.fill('سبب العودة التجريبي');
await b('رجوع').click();await b('متابعة التعديل').click();await expect(arabicReason).toHaveValue('سبب العودة التجريبي');
await b('رجوع').click();await b('تجاهل').click();await expect(b('Alex Demo')).toBeFocused();
// Complete the correction review in RTL, including changing the choice.
await b('Alex Demo').click();await b('تصحيح التسجيل المحفوظ').click();
await arabicReason.fill('تصحيح تجريبي');await ins().getByRole('button',{name:'مراجعة الحضور',exact:true}).click();
await expect(ins()).toContainText('تصحيح تجريبي');await b('تغيير الاختيار').click();
await expect(arabicReason).toHaveValue('تصحيح تجريبي');await ins().getByRole('button',{name:'مراجعة الحضور',exact:true}).click();
await ins().getByRole('checkbox').check();const correctionSaves=saves;
await b('تأكيد الحضور').click();await expect(b('عرض السجل')).toBeVisible();
await b('عرض السجل').click();await expect(ins()).toContainText('تصحيح تجريبي');assert.equal(saves,correctionSaves+1);
// A confirmed write stays confirmed while its follow-up read is held.
for(const lang of ['en','ar']){
 fullFixture=false;data=initial();await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${lang}`);
 await row('Alex Demo').getByRole('button',{name:lang==='ar'?'حاضر':'Present',exact:true}).click();
 await b(lang==='ar'?'مراجعة الحضور':'Review register').click();
 let release,started;rosterGate=new Promise(r=>release=r);const entered=new Promise(r=>started=r);rosterStarted=started;
 const priorSaves=saves;
 try{
  await b(lang==='ar'?'حفظ التسجيلات المختارة':'Save selected marks').click();await entered;
  await expect(page.getByRole('status').filter({hasText:lang==='ar'?'تأكد الحفظ. جارٍ تحميل القائمة الحالية…':'Save confirmed. Loading the current register…'})).toBeVisible();
  assert.equal(saves,priorSaves+1);await expect(page.getByRole('button',{name:lang==='ar'?'حفظ التسجيلات المختارة':'Save selected marks',exact:true})).toHaveCount(0);
  readFail=true;
 }finally{release();rosterGate=null;rosterStarted=null;}
 await expect(page.getByRole('alert').filter({hasText:lang==='ar'?'تأكد الحفظ؛ تعذرت قراءة النتيجة':'Save confirmed; result read unavailable'})).toBeVisible();
 readFail=false;await b(lang==='ar'?'تحميل القائمة':'Load roster').click();
 await expect(page.locator('.register-roster li')).toHaveCount(2);
 await expect(page.getByRole('status').filter({hasText:lang==='ar'?'تأكد الحفظ. جارٍ تحميل القائمة الحالية…':'Save confirmed. Loading the current register…'})).toHaveCount(0);
 assert.equal(saves,priorSaves+1);
}
// An uncertain Arabic save can only reconcile the original operation.
data=initial();await page.goto(`http://127.0.0.1:${server.address().port}/?locale=ar`);
await row('Alex Demo').getByRole('button',{name:'حاضر',exact:true}).click();
await b('مراجعة الحضور').click();const beforeLost=saves;lost=true;
await b('حفظ التسجيلات المختارة').click();
await expect(page.getByRole('alert')).toContainText('لم يتأكد الحفظ');
await expect(page.locator('.register-roster')).toHaveCount(0);
await b('التحقق من الحفظ الأصلي').click();await expect(page.locator('.register-roster li')).toHaveCount(2);
assert.equal(saves,beforeLost+1);
// Earlier history uses the last returned version as the exclusive cursor.
for(const lang of ['en','ar']){
 data=initial();data.owner=true;data.players[0]={...data.players[0],status:'present',version:3};
 history=[1,2,3].map(version=>({player:id(4),version,before_status:version===1?null:'absent',status:'present',actor_role:'owner',reason:`Synthetic history ${version}`,received_at:'2026-11-01T17:15:00Z',captured_at:'2026-11-01T17:15:00Z'}));historyPaged=true;
 await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${lang}`);
 await b('Alex Demo').click();const priorSaves=saves,start=calls.length;
 await b(lang==='ar'?'عرض السجل':'View history').click();await expect(ins()).toContainText('Synthetic history 3');
 for(const version of [2,1]){await b(lang==='ar'?'سجل أقدم':'Earlier history').click();await expect(ins()).toContainText(`Synthetic history ${version}`);}
 await expect(b(lang==='ar'?'سجل أقدم':'Earlier history')).toHaveCount(0);
 assert.deepEqual(calls.slice(start).filter(c=>c.action==='history').map(c=>c.before??null),[null,3,2]);assert.equal(saves,priorSaves);
 historyPaged=false;
}
// Filters reflect unsaved choices and retain keyboard focus when a row leaves.
for(const lang of ['en','ar']){
 data=initial();await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${lang}`);
 const filter=page.locator('.register-filters select'),priorSaves=saves;
 await expect(page.locator('.register-counts')).toContainText(lang==='ar'?'الأعداد تخص اللاعبين المحمّلين فقط.':'Status counts cover loaded players only.');
 await filter.selectOption('unmarked');
 await row('Alex Demo').getByRole('button',{name:lang==='ar'?'حاضر':'Present',exact:true}).click();
 await expect(row('Alex Demo')).toHaveCount(0);await expect(row('Sam Demo')).toBeVisible();await expect(filter).toBeFocused();
 await filter.selectOption('selected');await expect(row('Alex Demo')).toBeVisible();
 await row('Alex Demo').getByRole('button',{name:lang==='ar'?'لم يُسجّل':'Unmarked',exact:true}).click();
 await expect(page.locator('.register-roster li')).toHaveCount(0);await expect(filter).toBeFocused();
 await page.getByRole('button',{name:lang==='ar'?'تحميل التالي مع الاحتفاظ بالاختيارات':'Load next players — keep choices',exact:true}).click();
 await expect(page.locator('.register-counts')).toContainText(lang==='ar'?'الأعداد تشمل الاختيارات غير المحفوظة.':'Counts include unsaved selections.');
 await filter.selectOption('all');await expect(page.locator('.register-roster li')).toHaveCount(3);
 await row('Sam Demo').getByRole('button',{name:lang==='ar'?'غائب':'Absent',exact:true}).click();
 const reviewButton=b(lang==='ar'?'مراجعة الحضور':'Review register');
 await reviewButton.click();await expect(page.getByRole('dialog')).toContainText('Sam Demo');
 await page.keyboard.press('Escape');await expect(reviewButton).toBeFocused();
 await reviewButton.click();await page.getByRole('dialog').getByRole('button',{name:lang==='ar'?'متابعة الاختيار':'Keep editing',exact:true}).click();
 await expect(reviewButton).toBeFocused();await expect(row('Sam Demo').getByRole('button',{name:lang==='ar'?'غائب':'Absent',exact:true})).toHaveAttribute('aria-pressed','true');
 assert.equal(saves,priorSaves);
}
// A newer saved mark must be reviewed before an older draft can be submitted.
for(const lang of ['en','ar']){
 data=initial();data.owner=true;domain='';await page.goto(`http://127.0.0.1:${server.address().port}/?locale=${lang}`);
 await row('Alex Demo').getByRole('button',{name:lang==='ar'?'حاضر':'Present',exact:true}).click();
 await b(lang==='ar'?'مراجعة الحضور':'Review register').click();
 const priorSaves=saves;domain='stale';await b(lang==='ar'?'حفظ التسجيلات المختارة':'Save selected marks').click();
 await expect(page.getByRole('alert')).toBeVisible();assert.equal(saves,priorSaves);
 data.players[0]={...data.players[0],status:'absent',version:1};data.saved=1;data.protected=true;domain='';
 await b(lang==='ar'?'تحميل القائمة الأحدث مع إبقاء الاختيارات':'Load latest register; choices stay selected').click();
 await expect(row('Alex Demo')).toContainText(lang==='ar'?'غائب':'Absent');
 await expect(b(lang==='ar'?'مراجعة الحضور':'Review register')).toBeDisabled();
 await row('Alex Demo').getByRole('button',{name:lang==='ar'?'مراجعة التسجيل الأحدث وإزالة الاختيار غير المحفوظ':'Review newer saved mark; remove unsaved choice',exact:true}).click();
 await row('Sam Demo').getByRole('button',{name:lang==='ar'?'غائب':'Absent',exact:true}).click();
 await expect(b(lang==='ar'?'مراجعة الحضور':'Review register')).toBeEnabled();assert.equal(saves,priorSaves);
}
// Closed windows retain the authorized roster read-only. Denial removes it.
for(const lang of ['en','ar']){
 data=initial();data.open=false;denied=false;domain='';const priorSaves=saves;
 const url=`http://127.0.0.1:${server.address().port}/?locale=${lang}`;
 await page.goto(url);
 await expect(page.getByRole('status').filter({hasText:lang==='ar'?'تسجيل الحضور غير متاح الآن. هذا السجل للقراءة فقط.':'Attendance recording is unavailable now. This register is read-only.'})).toBeVisible();
 await expect(row('Alex Demo').getByRole('button',{name:lang==='ar'?'حاضر':'Present',exact:true})).toBeDisabled();
 await expect(b(lang==='ar'?'مراجعة الحضور':'Review register')).toBeDisabled();
 denied=true;await page.reload();
 await expect(page.getByRole('alert').first()).toContainText(lang==='ar'?'الصلاحية غير متاحة. اختر مساحة عمل متاحة لهذا الحساب.':'Access unavailable');
 await expect(page.locator('.register-roster')).toHaveCount(0);
 await expect(page.getByText('Alex Demo',{exact:true})).toHaveCount(0);
 assert.equal(saves,priorSaves);denied=false;
}
denied=true;await page.goto(`http://127.0.0.1:${server.address().port}/`);
await expect(page.getByRole('alert').first()).toContainText('Access unavailable');await expect(page.locator('.register-roster')).toHaveCount(0);await expect(page.getByText('Alex Demo',{exact:true})).toHaveCount(0);
assert.deepEqual(errors,[]);await writeFile(resolve(out,`resume-continuity-${reactMode}.json`),JSON.stringify({scope:'Actual React with fictional held resume transport;not hosted or database evidence',resumeContinuity,unselectedResume,dirtyGuard:'passed;0calls',changedResult:'passed;Sam current mark appears',failedRead:'passed;existing mask and canonical retry',authentication:'passed;401isnotroleloss,maskeduntilsuccessfulread',denial:'passed;private roster cleared'},null,2)+'\n');

const followup=await checkAttendanceFollowup({browser,origin:`http://127.0.0.1:${server.address().port}`,out,baseline:process.env.ATTENDANCE_FOLLOWUP_BASELINE==='1'});await writeFile(resolve(out,`save-followup-${reactMode}.json`),JSON.stringify(followup,null,2)+'\n');
await writeFile(resolve(out,`ui-${reactMode}.json`),JSON.stringify({status:'passed',reactMode,saves,scope:'Actual product React, synthetic identity/HTTP adapters; not database or hosted proof',cases:['StrictMode one initial read','bounded load preserves selected set','exact multi-player review/cancel focus','lost reply reload original reconcile once','Trainer cannot replace mark','Owner required reason and retained history','stale selection retained; no partial success','not-committed original fence','confirmed write failed read hides roster','EN/AR320/360/926/1440 no overflow','unexpected receipt reconciliation','closed window read only','denial clears private state','account remount','18-player Trainer save loses reply, recovers same original and verifies final counts','18-player correction adds one Owner history row and retains the Trainer row','held EN/AR history retains roster/search/selection/scroll/dirty choices with1history0roster reads','history unavailable retry retains task','history denial clears private task without a write','held EN/AR clean resume retains checked task and coalesces focus/online','dirty resume sends nothing;changed result applied','failed or denied resume retains existing mask/retry','canonical401write retains exact original reference and draft until reconciliation'],errors},null,2)+'\n');console.log('PASS actual attendance UI '+reactMode);
}finally{await browser.close();await new Promise(r=>server.close(r));}
