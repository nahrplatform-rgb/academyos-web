// Isolated real Next production routing over actual product components.
// Identity and API data are fictional adapters; this is not hosted authorization proof.
import {build} from 'esbuild';
import {chromium,expect} from '@playwright/test';
import {mkdtemp,mkdir,writeFile,readFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,relative,dirname,join} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkApexDay} from './apex_day.mjs';
import {checkPlayerRelationships} from './player_relationships.mjs';
import {checkApexContinuity} from './apex_continuity.mjs';
import {checkApexShell} from './apex_shell.mjs';
import {checkCalendarControls} from './calendar_controls.mjs';
import {checkCalendarRoster} from './calendar_roster.mjs';
import {checkOwnerEntry} from './owner_entry.mjs';
import {checkSetupShortcuts} from './setup_shortcuts.mjs';
import {checkOwnerTabResume,checkOwnerTabFocus} from './owner_tab_resume.mjs';
const continuityOnly=process.env.APEX_CONTINUITY_ONLY==='1';
const apexOnly=process.env.APEX_SHELL_ONLY==='1';
const guardianDestinationOnly=process.env.APEX_GUARDIAN_DESTINATION_ONLY==='1';
const sidebarOnly=process.env.EX07_SIDEBAR_CONTINUITY_ONLY==='1';
const calendarControlsOnly=process.env.EX07_CALENDAR_CONTROLS_ONLY==='1';
const calendarControlsBaseline=process.env.EX07_CALENDAR_CONTROLS_BASELINE==='1';
const ownerEntryOnly = process.env.EX07_OWNER_ENTRY_ONLY === '1';
const setupShortcutsOnly = process.env.EX07_SETUP_SHORTCUTS_ONLY === '1';
const tabResumeOnly = process.env.EX07_OWNER_TAB_RESUME_ONLY === '1';
const tabResumeBaseline = process.env.EX07_OWNER_TAB_RESUME_BASELINE === '1';
const localControlsBaseline=process.env.EX02_LOCAL_CONTROLS_BASELINE==='1';
const continuityBaseline=process.env.EX02_CONTINUITY_BASELINE==='1';
const planningBaseline=process.env.EX02_PLANNING_BASELINE==='1';
const baseline=process.env.EX02_BASELINE==='1';
const measureShell=process.env.EX02_SHELL_MEASURE==='1';
const measureReadOwner=process.env.EX02_READ_OWNER_MEASURE==='1';
const measureColdCalendar=process.env.EX04_COLD_MEASURE==='1';
const root=resolve(import.meta.dirname,'../..'),fixture=await mkdtemp(join(tmpdir(),'academyos-next-routing-'));
const tabResumeReference=process.env.EX07_OWNER_TAB_RESUME_REFERENCE;
if(tabResumeReference&&(!tabResumeOnly||!tabResumeBaseline))throw new Error('A WD-69 reference requires the focused baseline mode');
const evidence=resolve(process.env.UI_EVIDENCE_DIR||join(tmpdir(),'academyos-ex01-next'));
const relatedRoutes=[
 ['app/[locale]/workspace/[academy]/players/[player]/guardians/page.tsx','GuardianWorkspace','Guardians'],
 ['app/[locale]/workspace/[academy]/players/[player]/card/page.tsx','QrWorkspace','QR'],
 ['app/[locale]/workspace/[academy]/players/[player]/page.tsx','PlayerProfileLink','Profile'],
];
const planRoute='app/[locale]/workspace/[academy]/programs/[program]/[day]/page.tsx';
const continuityInputs=continuityOnly?['scripts/navigation/apex_continuity.mjs','scripts/navigation/test_next.mjs',
 'apps/web/src/'+planRoute,'apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx',
 'apps/web/src/components/apex/apex-appearance-studio.tsx','apps/web/src/components/apex/appearance-paint.tsx',
 'apps/web/src/lib/apex-appearance.ts','apps/web/src/lib/apex-appearance-schema.ts','apps/web/src/components/ui/confirm-dialog.tsx',
 'apps/web/src/components/workspace-navigation.ts','apps/web/src/components/owner-navigation.ts']:[];
const relatedInputs=apexOnly?['scripts/navigation/player_relationships.mjs',...relatedRoutes.map(([path])=>'apps/web/src/'+path),
 'apps/web/src/components/guardian-workspace.tsx','apps/web/src/components/qr-workspace.tsx',
 'apps/web/src/components/workspace-panes.tsx','apps/web/src/app/globals.css']:[];
const guardianDestinationInputs=guardianDestinationOnly?['scripts/navigation/test_next.mjs','apps/web/src/app/[locale]/workspace/[academy]/guardian/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/guardian/home/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/guardian/calendar/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/guardian/training/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/guardian/development/page.tsx','apps/web/src/components/guardian-workspace.tsx','apps/web/src/components/experience-workspace.tsx','apps/web/src/components/guardian-training-workspace.tsx','apps/web/src/components/development-workspace.tsx']:[];
// Next adapters from 9b74c593 exercise the EX02 components with their original props.
const legacy = ['workspace/page', 'platform/page', 'workspace/[academy]/players/page', 'workspace/[academy]/home/page', 'workspace/[academy]/calendar/page', 'workspace/[academy]/layout'];
const adapters = legacy.map(name => `scripts/navigation/legacy/app/[locale]/${name}.tsx`);
const inputs=Object.fromEntries(await Promise.all([...adapters,...continuityInputs,...relatedInputs,...guardianDestinationInputs,'scripts/navigation/test_next.mjs','scripts/navigation/apex_day.mjs','apps/web/src/components/schedule-briefing.tsx','apps/web/src/components/schedule-clock.tsx','apps/web/src/components/schedule-views.tsx','apps/web/src/components/workspace-panes.tsx','apps/web/src/app/globals.css','scripts/navigation/apex_shell.mjs','apps/web/src/components/apex/apex-command-search.tsx','apps/web/src/components/apex/apex-tabs.tsx','apps/web/src/components/workspace-shell-context.tsx','scripts/navigation/owner_entry.mjs','scripts/navigation/setup_shortcuts.mjs','apps/web/src/app/[locale]/workspace/[academy]/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/players/page.tsx','apps/web/src/components/people-workspace.tsx','apps/web/src/lib/config.ts','apps/web/src/app/[locale]/workspace/page.tsx','apps/web/src/app/[locale]/workspace/[academy]/home/page.tsx','apps/web/src/app/[locale]/platform/page.tsx','apps/web/src/app/[locale]/platform/layout.tsx','apps/web/src/components/onboarding-workspace.tsx','apps/web/src/components/workspace-shell.tsx','apps/web/src/components/workspace-layout.tsx','apps/web/src/components/workspace-runtime.tsx','apps/web/src/lib/workspace-read-owner.ts','apps/web/src/app/[locale]/workspace/[academy]/layout.tsx','apps/web/src/app/layout.tsx','apps/web/src/components/experience-workspace.tsx','apps/web/src/components/date-planning-workspace.tsx','apps/web/src/lib/visible-resume.ts','apps/web/src/components/program-workspace.tsx','apps/web/src/components/program-planning-workspace.tsx'].map(async p=>[p,createHash('sha256').update(await readFile(join(root,p))).digest('hex')])));
await mkdir(evidence,{recursive:true});
async function put(path,body){const p=join(fixture,path);await mkdir(dirname(p),{recursive:true});await writeFile(p,body);}
await symlink(join(root,'node_modules'),join(fixture,'node_modules'),'dir');
await put('package.json',JSON.stringify({name:'academyos-isolated-next-routing',private:true}));
await put('next.config.mjs','export default {devIndicators:false};');
await put('public/brand/academy-mark.svg',await readFile(join(root,'apps/web/public/brand/academy-mark.svg')));
await put('app/globals.css',await readFile(join(root,'apps/web/src/app/globals.css'),'utf8'));
await put('app/layout.jsx',`import './globals.css';export default function Layout({children}){return <html lang="en"><body>{children}</body></html>}`);
const clerk=((measureShell||measureReadOwner||continuityOnly)?`import React from 'react';let loaded=true,subject=(typeof document==='undefined'?null:(document.cookie.match(/(?:^|; )fixture-subject=([^;]*)/)||[])[1])||'user_synthetic_navigation';const listeners=new Set();if(typeof window!=='undefined')window.addEventListener('fixture-identity',e=>{loaded=e.detail!==false;if(typeof e.detail==='string')subject=e.detail;listeners.forEach(f=>f())});export function useUser(){const id=React.useSyncExternalStore(f=>{listeners.add(f);return()=>listeners.delete(f)},()=>loaded?subject:null,()=>subject);return {isLoaded:id!==null,isSignedIn:id!==null,user:id?{id}:undefined}}export function UserButton(){return <span>Fictional identity provider</span>}`:`import React from 'react';export function useUser(){return {isLoaded:true,isSignedIn:true,user:{id:'user_synthetic_navigation'}}}export function UserButton(){return <span>Fictional routing test account</span>}`)+
  `export function SignInButton({children}){return children}export function SignUpButton({children}){return children}`;
if(tabResumeReference)inputs['apps/web/src/components/experience-workspace.tsx']=createHash('sha256').update(await readFile(tabResumeReference)).digest('hex');
const relatedExports=apexOnly?`export {default as Guardians} from '${root}/apps/web/src/components/guardian-workspace.tsx';export {default as GuardianWorkspace} from '${root}/apps/web/src/components/guardian-workspace.tsx';
 export {default as QR} from '${root}/apps/web/src/components/qr-workspace.tsx';`:guardianDestinationOnly||measureReadOwner?`export {default as GuardianWorkspace} from '${root}/apps/web/src/components/guardian-workspace.tsx';
 export {default as GuardianTrainingWorkspace} from '${root}/apps/web/src/components/guardian-training-workspace.tsx';
 export {default as DevelopmentWorkspace} from '${root}/apps/web/src/components/development-workspace.tsx';`:'';
