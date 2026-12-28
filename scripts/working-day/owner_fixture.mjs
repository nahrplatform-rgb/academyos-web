// This fixture creates a separate Next application in a temporary directory.
// Only the synthetic session, key release, limiter and PostgREST link are adapters.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {spawn} from 'node:child_process';
import {randomBytes, randomUUID} from 'node:crypto';
import {mkdir, readFile, readdir, symlink, writeFile} from 'node:fs/promises';
import {createServer,request as proxyRequest} from 'node:http';
import {createRequire} from 'node:module';
import {dirname, join, relative} from 'node:path';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const require = createRequire(import.meta.url);
const stage = 'https://staging.academy.nahr.dev';

const key = 'a'.repeat(64); // Matches the disposable PostgreSQL signing fixture only.

function pgBridge(root, multiScope, familyDay, billing, compensation, commerce, support, players) {
  const child = spawn('python3', ['-u', join(root, 'scripts/working-day/owner_db.py'), ...(multiScope?['--multi-scope']:[]), ...(familyDay?['--family-day']:[]), ...(billing?['--billing']:[]), ...(compensation?['--compensation']:[]), ...(commerce?['--commerce']:[]), ...(support?['--support']:[]), ...(players?['--players']:[])], {stdio: ['pipe', 'pipe', 'inherit']});
  const pending = new Map();
  let ready, rejectReady, sequence = 0;
  const fixture = new Promise((resolve, reject) => {ready = resolve; rejectReady = reject;});
  const done = new Promise(resolve => child.once('close', code => {
    const error = new Error(`Disposable database bridge exited (${code})`);
    rejectReady(error);
    for (const request of pending.values()) request.reject(error);
    resolve();
  }));
  createInterface({input: child.stdout}).on('line', line => {
    const reply = JSON.parse(line);
    if (reply.ready) {ready(reply.ready); return;}
    const request = pending.get(reply.id);
    pending.delete(reply.id);
    if (reply.error) request.reject(new Error(reply.error));
    else request.resolve(reply.value);
  });
  return {
    fixture,
    db(command) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        pending.set(id, {resolve, reject});
        child.stdin.write(JSON.stringify({...command, id}) + '\n');
      });
    },
    async close() {
      if (child.exitCode === null) child.stdin.end(JSON.stringify({action: 'close'}) + '\n');
      await done;
    },
  };
}

async function listen(server) {
  await new Promise((resolve, reject) => {server.once('error', reject);server.listen(0, '127.0.0.1', resolve);});
  return `http://127.0.0.1:${server.address().port}`;
}

