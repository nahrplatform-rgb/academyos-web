// Actual React component and shared controls; synthetic session/HTTP adapters only.
import {checkAppointmentDirectory} from '../appointments/directory.mjs';
import {build} from 'esbuild';
import {chromium,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {checkAppointmentFollowup} from '../appointments/save_followup.mjs';
const root=resolve(import.meta.dirname,'../..'),mode=process.env.UI_REACT_MODE==='development'?'development':'production';
const academy='00000000-0000-4000-8000-000000000001',player='00000000-0000-4000-8000-000000000002';
const adapter=`import React from 'react';let subject=new URLSearchParams(location.search).has('anonymous')?null:'user_A';const listeners=new Set();window.addEventListener('synthetic-session',e=>{subject=e.detail;listeners.forEach(f=>f());});export function useUser(){const id=React.useSyncExternalStore(f=>{listeners.add(f);return()=>listeners.delete(f)},()=>subject);return{isLoaded:!new URLSearchParams(location.search).has('authPending'),isSignedIn:!!id,user:id?{id}:null}}export function UserButton(){return <span>Test account</span>}export function SignInButton({children,forceRedirectUrl}){return <span data-provider="sign-in" data-return={forceRedirectUrl}>{children}</span>}export function SignUpButton({children,forceRedirectUrl}){return <span data-provider="sign-up" data-return={forceRedirectUrl}>{children}</span>}`;
const reference=process.env.APPOINTMENT_REFERENCE;
if(reference&&process.env.APPOINTMENT_BASELINE!=='1')throw new Error('Reference source requires explicit baseline mode');
const component=reference?resolve(reference):root+'/apps/web/src/components/guardian-workspace.tsx';
const compiled=await build({tsconfig:resolve(root,'apps/web/tsconfig.json'),stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import Workspace from '${component}';import{ToastProvider}from'${root}/apps/web/src/components/ui/toast.tsx';import{ConfirmDialogProvider}from'${root}/apps/web/src/components/ui/confirm-dialog.tsx';const mode=new URLSearchParams(location.search).get('mode')||(location.pathname.includes('invitation')?'invitation':location.pathname.includes('/guardian')?'guardian':'owner');const locGet=()=>location.pathname.startsWith('/ar')?'ar':location.pathname.startsWith('/en')?'en':(new URLSearchParams(location.search).get("locale")==="ar"?"ar":"en");function App(){const loc=React.useSyncExternalStore(cb=>{window.addEventListener('test-route',cb);window.addEventListener('popstate',cb);return()=>{window.removeEventListener('test-route',cb);window.removeEventListener('popstate',cb);};},locGet);return <ToastProvider locale={loc}><ConfirmDialogProvider locale={loc}><Workspace locale={loc} mode={mode} {...(mode==='invitation'?{}:{academy:'${academy}',player:'${player}'})}/></ConfirmDialogProvider></ToastProvider>;}createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`,resolveDir:root,loader:'tsx'},bundle:true,write:false,jsx:'automatic',format:'iife',plugins:[{name:'synthetic-ui-only',setup(b){if(reference)b.onLoad({filter:/\.tsx$/},async a=>a.path===component?{contents:await readFile(component,'utf8'),loader:'tsx',resolveDir:resolve(root,'apps/web/src/components')}:undefined);b.onResolve({filter:/^@clerk\/nextjs$/},()=>({path:'clerk',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]});export function useRouter(){return{push:(url)=>{history.pushState({},'',url);window.dispatchEvent(new Event('test-route'))}}}`:a.path==='clerk'?adapter:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]||'en'});export function useRouter(){return{push:url=>window.location.assign(url),replace:url=>window.location.replace(url),refresh:()=>{}}}`:`import React from 'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}`,loader:'tsx',resolveDir:root}));}}],define:{'process.env.NODE_ENV':JSON.stringify(mode)}});
const css=await readFile(root+'/apps/web/src/app/globals.css','utf8');
const mark=await readFile(root+'/apps/web/public/brand/academy-mark.svg');
const server=createServer((req,res)=>{if(req.url==='/brand/academy-mark.svg'){res.setHeader('Content-Type','image/svg+xml');res.end(mark);return;}res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript':'text/html');res.end(req.url==='/bundle.js'?compiled.outputFiles[0].text:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script src="/bundle.js"></script></html>`);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1440,height:1000}}),url=`http://127.0.0.1:${server.address().port}`;
const resumeMetrics={};const errors=[];page.on('pageerror',e=>errors.push(e.message));
let appointments=[],active=false,denied=false,inspectDenied=false,inspectUnauthorized=false,inspectUnavailable=false,inspectServerError=false,inspectNetworkFailure=false,ownerListNetworkFailure=false,unauthenticated=false,unavailable=false,lost=false,drop=false,hold=false,release,creates=0,accepts=0,ends=0,revokes=0,paginate=false;
const calls=[],receipts=new Map(),person={id:player,display_name:'Alex Demo',branch_name:'Main Demo Branch'};
await page.route('**/api/guardians',async route=>{const b=route.request().postDataJSON();calls.push(b);if(inspectUnauthorized&&b.action==='owner-list'&&b.inspect){await route.fulfill({status:401,json:{error:'unauthorized'}});return;}if(inspectUnavailable&&b.action==='owner-list'&&b.inspect){await route.fulfill({status:503,json:{error:'unavailable'}});return;}if(unavailable){await route.fulfill({status:503,json:{error:'unavailable'}});return;}if(unauthenticated){await route.fulfill({status:401,json:{error:'unauthorized'}});return;}if(denied){await route.fulfill({status:403,json:{error:'denied'}});return;}if(ownerListNetworkFailure&&b.action==='owner-list'&&!b.inspect){await route.abort('failed');return;}if(inspectNetworkFailure&&b.action==='owner-list'&&b.inspect){await route.abort('failed');return;}if(inspectServerError&&b.action==='owner-list'&&b.inspect){await route.fulfill({status:500,json:{error:'internal'}});return;}if(inspectDenied&&b.action==='owner-list'&&b.inspect){await route.fulfill({status:403,json:{error:'denied'}});return;}let data;
 if(['appoint','accept','end','revoke','retry'].includes(b.action)&&drop){drop=false;await route.abort('failed');return;}
 if(hold&&['appoint','accept','end'].includes(b.action))await new Promise(r=>{release=r;});
 switch(b.action){
 case'owner-list':data={player:person,items:appointments.map(v=>({...v,recipient:b.inspect===v.id?'guardian@example.invalid':'g***@example.invalid'})),more:false};break;
 case'appoint':creates++;appointments=[{id:b.invitation,recipient:b.email,state:'pending',version:1,delivery:'queued',expires_at:'2026-10-28T12:00:00Z'}];data={invitation_id:b.invitation,state:'pending',version:1};break;
 case'operation':case'reconcile-accept':data=receipts.get(b.op)||{cancelled:true};break;
 case'exchange':data={exchanged:true};break;
 case'review':data={...person,academy_id:academy,state:active?'accepted':'pending'};break;
 case'accept':accepts++;active=true;appointments=appointments.map(v=>({...v,state:'accepted',version:2}));data={accepted:true,academy_id:academy,link_id:player};break;
 case'links':data=paginate ? {items:b.after?[{...person,id:'00000000-0000-4000-8000-000000000003',display_name:'Sam Example'}]:[person],more:!b.after} : {items:active?[person]:[],more:false};break;
 case'end':ends++;active=false;appointments=appointments.map(v=>({...v,state:'ended',version:3}));data={state:'ended'};break;
 case'revoke':revokes++;appointments=appointments.map(v=>({...v,state:'revoked',version:2}));data={state:'revoked'};break;
 default:throw new Error('Unexpected action '+b.action);
 }
 if(b.op&&!['operation','reconcile-accept'].includes(b.action))receipts.set(b.op,data);
 if(lost&&['appoint','accept','end','revoke'].includes(b.action)){lost=false;await route.abort('failed');return;}
 await route.fulfill({json:{data}});
});
const evidence=process.env.UI_EVIDENCE_DIR?resolve(process.env.UI_EVIDENCE_DIR):resolve(root,`docs/07-handoff/evidence/workflow-clarity-2026-10-25/guardians/${mode}`);await mkdir(evidence,{recursive:true});
const button=name=>page.getByRole('button',{name:name==='Refresh saved state'?/^(Refresh|Try again)$/:name==='تحديث الحالة المحفوظة'?/^(تحديث|حاول مجدداً)$/:name,exact:true});
async function prepare(){if(!await page.getByLabel('Intended test recipient email',{exact:true}).isVisible())await button('Invite guardian').click();await page.getByLabel('Intended test recipient email',{exact:true}).fill('guardian@example.invalid');if(!await page.getByRole('checkbox').isChecked())await expect(button('Review appointment')).toBeDisabled();await page.getByRole('checkbox').check();await button('Review appointment').click();await expect(button('Confirm appointment')).toBeVisible();await expect(page.locator('h1').first()).toBeFocused();}
async function visibleReturn(){await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(40);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForTimeout(120);}
try{
 await page.goto(url);await expect(button('Invite guardian')).toBeVisible();const initialReads=calls.filter(c=>c.action==='owner-list').length;await visibleReturn();const cleanDelta=calls.filter(c=>c.action==='owner-list').length-initialReads;assert.equal(cleanDelta,0);resumeMetrics.cleanPairedReads=cleanDelta;await page.evaluate(()=>window.dispatchEvent(new Event('blur')));const laterStart=calls.length;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect.poll(()=>calls.length-laterStart).toBe(0);await expect(button('Invite guardian')).toBeEnabled();resumeMetrics.laterFocusReads=0;assert.equal(await page.getByLabel('Intended test recipient email',{exact:true}).count(),0,'Directory first; no unsolicited form');await button('Invite guardian').click();await expect(button('Review appointment')).toBeDisabled();
 await page.getByLabel('Intended test recipient email',{exact:true}).fill('guardian@example.invalid');await page.getByRole('checkbox').check();
 const dialogs=[];page.on('dialog',async dialog=>{dialogs.push(dialog.message());await dialog.dismiss();});
 await page.getByRole('link',{name:'العربية',exact:true}).click();const confirmSwitch=page.getByRole('dialog').getByRole('button').last();if(await confirmSwitch.isVisible().catch(()=>false))await confirmSwitch.click();await expect(page.getByRole('heading',{name:'دعوات أولياء الأمور',exact:true})).toBeVisible();assert.deepEqual(dialogs,[]);
 await page.getByRole('link',{name:'English',exact:true}).click();const confirmEn=page.getByRole('dialog').getByRole('button').last();if(await confirmEn.isVisible().catch(()=>false))await confirmEn.click();await prepare();lost=true;hold=true;await button('Confirm appointment').click();await expect(button('Awaiting confirmation…')).toBeDisabled();await expect(page.getByRole('status').filter({hasText:'Loading… awaiting confirmation'})).toBeVisible();assert.equal(creates,0);while(!release)await new Promise(r=>setTimeout(r,10));release();hold=false;await expect(button('Check original operation')).toBeVisible();await expect(page.locator('h1').first()).toBeFocused();const unknownStart=calls.length;await visibleReturn();assert.equal(calls.length,unknownStart,'Unknown result cannot resume or replace operation');resumeMetrics.unknownReturnRequests=0;assert.equal(creates,1);await button('Check original operation').click();await expect(page.getByText('Awaiting recipient acceptance',{exact:false})).toBeVisible();assert.equal(creates,1);
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   await expect(page.locator('.guardian-owner-head')).toContainText('Alex Demo');
   const inspectButton=page.getByRole('button',{name:ar?'فحص المستلم المحدد':'Inspect exact recipient',exact:true});
   await expect(inspectButton).toBeVisible();
   await inspectButton.click();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toBeVisible();
   const inspected=page.locator('.apex-focus-card').filter({hasText:'guardian@example.invalid'});
   await expect(inspected.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
   await expect(inspected).toContainText(ar?'بانتظار قبول المستلم':'Awaiting recipient acceptance');
   await expect(inspected).toContainText(ar?'في الطابور؛ لم تُرسل بعد':'Queued; not sent yet');
   await page.screenshot({path:resolve(evidence,`recipient-inspector-${locale}-${width}.png`)});
   const callsBeforeBack=calls.length;
   await page.getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
   await expect(inspectButton).toBeFocused();
   assert.equal(calls.length,callsBeforeBack,'Returning from exact-recipient inspection performs no server action');
   await page.screenshot({path:resolve(evidence,`recipient-return-${locale}-${width}.png`)});
  }
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.goto(url);

 // A cancelled write permits a fresh reviewed intent and removes old notice.
 await prepare();drop=true;await button('Confirm appointment').click();await button('Check original operation').click();await expect(page.getByRole('status').filter({hasText:'The original operation was cancelled before commit. Review before starting again.'})).toBeVisible();await prepare();await button('Back to review').click();
 for(const locale of ['en','ar']){
  const ar=locale==='ar', reviewButton=ar?'مراجعة القبول':'Review acceptance', reviewHeading=ar?'مراجعة الصلاحية المحددة':'Review the exact access', backButton=ar?'رجوع':'Back', backToReview=ar?'العودة للمراجعة':'Back to review';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   const exchangesBefore=calls.filter(x=>x.action==='exchange').length;
   await page.goto(url+`/${locale}/guardian-invitation?mode=invitation#${player}.`+'a'.repeat(64));
   await expect(button(reviewButton)).toBeVisible();
   assert.equal(new URL(page.url()).hash,'','Invitation token is removed before review');
   assert.equal(calls.filter(x=>x.action==='exchange').length,exchangesBefore+1);
   await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
   await button(reviewButton).click();
   await expect(page.getByRole('heading',{name:reviewHeading,exact:true})).toBeVisible();
   const invitationReviewUrl=page.url(),callsBeforePaneBack=calls.length;
   await expect(page.getByRole('button',{name:backButton,exact:true})).toBeVisible();
   await page.getByRole('button',{name:backButton,exact:true}).click();
   await expect(button(reviewButton)).toBeVisible();
   await expect(button(reviewButton)).toBeFocused();
   assert.equal(page.url(),invitationReviewUrl,`${locale} invitation review Back returns to the invitation`);
   assert.equal(calls.length,callsBeforePaneBack,`${locale} invitation review Back performs no server action`);
   await page.screenshot({path:resolve(evidence,`invitation-review-return-${locale}-${width}.png`)});
   await button(reviewButton).click();
   await expect(page.getByRole('heading',{name:reviewHeading,exact:true})).toBeVisible();
   const callsBeforeEscape=calls.length;
   await page.keyboard.press('Escape');
   await expect(button(reviewButton)).toBeVisible();
   await expect(button(reviewButton)).toBeFocused();
   assert.equal(page.url(),invitationReviewUrl,`${locale} invitation review Escape returns to the invitation`);
   assert.equal(calls.length,callsBeforeEscape,`${locale} invitation review Escape performs no server action`);
   await page.screenshot({path:resolve(evidence,`invitation-review-escape-${locale}-${width}.png`)});
   await button(reviewButton).click();
   await expect(page.getByRole('heading',{name:reviewHeading,exact:true})).toBeVisible();
   await page.getByRole('button',{name:backToReview,exact:true}).click();
   await expect(button(reviewButton)).toBeVisible();
   await expect(button(reviewButton)).toBeFocused();
   assert.equal(accepts,0,`${locale} return from invitation review does not accept`);
  }
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.goto(url+'/?mode=invitation#'+player+'.'+'a'.repeat(64));
 await button('Review acceptance').click();
 await button('Accept guardian appointment').click();
 await expect(page.getByRole('link',{name:'Open linked players',exact:true})).toBeVisible();
 assert.equal(accepts,1);
 // The signed-out Guardian invitation keeps a return path and grants no player access.
 for(const locale of ['en','ar']){
  const ar=locale==='ar',failureToken='c'.repeat(64);
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   const exchangeCount=calls.filter(c=>c.action==='exchange').length;
   const handoffToken=(width===390?'d':'b').repeat(64);
   await page.goto(url+`/${locale}/guardian-invitation?anonymous#${player}.${handoffToken}`);
   await expect(page.getByRole('heading',{name:ar?'دعوة ولي الأمر':'Your guardian invitation',exact:true})).toBeVisible();
   assert.equal(new URL(page.url()).hash,'','Successful exchange removes the invitation token from the address bar');
   await expect(page.getByText(ar?'وثّق بريدك المقصود ثم راجع الدعوة. تسجيل الحساب وحده لا يمنح صلاحية.':'Verify your intended email, then review the invitation. Creating an account alone grants no player access.',{exact:true})).toBeVisible();
   await expect(page.locator('.apex-guardian-entry-art')).toBeVisible();
   const art=await page.locator('.apex-guardian-entry-art').boundingBox(),card=await page.locator('.apex-guardian-entry-card').boundingBox();
   assert.ok(art&&card,'The reference entry panel and real invitation task both render');
   if(width===390)assert.ok(art.y+art.height<=card.y+1,'Phone entry panels stack before the real task');
   else assert.ok(Math.abs(art.y-card.y)<2,'Desktop entry panels share one row');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${locale} ${width}px invitation entry has no horizontal overflow`);
   await expect(page.locator('[data-provider="sign-in"]')).toHaveAttribute('data-return',`/${locale}/guardian-invitation`);
   await expect(page.locator('[data-provider="sign-up"]')).toHaveAttribute('data-return',`/${locale}/guardian-invitation`);
   await expect(page.getByRole('button',{name:ar?'تسجيل الدخول':'Sign in',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:ar?'إنشاء حساب':'Create account',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:ar?'مراجعة الدعوة':'Review acceptance',exact:true})).toHaveCount(0);
   await expect(page.getByText('Alex Demo',{exact:true})).toHaveCount(0);
   await expect.poll(()=>calls.filter(c=>c.action==='exchange').length).toBe(exchangeCount+1);
   assert.deepEqual(calls.slice(-1).map(c=>c.action),['exchange'],'Signed-out invitation exchange does not read or change player access');
   await page.screenshot({path:resolve(evidence,`signed-out-invitation-${locale}-${width}.png`),fullPage:true});
  }

  unavailable=true;
  await page.goto(url+`/${locale}/guardian-invitation?anonymous#${player}.${failureToken}`);
  await expect(page.getByRole('alert')).toHaveText(ar?'افتح رابط الدعوة الأصلي وحاول مجدداً.':'Reopen the original invitation link and try again.');
  assert.equal(new URL(page.url()).hash,'','Failed exchange also removes the token from the address bar');
  await expect(page.getByRole('button',{name:ar?'تسجيل الدخول':'Sign in',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:ar?'إنشاء حساب':'Create account',exact:true})).toHaveCount(0);
  await expect(page.getByText('Alex Demo',{exact:true})).toHaveCount(0);
  assert.equal(calls.at(-1)?.action,'exchange','Failed exchange exposes no private player workflow');
  unavailable=false;
 }
 await page.goto(url+'/?mode=guardian');await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();assert.equal(await page.getByText('guardian@example.invalid',{exact:true}).count(),0);assert.equal(await page.getByText('Sam Example',{exact:true}).count(),0);await page.screenshot({path:resolve(evidence,'linked-player-en.png'),fullPage:true});
 await page.getByRole('link',{name:'العربية',exact:true}).click();await expect(page.getByRole('heading',{name:'اللاعبون المرتبطون بك',exact:true})).toBeVisible();assert.equal(await page.locator('.app-scene').evaluate(el=>getComputedStyle(el).direction),'rtl');await page.setViewportSize({width:360,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.screenshot({path:resolve(evidence,'linked-player-ar-360.png'),fullPage:true});
 await page.setViewportSize({width:320,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Arabic 320px detail reflows');await page.setViewportSize({width:720,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Reflow at half desktop width');await page.setViewportSize({width:360,height:800});

 unavailable=true;await button('تحديث الحالة المحفوظة').click();await expect(page.getByRole('alert')).toBeVisible();assert.equal(await page.getByText('لا توجد ارتباطات معتمدة نشطة في هذه الصفحة. تواصل مع مالك الأكاديمية إذا توقعت صلاحية.',{exact:true}).count(),0);assert.equal(await page.getByText('Alex Demo',{exact:true}).count(),0);unavailable=false;await button('تحديث الحالة المحفوظة').click();await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
 denied=true;await button('تحديث الحالة المحفوظة').click();await expect(page.getByRole('alert')).toBeVisible();assert.equal(await page.getByText('Alex Demo',{exact:true}).count(),0);
 denied=false;await page.goto(url+'/?mode=guardian&locale=ar');
 await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
 for(const [label,path] of [['فتح التدريبات والحضور','training'],['عرض ملاحظات التطور','development'],['فتح التقويم','calendar']]){
  await expect(page.getByRole('link',{name:label,exact:true})).toHaveAttribute('href',`/ar/workspace/${academy}/guardian/${path}?link=${player}`);
 }
 const beforePlayerRefresh=calls.length;
 await button('تحديث صلاحية هذا اللاعب').click();
 await expect.poll(()=>calls.slice(beforePlayerRefresh).some(c=>c.action==='links'&&c.link===player)).toBe(true);
 paginate=true;
 await button('تحديث الحالة المحفوظة').click();
 await button('الصفحة التالية').click();
 await expect(page.getByRole('heading',{name:'Sam Example',exact:true})).toBeVisible();
 assert.equal(await page.getByRole('heading',{name:'Alex Demo',exact:true}).count(),0);
 assert.ok(calls.some(c=>c.action==='links'&&c.after===player));
 paginate=false;
 await page.goto(url);await button('End link').click();
 await expect(page.getByRole('heading',{name:'End this link',exact:true})).toBeVisible();
 await button('Review ending access').click();
 assert.equal(await button('Confirm this operation').count(),0,'A reason is required before review');
 await page.getByLabel('Fictional test reason',{exact:true}).fill('Synthetic test ended');
 await button('Review ending access').click();
 await expect(page.getByRole('heading',{name:'Review the exact access',exact:true})).toBeVisible();
 await expect(page.locator(':is(.workspace-inspector,.workspace-detail-dialog,.workspace-task-body)')).toContainText('including any separately approved training and attendance view');
 await button('Back to review').click();
 await expect(page.getByLabel('Fictional test reason',{exact:true})).toHaveValue('Synthetic test ended');
 assert.equal(ends,0,'Returning from review does not end access');
 await button('Review ending access').click();await button('Confirm this operation').click();await expect(page.getByText('Link ended',{exact:false})).toBeVisible();assert.equal(ends,1);
 await page.goto(url+'/?mode=guardian');await expect(page.getByText('No active approved player links on this page. Contact your academy Owner if you expected access.',{exact:true})).toBeVisible();assert.equal(await page.getByText('Alex Demo',{exact:true}).count(),0);
 active=true;await button('Refresh saved state').click();await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();denied=true;await page.evaluate(()=>window.dispatchEvent(new CustomEvent('synthetic-session',{detail:'user_B'})));await expect(page.getByRole('alert')).toBeVisible();assert.equal(await page.getByText('Alex Demo',{exact:true}).count(),0);
 assert.equal((await page.evaluate(()=>Object.values(sessionStorage))).some(x=>/guardian@|Alex|Synthetic/.test(x)),false);
 assert.deepEqual(errors,[]);

 denied=false;
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  await page.goto(url+'/?locale='+locale);
  await expect(page.locator('.guardian-owner-head')).toContainText('Alex Demo');
  const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
  await expect(maskedRecipient).toBeVisible();
  const ownerReadStart=calls.length;
  unavailable=true;
  await page.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText(ar?'تعذر تحميل الصلاحية الحالية. أعد المحاولة.':'Could not load current access. Retry.');
  await expect(maskedRecipient).toHaveCount(0);
  assert.ok(calls.slice(ownerReadStart).every(c=>c.action==='owner-list'),'Temporary failure performs only the authorized read');
  unavailable=false;
  await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
  await expect(maskedRecipient).toBeVisible();
  unauthenticated=true;
  await page.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText(ar?'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.':'Access unavailable. Check your account and workspace.');
  await expect(maskedRecipient).toHaveCount(0);
  unauthenticated=false;
  await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
  await expect(maskedRecipient).toBeVisible();
  denied=true;
  await page.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText(ar?'الصلاحية غير متاحة':'Access unavailable');
  await expect(page.locator('.guardian-owner-head')).not.toContainText('Alex Demo');
  denied=false;
  await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
  await expect(page.locator('.guardian-owner-head')).toContainText('Alex Demo');
 }
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
   await expect(maskedRecipient).toBeVisible();
   const readStart=calls.length;
   ownerListNetworkFailure=true;
   await page.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true}).click();
   const temporaryFailure=ar?'تعذر تحميل الصلاحية الحالية. أعد المحاولة.':'Could not load current access. Retry.';
   await expect(page.getByRole('alert').filter({hasText:temporaryFailure})).toBeVisible();
   await expect(maskedRecipient).toHaveCount(0);
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   assert.ok(calls.slice(readStart).length>=1&&calls.slice(readStart).every(call=>call.action==='owner-list'),'A network-interrupted refresh performs only the authorized list read');
   await page.screenshot({path:resolve(evidence,`owner-list-network-error-${locale}-${width}.png`)});
   ownerListNetworkFailure=false;
   await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
   await expect(maskedRecipient).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   assert.deepEqual(calls.slice(readStart).map(call=>call.action),['owner-list','owner-list'],'List failure and retry use only authorized reads');
   await page.screenshot({path:resolve(evidence,`owner-list-network-recovered-${locale}-${width}.png`)});
  }
 }
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
   await expect(maskedRecipient).toBeVisible();
   const actionsBeforeInspection=calls.length;
   inspectDenied=true;
   await page.getByRole('button',{name:ar?'فحص المستلم المحدد':'Inspect exact recipient',exact:true}).click();
   const denial=ar?'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.':'Access unavailable. Check your account and workspace.';
   await expect(page.getByRole('alert').filter({hasText:denial})).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   await expect(maskedRecipient).toHaveCount(0);
   assert.equal(calls.at(-1).action,'owner-list');
   assert.equal(calls.at(-1).inspect,appointments[0].id,'Denied request is the selected exact-recipient inspection');
   await page.screenshot({path:resolve(evidence,`recipient-denied-${locale}-${width}.png`)});
   inspectDenied=false;
   await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
   await expect(maskedRecipient).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   assert.deepEqual(calls.slice(actionsBeforeInspection).map(call=>call.action),['owner-list','owner-list'],'Denied inspection and retry use only authorized reads');
   await page.screenshot({path:resolve(evidence,`recipient-recovered-${locale}-${width}.png`)});
  }
 }
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
   await expect(maskedRecipient).toBeVisible();
   const actionsBeforeInspection=calls.length;
   inspectServerError=true;
   await page.getByRole('button',{name:ar?'فحص المستلم المحدد':'Inspect exact recipient',exact:true}).click();
   const temporaryFailure=ar?'تعذر تحميل الصلاحية الحالية. أعد المحاولة.':'Could not load current access. Retry.';
   await expect(page.getByRole('alert').filter({hasText:temporaryFailure})).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   await expect(maskedRecipient).toHaveCount(0);
   assert.equal(calls.at(-1).action,'owner-list');
   assert.equal(calls.at(-1).inspect,appointments[0].id,'Server-error request is the selected exact-recipient inspection');
   await page.screenshot({path:resolve(evidence,`recipient-server-error-${locale}-${width}.png`)});
   inspectServerError=false;
   await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
   await expect(maskedRecipient).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   assert.deepEqual(calls.slice(actionsBeforeInspection).map(call=>call.action),['owner-list','owner-list'],'Server error and retry use only authorized reads');
   await page.screenshot({path:resolve(evidence,`recipient-server-recovered-${locale}-${width}.png`)});
  }
 }
 for(const failure of ['unauthorized','unavailable']){
  const unauthorized=failure==='unauthorized';
  for(const locale of ['en','ar']){
   const ar=locale==='ar';
   for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.goto(url+'/?locale='+locale);
    const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
    await expect(maskedRecipient).toBeVisible();
    const actionsBeforeInspection=calls.length;
    if(unauthorized)inspectUnauthorized=true;else inspectUnavailable=true;
    await page.getByRole('button',{name:ar?'فحص المستلم المحدد':'Inspect exact recipient',exact:true}).click();
    const expected=unauthorized
     ? (ar?'الصلاحية غير متاحة. تحقق من حسابك ومساحة العمل.':'Access unavailable. Check your account and workspace.')
     : (ar?'تعذر تحميل الصلاحية الحالية. أعد المحاولة.':'Could not load current access. Retry.');
    await expect(page.getByRole('alert').filter({hasText:expected})).toBeVisible();
    await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
    await expect(maskedRecipient).toHaveCount(0);
    assert.equal(calls.at(-1).action,'owner-list');
    assert.equal(calls.at(-1).inspect,appointments[0].id,`${failure} request is the selected exact-recipient inspection`);
    assert.equal(calls.length,actionsBeforeInspection+1,'Failed inspection issues one authorized read');
    if(unauthorized)await expect(page.locator('.guardian-owner-head')).not.toContainText('Alex Demo');
    else await expect(page.locator('.guardian-owner-head')).toContainText('Alex Demo');
    await page.screenshot({path:resolve(evidence,`recipient-${failure}-${locale}-${width}.png`)});
    if(unauthorized)inspectUnauthorized=false;else inspectUnavailable=false;
    await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
    await expect(maskedRecipient).toBeVisible();
    await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
    assert.deepEqual(calls.slice(actionsBeforeInspection).map(call=>call.action),['owner-list','owner-list'],`${failure} inspection and retry use only authorized reads`);
    await page.screenshot({path:resolve(evidence,`recipient-${failure}-recovered-${locale}-${width}.png`)});
   }
  }
 }

 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   const maskedRecipient=page.getByText('g***@example.invalid',{exact:true});
   await expect(maskedRecipient).toBeVisible();
   const actionsBeforeInspection=calls.length;
   inspectNetworkFailure=true;
   await page.getByRole('button',{name:ar?'فحص المستلم المحدد':'Inspect exact recipient',exact:true}).click();
   const temporaryFailure=ar?'تعذر تحميل الصلاحية الحالية. أعد المحاولة.':'Could not load current access. Retry.';
   await expect(page.getByRole('alert').filter({hasText:temporaryFailure})).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   await expect(maskedRecipient).toHaveCount(0);
   assert.equal(calls.at(-1).action,'owner-list');
   assert.equal(calls.at(-1).inspect,appointments[0].id,'Network-failure request is the selected exact-recipient inspection');
   await page.screenshot({path:resolve(evidence,`recipient-network-error-${locale}-${width}.png`)});
   inspectNetworkFailure=false;
   await page.getByRole('button',{name:ar?'حاول مجدداً':'Try again',exact:true}).click();
   await expect(maskedRecipient).toBeVisible();
   await expect(page.getByText('guardian@example.invalid',{exact:true})).toHaveCount(0);
   assert.deepEqual(calls.slice(actionsBeforeInspection).map(call=>call.action),['owner-list','owner-list'],'Network failure and retry use only authorized reads');
   await page.screenshot({path:resolve(evidence,`recipient-network-recovered-${locale}-${width}.png`)});
  }
 }
 await page.setViewportSize({width:1440,height:1000});await page.goto(url);
 await expect(page.locator('.guardian-owner-head')).toContainText('Alex Demo');
 await expect(page.locator('.guardian-owner-head')).toContainText('Main Demo Branch');
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(url+'/?locale='+locale);
   const ownerHeader=page.locator('.guardian-owner-head');
   await expect(ownerHeader).toContainText('Alex Demo');
   await expect(ownerHeader).toContainText('Main Demo Branch');
   const inviteButton=page.getByRole('button',{name:ar?'دعوة ولي أمر':'Invite guardian',exact:true});
   await inviteButton.click();
   const inviteEmail=page.getByLabel(ar?'بريد مستلم الاختبار المقصود':'Intended test recipient email',{exact:true});
   await expect(inviteEmail).toHaveAttribute('type','email');
   await expect(inviteEmail).toHaveAttribute('required','');
   const reviewButton=page.getByRole('button',{name:ar?'مراجعة الدعوة':'Review appointment',exact:true});
   await expect(reviewButton).toBeDisabled();
   await inviteEmail.fill('guardian@example.invalid');
   await expect(reviewButton).toBeDisabled();
   await inviteEmail.fill('');
   await page.screenshot({path:resolve(evidence,`invitation-context-${locale}-${width}.png`)});
   const callsBeforeClose=calls.length;
   await page.getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
   await expect(inviteButton).toBeFocused();
   assert.equal(calls.length,callsBeforeClose,'Closing the unchanged invite form performs no server action');
  }
 }
 await page.setViewportSize({width:1440,height:1000});await page.goto(url);
 await button('Invite guardian').click();
 const emailField=page.getByLabel('Intended test recipient email',{exact:true});
 await expect(emailField).toHaveAttribute('type','email');
 await expect(emailField).toHaveAttribute('required','');
 await expect(button('Review appointment')).toBeDisabled();
 await page.getByLabel('Intended test recipient email',{exact:true}).fill('draft@example.invalid');
 await page.getByLabel('Intended test recipient email',{exact:true}).fill('');const cleanReads=calls.filter(b=>b.action==='owner-list').length;await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});await expect.poll(()=>calls.filter(b=>b.action==='owner-list').length).toBe(cleanReads);await expect(button('Refresh saved state')).toBeEnabled();await page.getByLabel('Intended test recipient email',{exact:true}).fill('draft@example.invalid');
 const readsBefore=calls.filter(b=>b.action==='owner-list').length;
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});
 await expect(page.getByLabel('Intended test recipient email',{exact:true})).toHaveValue('draft@example.invalid');
 assert.equal(calls.filter(b=>b.action==='owner-list').length,readsBefore,'Returning to draft preserves intent without duplicate reads');
 assert.equal(await page.locator('.workspace-panes').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3,'Desktop central workspace, resize separator and inspector remain separate');await expect(page.getByRole('separator',{name:'Resize details',exact:true})).toBeVisible();assert.ok(await page.locator('.workspace-center').evaluate(el=>el.clientWidth)>=560,'Main workspace keeps its usable minimum width');

 const dirtyStart=calls.length;await visibleReturn();assert.equal(calls.length,dirtyStart);await expect(page.getByLabel('Intended test recipient email',{exact:true})).toHaveValue('draft@example.invalid');resumeMetrics.dirtyReturnRequests=0;
 await page.setViewportSize({width:926,height:900});await expect(page.getByLabel('Intended test recipient email',{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await button('Back').click();await expect(button('Invite guardian')).toBeFocused();assert.equal(await page.getByLabel('Intended test recipient email',{exact:true}).count(),0);
 await button('Invite guardian').click();await expect(page.getByLabel('Intended test recipient email',{exact:true})).toHaveValue('draft@example.invalid');
 await page.screenshot({path:resolve(evidence,'draft-tablet-926.png'),fullPage:true});
 // Returning from the phone inspector restores the actual invitation trigger.
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  await page.setViewportSize({width:390,height:844});
  await page.goto(url+'/?locale='+locale);
  const inviteButton=page.getByRole('button',{name:ar?'دعوة ولي أمر':'Invite guardian',exact:true});
  await inviteButton.click();
  const sheet=page.locator('dialog.workspace-detail-dialog');
  await expect(sheet).toBeVisible();
  const review=sheet.getByRole('button',{name:ar?'مراجعة الدعوة':'Review appointment',exact:true});
  const consent=sheet.getByRole('checkbox');
  await expect(review).toBeDisabled();
  await sheet.getByLabel(ar?'بريد مستلم الاختبار المقصود':'Intended test recipient email',{exact:true}).fill('guardian@example.invalid');
  await expect(review).toBeDisabled();
  await consent.check();
  await expect(review).toBeEnabled();
  await consent.uncheck();
  await expect(review).toBeDisabled();
  await sheet.getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
  await expect(sheet).not.toBeVisible();
  await expect(inviteButton).toBeFocused();
 }
 // Leaving an unsaved appointment uses the application confirmation.
 // Staying retains the draft; discarding follows the actual return link.
 await page.setViewportSize({width:1440,height:1000});
 for(const locale of ['en','ar']){
  const ar=locale==='ar';
  await page.goto(url+'/?locale='+locale);
  await page.getByRole('button',{name:ar?'دعوة ولي أمر':'Invite guardian',exact:true}).click();
  const recipient=page.getByLabel(ar?'بريد مستلم الاختبار المقصود':'Intended test recipient email',{exact:true});
  await recipient.fill('draft@example.invalid');
  const backProfile=page.getByRole('link',{name:ar?'العودة لملف اللاعب':'Back to player profile',exact:true});
  const destination=await backProfile.getAttribute('href'),beforeLeave=calls.length;
  await backProfile.click();
  await expect(page.getByRole('dialog').getByText(ar?'تجاهل المسودة غير المحفوظة؟':'Discard unsaved draft?',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:ar?'البقاء':'Stay',exact:true}).click();
  await expect(recipient).toHaveValue('draft@example.invalid');
  await backProfile.click();
  await page.getByRole('button',{name:ar?'تجاهل ومغادرة':'Discard & leave',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).pathname+new URL(page.url()).search).toBe(destination);
  assert.equal(calls.length,beforeLeave,'discarding a draft performs no appointment write');
 }
 // A held Arabic save announces its state and reconciles the same original.
 await page.goto(url+'/?locale=ar');
 await page.getByRole('button',{name:'دعوة ولي أمر',exact:true}).click();
 await page.getByLabel('بريد مستلم الاختبار المقصود',{exact:true}).fill('guardian@example.invalid');
 await page.getByRole('checkbox').check();
 await page.getByRole('button',{name:'مراجعة الدعوة',exact:true}).click();
 const beforeArabic=creates;
 release=undefined;hold=true;lost=true;
 await page.getByRole('button',{name:'تأكيد الدعوة',exact:true}).click();
 await expect.poll(()=>typeof release).toBe('function');
 await expect(page.getByRole('status').filter({hasText:'جارٍ التحميل… بانتظار التأكيد'})).toBeVisible();
 await expect(page.getByRole('button',{name:'بانتظار التأكيد…',exact:true})).toBeDisabled();
 release();hold=false;
 await page.getByRole('button',{name:'التحقق من العملية الأصلية',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'تم تأكيد العملية الأصلية.'})).toBeVisible();
 assert.equal(creates,beforeArabic+1,'Arabic recovery does not create a replacement');
 // Allow the prior recovery toast to expire before checking a new one.
 await expect(page.getByRole('status').filter({hasText:'تم تأكيد العملية الأصلية.'})).toHaveCount(0,{timeout:12000});
 // Revocation must reconcile the original operation after a lost reply.
 await page.getByRole('button',{name:'إلغاء الدعوة',exact:true}).click();
 await expect(page.getByRole('heading',{name:'إلغاء هذه الدعوة',exact:true})).toBeVisible();
 await page.getByLabel('سبب الاختبار الخيالي',{exact:true}).fill('Synthetic invitation revoked');
 await page.getByRole('button',{name:'مراجعة إنهاء الصلاحية',exact:true}).click();
 await expect(page.getByRole('heading',{name:'مراجعة الصلاحية المحددة',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'العودة للمراجعة',exact:true}).click();
 await expect(page.getByLabel('سبب الاختبار الخيالي',{exact:true})).toHaveValue('Synthetic invitation revoked');
 assert.equal(revokes,0,'Returning from review does not revoke access');
 await page.getByRole('button',{name:'مراجعة إنهاء الصلاحية',exact:true}).click();
 lost=true;
 await page.getByRole('button',{name:'تأكيد العملية',exact:true}).click();
 await page.getByRole('button',{name:'التحقق من العملية الأصلية',exact:true}).click();
 await expect(page.getByRole('status').filter({hasText:'تم تأكيد العملية الأصلية.'})).toBeVisible();
 assert.equal(revokes,1,'Lost revocation reply reconciles without a second write');

 if(!reference)await checkAppointmentDirectory({browser,origin:url,out:evidence,domain:'guardians'});
 await checkAppointmentFollowup({browser,origin:url,out:evidence,domain:'guardians',baseline:process.env.APPOINTMENT_BASELINE==='1'});
 await writeFile(resolve(evidence,'ui-receipt.json'),JSON.stringify({reactMode:mode,creates,accepts,ends,resumeMetrics,errors,cases:['explicit Owner confirmation','language switch preserves draft without discard dialog','pending submit disabled','commit response loss and recovery','pre-send cancellation fence','stale cancellation notice reset','exact-recipient inspection Back restores focus without a server action in EN/AR at 1440x1000 and 390x844','selected player and branch, required email, and disabled review action checked in EN/AR at desktop and phone widths','exact-recipient 403 removes private and masked rows; EN/AR desktop/phone retry restores only the masked list','exact-recipient 401 clears stale context and private rows; EN/AR desktop/phone retry restores only the masked list','exact-recipient 503 preserves the authorized player context and hides private rows; EN/AR desktop/phone retry restores only the masked list','exact-recipient 500 removes private and masked rows; EN/AR desktop/phone retry restores only the masked list','exact-recipient network failure removes private and masked rows; EN/AR desktop/phone retry restores only the masked list','Owner invitation-list network failure hides stale recipient rows until authorized retry in EN/AR desktop/phone','fragment removed once in StrictMode','signed-out EN/AR invitation art and task layout, same-locale provider return, and account-access boundary at desktop and phone widths','EN/AR invitation review Back, Escape and Back to review restore trigger focus at 1440/390 without server requests','localized exchange failure without player access','Owner 503 masks rows until successful EN/AR retry','Owner 401 denies stale rows and restores only after successful EN/AR retry','recipient acceptance','minimal guardian projection','EN/AR320/360px no overflow; 720px reflow','coalesced clean return and draft retention','end access empty state','unavailable read never implies empty family','denial clears player','identity switch clears private projection','opaque operation-only session storage'],unverifiedCases:['Historical non-owner closeInspector route-push branch; no current reachable non-owner selected-inspector state'],scope:'Actual React/shared controls; synthetic session and transport. Separate SQL tests enforce actual policy.'},null,2)+'\n');
 console.log(JSON.stringify({guardianUi:'passed',reactMode:mode,creates,accepts,ends,errors}));
}finally{await browser.close();await new Promise(r=>server.close(r));}