const bundled=await build({stdin:{contents:`${relatedExports}export {default as Onboarding} from '${root}/apps/web/src/components/onboarding-workspace.tsx';export {default as Commerce} from '${root}/apps/web/src/components/platform-commerce-workspace.tsx';export {default as People} from '${root}/apps/web/src/components/people-workspace.tsx';export {default as Runtime} from '${root}/apps/web/src/components/workspace-runtime.tsx';export {PersistentWorkspaceShell} from '${root}/apps/web/src/components/workspace-shell-context.tsx';export {ToastProvider} from '${root}/apps/web/src/components/ui/toast.tsx';export {ConfirmDialogProvider} from '${root}/apps/web/src/components/ui/confirm-dialog.tsx';export {UserButton} from '@clerk/nextjs';export {default as Experience} from '${root}/apps/web/src/components/experience-workspace.tsx';export {default as ProgramPlanning} from '${root}/apps/web/src/components/program-planning-workspace.tsx';export {default as Programs} from '${root}/apps/web/src/components/program-workspace.tsx';export {default as Planning} from '${root}/apps/web/src/components/date-planning-workspace.tsx';`,resolveDir:root,loader:'tsx'},tsconfig:join(root,'apps/web/tsconfig.json'),bundle:true,write:false,format:'esm',jsx:'automatic',external:['react','react-dom','next/*'],banner:{js:'"use client";'},plugins:[{name:'synthetic-identity-only',setup(b){if(measureShell)b.onLoad({filter:/workspace-shell\.tsx$/},async args=>{let source=await readFile(args.path,'utf8');source=source.replace('import { useRef,','import { useEffect, useRef,');source=source.replace('export default function WorkspaceShell(props:Props){','export default function WorkspaceShell(props:Props){useEffect(()=>{const counts=window.__shellProbe??={mounts:0,unmounts:0};counts.mounts++;return()=>{counts.unmounts++;};},[]);');return {contents:source,loader:'tsx',resolveDir:dirname(args.path)};});if(measureReadOwner)b.onLoad({filter:/workspace-runtime\.tsx$/},async args=>{let source=await readFile(args.path,'utf8');source=source.replace('  const owner = useMemo',`  useEffect(()=>{const p=window.__readOwnerProbe??={mounts:0,unmounts:0};p.mounts++;return()=>{p.unmounts++;};},[]);\n  const owner = useMemo`);return {contents:source,loader:'tsx',resolveDir:dirname(args.path)};});b.onResolve({filter:/^@clerk\/nextjs$/},()=>({path:'clerk',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:clerk,loader:'tsx'}));if(!baseline&&!guardianDestinationOnly)b.onLoad({filter:/experience-workspace\.tsx$/},async args=>{let source=await readFile(tabResumeReference??args.path,'utf8');const marker='const item=scene.current?.querySelector<HTMLAnchorElement>(`[data-owner-today-task="${id}"]`);';if(!source.includes(marker))throw new Error('routed-return negative-control injection point missing from experience-workspace.tsx');source=source.replace(marker,'const item=globalThis.__breakProgramReturn===true?null:scene.current?.querySelector<HTMLAnchorElement>(`[data-owner-today-task="${id}"]`);');return {contents:source,loader:'tsx',resolveDir:dirname(args.path)};});}}]});
await put('product-fixture.jsx',bundled.outputFiles[0].text);
const replaceProviderImports=(source,imp)=>source.replace(
 /from ['"]@\/components\/(ui\/toast|ui\/confirm-dialog|workspace-shell-context)['"]/g,`from '${imp}'`);
const academy='00000000-0000-4000-8000-000000000001',program='00000000-0000-4000-8000-000000000002',day='2026-11-01';
{
 const path='app/[locale]/workspace/[academy]/layout.tsx',imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 const actual=await readFile(join(root,'scripts/navigation/legacy',path),'utf8');
 const from=file=>'./'+relative(dirname(join(fixture,path)),join(fixture,file));
 // Keep the EX02 shared layout in the fixture, with the same fictional
 // identity used by its page components. The providers and shell are real.
 await put(path,replaceProviderImports(actual,imp)
  // The continuity case uses a local UserButton and an intercepted appearance store.
  .replace('authenticationConfigured(process.env)',continuityOnly?'true':'authenticationConfigured(process.env)')
  .replace("'@clerk/nextjs/server'",JSON.stringify(from('fixture-auth.js')))
  .replace("'@/lib/config'",JSON.stringify(from('fixture-config')))
  .replace("'@/lib/onboarding'",JSON.stringify(from('fixture-onboarding')))
  .replace("import WorkspaceRuntime from '@/components/workspace-runtime';",`import {Runtime as WorkspaceRuntime} from '${imp}';`)
  .replace("from '@clerk/nextjs'",`from '${imp}'`)
  // The read-owner mode proves the document re-renders for the session that
  // requests it, so this fixture layout must not be served from a build-time cache.
  .concat(measureReadOwner?"\nexport const dynamic='force-dynamic';\n":''));
}
if(sidebarOnly || apexOnly){
 const path='app/[locale]/platform/layout.tsx';
 const imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 const config='./'+relative(dirname(join(fixture,path)),join(fixture,'fixture-config'));
 const actual=await readFile(join(root,'apps/web/src',path),'utf8');
 await put(path,replaceProviderImports(actual,imp)
  .replace("'@clerk/nextjs'",`'${imp}'`)
  .replace("'@/lib/config'",`'${config}'`));
}
if(measureReadOwner){
 const path='app/[locale]/workspace/[academy]/read-probe/page.jsx',imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 await put(path,`import {Experience} from '${imp}';export default async function Page({params}){const p=await params;return <><Experience locale={p.locale} academy={p.academy} role="owner"/><Experience locale={p.locale} academy={p.academy} role="owner"/></>}`);
}

// Copy the real route entry points. Adapt only identity and module resolution
// in this temporary app; these routes still parse their actual parameters.
await put('fixture-auth.js', measureReadOwner||continuityOnly
 ? "import { cookies } from 'next/headers';\nexport const auth = {protect: async () => ({userId: (await cookies()).get('fixture-subject')?.value || 'user_synthetic_navigation'})};"
 : "export const auth = {protect: async () => ({userId: 'user_synthetic_navigation'})};");
await put('fixture-onboarding.ts', await readFile(join(root, 'apps/web/src/lib/onboarding.ts'), 'utf8'));
await put('fixture-config.ts', await readFile(join(root, 'apps/web/src/lib/config.ts'), 'utf8'));
await put('fixture-experience-format.ts', await readFile(join(root, 'apps/web/src/lib/experience-format.ts'), 'utf8'));
for (const [path, component, exported] of [
 ...(apexOnly?relatedRoutes:[]),
 ...(continuityOnly?[[planRoute,'DatePlanningWorkspace','Planning']]:[]),
 ['app/[locale]/workspace/page.tsx', 'OnboardingWorkspace', 'Onboarding'],
 ['app/[locale]/workspace/[academy]/page.tsx', 'OnboardingWorkspace', 'Onboarding'],
 ['app/[locale]/workspace/[academy]/players/page.tsx', 'PeopleWorkspace', 'People'],
 ['app/[locale]/workspace/[academy]/home/page.tsx', 'ExperienceWorkspace', 'Experience'],
 ['app/[locale]/workspace/[academy]/calendar/page.tsx', 'ExperienceWorkspace', 'Experience'],
 ...(apexOnly || measureReadOwner ? [
  ['app/[locale]/workspace/[academy]/trainer/home/page.tsx', 'ExperienceWorkspace', 'Experience'],
  ['app/[locale]/workspace/[academy]/guardian/page.tsx', 'GuardianWorkspace', 'GuardianWorkspace'],
 ] : []),
 ['app/[locale]/platform/page.tsx', 'OnboardingWorkspace', 'Onboarding'],
 ...(guardianDestinationOnly ? [
  ['app/[locale]/workspace/[academy]/guardian/page.tsx', 'GuardianWorkspace', 'GuardianWorkspace'],
  ['app/[locale]/workspace/[academy]/guardian/home/page.tsx', 'ExperienceWorkspace', 'Experience'],
  ['app/[locale]/workspace/[academy]/guardian/calendar/page.tsx', 'ExperienceWorkspace', 'Experience'],
  ['app/[locale]/workspace/[academy]/guardian/training/page.tsx', 'GuardianTrainingWorkspace', 'GuardianTrainingWorkspace'],
  ['app/[locale]/workspace/[academy]/guardian/development/page.tsx', 'DevelopmentWorkspace', 'DevelopmentWorkspace'],
 ] : []),
 ...(sidebarOnly ? [
  ['app/[locale]/platform/commerce/page.tsx', 'PlatformCommerceWorkspace', 'Commerce'],
  ...['trainer','guardian'].flatMap(role=>['home','calendar'].map(screen=>[
   `app/[locale]/workspace/[academy]/${role}/${screen}/page.tsx`, 'ExperienceWorkspace', 'Experience',
  ])),
 ] : []),
]) {
 const directory = dirname(join(fixture, path));
 const from = file => './' + relative(directory, join(fixture, file));
 // These routes now mount Apex. Preserve the original Next adapters for the
 // EX02 workspace components under test, including their guards and props.
 const source = await readFile(join(root, adapters.includes('scripts/navigation/legacy/' + path) ? 'scripts/navigation/legacy' : 'apps/web/src', path), 'utf8');
 await put(path, replaceProviderImports(source,from('product-fixture.jsx'))
  .replace(/(['"])@clerk\/nextjs\/server\1/, JSON.stringify(from('fixture-auth.js')))
  .replace(new RegExp(`import ${component}\\s+from\\s*['"]@/components/[^'"]+['"];`),
   `import {${exported} as ${component}} from "${from('product-fixture.jsx')}";`)
  .replace(/(['"])@\/lib\/onboarding\1/, JSON.stringify(from('fixture-onboarding')))
  .replace(/(['"])@\/lib\/class-media-store\1/, JSON.stringify(join(root, 'apps/web/src/lib/class-media-store')))
  .replace("'@/lib/experience-format'", JSON.stringify(from('fixture-experience-format')))
  .replace("'@/lib/config'", JSON.stringify(from('fixture-config'))));
}
if(!continuityOnly){
 const path='app/[locale]/workspace/[academy]/programs/[program]/[day]/page.jsx',imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 await put(path,`import {Planning} from '${imp}';export default async function Page({params,searchParams}){const p=await params,q=await searchParams;return <Planning locale={p.locale} academy={p.academy} program={p.program} day={p.day} from={q.from} returnTo={q.return==='calendar'?'calendar':q.return==='home'?'home':undefined}/>}`);
}
for(const suffix of ['','/[program]']){
 const path=`app/[locale]/workspace/[academy]/programs${suffix}/page.jsx`,imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 await put(path,`import {Programs} from '${imp}';export default async function Page({params}){const p=await params;return <Programs locale={p.locale} academy={p.academy} initialProgram={p.program}/>}`);
}
{
 const path='app/[locale]/workspace/[academy]/programs/[program]/plan/page.jsx',imp='./'+relative(dirname(join(fixture,path)),join(fixture,'product-fixture.jsx'));
 await put(path,`import {ProgramPlanning} from '${imp}';export default async function Page({params}){const p=await params;return <ProgramPlanning locale={p.locale} academy={p.academy} program={p.program}/>}`);
}
const context={academy_id:academy,academy_name:'Fictional Routing Academy',branch_name:'Main Demo Branch',branch_id:academy,timezone:'Africa/Cairo',today:day};
const session={id:program,program,day,date:day,starts_at:day+'T15:00:00Z',ends_at:day+'T16:00:00Z',title:'Fictional Routing Session',branch:'Main Demo Branch',sport:'Football',sport_ar:'كرة القدم',timezone:'Africa/Cairo',state:'draft',published:false,capacity:18,roster_count:0};
await put('app/api/experience/route.js',`const context=${JSON.stringify(context)},item=${JSON.stringify(session)},programTask={id:'${program}',kind:'program'};function contextFor(academyId){return academyId===context.academy_id?context:{...context,academy_id:academyId,academy_name:academyId==='00000000-0000-4000-8000-000000000002'?'Fictional Routing Academy B':'Fictional Routing Academy'};}export async function POST(req){const b=await req.json();const first=b.action==='owner_current_calendar'?'${day}':b.from,last=b.action==='owner_current_calendar'?(b.view==='month'?'2026-12-12':'2026-11-07'):b.to;const completed=globalThis.__fixtureProgramCompleted===true;const current=contextFor(b.academy);let data;if(b.action==='owner_home'){data={context,as_of:'2026-11-01T12:00:00Z',panels:{today:{state:'ready',items:[item],count:1},unfinished_programs:completed?{state:'ready',count:0}:{state:'ready',count:1,tasks:[programTask]}}};}else if(b.action==='trainer_home'||b.action==='guardian_home'){data={context:current,as_of:'2026-11-01T12:00:00Z',panels:{today:{state:'ready',items:[item],count:1},next_session:{state:'ready',item},latest_feedback:{state:'ready',item:{id:item.id,title:'Synthetic published feedback'}}}};}else{data={context:current,as_of:'2026-11-01T12:00:00Z',anchor:'${day}',from:first,to:last,total:1,items:[item],more:false,next:null};}return Response.json({data});}`);
await put('app/api/people/route.js', 'export function POST(){return Response.json({error:"unavailable"},{status:503});}');
await put('app/api/onboarding/route.js', 'export function POST(){return Response.json({error:"unavailable"},{status:503});}');
await put('app/api/fixture-state/route.js',`export async function GET(req){const value=new URL(req.url).searchParams.get('completed');if(value==='1')globalThis.__fixtureProgramCompleted=true;else if(value==='0')globalThis.__fixtureProgramCompleted=false;return Response.json({completed:globalThis.__fixtureProgramCompleted===true});}`);
await put('app/api/planning/route.js',`const context=${JSON.stringify(context)};export async function POST(req){const b=await req.json();if(!['read','dates'].includes(b.action))return Response.json({error:'test_read_only'},{status:403});const data=b.action==='read'?{context,program:'${program}',name:'Fictional Routing Session',day:'${day}',start:'17:00',end:'18:00',timezone:'Africa/Cairo',version:0,schedule_version:1,capacity:null,trainer:null,count:0,players:[],more:false}:{items:[],more:false};return Response.json({data});}`);
const programRecord={id:program,definition:{name:'Fictional Routing Program',from:day,to:day,rules:[{day:0,start:'17:00',end:'18:00'}]},timezone:'Africa/Cairo',state:'ready',completed:1,prepared:1,version:1,context_version:1,total:1,windows:1,failure:null,failure_date:null};
await put('app/api/programs/route.js',`const context=${JSON.stringify({...context,sport_name:'Football',sport_name_ar:'كرة القدم',version:1})},program=${JSON.stringify(programRecord)};export async function POST(req){const b=await req.json();if(!['list','read'].includes(b.action))return Response.json({error:'test_read_only'},{status:403});return Response.json({data:b.action==='list'?{context,items:[program],more:false}:{context,program,dates:[{date:'${day}',start:'17:00',end:'18:00',utcStart:'${day}T15:00:00Z',utcEnd:'${day}T16:00:00Z'}]}});}`);
await put('app/api/program-planning/route.js',`const context=${JSON.stringify({...context,sport_name:'Football',sport_name_ar:'كرة القدم',version:1})},program=${JSON.stringify(programRecord)};export async function POST(req){const b=await req.json();if(!['context','list'].includes(b.action))return Response.json({error:'test_read_only'},{status:403});return Response.json({data:b.action==='context'?{context,program,dates:[{date:'${day}'}]}:{items:[],more:false}});}`);
const next=join(root,'node_modules/next/dist/bin/next');let log='';
async function run(args){const child=spawn(process.execPath,[next,...args],{cwd:fixture,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});child.stdout.on('data',s=>log+=s);child.stderr.on('data',s=>log+=s);return new Promise((resolve,reject)=>child.on('close',c=>c===0?resolve():reject(new Error(`Next ${args[0]} exited ${c}\n${log.slice(-3000)}`))));}
let server,browser;
try{
 await run(['build','--webpack']);
 const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));const origin=`http://127.0.0.1:${port}`;
 server=spawn(process.execPath,[next,'start','--port',String(port),'--hostname','127.0.0.1'],{cwd:fixture,env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});server.stdout.on('data',s=>log+=s);server.stderr.on('data',s=>log+=s);
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin+'/en/workspace/'+academy+'/home')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready,'isolated Next server ready');
 browser=await chromium.launch();
 if(guardianDestinationOnly){
  const linkedPlayer={id:program,display_name:'Alex Demo',branch_name:'Main Demo Branch'};
  const calls=[],errors=[];
  for(const locale of ['en','ar']){
   const ar=locale==='ar';
   for(const width of [1440,390]){
    const page=await browser.newPage({viewport:{width,height:width===390?844:960}});
    page.on('pageerror',error=>errors.push(error.message));
    let selectedCalendarEvent;
    await page.route('**/api/guardians',async route=>{
     const body=route.request().postDataJSON();calls.push({endpoint:'guardians',...body});
     if(body.action==='links')return route.fulfill({json:{data:{items:[linkedPlayer],more:false}}});
     return route.fulfill({status:403,json:{error:'denied'}});
    });
    await page.route('**/api/experience',async route=>{
     const body=route.request().postDataJSON();calls.push({endpoint:'experience',...body});
     if(!['guardian_calendar','guardian_home'].includes(body.action))return route.fulfill({status:403,json:{error:'test_read_only'}});
     const date=body.from||context.today;
     const event={id:'00000000-0000-4000-8000-000000000003',program:'00000000-0000-4000-8000-000000000004',day:date,date,title:'Synthetic Guardian Session',branch:'Main Demo Branch',sport:'Football',sport_ar:'كرة القدم',starts_at:`${date}T15:00:00Z`,ends_at:`${date}T16:00:00Z`,timezone:'Africa/Cairo',state:'published',published:true,capacity:18,roster_count:1};
     selectedCalendarEvent=event;
     if(body.action==='guardian_calendar')return route.fulfill({json:{data:{context,as_of:'2026-11-01T12:00:00Z',anchor:date,from:date,to:body.to,total:1,items:[event],more:false,next:null}}});
     return route.fulfill({json:{data:{context,as_of:'2026-11-01T12:00:00Z',panels:{today:{state:'ready',count:1,items:[event],more:false},next_session:{state:'ready',item:event},latest_feedback:{state:'ready',item:{id:event.id,title:'Synthetic published feedback'}}}}}});
    });
    const start=`/${locale}/workspace/${academy}/guardian`;
    const calendar=`/${locale}/workspace/${academy}/guardian/calendar`;
    try{
     await page.goto(origin+start);
     await expect(page.getByRole('heading',{name:ar?'اللاعبون المرتبطون بك':'Your linked players',exact:true})).toBeVisible();
     await expect(page.getByText('Alex Demo',{exact:true})).toBeVisible();
     await page.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).click();
     await page.waitForURL(value=>value.pathname===calendar&&value.searchParams.get('link')===program);
     await expect(page.getByRole('heading',{name:ar?'تقويم التدريب':'Training calendar',exact:true})).toBeVisible();
     await expect(page.getByLabel(ar?'اللاعب':'Player')).toHaveValue(program);
     await expect(page.getByText('Synthetic Guardian Session',{exact:true})).toBeVisible();
     assert.ok(calls.some(call=>call.endpoint==='experience'&&call.action==='guardian_calendar'&&call.link===program),'Calendar route reads only for the selected linked player');
     assert.equal(await page.locator('.app-scene').evaluate(node=>getComputedStyle(node).direction),ar?'rtl':'ltr');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Guardian calendar fits ${locale} ${width}px`);
     await page.screenshot({path:join(evidence,`guardian-calendar-${locale}-${width}.png`),fullPage:true});

     const trainingCalls=[];
     const trainingContext={link:program,player:program,name:'Alex Demo',branch:'Main Demo Branch',academy,academy_name:'Fictional Routing Academy'};
     assert.ok(selectedCalendarEvent,'The selected Calendar session is available to the destination test');
     const trainingEvent={id:selectedCalendarEvent.id,date:selectedCalendarEvent.date,starts_at:selectedCalendarEvent.starts_at,ends_at:selectedCalendarEvent.ends_at,title:selectedCalendarEvent.title,branch:selectedCalendarEvent.branch,sport:selectedCalendarEvent.sport,sport_ar:selectedCalendarEvent.sport_ar,timezone:selectedCalendarEvent.timezone,status:'present',corrected:false,updated_at:null};
     await page.route('**/api/guardian-training',async route=>{
      const body=route.request().postDataJSON();trainingCalls.push(body);calls.push({endpoint:'guardian-training',...body});
      if(body.action==='links')return route.fulfill({json:{data:{items:[{id:program,display_name:'Alex Demo',branch_name:'Main Demo Branch',academy_name:'Fictional Routing Academy'}],more:false}}});
      if(body.action==='schedule')return route.fulfill({json:{data:{context:trainingContext,from:body.from,to:'2026-11-07',items:[trainingEvent],more:false,next:trainingEvent}}});
      if(body.action==='detail')return route.fulfill({json:{data:{context:trainingContext,item:trainingEvent}}});
      return route.fulfill({status:403,json:{error:'test_read_only'}});
     });
     await page.getByRole('button',{name:/Synthetic Guardian Session/}).click();
     await page.getByRole('link',{name:ar?'فتح تدريبات اللاعب':'Open player training',exact:true}).click();
     const training=`/${locale}/workspace/${academy}/guardian/training`;
     await page.waitForURL(value=>value.pathname===training&&value.searchParams.get('link')===program&&value.searchParams.get('event')===selectedCalendarEvent.id&&value.searchParams.get('from')===selectedCalendarEvent.date);
     await expect(page.getByRole('heading',{name:ar?'التدريبات والحضور':'Training & attendance',exact:true})).toBeVisible();
     await expect(page.getByLabel(ar?'اللاعب المرتبط':'Linked player')).toHaveValue(program);
     await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
     const trainingDetails=width===390
      ?page.getByRole('dialog',{name:ar?'تفاصيل التدريب':'Session details'})
      :page.getByRole('complementary',{name:ar?'التفاصيل والإجراءات السياقية':'Contextual details and actions'});
     await expect(trainingDetails.getByRole('heading',{name:'Synthetic Guardian Session',exact:true})).toBeVisible();
     await expect(trainingDetails.getByText(ar?'حاضر':'Present',{exact:true})).toBeVisible();
     assert.ok(trainingCalls.some(call=>call.action==='schedule'&&call.link===program&&call.from===selectedCalendarEvent.date),'Training reads the selected linked player and event date');
     assert.ok(trainingCalls.some(call=>call.action==='detail'&&call.link===program&&call.event===selectedCalendarEvent.id),'Training reads only the selected event for that player');
     assert.ok(trainingCalls.every(call=>['links','schedule','detail'].includes(call.action)),'Training destination performs no mutation');
     assert.equal(await page.locator('.app-scene').evaluate(node=>getComputedStyle(node).direction),ar?'rtl':'ltr');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Guardian training fits ${locale} ${width}px`);
     await page.screenshot({path:join(evidence,`guardian-training-${locale}-${width}.png`),fullPage:true});
     await page.goBack();
     await page.waitForURL(value=>value.pathname===calendar&&value.searchParams.get('link')===program);
     await expect(page.getByRole('heading',{name:ar?'تقويم التدريب':'Training calendar',exact:true})).toBeVisible();
     await expect(page.getByRole('button',{name:/Synthetic Guardian Session/})).toHaveAttribute('aria-pressed','true');
     await page.screenshot({path:join(evidence,`guardian-training-return-calendar-${locale}-${width}.png`),fullPage:true});
     await page.goBack();
     await page.waitForURL(value=>value.pathname===start);
     await expect(page.getByRole('heading',{name:ar?'اللاعبون المرتبطون بك':'Your linked players',exact:true})).toBeVisible();
     await expect(page.getByText('Alex Demo',{exact:true})).toBeVisible();
     await page.screenshot({path:join(evidence,`guardian-calendar-return-${locale}-${width}.png`),fullPage:true});

     const home=`/${locale}/workspace/${academy}/guardian/home`;
     await page.locator(`a[href="${home}?link=${program}"]:visible`).first().click();
     await page.waitForURL(value=>value.pathname===home&&value.searchParams.get('link')===program);
     await expect(page.getByRole('heading',{name:ar?'آخر ملاحظات منشورة':'Latest published feedback',exact:true})).toBeVisible();
     const developmentCalls=[];
     const publication={id:selectedCalendarEvent.id,revision:2,fields:{strengths:'Synthetic strengths',focus:'Synthetic focus',next:'Synthetic next steps'},language:locale,created_at:'2026-11-02T12:00:00Z',context:{name:'Alex Demo',title:'Synthetic Guardian Session',branch:'Main Demo Branch',sport:'Football',timezone:'Africa/Cairo',starts_at:selectedCalendarEvent.starts_at,ends_at:selectedCalendarEvent.ends_at,schema:'v1'}};
     await page.route('**/api/development',async route=>{
      const body=route.request().postDataJSON();developmentCalls.push(body);calls.push({endpoint:'development',...body});
      if(body.action==='family_list')return route.fulfill({json:{data:{items:[{id:selectedCalendarEvent.id,name:'Alex Demo',title:'Synthetic published feedback',branch:'Main Demo Branch',sport:'Football',starts_at:selectedCalendarEvent.starts_at,timezone:'Africa/Cairo'}],more:false,context:{name:'Alex Demo'}}}});
      if(body.action==='family_detail')return route.fulfill({json:{data:publication}});
      return route.fulfill({status:403,json:{error:'test_read_only'}});
     });
     await page.locator('.experience-task-card.module-development').getByRole('link',{name:ar?'فتح التفاصيل':'Open details',exact:true}).click();
     const development=`/${locale}/workspace/${academy}/guardian/development`;
     await page.waitForURL(value=>value.pathname===development&&value.searchParams.get('link')===program&&value.searchParams.get('assessment')===selectedCalendarEvent.id);
     await expect(page.getByRole('heading',{name:ar?'تطور اللاعبين':'Player development',exact:true})).toBeVisible();
     await expect(page.getByRole('heading',{name:'Alex Demo',exact:true})).toBeVisible();
     await expect(page.getByText('Synthetic strengths',{exact:true})).toBeVisible();
     await expect(page.getByText('Synthetic focus',{exact:true})).toBeVisible();
     await expect(page.getByText('Synthetic next steps',{exact:true})).toBeVisible();
     await expect(page.getByText('Synthetic private note',{exact:true})).toHaveCount(0);
     assert.ok(developmentCalls.some(call=>call.action==='family_list'&&call.link===program),'Development list remains scoped to the selected link');
     assert.ok(developmentCalls.some(call=>call.action==='family_detail'&&call.link===program&&call.assessment===selectedCalendarEvent.id),'Development reads only the selected published assessment');
     assert.ok(developmentCalls.every(call=>['family_list','family_detail'].includes(call.action)),'Development destination performs no mutation');
     assert.equal(await page.locator('.app-scene').evaluate(node=>getComputedStyle(node).direction),ar?'rtl':'ltr');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Guardian development fits ${locale} ${width}px`);
     await page.screenshot({path:join(evidence,`guardian-development-${locale}-${width}.png`),fullPage:true});
     await page.goBack();
     await page.waitForURL(value=>value.pathname===home&&value.searchParams.get('link')===program);
     await expect(page.getByRole('heading',{name:ar?'آخر ملاحظات منشورة':'Latest published feedback',exact:true})).toBeVisible();
     await page.screenshot({path:join(evidence,`guardian-development-return-home-${locale}-${width}.png`),fullPage:true});
    }finally{await page.close();}
   }
   const response=await browser.newPage();
   const badLink=await response.goto(origin+`/${locale}/workspace/${academy}/guardian/calendar?link=not-a-uuid`);
   assert.equal(badLink?.status(),404,'Invalid Guardian Calendar link IDs are rejected by the actual route');
   const badTraining=await response.goto(origin+`/${locale}/workspace/${academy}/guardian/training?link=not-a-uuid&event=not-a-uuid`);
   assert.equal(badTraining?.status(),404,'Invalid Guardian Training link/event IDs are rejected by the actual route');
   const orphanEvent=await response.goto(origin+`/${locale}/workspace/${academy}/guardian/training?event=${program}`);
   assert.equal(orphanEvent?.status(),404,'A Guardian Training event without its linked player is rejected by the actual route');
   await response.close();
  }
  const guardianReads=calls.filter(call=>call.endpoint==='guardians');
  assert.ok(guardianReads.length>=8&&guardianReads.every(call=>call.action==='links'),'Guardian route performs only scoped link reads');
  assert.ok(calls.filter(call=>call.endpoint==='experience').every(call=>['guardian_calendar','guardian_home'].includes(call.action)),'The route check performed no mutations');
  assert.deepEqual(errors,[]);
  assert.ok(calls.filter(call=>call.endpoint==='guardian-training').every(call=>['links','schedule','detail'].includes(call.action)),'Guardian Training performed only read actions');
  assert.ok(calls.filter(call=>call.endpoint==='development').every(call=>['family_list','family_detail'].includes(call.action)),'Guardian Development performed only family read actions');
  await writeFile(join(evidence,'guardian-calendar-routes.json'),JSON.stringify({status:'passed',runtime:process.version,inputs,viewports:[1440,390],locales:['en','ar'],selectedLink:program,selectedEvent:'00000000-0000-4000-8000-000000000003',invalidCalendarLinkStatus:404,invalidTrainingLinkEventStatus:404,orphanTrainingEventStatus:404,calls,errors,scope:'actual Next route entry points and product components with synthetic identity and read-only fictional APIs; not hosted authorization or provider evidence'},null,2)+'\n');
  console.log('PASS Apex Guardian Calendar, Training and Development routes, selected records, guards and return in EN/AR desktop/phone');
 } else if(process.env.APEX_ROSTER_ONLY==='1'){
  await checkCalendarRoster(browser,origin,context,evidence);
 } else if(continuityOnly){
  await writeFile(join(evidence,'apex-inputs.json'),JSON.stringify(inputs,null,2));
  await checkApexContinuity(browser,origin,context,session,evidence);
 } else if(process.env.APEX_DAY_ONLY==='1'){
  await writeFile(join(evidence,'apex-inputs.json'),JSON.stringify(inputs,null,2));
  await checkApexDay(browser,origin,context,session,evidence);
 } else if(apexOnly){
  await writeFile(join(evidence,'apex-inputs.json'),JSON.stringify(inputs,null,2));
  await checkPlayerRelationships(browser,origin,context,evidence);
  if(process.env.APEX_PLAYER_RELATIONSHIPS_ONLY!=='1')await checkApexShell(browser,origin,context,session,evidence);
 } else if(sidebarOnly){
  for(const locale of ['en','ar']){
   const academyPath=`/${locale}/workspace/${academy}`;
   const platformPath=`/${locale}/platform`;
   const routes=[
    ['Platform Owner', platformPath, platformPath+'/commerce'],
    ['Academy Owner', academyPath+'/home', academyPath+'/calendar'],
    ['Trainer', academyPath+'/trainer/home', academyPath+'/trainer/calendar'],
    ['Guardian', academyPath+'/guardian/home', academyPath+'/guardian/calendar'],
   ];
   for(const [portal, home, next] of routes){
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    try{
     await page.goto(origin+home);
     const rail=page.locator('.workspace-sidebar .workspace-navigation');
     const original=await rail.elementHandle();
     assert.ok(original, portal+' visible rail');
     const nextLink=rail.locator(`a[href^="${next}"]`).first();
     await nextLink.click();
     await page.waitForURL(url=>url.pathname===next);
     await expect(nextLink).toHaveAttribute('aria-current','page');
     assert.ok(await original.evaluate(node=>node.isConnected), portal+' rail stays mounted');
     const homeLink=rail.locator(`a[href="${home}"],a[href^="${home}?"]`).first();
     await homeLink.focus();
     await page.keyboard.press('Enter');
     await page.waitForURL(url=>url.pathname===home);
     await expect(homeLink).toHaveAttribute('aria-current','page');
     assert.ok(await original.evaluate(node=>node.isConnected), portal+' rail stays mounted on keyboard return');
    } finally { await page.close(); }
   }
  }
  console.log('PASS WD-58/68: shared sidebar survives navigation and keyboard return for four portals in EN and AR');
 } else {
 if(calendarControlsOnly||(!ownerEntryOnly&&!setupShortcutsOnly&&!tabResumeOnly&&!baseline&&!planningBaseline&&!continuityBaseline&&!localControlsBaseline)){
  const result=await checkCalendarControls(browser,origin,context,session,{baseline:calendarControlsBaseline,evidence});
  const extraInputs=Object.fromEntries(await Promise.all(['scripts/navigation/test_next.mjs','scripts/navigation/calendar_controls.mjs','apps/web/src/lib/experience-format.ts','apps/web/src/app/globals.css'].map(async p=>[p,createHash('sha256').update(await readFile(join(root,p))).digest('hex')])));
  await writeFile(join(evidence,'calendar-controls.json'),JSON.stringify({runtime:process.version,inputs:{...inputs,...extraInputs},...result},null,2)+'\n');
  if(!calendarControlsBaseline)assert.deepEqual(result.gaps,[]);
  console.log(`WD-70 Calendar: ${result.cases.length} cases, ${result.gaps.length} gaps`);
 }
 if (!calendarControlsOnly && !setupShortcutsOnly && !tabResumeOnly && !baseline && !planningBaseline && !continuityBaseline && !localControlsBaseline) {
  const ownerEntry = await checkOwnerEntry(browser, origin, context, session);
  await writeFile(join(evidence, 'owner-entry.json'), JSON.stringify({...ownerEntry, inputs}, null, 2) + '\n');
  assert.deepEqual(ownerEntry.gaps, [], 'WD-01 owner entry gaps');
  console.log('PASS WD-01: 12 Owner entry, return and recovery cases in EN/AR');
 }
 if (!calendarControlsOnly && !ownerEntryOnly && !tabResumeOnly && !baseline && !planningBaseline && !continuityBaseline && !localControlsBaseline) {
  const setupShortcuts = await checkSetupShortcuts(browser, origin, context, session);
  await writeFile(join(evidence, 'setup-shortcuts.json'), JSON.stringify({...setupShortcuts, inputs}, null, 2) + '\n');
  assert.deepEqual(setupShortcuts.gaps, [], 'WD-68 Owner setup shortcuts');
  console.log('PASS WD-68: Owner setup shortcuts and guarded return in EN/AR');
 }
 if (tabResumeOnly || (measureReadOwner && !ownerEntryOnly && !setupShortcutsOnly && !baseline && !planningBaseline && !continuityBaseline && !localControlsBaseline)) {
  const tabResume=await checkOwnerTabResume(browser,origin,context,session);
  const tabBrowser=await chromium.launch({channel:'chromium'});
  try{tabResume.nativeFocus=await checkOwnerTabFocus(tabBrowser,origin,context,session);}
  finally{await tabBrowser.close();}
  const paths=['scripts/navigation/test_next.mjs','scripts/navigation/owner_tab_resume.mjs',
   'apps/web/src/app/[locale]/workspace/[academy]/calendar/page.tsx','apps/web/src/components/workspace-panes.tsx',
   'apps/web/src/lib/experience-format.ts','apps/web/src/app/globals.css'];
  const extraInputs=Object.fromEntries(await Promise.all(paths.map(async path=>[path,createHash('sha256').update(await readFile(join(root,path))).digest('hex')])));
  await writeFile(join(evidence,'owner-tab-resume.json'),JSON.stringify({
   scope:'Next production Today and Calendar with fictional responses, controlled visibility/focus timing and a native Chromium tab focus check',
   runtime:process.version,baseline:tabResumeBaseline,inputs:{...inputs,...extraInputs},...tabResume,
  },null,2)+'\n');
  if(!tabResumeBaseline)assert.deepEqual(tabResume.gaps,[],'WD-69 Owner tab-return recovery');
  console.log(`${tabResumeBaseline?'MEASURED':'PASS'} WD-69 Owner tab return: ${tabResume.cases.length} controlled cases plus 2 native-focus cases, ${tabResume.gaps.length} recovery gaps`);
 }
 if (!calendarControlsOnly && !ownerEntryOnly && !setupShortcutsOnly && !tabResumeOnly) {
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],documents=[],results=[],speculativeDates=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).pathname.includes('/programs/')&&r.headers()['next-router-prefetch']==='1')speculativeDates.push(new URL(r.url()).pathname);});page.on('request',r=>{if(r.isNavigationRequest()&&r.resourceType()==='document')documents.push(new URL(r.url()).pathname)});
 // Routinely check direct dated links for hydration errors. Run the wider
 // delayed-transport matrix separately when inspecting cold-entry behavior.
 if(measureColdCalendar||(!baseline&&!planningBaseline&&!continuityBaseline&&!localControlsBaseline)){
  const cold=[],storedAnchor='2026-10-30';
  const scenarios=measureColdCalendar
   ? ['cold','hint','invalid-hint','stored-period','cold-month','current-failure','explicit-failure','setup-required','leave-during-current']
   : ['hint'];
  for(const locale of ['en','ar'])for(const scenario of scenarios){
   const ar=locale==='ar',pc=await browser.newContext({viewport:{width:1440,height:1000}}),p=await pc.newPage(),events=[],pageErrors=[];
   p.on('pageerror',e=>pageErrors.push(e.message));
   const cacheKey=`academyos:experience:user_synthetic_navigation:${academy}:owner:calendar`;
   if(scenario==='stored-period'||scenario==='cold-month')await pc.addInitScript(({cacheKey,scenario,storedAnchor})=>sessionStorage.setItem(cacheKey,JSON.stringify({from:scenario==='stored-period'?storedAnchor:'',view:scenario==='cold-month'?'month':'week',filter:'',selection:null,position:{center:0,document:0}})),{cacheKey,scenario,storedAnchor});
   let releaseHome,homeStarted,fail=true;const startedHome=new Promise(r=>homeStarted=r);
   await p.route('**/api/experience',async route=>{
    const body=route.request().postDataJSON(),event={action:body.action,from:body.from??null,to:body.to??null,started:Math.round(performance.now())};events.push(event);
    if(scenario==='leave-during-current'&&body.action==='owner_current_calendar'){homeStarted();await new Promise(r=>releaseHome=r);event.releasedAfterDeparture=true;await route.fulfill({json:{data:{context,as_of:'2026-11-01T12:00:00Z',panels:{}}}}).catch(()=>{});return;}
    await new Promise(r=>setTimeout(r,250));
    if(fail&&((scenario==='current-failure'&&body.action==='owner_current_calendar')||(scenario==='explicit-failure'&&body.action==='owner_calendar'))){event.status=503;await route.fulfill({status:503,json:{error:'unavailable'}});return;}
    if(scenario==='setup-required'){event.status=200;await route.fulfill({json:{data:{context:{...context,setup_required:true},as_of:'2026-11-01T12:00:00Z',setup_required:true}}});return;}
    event.status=200;await route.continue();
   });
   const url=`${origin}/${locale}/workspace/${academy}/calendar${['hint','explicit-failure'].includes(scenario)?'?anchor=2026-11-01':scenario==='invalid-hint'?'?anchor=2026-02-30':''}`,begin=performance.now();
   await p.goto(url);
   if(scenario==='leave-during-current'){
    await startedHome;await p.goto('about:blank');releaseHome();await expect.poll(()=>events[0].releasedAfterDeparture).toBe(true);assert.deepEqual(events.map(x=>x.action),['owner_current_calendar']);
    cold.push({locale,scenario,events,scope:'departure releases held fixture response; no database cancellation claim'});await pc.close();continue;
   }
   if(scenario==='current-failure'||scenario==='explicit-failure'){
    await expect(p.getByRole('alert').filter({hasText:ar?'هذا العرض غير متاح':'This view is unavailable'})).toBeVisible();await expect(p.locator('.experience-session')).toHaveCount(0);
    const failedActions=events.map(x=>x.action);assert.deepEqual(failedActions,scenario==='current-failure'?['owner_current_calendar']:['owner_calendar']);
    await writeFile(join(evidence,`cold-failure-${locale}-${scenario}.txt`),await p.locator('body').innerText());await p.screenshot({path:join(evidence,`cold-failure-${locale}-${scenario}.png`),fullPage:true});fail=false;await p.getByRole('button',{name:ar?'العودة للفترة الحالية':'Return to the current period',exact:true}).click();await expect(p.locator('.experience-session')).toHaveCount(1);
    assert.deepEqual(events.map(x=>x.action),[...failedActions,'owner_current_calendar']);cold.push({locale,scenario,failedActions,recoveryActions:events.slice(failedActions.length).map(x=>x.action),events,privateRowsOnFailure:0});
   }else if(scenario==='setup-required'){
    await expect(p.getByRole('heading',{name:ar?'أكمل إعداد الأكاديمية':'Finish academy setup',exact:true})).toBeVisible();await expect(p.locator('.experience-session')).toHaveCount(0);assert.deepEqual(events.map(x=>x.action),['owner_current_calendar']);cold.push({locale,scenario,events});
   }else{
    await expect(p.locator('.experience-session'),`Calendar entry shows the dated session (${locale}, ${scenario})`).toHaveCount(1);await expect(p.getByRole('button',{name:ar?'الفترة التالية':'Next period',exact:true})).toBeEnabled();
    const actionableMs=Math.round(performance.now()-begin),expected=['hint','stored-period'].includes(scenario)?['owner_calendar']:['owner_current_calendar'];assert.deepEqual(events.map(x=>x.action),expected);
    if(expected.length===2)assert.ok(events[1].started-events[0].started>=250,'Calendar is serially dependent on delayed Home response');
    const first=scenario==='stored-period'?storedAnchor:day;if(expected[0]==='owner_calendar'){assert.equal(events.at(-1).from,first);assert.equal(events.at(-1).to,scenario==='stored-period'?'2026-11-05':'2026-11-07');}else{assert.equal(events.at(-1).from,null);assert.equal(events.at(-1).to,null);}
    await expect(p.getByLabel(ar?'انتقل إلى تاريخ':'Go to date',{exact:true})).toHaveValue(first);
    // Resolved anchor application must not start a second request. A real period change must.
    await p.getByRole('button',{name:ar?'الفترة التالية':'Next period',exact:true}).click();await expect(p.getByRole('button',{name:ar?'الفترة التالية':'Next period',exact:true})).toBeEnabled();assert.equal(events.length,2);assert.equal(events[1].action,'owner_calendar');
    cold.push({locale,scenario,initialActions:events.slice(0,1).map(x=>x.action),events,actionableMs,syntheticDelayPerReadMs:250});
   }
   assert.deepEqual(pageErrors,[],`Calendar cold entry renders without hydration errors (${locale}, ${scenario})`);await pc.close();
  }
  await writeFile(join(evidence,'cold-calendar.json'),JSON.stringify({status:'passed',inputs,scope:'actual Next production components; fictional Owner identity/read-only API; controlled 250ms transport delay; no hosted latency, SQL, service cost or backend cancellation proof',cases:cold},null,2));
 }
 // Diagnostic-only source instrumentation: no production counters, SDK
 // network interception, credentials or provider behavior are fabricated.
 if(measureShell){
  const shellResults=[];
  for(const locale of ['en','ar']){
   const ar=locale==='ar',pc=await browser.newContext(),p=await pc.newPage(),requests=[],docs=[];
   p.on('request',r=>{if(r.isNavigationRequest()&&r.resourceType()==='document')docs.push(new URL(r.url()).pathname);if(r.url().includes('/api/'))requests.push(r.postDataJSON()?.action)});
   const base=`${origin}/${locale}/workspace/${academy}`,steps=[];
   async function snapshot(step){await p.locator('.app-scene').waitFor();const state=await p.evaluate(()=>({counts:{...window.__shellProbe},documentMarker:window.__shellDocument,identityShell:!!document.querySelector('.public-task'),shellCount:document.querySelectorAll('.app-scene').length}));steps.push({step,...state,documents:docs.length,requests:[...requests]});}
   await p.goto(base+'/home');await expect(p.locator('.experience-session')).toHaveCount(1);await p.evaluate(()=>window.__shellDocument='same-document');await snapshot('home');
   await p.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).click();await expect(p.locator('.experience-session')).toHaveCount(1);await p.waitForURL(/\/calendar/);await expect(p.getByRole('heading',{name:ar?'تقويم التدريب':'Training calendar',exact:true})).toBeVisible();await expect.poll(()=>requests.length).toBe(2);await expect(p.locator('.experience-session')).toHaveCount(1);await snapshot('calendar');
   await p.locator('.experience-session').click();await p.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();await expect(p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();await snapshot('date');
   const before=p.url(),beforeFocus=requests.length;await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect.poll(()=>requests.length).toBe(beforeFocus+1);await expect(p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();await snapshot('date-focus');
   await p.getByRole('link',{name:ar?'English':'العربية',exact:true}).click();await expect(p.getByRole('heading',{name:ar?'Draft dates':'تواريخ المسودات',exact:true})).toBeVisible();assert.equal(p.url(),before);await snapshot('local-language');
   await p.getByRole('button',{name:ar?'Back to calendar':'العودة إلى التقويم',exact:true}).click();await expect(p.locator('.experience-session')).toHaveCount(1);await expect.poll(()=>requests.length).toBe(5);await expect(p.getByRole('heading',{name:ar?'Training calendar':'تقويم التدريب',exact:true})).toBeVisible();await snapshot('calendar-return');
   assert.deepEqual(steps.map(s=>s.counts.mounts),[1,2,3,3,3,4],'route changes remount;focus and local locale retain the current shell');
   const steady=steps.at(-1).counts.mounts;await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-identity',{detail:false})));await expect(p.locator('.public-task')).toBeVisible();await snapshot('forced-identity-pending');
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-identity',{detail:true})));await expect(p.locator('.experience-session')).toHaveCount(1);await snapshot('identity-ready');
   assert.equal(steps[3].counts.mounts,steps[2].counts.mounts,'same dated focus does not remount shell');assert.equal(steps[4].counts.mounts,steps[2].counts.mounts,'local locale does not remount shell');assert.equal(steps.at(-1).counts.mounts,steady+2,'forced identity pending replaces private shell and returns with fresh projection');
   assert.ok(steps.every(s=>s.documents===1&&s.documentMarker==='same-document'&&s.shellCount===1),'shell replacement is not a document reload or duplicated shell');
   shellResults.push({locale,steps});await pc.close();
  }
  await writeFile(join(evidence,'shell-identity.json'),JSON.stringify({scope:'actual Next production routes/product shell;diagnostic-only useEffect mount counters;fictional reactive identity;forced pending tests mechanism only;no Clerk FAPI/BAPI/token/provider measurements',inputs,shellResults},null,2));
 }

 if(measureReadOwner){
  const cases=[];
  for(const locale of ['en','ar']){
   const ar=locale==='ar',pc=await browser.newContext({viewport:{width:1440,height:1000}}),p=await pc.newPage(),reads=[],docs=[],faults=[];
   p.on('pageerror',e=>faults.push(e.message));p.on('request',r=>{if(r.isNavigationRequest()&&r.resourceType()==='document')docs.push(new URL(r.url()).pathname);if(r.url().includes('/api/'))reads.push(r.postDataJSON()?.action)});
   const base=`${origin}/${locale}/workspace/${academy}`,steps=[];
   async function ready(label){const name=ar?'تحديث':'Refresh';await expect(p.getByRole('button',{name,exact:true})).toBeEnabled();await expect(p.getByRole('status')).toHaveCount(0);await expect(p.locator('.experience-session')).toHaveCount(1);steps.push({label,reads:[...reads],documents:docs.length,owner:await p.evaluate(()=>({...window.__readOwnerProbe}))});}
   await p.goto(base+'/home');await ready('home');
   await p.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).click();await p.waitForURL(/\/calendar/);await expect(p.getByRole('heading',{name:ar?'تقويم التدريب':'Training calendar',exact:true})).toBeVisible();await ready('calendar');
   await p.locator('.experience-session').click();await p.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();await expect(p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();steps.push({label:'date',reads:[...reads],documents:docs.length,owner:await p.evaluate(()=>({...window.__readOwnerProbe}))});
   await p.getByRole('button',{name:ar?'العودة إلى التقويم':'Back to calendar',exact:true}).click();await p.waitForURL(/\/calendar/);await ready('return');
   assert.ok(steps.every(s=>s.owner.mounts===1&&s.owner.unmounts===0&&s.documents===1),'one workspace owner survives task navigation;no document or auth bootstrap');
   assert.deepEqual(reads,['owner_home','owner_calendar','read'],'Home link carries its existing validated period hint');
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-identity',{detail:false})));await expect(p.locator('.public-task')).toBeVisible();assert.equal(await p.locator('.experience-session').count(),0,'uncertain identity masks old private views');
   await expect.poll(()=>p.evaluate(()=>window.__readOwnerProbe.unmounts)).toBe(1);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent('fixture-identity',{detail:'user_second_synthetic'})));
   await expect(p.getByRole('heading',{name:ar?'تغيّرت جلسة الحساب':'Account session changed',exact:true})).toBeVisible();
   assert.equal(await p.locator('.experience-session').count(),0,'a known different account cannot reuse the previous principal rendered data');
   assert.equal(reads.length,3,'the superseded identity starts no current read');
   await p.context().addCookies([{name:'fixture-subject',value:'user_second_synthetic',url:origin}]);
   await p.getByRole('button',{name:ar?'إعادة تحميل مساحة العمل':'Reload workspace',exact:true}).click();
   await ready('different-subject');assert.equal(steps.at(-1).owner.mounts,1,'the reloaded document mounts one owner for the current session');assert.equal(steps.at(-1).documents,2);assert.equal(reads.length,4,'new identity checks current data once');
   const before=reads.length;await p.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true}).click();await ready('explicit-current-read');assert.equal(reads.length,before+1,'settled read is never a freshness/authority cache');
   await p.screenshot({path:join(evidence,`read-owner-calendar-${locale}.png`),fullPage:true});
   // Controlled same-resource consumers,not an allegation that current user routes render two tasks.
   await p.goto(base+'/read-probe');await expect(p.locator('.experience-session')).toHaveCount(2);assert.equal(reads.length,before+2,'two concurrent actual consumers share one current transport');
   assert.deepEqual(faults,[]);cases.push({locale,steps,controlledTwoConsumersReadStarts:1,errors:faults});await pc.close();
  }
  await writeFile(join(evidence,'workspace-read-owner.json'),JSON.stringify({status:'passed',inputs,scope:'actual Next production layout/client components;fictional identity and read-only API;no hosted Clerk/DB/cost proof;no private disk or settled-result cache',cases},null,2));
 }
 // Clean Owner resume retains the checked task while current actions stay gated.
 // Required first/failed/changed-authority reads retain their separate fences.
 const localControls=[];
 for(const view of ['home','calendar']){
  const pc=await browser.newContext({viewport:{width:1440,height:1000}}),p=await pc.newPage();let hold=false,release;const calls=[];
  await p.addInitScript(()=>{const orig=Date.now.bind(Date);Date.now=()=>orig()+Number(window.__testClockOffset||0);});
  await p.route('**/api/experience',async route=>{calls.push(route.request().postDataJSON().action);if(hold)await new Promise(r=>{release=r;});await route.continue();});
  const url=`${origin}/en/workspace/${academy}/${view}${view==='calendar'?'?anchor='+day:''}`;
  await p.goto(url);await expect(p.locator('.experience-session')).toHaveCount(1);
  await p.locator('.experience-session').evaluate(el=>{el.dataset.resumeProbe='original';});
  const input=p.getByRole('searchbox',{name:'Search this loaded page',exact:true});await input.fill('Fictional');
  await input.evaluate(el=>{el.dataset.continuityProbe='original';});hold=true;const before=calls.length;
  await p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('focus'));});await expect.poll(()=>calls.length).toBe(before+1);await expect(p.locator('.experience-session')).toHaveCount(localControlsBaseline?0:1);
  if(!localControlsBaseline){await expect(p.locator('.experience-session')).toHaveAttribute('data-resume-probe','original');await expect(p.locator('.experience-reload')).toBeDisabled();}
  const inputRetained=await input.count()===1;
  assert.equal(inputRetained,!localControlsBaseline,'local search stays mounted during clean Owner resume');
  if(!localControlsBaseline){assert.equal(await input.getAttribute('data-continuity-probe'),'original');assert.equal(await input.evaluate(el=>el===document.activeElement),true);await input.press('End');await input.pressSequentially(' Routing');await expect(input).toHaveValue('Fictional Routing');}
  hold=false;release();const beforeLanguage=p.url();await p.getByRole('link',{name:'العربية',exact:true}).click();await expect(p.getByRole('heading',{name:view==='calendar'?'تقويم التدريب':'عمليات الأكاديمية',exact:true})).toBeVisible();
  const languageChangedUrl=p.url()!==beforeLanguage;if(!localControlsBaseline)assert.equal(languageChangedUrl,true,'URL-backed locale control navigates to /ar');
  assert.equal(calls.length,before+2,'typing adds no business read; locale navigation reads once');await p.screenshot({path:join(evidence,`local-controls-${view}.png`),fullPage:true});hold=false;release();await expect(p.locator('.experience-reload')).toBeEnabled();await expect(p.locator('.experience-session')).toHaveCount(1);
  localControls.push({view,inputRetained,languageChangedUrl,readStarts:calls.length-before,privateRowsMasked:localControlsBaseline,checkedRowsRetained:!localControlsBaseline});await pc.close();
 }
 {
  const pc=await browser.newContext(),p=await pc.newPage();let hold=false,release;const calls=[];
  await p.addInitScript(()=>{const orig=Date.now.bind(Date);Date.now=()=>orig()+Number(window.__testClockOffset||0);});
  await p.route('**/api/planning',async route=>{calls.push(route.request().postDataJSON().action);if(hold)await new Promise(r=>{release=r;});await route.continue();});
  const url=`${origin}/en/workspace/${academy}/programs/${program}/${day}?return=calendar`;
  await p.goto(url);await expect(p.getByRole('button',{name:'Plan this date',exact:true})).toBeEnabled();hold=true;
  const before=calls.length;await p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('focus'));});await expect.poll(()=>calls.length).toBe(before+1);await expect(p.getByRole('button',{name:'Plan this date',exact:true})).toBeDisabled();
  hold=false;release();await p.getByRole('link',{name:'العربية',exact:true}).click();if(!localControlsBaseline)await expect(p.getByRole('heading',{name:'خطة الحصة',exact:true})).toBeVisible();const accepted=await p.getByRole('heading',{name:'خطة الحصة',exact:true}).isVisible();
  assert.equal(accepted,!localControlsBaseline,'single locale click during held dated read');await expect(p.getByRole('button',{name:localControlsBaseline?'Plan this date':'تخطيط هذا التاريخ',exact:true})).toBeEnabled();
  localControls.push({view:'dated',singleLocaleClickAccepted:accepted,readStarts:calls.length-before});await pc.close();
 }
 // Controlled wait ownership, separate from native/hosted performance.
 const continuity=[];
 for(const locale of ['en','ar']){
  const ar=locale==='ar',probeContext=await browser.newContext({viewport:{width:1440,height:1000}}),p=await probeContext.newPage();
  const requests=[];let releaseDates,datesStarted=false;
  await p.route('**/api/experience',async route=>{requests.push(route.request().postDataJSON().action);await new Promise(r=>setTimeout(r,250));await route.continue();});
  await p.route('**/api/planning',async route=>{const action=route.request().postDataJSON().action;requests.push(action);if(action==='dates'){datesStarted=true;await new Promise(r=>{releaseDates=r;});}await route.continue();});
  const base=`${origin}/${locale}/workspace/${academy}`;
  await p.goto(base+'/home');await expect(p.locator('.experience-session')).toHaveCount(1);requests.length=0;
  if(!continuityBaseline)assert.match(await p.getByRole('link',{name:ar?'التقويم':'Calendar',exact:true}).getAttribute('href'),/\?anchor=2026-11-01$/,'canonical side menu preserves the reviewed date hint');
  const begin=performance.now();await p.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).click();await p.waitForURL(/\/calendar/);await expect(p.locator('.experience-session')).toHaveCount(1);
  const calendarMs=performance.now()-begin,calendarRequests=[...requests];
  assert.deepEqual(calendarRequests,continuityBaseline?['owner_home','owner_calendar']:['owner_calendar'],'known Home branch day avoids a redundant Home dependency');
  await p.locator('.experience-session').click();requests.length=0;
  await p.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();await p.waitForURL(/\/programs\//);
  const planButton=p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true});await expect(planButton).toBeVisible();
  if(continuityBaseline){await expect(planButton).toBeDisabled();assert.equal(datesStarted,true);releaseDates();}
  await expect(planButton).toBeEnabled();assert.deepEqual(requests,continuityBaseline?['read','dates']:['read'],'task return route needs selected plan only');
  await p.screenshot({path:join(evidence,`continuity-date-${locale}.png`),fullPage:true});
  continuity.push({locale,calendarRequests,calendarActionableMs:Math.round(calendarMs),syntheticDelayPerExperienceReadMs:250,planningRequests:[...requests],planBlockedByHiddenDirectory:continuityBaseline});await probeContext.close();
 }
 // A visible return followed by focus is one current-authority check, even
 // when the first read completes before the second browser signal arrives.
 const datedResume=[];
 for(const locale of ['en','ar']){
  const ar=locale==='ar',pc=await browser.newContext(),p=await pc.newPage(),calls=[];
  await p.addInitScript(()=>{const orig=Date.now.bind(Date);Date.now=()=>orig()+Number(window.__testClockOffset||0);});
  await p.route('**/api/planning',async route=>{calls.push(route.request().postDataJSON().action);await route.continue();});
  await p.goto(`${origin}/${locale}/workspace/${academy}/programs/${program}/${day}?return=calendar`);
  const plan=()=>p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true});await expect(plan()).toBeEnabled();
  await p.evaluate(()=>{window.__resumeVisibility='visible';Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__resumeVisibility});});
  const visible=()=>p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('blur'));window.__resumeVisibility='hidden';document.dispatchEvent(new Event('visibilitychange'));window.__resumeVisibility='visible';document.dispatchEvent(new Event('visibilitychange'));});
  const before=calls.length;await visible();await expect.poll(()=>calls.length).toBe(before+1);await expect(plan()).toBeEnabled();
  await p.waitForTimeout(40);await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  // A bounded observation window measures event pairing, never a product TTL.
  await p.waitForTimeout(80);const paired=calls.length-before;
  assert.equal(paired,process.env.EX02_DATED_RESUME_BASELINE==='1'?2:1,'one visible/focus return owns one dated read');
  await plan().click();const capacity=p.getByLabel(ar?'سعة هذا التاريخ':'Capacity for this date',{exact:true});await capacity.fill('7');
  const dirtyBefore=calls.length;await visible();await expect.poll(()=>calls.length).toBe(dirtyBefore+1);await expect(capacity).toBeEnabled();await p.waitForTimeout(40);await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.waitForTimeout(80);
  await expect(capacity).toHaveValue('7');const dirtyPaired=calls.length-dirtyBefore;assert.equal(dirtyPaired,process.env.EX02_DATED_RESUME_BASELINE==='1'?2:1);
  const fresh=calls.length;await p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));});await expect.poll(()=>calls.length).toBe(fresh+1);await expect(capacity).toHaveValue('7');
  datedResume.push({locale,pairedReads:paired,dirtyPairedReads:dirtyPaired,retainedCapacity:'7',distinctReturnReads:calls.length-fresh});await pc.close();
 }
 await writeFile(join(evidence,'dated-resume.json'),JSON.stringify({scope:'actual Next production;fictional identity/read-only planning APIs;40ms separated browser signals',datedResume},null,2));
 await checkApexShell(browser,origin,context,session,evidence);
 // Long-list task return: current selection alone does not prove return position.
 const returnPositions=[];
 for(const locale of ['en','ar'])for(const width of [1440,390]){
  const ar=locale==='ar',pc=await browser.newContext({viewport:{width,height:900}}),p=await pc.newPage();
  await p.addInitScript(()=>{const orig=Date.now.bind(Date);Date.now=()=>orig()+Number(window.__testClockOffset||0);});
  let reads=0,hold=false,release,phase='full';
  const items=Array.from({length:40},(_,i)=>({...session,program:i===39?program:`00000000-0000-4000-8000-${String(i+100).padStart(12,'0')}`,id:i===39?program:`00000000-0000-4000-8000-${String(i+100).padStart(12,'0')}`,title:`Fictional Routing Session ${i+1}`}));
  await p.route('**/api/experience',async route=>{reads++;const body=route.request().postDataJSON();if(hold)await new Promise(r=>{release=r;});if(phase==='denied')return route.fulfill({status:403,json:{error:'denied'}});const current=phase==='short'?items.slice(0,3):items;await route.fulfill({json:{data:{context,as_of:'2026-11-01T12:00:00Z',from:body.from,to:body.to,total:current.length,items:current,more:false,next:null}}});});
  const base=`${origin}/${locale}/workspace/${academy}`;
  await p.goto(base+'/calendar?anchor='+day);await expect(p.locator('.experience-session')).toHaveCount(40);
  await p.locator('.experience-session').last().click();
  const position=()=>p.evaluate(()=>({center:document.querySelector('.workspace-center').scrollTop,document:window.scrollY}));
  const before=await position();
  // Router/browser scroll handling may run before the domain unmounts. Force
  // that ordering at link activation instead of relying on a fast local route.
  if(process.env.EX02_RETURN_BASELINE!=='1')await p.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).evaluate(el=>el.addEventListener('click',()=>{document.querySelector('.workspace-center').scrollTop=0;window.scrollTo(0,0);},{once:true}));
  await p.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();await p.waitForURL(/\/programs\//);
  await expect(p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();
  await p.getByRole('button',{name:ar?'العودة إلى التقويم':'Back to calendar',exact:true}).click();
  await expect(p.locator('.experience-session[aria-pressed="true"]')).toHaveCount(1);
  if(process.env.EX02_RETURN_BASELINE!=='1')await expect.poll(position).toEqual(before);
  const after=await position();returnPositions.push({locale,width,before,after,reads});
  if(process.env.EX02_RETURN_BASELINE!=='1')assert.ok(Math.abs(after.center-before.center)<=1&&Math.abs(after.document-before.document)<=1,'date return preserves long-list position');
  assert.equal(reads,1,'initial Calendar owns one read; return served from RAM SWR cache');
  if(process.env.EX02_RETURN_BASELINE!=='1'){
   await p.goBack();await expect(p.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();
   await p.goForward();
   await expect.poll(position).toEqual(before);await expect(p.locator('.experience-session[aria-pressed="true"]')).toHaveCount(1);
   const saved=await p.evaluate(()=>JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(k=>k.startsWith('academyos:experience:')))));
   assert.deepEqual(Object.keys(saved).sort(),['agendaDate','canvas','dayAnchor','filter','from','group','hourSize','position','selection','todayTask','view','workload'],'navigation store contains only safe context');
   assert.ok(['board','list','day'].includes(saved.canvas),'only the calendar display mode is retained');
   assert.ok(['session','program','branch','sport'].includes(saved.group),'only an approved grouping is retained');
   assert.ok([52,78,104].includes(saved.hourSize),'only an approved zoom is retained');
   assert.equal(typeof saved.workload,'boolean');
   const previousPosition=await position();
   assert.equal(saved.todayTask,null,'Calendar never carries an Owner Today task');
   assert.ok(!JSON.stringify(saved).includes('Fictional Routing'),'no private projection persisted');
   phase='short';await p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('focus'));});await expect(p.locator('.experience-session')).toHaveCount(3);
   const shortened=await position();
   const bounds=await p.evaluate(()=>{
    const center=document.querySelector('.workspace-center');
    return {center:Math.max(0,center.scrollHeight-center.clientHeight),
      document:Math.max(0,document.documentElement.scrollHeight-window.innerHeight)};
   });
   assert.ok(shortened.center<=bounds.center+1&&shortened.document<=bounds.document+1,
    'shorter result remains within current scroll bounds');
   for(const key of ['center','document'])if(previousPosition[key]>bounds[key]+1)
    assert.ok(Math.abs(shortened[key]-bounds[key])<=1,'previous position clamps to the new maximum');
   phase='denied';await p.evaluate(()=>{window.__testClockOffset=(window.__testClockOffset||0)+50000;window.dispatchEvent(new Event('focus'));});await expect(p.locator('.workspace-content [role=alert]')).toHaveText(ar?'لم تعد الصلاحية متاحة. اختر مساحة عملك الحالية.':'Access is no longer available. Choose your current workspace.');await expect(p.locator('.experience-session')).toHaveCount(0);await expect(p.locator('dialog[open]')).toHaveCount(0);
   assert.equal(reads,3,'short/denied focus changes add only their deliberate current read');
   Object.assign(returnPositions.at(-1),{historyRestored:true,heldPrivateMask:true,shortened,denied:true,totalReads:reads});
  }
  await pc.close();
 }
 await writeFile(join(evidence,'return-positions.json'),JSON.stringify({scope:'actual Next production;fictional40-row Calendar;read-only APIs',returnPositions},null,2));
 for(const locale of ['en','ar']){
  const ar=locale==='ar',base=`${origin}/${locale}/workspace/${academy}`;
  await page.goto(base+'/home');await expect(page.locator('.experience-session')).toHaveCount(1);
  await page.evaluate(()=>window.__routingMarker='same-document');const before=documents.length;
  const calendarUrl=await page.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).getAttribute('href');await page.getByRole('link',{name:ar?'فتح التقويم':'Open calendar',exact:true}).click();await page.waitForURL(origin+calendarUrl);await expect(page.locator('.experience-session')).toHaveCount(1);
  await page.locator('.experience-session').click();
  await page.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();await page.waitForURL(/\/programs\//);
  const back=()=>page.getByRole('button',{name:ar?'العودة إلى التقويم':'Back to calendar',exact:true});
  await expect(page.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true}).click();
  const dirtyUrl=page.url();await back().click();const confirmDialog=page.getByRole('dialog');await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').first().click();await expect(confirmDialog).toHaveCount(0);assert.equal(page.url(),dirtyUrl,'dismissed dirty exit stays on task');
  await back().click();await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').last().click();await page.waitForURL(base+'/calendar');
  await expect(page.locator('.experience-session[aria-pressed="true"]')).toHaveCount(1);
  await page.goBack();await expect(back()).toBeVisible();await page.goForward();await expect(page.locator('.experience-session[aria-pressed="true"]')).toHaveCount(1);
  assert.equal(documents.length,before,'normal task navigation/guarded return/history adds no document loads');assert.equal(await page.evaluate(()=>window.__routingMarker),'same-document','same browser document survives');
  const popupReady=page.context().waitForEvent('page');
  await page.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click({button:'middle'});
  const popup=await popupReady;await popup.waitForURL(new RegExp('/programs/'+program+'/'+day));await popup.waitForLoadState('domcontentloaded');assert.ok(popup.url().includes('/programs/'),'modified task link opens destination separately');await popup.close();assert.equal(page.url(),base+'/calendar','modifier navigation preserves original task');await expect(page.locator('.experience-session[aria-pressed="true"]')).toHaveCount(1);
  await page.screenshot({path:join(evidence,`next-calendar-${locale}.png`),fullPage:true});results.push({locale,documentLoadsForTaskLoop:documents.length-before,dirtyCancel:true,modifierNewTab:true,selectedIdRestored:true,browserBackForward:true});
 }
 for(const locale of ['en','ar']){
  const ar=locale==='ar',base=`${origin}/${locale}/workspace/${academy}`;
  await page.goto(base+'/programs');await page.getByRole('button',{name:'Fictional Routing Program',exact:true}).click();
  await expect(page.locator('.program-dates')).toBeVisible();await page.evaluate(()=>window.__routingMarker='program-document');
  if(!baseline){
   const popupReady=page.context().waitForEvent('page');await page.getByRole('link',{name:ar?'فحص هذا التاريخ':'Inspect this date',exact:true}).click({button:'middle'});
   const popup=await popupReady;await popup.waitForURL(new RegExp('/programs/'+program+'/'+day));await popup.close();assert.equal(page.url(),base+'/programs','program middle-click retains current task');
  }
  const before=documents.length;await page.getByRole('link',{name:ar?'فحص هذا التاريخ':'Inspect this date',exact:true}).click();await page.waitForURL(/\/programs\/[^/]+\/2026-11-01/);
  assert.equal(documents.length-before,baseline?1:0,'Programs dated link document count');
  assert.equal(await page.evaluate(()=>window.__routingMarker),baseline?undefined:'program-document');
  results.push({locale,programTaskDocuments:documents.length-before,baseline});
  await page.goto(base+'/programs');await page.getByRole('button',{name:ar?'برنامج جديد':'New program',exact:true}).click();
  await page.getByLabel(ar?'اسم البرنامج الخيالي':'Fictional program name',{exact:true}).fill('Retained navigation draft');
  await page.getByRole('link',{name:ar?'اليوم':'Today',exact:true}).click();const confirmDialog=page.getByRole('dialog');await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').first().click();await expect(confirmDialog).toHaveCount(0);
  assert.equal(page.url(),base+'/programs');await expect(page.getByLabel(ar?'اسم البرنامج الخيالي':'Fictional program name',{exact:true})).toHaveValue('Retained navigation draft');
  const exitBefore=documents.length;await page.getByRole('link',{name:ar?'اليوم':'Today',exact:true}).click();await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').last().click();await page.waitForURL(base+'/home');await expect(page.locator('.experience-session')).toHaveCount(1);
  assert.equal(documents.length-exitBefore,baseline?1:0,'confirmed draft exit document count');
 }
 for(const locale of ['en','ar']){
  const ar=locale==='ar',base=`${origin}/${locale}/workspace/${academy}`,url=base+'/programs/'+program+'/plan';
  await page.goto(url);const back=()=>page.getByRole('link',{name:ar?'العودة للبرامج':'Back to programs',exact:true});await expect(back()).toBeVisible();
  if(!planningBaseline){const opened=page.context().waitForEvent('page');await back().click({button:'middle'});const other=await opened;await other.waitForURL(base+'/programs');await other.close();assert.equal(page.url(),url,'planning new-tab keeps the current task');}
  await page.evaluate(()=>window.__planningMarker='same-document');const before=documents.length;
  await back().click();await page.waitForURL(base+'/programs');await expect(page.getByRole('button',{name:'Fictional Routing Program',exact:true})).toBeVisible();
  assert.equal(documents.length-before,planningBaseline?1:0,'planning clean return document count');
  assert.equal(await page.evaluate(()=>window.__planningMarker),planningBaseline?undefined:'same-document');
  await page.goto(url);await page.getByRole('button',{name:ar?'مقترح جديد':'New proposal',exact:true}).first().click();
  const capacity=page.getByRole('spinbutton',{name:ar?'السعة':'Capacity',exact:true});await capacity.fill('7');
  const today=()=>page.getByRole('link',{name:ar?'اليوم':'Today',exact:true});await today().click();const confirmDialog=page.getByRole('dialog');await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').first().click();await expect(confirmDialog).toHaveCount(0);assert.equal(page.url(),url);await expect(capacity).toHaveValue('7');
  const leaveBefore=documents.length;await today().click();await expect(confirmDialog).toBeVisible();await confirmDialog.getByRole('button').last().click();await page.waitForURL(base+'/home');await expect(page.locator('.experience-session')).toHaveCount(1);assert.equal(documents.length-leaveBefore,planningBaseline?1:0,'planning confirmed dirty exit document count');
  results.push({locale,planningCleanDocuments:planningBaseline?1:0,planningConfirmedDirtyDocuments:documents.length-leaveBefore,dirtyCancel:true,planningBaseline});
 }
 // Real routed Owner unfinished-program return: Today task → actual Program
 // route → actual Back to Today. Component/href cases remain narrower evidence.
 const routedReturn=[];
 async function routedReturnLeg(p,locale,tracked,opts={}){
  const ar=locale==='ar',base=`${origin}/${locale}/workspace/${academy}`;
  const taskLink=p.getByRole('link',{name:ar?'متابعة هذا البرنامج':'Resume this program',exact:true});
  const back=p.getByRole('link',{name:ar?'العودة إلى اليوم':'Back to Today',exact:true});
  const attention=p.getByRole('heading',{name:ar?'يحتاج انتباهك':'Needs your attention',exact:true});
  const prefetchStart=tracked.prefetches.length,errorStart=tracked.errors.length;
  await p.goto(base+'/home');
  await expect(p.locator('.experience-session')).toHaveCount(1);
  await expect(taskLink).toHaveAttribute('href',`/${locale}/workspace/${academy}/programs/${program}#program-return=${program}`);
  const start=tracked.calls.length,docsStart=tracked.documents.length;
  await taskLink.click();
  await p.waitForURL(new RegExp('/programs/'+program+'#'));
  await expect(p.getByRole('heading',{name:ar?'البرنامج المحفوظ':'Saved program',exact:true})).toBeVisible();
  await expect(back).toHaveAttribute('href',`/${locale}/workspace/${academy}/home#program-return=${program}`);
  if(opts.completeBeforeReturn)await p.evaluate(()=>fetch('/api/fixture-state?completed=1'));
  await back.click();
  await p.waitForURL(new RegExp('/'+locale+'/workspace/'+academy+'/home#program-return='));
  if(opts.completeBeforeReturn){
   await p.getByRole('button',{name:locale==='ar'?'تحديث':'Refresh',exact:true}).click();
   await expect(attention).toBeVisible();
   await expect(taskLink).toHaveCount(0);
   await p.evaluate(()=>fetch('/api/fixture-state?completed=0'));
  }else if(opts.negative){
   let detected=false;
   try{await expect(taskLink).toBeFocused({timeout:2000});}catch{detected=true;}
   assert.equal(detected,true,'negative control: the checked-task focus assertion must fail when the task marker is broken');
  }else{
   await expect(taskLink).toBeFocused();
  }
  const journey=tracked.calls.slice(start),writes=['create','preview','step','reconcile'].filter(a=>journey.includes(a));
  assert.deepEqual(writes,[],'routed program return creates no replacement operation');
  assert.deepEqual(journey,opts.completeBeforeReturn?['read','owner_home']:['read'],'routed return reads the opened program');
  assert.equal(tracked.documents.length-docsStart,0,'routed return adds no document load');
  const prefetches=tracked.prefetches.slice(prefetchStart),pageErrors=tracked.errors.slice(errorStart);
  const taskPrefetches=prefetches.filter(url=>new URL(url).pathname.includes('/programs/'));
  assert.ok(taskPrefetches.length<=1,'routed return adds at most one Next Link RSC prefetch');
  assert.deepEqual(pageErrors,[],'routed return has no captured page errors');
  return {journey,writes,documents:tracked.documents.length-docsStart,allRouterPrefetchCount:prefetches.length,allRouterPrefetchPaths:prefetches.map(url=>new URL(url).pathname),taskPrefetchCount:taskPrefetches.length,pageErrors:pageErrors.length};
 }
 for(const locale of ['en','ar']){
  const pc=await browser.newContext({viewport:{width:1440,height:1000}}),p=await pc.newPage(),tracked={calls:[],documents:[],prefetches:[],errors:[]};
  p.on('pageerror',e=>tracked.errors.push(e.message));
  p.on('request',r=>{if(r.headers()['next-router-prefetch']==='1')tracked.prefetches.push(r.url());if(r.isNavigationRequest()&&r.resourceType()==='document')tracked.documents.push(r.url());const body=r.postData();if(body&&(r.url().includes('/api/experience')||r.url().includes('/api/programs')))tracked.calls.push(JSON.parse(body).action);});
  const unfinished=await routedReturnLeg(p,locale,tracked);
  const completed=await routedReturnLeg(p,locale,tracked,{completeBeforeReturn:true});
  await p.screenshot({path:join(evidence,`routed-return-${locale}.png`),fullPage:true});
  routedReturn.push({locale,unfinished,completed});
  await pc.close();
 }
 {
  // Negative control: a disposable bundle variant that drops the program task's
  // checked marker must fail the checked-task focus assertion above.
  const pc=await browser.newContext({viewport:{width:1440,height:1000}}),p=await pc.newPage(),tracked={calls:[],documents:[],prefetches:[],errors:[]};
  p.on('pageerror',e=>tracked.errors.push(e.message));
  p.on('request',r=>{if(r.headers()['next-router-prefetch']==='1')tracked.prefetches.push(r.url());if(r.isNavigationRequest()&&r.resourceType()==='document')tracked.documents.push(r.url());const body=r.postData();if(body&&(r.url().includes('/api/experience')||r.url().includes('/api/programs')))tracked.calls.push(JSON.parse(body).action);});
  await p.addInitScript(()=>{globalThis.__breakProgramReturn=true;});
  const leg=await routedReturnLeg(p,'en',tracked,{negative:true});
  await expect(p.getByRole('heading',{name:'Needs your attention',exact:true})).toBeFocused();
  routedReturn.push({negativeControl:'broken checked-task marker detected',journey:leg.journey,documents:leg.documents,allRouterPrefetchCount:leg.allRouterPrefetchCount,allRouterPrefetchPaths:leg.allRouterPrefetchPaths,taskPrefetchCount:leg.taskPrefetchCount,pageErrors:leg.pageErrors});
  await pc.close();
 }
 assert.ok(speculativeDates.length<=8,'task links add only bounded Next Link RSC prefetches');assert.deepEqual(errors,[]);await writeFile(join(evidence,'receipt.json'),JSON.stringify({status:'passed',runtime:process.version,baseline,planningBaseline,continuityBaseline,continuity,localControlsBaseline,localControls,inputs,speculativeDatePrefetches:speculativeDates.length,routedReturn,scope:'actual Next production router with product components; synthetic identity/read-only API fixtures; not hosted/auth proof',results,errors},null,2));console.log('PASS actual Next production navigation EN/AR, dirty guards, selection and Back/Forward');
 }
 }
}catch(e){await writeFile(join(evidence,'receipt.json'),JSON.stringify({status:'failed',error:String(e),fixture},null,2));throw e;}
finally{await browser?.close();server?.kill('SIGTERM');await writeFile(join(evidence,'next-fixture.log'),log);}