export async function ownerFixture(root, temp, {componentReview=false, playerJourney=false, pilot=false, reviews=false, multiScope=false, datedPlan=false, familyDay=false, billing=false, compensation=false, commerce=false, support=false, players=false, realOwnerRoutes=false} = {}) {
  const previousAppEnv=process.env.APP_ENV, previousOnboardingKey=process.env.ONBOARDING_PROOF_KEY, previousGuardianRecipients=process.env.GUARDIAN_STAGING_RECIPIENTS;
  if(commerce||playerJourney){process.env.APP_ENV='staging';process.env.ONBOARDING_PROOF_KEY=key;}
  if(playerJourney){process.env.GUARDIAN_STAGING_RECIPIENTS='guardian-invitee@example.invalid';}
  const routes = [...new Set(['experience','planning','register-download','register-dispatch',...(pilot?['register-key','attendance']:familyDay?['attendance']:[]),...(reviews?['development','publication']:[]),...(datedPlan?['programs','onboarding']:[]),...(familyDay?['guardians','guardian-training']:[]),...(players?['people']:[]),...(billing?['billing','billing-desk','reports']:[]),...(compensation?['trainer-compensation']:[]),...(commerce?['platform-commerce','onboarding','programs','people','publication','attendance']:[]),...(support?['support']:[])])];
  if (playerJourney || compensation || (billing && realOwnerRoutes)) routes.push('qr');
  const familyAttendance = familyDay && !pilot;
  if (familyAttendance) routes.push('people');
  const familyPublication = reviews && (familyAttendance || realOwnerRoutes);
  if (familyPublication) routes.push('programs', 'program-planning');
  const multiActor = familyDay || compensation || commerce || support;
  const bridge = pgBridge(root,multiScope,familyDay,billing,compensation,commerce,support,players);
  const actor = new AsyncLocalStorage();
  let api, entry, app, appClosed, log = '', origin, appOrigin;
  const state = {subject: 'user_owner', sessionValid:true, sessionRefresh:'ok', sessionRefreshes:0,
    events: [], dispatchBodies: [], dispatchedGuardians: [], rpcs: [], limits: [],originReachable:true};
  const env = {PATH:process.env.PATH, ...(process.env.TMPDIR ? {TMPDIR:process.env.TMPDIR} : {}),
    NODE_ENV:'production', NEXT_TELEMETRY_DISABLED:'1', ...(playerJourney ? {APP_ENV:'staging', PLAYER_PRIVATE_PROFILE_TRIAL:'true', PLAYER_NAME_CORRECTION_TRIAL:'true', PLAYER_PROFILE_LIFECYCLE_TRIAL:'true'} : {})};
  async function put(path, body) {
    const file = join(temp, path);
    await mkdir(dirname(file), {recursive: true});
    await writeFile(file, body);
  }
  async function close() {
    if (app?.exitCode === null) app.kill();
    if (appClosed) await appClosed;
    if (entry?.listening) await new Promise(resolve => entry.close(resolve));
    if (api?.listening) await new Promise(resolve => api.close(resolve));
    delete globalThis.ownerDayFixture;
    await bridge.close();
    if(commerce||playerJourney){
      if(previousAppEnv===undefined)delete process.env.APP_ENV;else process.env.APP_ENV=previousAppEnv;
      if(previousOnboardingKey===undefined)delete process.env.ONBOARDING_PROOF_KEY;else process.env.ONBOARDING_PROOF_KEY=previousOnboardingKey;
    }
    if(playerJourney){
      if(previousGuardianRecipients===undefined)delete process.env.GUARDIAN_STAGING_RECIPIENTS;else process.env.GUARDIAN_STAGING_RECIPIENTS=previousGuardianRecipients;
    }
  }
  try {
    const data = await bridge.fixture;
    const scopes = pilot ? {} : Object.fromEntries(await Promise.all(data.events.map(async ({academy,event}) => {
      const scope = {namespace:randomUUID(),environment:'staging',subject:'user_owner',academy,
        device:randomUUID(),epoch:'fields_v1',capability:'owner-register-v1'};
      assert.equal(await bridge.db({action:'slot',...scope,event}),true);
      const binding = JSON.stringify([1,scope.environment,scope.subject,scope.academy,scope.device,scope.epoch,scope.capability,scope.namespace]);
      return [event,{scope,binding,material:randomBytes(32).toString('base64')}];
    })));
    const adapters = {
      server: `import{gatewayFetch,DATABASE_ORIGIN,GatewayError}from'${root}/apps/web/src/lib/onboarding-gateway.ts';
        import{databaseError,signProof,tokenHash}from'${root}/apps/web/src/lib/onboarding.ts';
        export class JourneyError extends Error{constructor(code,http=503){super(code);this.code=code;this.http=http;}}
        export function recipientProof(subject,invitation,token){
          const emails = subject === 'user_owner' ? ['owner@academy.example'] :
            subject === 'user_other_owner' ? ['other@academy.example'] :
            subject === 'user_guardian' ? ['guardian@example.invalid'] :
            subject === 'user_guardian_invitee' ? ['guardian-invitee@example.invalid'] :
            subject === 'user_wrong_guardian' ? ['wrong-guardian@example.invalid'] : [];
          return signProof('recipient',invitation+':'+tokenHash(token),subject,emails,'${key}');
        }
        export async function onboardingSession(){
          const {sessionValid}=globalThis.ownerDayFixture;
          const subject=globalThis.ownerDayFixture.currentSubject();
          if(!subject||!sessionValid)throw new JourneyError('denied',401);
          return {subject,client:{subject}};
        }
        export async function rpc({subject},name,args){
          const s=globalThis.ownerDayFixture;
          const response=await gatewayFetch(subject,()=>'${key}',async write=>{
            s.limits.push(write?'gateway-write':'gateway-read');return true;
          },async(url,init)=>{
            s.rpcs.push(name);
            const proof=new Headers(init.headers).get('x-academyos-gateway');
            const result=await s.db({action:'rpc',name,subject,proof,args:JSON.parse(init.body)});
            return Response.json(result);
          })(DATABASE_ORIGIN+'/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(args)});
          const result=await response.json();
          if(result.error){
            const code=databaseError(result.error);
            const status=code==='denied'?403:['conflict','review_required','training_hold','program_limit'].includes(code)?409:
              code==='plan_restricted'?423:code==='invalid'?422:code==='setup_required'?428:503;
            throw new JourneyError(code,status);
          }
          return result.data;
        }`,
      delivery: `export function dispatchInvitation(){throw new Error('Invitation delivery is outside this fixture');}
        export async function dispatchGuardian(id){globalThis.ownerDayFixture.dispatchedGuardians.push(id);}`,
      limiter: `export const stagingRedis=()=>({}),rateLimitSubject=s=>s,rateLimitAllowed=r=>r.success;
        export function stagingLimiter(_,bucket){return{limit:async()=>{globalThis.ownerDayFixture.limits.push(bucket);return{success:true};}}}`,
    };
    const serverCode = await build({
      stdin:{contents: routes.map((r,i)=>`export {POST as route${i}} from './apps/web/src/app/api/${r}/route.ts';`).join('\n')+
        (commerce ? "\nexport {GET as readAppearance, PUT as saveAppearance} from './apps/web/src/app/api/appearance/route.ts';" : '') +
        "\nexport {NextRequest} from 'next/server';",resolveDir:root},
      tsconfig:join(root,'apps/web/tsconfig.json'),bundle:true,format:'esm',platform:'node',packages:'external',write:false,
      define:{...(billing?{'process.env.PLAYER_PROFILE_LIFECYCLE_TRIAL':'"true"','process.env.PLAYER_PRIVATE_PROFILE_TRIAL':'"true"','process.env.PLAYER_NAME_CORRECTION_TRIAL':'"true"','process.env.ONBOARDING_PROOF_KEY':JSON.stringify(key),'process.env.GUARDIAN_STAGING_RECIPIENTS':'"guardian-invitee@example.invalid"'}:{}),'process.env.APP_ENV':'"staging"','process.env.LOCAL_REGISTER_TRANSFER_ENABLED':'"true"',
        'process.env.LOCAL_REGISTER_DISPATCH_ENABLED':'"true"',
        ...(pilot?{'process.env.LOCAL_REGISTER_KEY_ENABLED':'"true"',
          'process.env.LOCAL_REGISTER_MULTI_SCOPE_ENABLED':JSON.stringify(multiScope?'true':'false'),
          'process.env.LOCAL_REGISTER_WRAP_KEY_V1':JSON.stringify(randomBytes(32).toString('hex'))}:{})},
      plugins:[{name:'fixture-transport',setup(b){
        b.onResolve({filter:/^next\/server$/},v=>({path:require.resolve(v.path),external:true}));
        b.onResolve({filter:/^@\/lib\/onboarding-server$/},()=>({path:'server',namespace:'fixture'}));
        b.onResolve({filter:/^@\/lib\/(onboarding|guardian)-delivery$/},()=>({path:'delivery',namespace:'fixture'}));
        b.onResolve({filter:/^@\/lib\/rate-limit$/},()=>({path:'limiter',namespace:'fixture'}));
        b.onResolve({filter:/^server-only$/},()=>({path:'serverOnly',namespace:'fixture'}));
        b.onLoad({filter:/.*/,namespace:'fixture'},v=>({contents:adapters[v.path]??'',loader:'js',resolveDir:root}));
      }}],
    });
    await put('fixture-api.mjs', serverCode.outputFiles[0].text);
    await symlink(join(root,'node_modules'),join(temp,'node_modules'),'dir');
    const handlers = await import(pathToFileURL(join(temp,'fixture-api.mjs')));
    globalThis.ownerDayFixture = Object.assign(state, {db: bridge.db, currentSubject: () => multiActor ? actor.getStore() : state.subject});
    api = createServer(async (req, res) => {
      try {
        const appearance = commerce && req.url === '/api/appearance';
        const validMethod = appearance ? ['GET','PUT'].includes(req.method) : req.method === 'POST';
        if (!validMethod || (req.method !== 'GET' && req.headers.origin !== origin)) {res.writeHead(403).end(); return;}
        const name = req.url?.slice('/api/'.length);
        if (!appearance && (!req.url?.startsWith('/api/') || ![...routes,'fixture-key','fixture-signout',...(pilot?['fixture-session']:[])].includes(name))) {res.writeHead(404).end(); return;}
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString('utf8');
        const payload = req.method === 'GET' ? {} : JSON.parse(body);
        const record = {route:name, action:payload.action ?? null, requestBytes:Buffer.byteLength(body)};
        state.events.push(record);
        let reply;
        if (name === 'fixture-session') {
          state.sessionRefreshes++;
          if (state.sessionRefresh === 'unavailable') reply = Response.json({error:'unavailable'},{status:503});
          else if (state.sessionRefresh === 'signed_out' || state.sessionRefresh === 'wrong_account') {
            state.sessionValid = false;
            reply = Response.json({data:{subject:state.sessionRefresh === 'signed_out' ? null : 'user_other'}});
          } else {
            state.sessionValid = true;
            reply = Response.json({data:{subject:state.subject}});
          }
        } else if (name === 'fixture-key') {
          const found = Object.values(scopes).find(candidate => candidate.binding === payload.binding &&
            candidate.scope.subject === state.subject);
          reply = found ? Response.json({data:{binding:found.binding,keyId:'fictional_recovery',material:found.material,verifiedAt:Date.now()}}) :
            Response.json({error:'denied'},{status:403});
        } else if (name === 'fixture-signout') {
          state.subject = null;
          reply = Response.json({data:true});
        } else {
          if (name === 'register-dispatch') state.dispatchBodies.push(body);
          const headers = {origin:stage,'content-type':'application/json',...(req.headers.cookie?{cookie:req.headers.cookie}:{})};
          for (const name of ['x-academyos-original-subject','x-academyos-register-namespace','x-academyos-register-device','x-academyos-photo-upload']) {
            if (req.headers[name]) headers[name] = req.headers[name];
          }
          const request = new handlers.NextRequest(`${stage}/api/${name}`,{method:req.method,headers,body:req.method==='GET'?undefined:body});
          const subject = /(?:^|; )family-day-actor=(user_(?:owner|trainer|guardian_invitee|wrong_guardian|guardian|other_owner|other_trainer|manager|platform|multi|support_peer))(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
          const handler = appearance ? (req.method==='GET' ? handlers.readAppearance : handlers.saveAppearance) : handlers['route'+routes.indexOf(name)];
          reply = await actor.run(subject, () => handler(request));
        }
        const output = Buffer.from(await reply.arrayBuffer());
        Object.assign(record,{status:reply.status,responseBytes:output.byteLength});
        const headers={'content-type':reply.headers.get('content-type')??'application/json','cache-control':reply.headers.get('cache-control')??'no-store'};
        const disposition=reply.headers.get('content-disposition');
        if(disposition)headers['content-disposition']=disposition;
        const cookies=reply.headers.getSetCookie?.()??[];
        // The handler runs with the staging origin while Chromium uses the local HTTP fixture.
        if(cookies.length)headers['set-cookie']=cookies.map(cookie=>cookie.replace(/;\s*Secure(?=;|$)/ig,''));
        res.writeHead(reply.status,headers).end(output);
      } catch {
        res.writeHead(503,{'content-type':'application/json','cache-control':'no-store'}).end('{"error":"unavailable"}');
      }
    });
    const apiOrigin = await listen(api);
    const client = await build({
      stdin:{contents:`export{default as Runtime}from'./apps/web/src/components/workspace-runtime.tsx';
        export{default as OwnerApexShell}from'./apps/web/src/components/owner/OwnerApexShell.tsx';
        export{PersistentWorkspaceShell}from'./apps/web/src/components/workspace-shell-context.tsx';
        export{ToastProvider}from'./apps/web/src/components/ui/toast.tsx';
        export{ConfirmDialogProvider}from'./apps/web/src/components/ui/confirm-dialog.tsx';
        export{UserButton}from'@clerk/nextjs';
        export{default as Chooser}from'./apps/web/src/components/workspace-chooser-app.tsx';
        export{default as Experience}from'./apps/web/src/components/experience-workspace.tsx';
        ${realOwnerRoutes?`export{default as OwnerHomeApp}from'./apps/web/src/components/owner/OwnerHomeApp.tsx';
        export{default as OwnerCalendarApp}from'./apps/web/src/components/owner/OwnerCalendarApp.tsx';
        export{default as OwnerDatePlanApp}from'./apps/web/src/components/owner/OwnerDatePlanApp.tsx';
        export{default as OwnerPlayersApp}from'./apps/web/src/components/owner/OwnerPlayersApp.tsx';
`:''}
        ${billing&&!realOwnerRoutes?`export{default as OwnerPlayersApp}from'./apps/web/src/components/owner/OwnerPlayersApp.tsx';`:''}
        ${familyPublication?`export{default as OwnerProgramsApp}from'./apps/web/src/components/owner/OwnerProgramsApp.tsx';export{default as OwnerProgramHubApp}from'./apps/web/src/components/owner/OwnerProgramHubApp.tsx';`:''}
        export{default as Planning}from'./apps/web/src/components/date-planning-workspace.tsx';
        ${datedPlan||commerce?`export{default as Program}from'./apps/web/src/components/program-workspace.tsx';
        export{default as Onboarding}from'./apps/web/src/components/onboarding-workspace.tsx';`:''}
        export{default as Register}from'./scripts/working-day/owner-register.tsx';
        ${billing?`export{default as OwnerBillingApp}from'./apps/web/src/components/owner/OwnerBillingApp.tsx';export{default as Billing}from'./apps/web/src/components/billing-workspace.tsx';`:''}
        ${compensation?`export{default as OwnerTrainerPayApp}from'./apps/web/src/components/owner/OwnerTrainerPayApp.tsx';
        export{default as Compensation}from'./apps/web/src/components/trainer-compensation-workspace.tsx';
        export{default as OwnerAttendanceHubApp}from'./apps/web/src/components/owner/OwnerAttendanceHubApp.tsx';`:''}
        ${commerce?`export{default as Commerce}from'./apps/web/src/components/platform-commerce-workspace.tsx';
        export{default as PlatformPortalApp}from'./apps/web/src/components/platform/PlatformPortalApp.tsx';
        export{default as PlatformAdmissionApp}from'./apps/web/src/components/platform/PlatformAdmissionApp.tsx';\n        export{default as OwnerPlatformPlanApp}from'./apps/web/src/components/owner/OwnerPlatformPlanApp.tsx';`:''}
        ${playerJourney?`        export{default as PlayerQr}from'./apps/web/src/components/qr-workspace.tsx';
        export{default as PlayerGuardians}from'./apps/web/src/components/guardian-workspace.tsx';`:''}
        ${support?`export{default as Support}from'./apps/web/src/components/support-workspace.tsx';`:''}
        ${familyAttendance||players?`export{default as People}from'./apps/web/src/components/people-workspace.tsx';`:''}
        ${familyDay?`export{default as FamilyTraining}from'./apps/web/src/components/guardian-training-workspace.tsx';`:''}
        ${reviews?`export{default as Corrections}from'./apps/web/src/components/correction-workspace.tsx';
        export{default as Development}from'./apps/web/src/components/development-workspace.tsx';
        export{default as Publication}from'./apps/web/src/components/publication-workspace.tsx';`:''}
        ${pilot||familyAttendance?`export{default as Attendance}from'./apps/web/src/components/attendance-workspace.tsx';`:''}
        ${pilot?`export{default as RegisterAccountBoundary}from'./apps/web/src/components/register-account-boundary.tsx';
        export{default as PreparedRegisterStartup}from'./apps/web/src/components/prepared-register-startup.tsx';
        export{default as PreparedWorkspaceStartup}from'./apps/web/src/components/prepared-workspace-startup.tsx';`:''}`,
        resolveDir:root,loader:'tsx'},
      tsconfig:join(root,'apps/web/tsconfig.json'),bundle:true,write:false,format:'esm',jsx:'automatic',
      // Keep React and its renderer together in Next's client and prerender bundles.
      outfile:join(temp,'fixture-client.jsx'),loader:{'.css':'empty','.module.css':'local-css'},external:['react','react-dom','next/*'],banner:{js:'"use client";'},
      define:pilot?{'process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY':JSON.stringify('pk_test_'+Buffer.from('fixture.clerk.accounts.dev$').toString('base64'))}:{},
      plugins:[{name:'fictional-clerk-presentation',setup(b){
        b.onResolve({filter:/^@clerk\/nextjs$/},()=>({path:'clerk',namespace:'fixture'}));
        b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:pilot?`
          import{useSyncExternalStore}from'react';
          const event='fixture-clerk-identity';
          const subscribe=callback=>{window.addEventListener(event,callback);return()=>window.removeEventListener(event,callback)};
          const subject=()=>sessionStorage.getItem('fixture-signed-out')?'':sessionStorage.getItem('fixture-subject')||'user_owner';
          export function ClerkProvider({children}){return children;}
          export function useAuth(){
            const id=useSyncExternalStore(subscribe,subject,()=> 'user_owner');
            return{isLoaded:true,userId:id||null,getToken:async()=>{
              const reply=await fetch('/api/fixture-session',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
              if(!reply.ok)throw new Error('Fixture session unavailable');
              const {data}=await reply.json();
              if(!data.subject)return null;
              if(data.subject!==subject()){
                sessionStorage.removeItem('fixture-signed-out');sessionStorage.setItem('fixture-subject',data.subject);
                window.dispatchEvent(new Event(event));
              }
              if(data.subject==='user_other')return null;
              return 'fictional-fixture-token';
            }};
          }
          export function useUser(){const id=useSyncExternalStore(subscribe,subject,()=> 'user_owner');return{isLoaded:true,isSignedIn:Boolean(id),user:id?{id}:null};}
          export function UserButton(){return null;}
          export function SignInButton({children}){return children;}
          export function SignUpButton({children}){return children;}
          export function useClerk(){return{openUserProfile:()=>{},signOut:async()=>{
            const reply=await fetch('/api/fixture-signout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
            if(!reply.ok)throw new Error('Fixture sign-out failed');
            sessionStorage.setItem('fixture-signed-out','1');window.dispatchEvent(new Event(event));
          }}}
          `:`
          export function useUser(){return{isLoaded:true,isSignedIn:true,user:{id:${multiActor?"typeof document==='undefined'?'user_owner':document.cookie.match(/family-day-actor=(user_[a-z_]+)/)?.[1]??'user_owner'":"'user_owner'"}}};}
          export function UserButton(){return null;}
          export function SignInButton({children}){return children;}
          export function SignUpButton({children}){return children;}`,loader:'js',resolveDir:root}));
      }}],
    });
    await put('package.json','{"name":"academyos-owner-working-day-fixture","private":true}');
    await put('tsconfig.json', JSON.stringify({compilerOptions:{
      paths:{'@/*':[join(root,'apps/web/src/*')]},skipLibCheck:true,jsx:'react-jsx',moduleResolution:'bundler',module:'esnext',target:'ES2022',allowJs:true,noEmit:true
    }}));
    await put('next.config.mjs',`export default {devIndicators:false,
      webpack(config){config.resolve.alias['@']=${JSON.stringify(join(root,'apps/web/src'))};return config},
      async rewrites(){return[{source:'/api/:path*',destination:'${apiOrigin}/api/:path*'}]},
      async headers(){return [{source:'/prepared-register',headers:[{key:'X-AcademyOS-Public-Shell',value:'register-v1'}]}${pilot?`,
        {source:'/prepared-workspace',headers:[{key:'X-AcademyOS-Public-Shell',value:'workspace-v1'}]}`:''}]}};`);
    await put('public/brand/academy-mark.svg', await readFile(join(root, 'apps/web/public/brand/academy-mark.svg')));
    await put('app/globals.css',await readFile(join(root,'apps/web/src/app/globals.css'),'utf8'));
    await put('app/platform-console.css',await readFile(join(root,'apps/web/src/app/platform-console.css'),'utf8'));
    await put('app/layout.jsx',"import './globals.css';import './platform-console.css';export default function Layout({children}){return <html lang='en'><body>{children}</body></html>}");
    await put('fixture-client.jsx',client.outputFiles.find(file=>file.path.endsWith('.jsx')).text);
    const moduleStyles = client.outputFiles.find(file=>file.path.endsWith('.css'));
    if (moduleStyles) {
      await put('app/fixture-modules.css', moduleStyles.text);
      const layout = await readFile(join(temp,'app/layout.jsx'),'utf8');
      await put('app/layout.jsx', "import './fixture-modules.css';" + layout);
    }
    const clientImports = (source, entry) => source.replace(
      /from ['"](?:@clerk\/nextjs|@\/components\/(?:ui\/toast|ui\/confirm-dialog|workspace-shell-context))['"]/g,
      `from '${entry}'`,
    );
    const serverIdentity = multiActor
      ? "import {cookies} from 'next/headers'; const auth={protect:async()=>({userId:(await cookies()).get('family-day-actor')?.value??'user_owner'})};"
      : "const auth={protect:async()=>({userId:'user_owner'})};";
    const workspace='app/[locale]/workspace/[academy]';
    async function page(subpath,content) {
      const path=join(workspace,subpath), entry='./'+relative(dirname(join(temp,path)),join(temp,'fixture-client.jsx'));
      await put(path,content.replaceAll('__CLIENT__',entry));
    }
    if(playerJourney){
      await page('players/[player]/card/page.jsx',`import{PlayerQr}from'__CLIENT__';
        export default async function Page({params}){return <PlayerQr {...await params} view="card"/>}`);
      await page('players/[player]/guardians/page.jsx',`import{PlayerGuardians}from'__CLIENT__';
        export default async function Page({params}){return <PlayerGuardians {...await params} mode="owner"/>}`);
      await page('guardian/page.jsx',`import{PlayerGuardians}from'__CLIENT__';
        export default async function Page({params}){return <PlayerGuardians {...await params} mode="guardian"/>}`);
      await page('attendance/scan/page.jsx',`import{PlayerQr}from'__CLIENT__';
        export default async function Page({params,searchParams}){const p=await params,q=await searchParams;return <PlayerQr {...p} view="scan" event={q.event} day={q.day}/>}`);
      await put('app/[locale]/guardian-invitation/page.jsx',`import{PlayerGuardians}from'../../../fixture-client.jsx';
        export default async function Page({params}){const {locale}=await params;return <PlayerGuardians locale={locale} mode="invitation"/>}`);
    }
    const workspaceLayout=await readFile(join(root,'apps/web/src/app/[locale]/workspace/[academy]/layout.tsx'),'utf8');
    // The synthetic pre-rendered register has no request URL at build time.
    // Keep the production shell and let its query hooks resume at hydration.
    const layoutSource = pilot || familyAttendance ? workspaceLayout :
      "import {Suspense} from 'react';\n" + workspaceLayout
        .replace('<OwnerApexShell', '<Suspense fallback={null}><OwnerApexShell')
        .replace('</OwnerApexShell>', '</OwnerApexShell></Suspense>');
    const reviewLayout = componentReview && (support || commerce)
      ? workspaceLayout.replace("import OwnerApexShell from '@/components/owner/OwnerApexShell';","import {PersistentWorkspaceShell as OwnerApexShell} from '__CLIENT__';")
      : layoutSource;
    await page('layout.tsx',clientImports(reviewLayout,'__CLIENT__')
      .replace("import OwnerApexShell from '@/components/owner/OwnerApexShell';","import {OwnerApexShell} from '__CLIENT__'; import '@/components/owner/owner-portal.css';")
      .replace("import WorkspaceRuntime from '@/components/workspace-runtime';","import {Runtime as WorkspaceRuntime} from '__CLIENT__';")
      .replace("import { auth } from '@clerk/nextjs/server';",serverIdentity)
      .replace("import { authenticationConfigured } from '@/lib/config';","const authenticationConfigured=(_env: NodeJS.ProcessEnv)=>true;")
      .replace("from '@/lib/onboarding'",`from ${JSON.stringify(join(root,'apps/web/src/lib/onboarding'))}`));
    if (realOwnerRoutes) {
      for(const [path,component] of [['home','OwnerHomeApp'],['calendar','OwnerCalendarApp'],['programs/[program]/[day]','OwnerDatePlanApp'],['players','OwnerPlayersApp']]){
        const relativePath=path+'/page.tsx';
        const route=await readFile(join(root,'apps/web/src',workspace,relativePath),'utf8');
        await page(relativePath,route
          .replace(/import\s*\{\s*auth\s*\}\s*from\s*'@clerk\/nextjs\/server';/,serverIdentity)
          .replace(new RegExp("import\\s+"+component+"\\s+from\\s*'@/components/owner/"+component+"';"),"import {"+component+"} from '__CLIENT__';"));
      }
    } else {
      for (const view of ['home','calendar']) await page(view+'/page.jsx',`import{Experience}from'__CLIENT__';
        export default async function Page({params,searchParams}){const p=await params,q=await searchParams;
        return <Experience {...p} role="owner" calendar={${view==='calendar'}} anchor={q.anchor}/>}`);
      await page('programs/[program]/[day]/page.jsx',`import{Planning}from'__CLIENT__';
        export default async function Page({params,searchParams}){const p=await params,q=await searchParams;
        return <Planning {...p} from={q.from} returnTo={q.return==='calendar'||q.return==='home'?q.return:undefined}/>}`);
    }
    if (billing && familyPublication && !commerce) await page('programs/page.jsx',`import{OwnerProgramsApp}from'__CLIENT__';
      export default async function Page({params}){return <OwnerProgramsApp {...await params}/>}`);
    if (commerce) await page('programs/page.jsx',`import{Program}from'__CLIENT__';
      export default async function Page({params}){const p=await params;return <Program locale={p.locale} academy={p.academy}/>}`);
    if (datedPlan) await page('programs/[program]/page.jsx',`import{Program}from'__CLIENT__';
      export default async function Page({params}){const p=await params;
      return <Program locale={p.locale} academy={p.academy} initialProgram={p.program}/>}`);
    if (datedPlan) {
      const chooser = await readFile(join(root,'apps/web/src/app/[locale]/workspace/page.tsx'),'utf8');
      await page('../page.tsx',clientImports(chooser,'__CLIENT__')
        .replace('import WorkspaceChooserApp from "@/components/workspace-chooser-app";',"import {Chooser as WorkspaceChooserApp} from '__CLIENT__';")
        .replace('import { auth } from "@clerk/nextjs/server";',serverIdentity)
        .replace('"@/lib/class-media-store"',JSON.stringify(join(root,'apps/web/src/lib/class-media-store')))
        .replace('import OnboardingWorkspace from "@/components/onboarding-workspace";',
          "import {Onboarding as OnboardingWorkspace} from '__CLIENT__';"));
    }
    const params=['en','ar'].flatMap(locale=>data.events.map(({academy,event})=>({locale,academy,event})));
    if (commerce) {
      const path='app/[locale]/platform/layout.tsx';
      const platformLayout=await readFile(join(root,'apps/web/src',path),'utf8');
      const entry='./'+relative(dirname(join(temp,path)),join(temp,'fixture-client.jsx'));
      await put(path,clientImports(platformLayout,entry)
        .replace("import { authenticationConfigured } from '@/lib/config';","const authenticationConfigured=(_env: NodeJS.ProcessEnv)=>true;"));
      for (const [suffix, name, exportName] of [['', 'PlatformAdmissionApp', 'PlatformAdmissionApp'], ['commerce', 'PlatformPortalApp', 'PlatformPortalApp']]) {
        const file = join('app/[locale]/platform', suffix, 'page.tsx');
        const route = await readFile(join(root, 'apps/web/src', file), 'utf8');
        const entry = './' + relative(dirname(join(temp, file)), join(temp, 'fixture-client.jsx'));
        // Exercise the retained commerce workspace across the original invoice
        // schema and its prepaid migration. Portal tests use the default route.
        if (componentReview && suffix === 'commerce') {
          await put(file, `import {notFound} from 'next/navigation';
            import {Commerce} from '${entry}';
            ${serverIdentity}
            const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
            export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ academy?: string | string[]; invoice?: string | string[]; from?: string | string[]; view?: string | string[]; catalogKind?: string | string[] }>;
}) {
  const { userId } = await auth.protect();
  const [{ locale }, { academy, invoice, from, view, catalogKind }] = await Promise.all([params, searchParams]);
  if (!['en', 'ar'].includes(locale)) notFound();
  if (academy !== undefined && (typeof academy !== 'string' || !uuidPattern.test(academy))) notFound();
  if (invoice !== undefined && (!academy || typeof invoice !== 'string' || !uuidPattern.test(invoice))) notFound();
  const returnSection = typeof from === 'string' && [
    'overview', 'academies', 'customers', 'payment-review', 'claims', 'invoices', 'finance', 'catalog', 'demos-audit', 'demos', 'audit', 'admission',
  ].includes(from) ? from : undefined;
  const initialSelectedMode = academy
    ? returnSection === 'academies' && view !== 'billing' ? 'summary' : 'billing'
    : undefined;
  const initialCatalogKind = catalogKind === 'addon' || catalogKind === 'plan' ? catalogKind : undefined;
  return <Commerce locale={locale} view="platform" initialAcademy={academy} initialInvoice={invoice}
    initialSelectedMode={initialSelectedMode} initialCatalogKind={initialCatalogKind} returnSection={returnSection} serverSubject={userId} />;
}
`);
          continue;
        }
        await put(file, route
          .replace(/import\s*\{\s*auth\s*\}\s*from ['"]@clerk\/nextjs\/server['"];/, serverIdentity)
          .replace("import { uuidPattern } from '@/lib/onboarding';",
            'const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;')
          .replace(new RegExp(`import\\s*${name}\\s*from ['"]@/components/[^'"]+['"];`), `import {${exportName} as ${name}} from '${entry}';`));
      }
      await put('app/[locale]/invitation/page.jsx', `import {Onboarding} from '../../../fixture-client.jsx';
        export default async function Page({params}){
          const {locale} = await params;
          return <Onboarding locale={locale} mode="invitation"/>;
        }`);
      const academyPage=await readFile(join(root,'apps/web/src/app/[locale]/workspace/[academy]/page.tsx'),'utf8');
      await page('page.tsx',academyPage
        .replace('import { auth } from "@clerk/nextjs/server";','const auth={protect:async()=>({userId:"user_owner"})};')
        .replace('import OnboardingWorkspace from "@/components/onboarding-workspace";',
          "import {Onboarding as OnboardingWorkspace} from '__CLIENT__';")
        .replace('import { uuidPattern } from "@/lib/onboarding";',
          'const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;'));
      const commercialEntry = await readFile(join(root, 'apps/web/src/app/[locale]/workspace/[academy]/commercial/page.tsx'), 'utf8');
      await page('commercial/page.tsx', commercialEntry
        .replace("import { auth } from '@clerk/nextjs/server';", 'const auth={protect:async()=>{}};')
        .replace("import { uuidPattern } from '@/lib/onboarding';",
          'const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;'));
    }
    if (familyPublication) {
      const path = 'programs/[program]/publish/page.tsx';
      const route = await readFile(join(root, 'apps/web/src', workspace, path), 'utf8');
      await page(path, route
        .replace("import{auth}from'@clerk/nextjs/server';", serverIdentity)
        .replace("import OwnerProgramHubApp from'@/components/owner/OwnerProgramHubApp';",
          "import {OwnerProgramHubApp} from '__CLIENT__';"));
    }
    if (reviews || compensation || commerce) {
      for (const [path, localName, exportName, file] of [
        ...(reviews ? [
          ['attendance/corrections', 'CorrectionWorkspace', 'Corrections', 'correction-workspace'],
          ['development', 'DevelopmentWorkspace', 'Development', 'development-workspace'],
          ...(!familyPublication ? [['programs/[program]/publish', 'PublicationWorkspace', 'Publication', 'publication-workspace']] : []),
        ] : []),
        ...(compensation ? [
          ['attendance/scan', 'OwnerAttendanceHubApp', 'OwnerAttendanceHubApp', 'owner/OwnerAttendanceHubApp'],
          ['trainer-compensation', 'OwnerTrainerPayApp', 'OwnerTrainerPayApp', 'owner/OwnerTrainerPayApp'],
          ['trainer/compensation', 'TrainerCompensationWorkspace', 'Compensation', 'trainer-compensation-workspace'],
          ...(!familyDay ? [['trainer/home', 'ExperienceWorkspace', 'Experience', 'experience-workspace']] : []),
        ] : []),
        ...(commerce ? [['platform-plan', 'OwnerPlatformPlanApp', 'OwnerPlatformPlanApp', 'owner/OwnerPlatformPlanApp']] : []),
        ...(billing ? [
          ['billing', 'OwnerBillingApp', 'OwnerBillingApp', 'owner/OwnerBillingApp'],
          ['guardian/billing', 'BillingWorkspace', 'Billing', 'billing-workspace'],
        ] : []),
        ...(familyDay ? [
          ['trainer/home', 'ExperienceWorkspace', 'Experience', 'experience-workspace'],
          ['guardian/home', 'ExperienceWorkspace', 'Experience', 'experience-workspace'],
          ['guardian/calendar', 'ExperienceWorkspace', 'Experience', 'experience-workspace'],
          ['guardian/training', 'GuardianTrainingWorkspace', 'FamilyTraining', 'guardian-training-workspace'],
          ['guardian/development', 'DevelopmentWorkspace', 'Development', 'development-workspace'],
        ] : []),
      ]) {
        if (!familyPublication && path === 'programs/[program]/publish') {
          // Exercise the saved-job return path for the original working-day UI.
          await page(path+'/page.jsx',`import{Publication}from'__CLIENT__';
            export default async function Page({params,searchParams}){return <Publication {...await params} mode="owner" initialJob={(await searchParams).job}/>}`);
          continue;
        }
        if (componentReview && path === 'platform-plan') {
          await page(path+'/page.jsx',`import{Commerce}from'__CLIENT__';
            export default async function Page({params}){return <Commerce {...await params} view="owner"/>}`);
          continue;
        }
        // Legacy ledger journeys still exercise the original components and real APIs.
        // Keep the default Owner routes for the connected portal tests.
        if (componentReview && ['billing', 'trainer-compensation'].includes(path)) {
          const component = path === 'billing' ? 'Billing' : 'Compensation';
          await page(path+'/page.jsx',`import{${component} as Ledger}from'__CLIENT__';
            export default async function Page({params,searchParams}){
              const {section,month}=await searchParams;
              return <Ledger {...await params} section={section ?? 'fees'} month={month}/>;
            }`);
          continue;
        }
        const route=await readFile(join(root,'apps/web/src/app/[locale]/workspace/[academy]',path,'page.tsx'),'utf8');
        await page(path+'/page.tsx',route
          .replace(/import\s*\{\s*auth\s*\}\s*from\s*'@clerk\/nextjs\/server';/,"const auth={protect:async()=>({userId:'user_owner'})};")
          .replace(new RegExp(`import\\s*${localName}\\s*from\\s*'@/components/${file}';`),`import {${exportName} as ${localName}} from '__CLIENT__';`)
          .replace(/import\s*\{\s*uuidPattern\s*\}\s*from\s*'@\/lib\/onboarding';/,"const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;"));
      }
    }
    if (support && componentReview) {
      await page('support/page.jsx',`import{Support}from'__CLIENT__';
        export default async function Page({params}){return <Support {...await params}/>}`);
    } else if (support) {
      const supportPage = await readFile(join(root,'apps/web/src',workspace,'support/page.tsx'),'utf8');
      await page('support/page.tsx',supportPage
        .replace("import { auth } from '@clerk/nextjs/server';",serverIdentity)
        .replace("import SupportWorkspace from '@/components/support-workspace';","import {Support as SupportWorkspace} from '__CLIENT__';")
        .replace("from '@/lib/onboarding'",`from ${JSON.stringify(join(root,'apps/web/src/lib/onboarding'))}`));
    }
    if (!pilot && (support || compensation || billing || commerce)) {
      await put('app/[locale]/layout.tsx',`export default async function Layout({children,params}){
        const {locale}=await params;
        return <div lang={locale} dir={locale==='ar'?'rtl':'ltr'}>{children}</div>;
      }`);
    }
    if (!realOwnerRoutes && (familyAttendance || players)) {
      const people = await readFile(join(root,'apps/web/src',workspace,'players/page.tsx'),'utf8');
      await page('players/page.tsx',people
        .replace("import OwnerPlayersApp from '@/components/owner/OwnerPlayersApp';",billing?"import {OwnerPlayersApp} from '__CLIENT__';":"import OwnerPlayersApp from '@/components/owner/OwnerPlayersApp';")
        .replace("import { auth } from '@clerk/nextjs/server';",serverIdentity)
        .replace("import PeopleWorkspace from '@/components/people-workspace';","import {People as PeopleWorkspace} from '__CLIENT__';")
        .replace("from '@/lib/config'",`from ${JSON.stringify(join(root,'apps/web/src/lib/config'))}`)
        .replace("from '@/lib/onboarding'",`from ${JSON.stringify(join(root,'apps/web/src/lib/onboarding'))}`));
    }
    if (pilot || familyAttendance) {
      const eventRoute=await readFile(join(root,'apps/web/src/app/[locale]/workspace/[academy]/attendance/[event]/page.tsx'),'utf8');
      await page('attendance/[event]/page.tsx',eventRoute
        .replace("import {auth} from '@clerk/nextjs/server';",serverIdentity)
        .replace("import AttendanceWorkspace from '@/components/attendance-workspace';","import {Attendance as AttendanceWorkspace} from '__CLIENT__';")
        .replace("import {offlineRegisterPilotEnabled} from '@/lib/config';",`const offlineRegisterPilotEnabled=(_env: unknown)=>${pilot};`)
        .replace("import {uuidPattern} from '@/lib/onboarding';","const uuidPattern=/^[a-f0-9-]{36}$/i;"));
    }
    if (pilot) {
      await put('app/[locale]/layout.jsx',`import {RegisterAccountBoundary} from '../../fixture-client.jsx';
        export default async function Layout({children,params}){
          const {locale}=await params;
          return <RegisterAccountBoundary enabled={true} locale={locale}>{children}</RegisterAccountBoundary>;
        }`);
      const startup=await readFile(join(root,'apps/web/src/app/prepared-register/page.tsx'),'utf8');
      await put('app/prepared-register/page.tsx',startup.replace(
        "import PreparedRegisterStartup from '@/components/prepared-register-startup';",
        "import {PreparedRegisterStartup} from '../../fixture-client.jsx';"));
      const workspaceStartup=await readFile(join(root,'apps/web/src/app/prepared-workspace/page.tsx'),'utf8');
      await put('app/prepared-workspace/page.tsx',workspaceStartup.replace(
        "import PreparedWorkspaceStartup from '@/components/prepared-workspace-startup';",
        "import {PreparedWorkspaceStartup} from '../../fixture-client.jsx';"));
      await put('app/[locale]/page.jsx','export default function Landing(){return <h1>Fictional signed-out landing</h1>}');
      await put('public/prepared-register-worker.js',await readFile(join(root,'apps/web/public/prepared-register-worker.js'),'utf8'));
      await put('public/prepared-workspace-worker.js',await readFile(join(root,'apps/web/public/prepared-workspace-worker.js'),'utf8'));
    } else if (!familyAttendance) {
      await page('attendance/[event]/page.jsx',`import{Register}from'__CLIENT__';
        export const dynamicParams=false;export function generateStaticParams(){return ${JSON.stringify(params)}}
        export default async function Page({params}){const p=await params;return <Register key={p.locale+':'+p.event}
        locale={p.locale} event={p.event} scope={${JSON.stringify(Object.fromEntries(Object.entries(scopes).map(([event,{scope}])=>[event,scope])))}[p.event]}/>}`);
    }
    await mkdir(join(temp,'public'),{recursive:true});
    const next = join(root,'node_modules/next/dist/bin/next');
    const buildProcess=spawn(process.execPath,[next,'build','--webpack'],{cwd:temp,env,stdio:['ignore','pipe','pipe']});
    for(const stream of [buildProcess.stdout,buildProcess.stderr]) stream.on('data',chunk=>log+=chunk);
    const result=await new Promise(resolve=>buildProcess.once('close',resolve));
    if(result!==0) throw new Error('Isolated Next build failed\n'+log.slice(-4500));
    const registerPaths=params.map(p=>`/${p.locale}/workspace/${p.academy}/attendance/${p.event}`);
    const buildId=(await readFile(join(temp,'.next/BUILD_ID'),'utf8')).trim();
    const assets=(await readdir(join(temp,'.next/static'),{recursive:true})).filter(p=>/\.(js|css)$/.test(p)).map(p=>'/_next/static/'+p);
    const paths=[...registerPaths,...assets];
    if (!pilot) await put('public/owner-fixture-sw.js',`
      const cacheName=${JSON.stringify('owner-fixture-'+buildId)};
      const shell=new Set(${JSON.stringify(registerPaths)}), assets=new Set(${JSON.stringify(assets)});
      self.addEventListener('install',event=>event.waitUntil((async()=>{
        const cache=await caches.open(cacheName);
        await cache.addAll([...shell,...assets].map(path=>new Request(path,{credentials:'omit',cache:'reload',redirect:'error'})));
        await self.skipWaiting();
      })()));
      self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
      self.addEventListener('fetch',event=>{
        const request=event.request, url=new URL(request.url);
        if(request.method!=='GET'||url.origin!==self.location.origin||url.search)return;
        if(!(shell.has(url.pathname)&&request.mode==='navigate')&&!assets.has(url.pathname))return;
        event.respondWith((async()=>{const cache=await caches.open(cacheName);return await cache.match(request)||fetch(request)})());
      });`);
    const socket = createServer();
    appOrigin = await listen(socket);
    const port = new URL(appOrigin).port;
    await new Promise(resolve=>socket.close(resolve));
    // An actual origin failure includes worker fetches, which a page-only
    // offline flag cannot reliably establish across Chromium versions.
    entry=createServer((req,res)=>{
      if(!state.originReachable){req.socket.destroy();return;}
      const upstream=proxyRequest(new URL(req.url,appOrigin),{method:req.method,headers:req.headers},reply=>{
        res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
      });
      upstream.on('error',()=>{if(!res.headersSent)res.writeHead(503);res.end();});
      req.pipe(upstream);
    });
    origin=await listen(entry);
    app = spawn(process.execPath,[next,'start','--hostname','127.0.0.1','--port',port],{cwd:temp,env,stdio:['ignore','pipe','pipe']});
    appClosed = new Promise(resolve=>app.once('close',resolve));
    for(const stream of [app.stdout,app.stderr]) stream.on('data',chunk=>log+=chunk);
    let ready=false;
    for(let i=0;i<100&&!ready;i++){
      try{ready=(await fetch(origin+registerPaths[0],{signal:AbortSignal.timeout(1500)})).ok;}
      catch {}
      if(!ready)await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.ok(ready,'Isolated Next server failed to start\n'+log.slice(-2500));
    return {data,origin,state,db:bridge.db,close,paths,registerPaths,
      disconnect:()=>{state.originReachable=false;},reconnect:()=>{state.originReachable=true;}};
  } catch (error) {await close();throw error;}
}
