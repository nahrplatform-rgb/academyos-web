import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import{readFile,writeFile,readdir,mkdir}from'node:fs/promises';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';import{gzipSync,gunzipSync}from'node:zlib';import{resolve,relative}from'node:path';import ts from'typescript';
const root=resolve(import.meta.dirname,'../..'),target=resolve(root,'design/app-experience-review'),sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();await mkdir(target,{recursive:true});
async function walk(dir){return(await Promise.all((await readdir(resolve(root,dir),{withFileTypes:true})).map(x=>x.isDirectory()?walk(dir+'/'+x.name):dir+'/'+x.name))).flat()}
const registers=['docs/06-delivery/app-implementation-screen-matrix.csv','docs/06-delivery/app-implementation-action-matrix.csv','docs/06-delivery/app-implementation-requirement-links.csv','docs/03-design/journey-register.csv','docs/03-design/screen-data-loading-matrix.csv','docs/04-engineering/journey-security-matrix.csv'];
const uiFiles=[...(await walk('apps/web/src/components')),...(await walk('apps/web/src/app')).filter(x=>/(?:page|layout|not-found|error|loading)\.tsx$|globals\.css$/.test(x)),'apps/web/src/lib/visible-resume.ts','apps/web/src/lib/experience-format.ts','apps/web/src/lib/workspace-read-owner.ts','apps/web/src/lib/owner-session-navigation.ts','apps/web/src/lib/apex-appearance.ts','apps/web/src/lib/apex-appearance-schema.ts'].sort();
const connectedTests={'not-found':'scripts/navigation/apex_not_found_return.mjs',support:'scripts/working-day/test_support_connected.mjs','class-media':'scripts/class-media/test_connected.mjs',billing:'scripts/working-day/test_family_billing_day.mjs','trainer-compensation':'scripts/working-day/test_trainer_compensation.mjs','platform-commerce':'scripts/working-day/test_platform_commerce.mjs'};
const testSource=journey=>connectedTests[journey]??`scripts/${journey}/test_ui.mjs`;
const appointmentInputs=['scripts/appointments/directory.mjs','scripts/appointments/save_followup.mjs','apps/web/public/brand/academy-mark.svg'];
const testDependencies={
  entry:['apps/web/public/brand/academy-sports.webp','apps/web/public/brand/academy-mark.svg'],
  support:[
    'apps/web/src/app/api/support/route.ts', 'apps/web/src/lib/onboarding-server.ts',
    'apps/web/public/brand/academy-mark.svg', 'scripts/working-day/owner_fixture.mjs',
    'scripts/working-day/owner_db.py','supabase/migrations/20261124125237_ex24_communications_support.sql',
  ],
  trainers:appointmentInputs,
  guardians:appointmentInputs,
  'class-media': [
    'apps/web/src/app/api/class-media/route.ts',
    'apps/web/src/lib/class-media-gateway.ts',
    'apps/web/src/lib/class-media-session.ts',
    'apps/web/src/lib/class-media-hosted-ops.ts',
    'apps/web/src/lib/class-media-hosted-store.ts',
    'apps/web/src/lib/class-media-image.ts',
    'apps/web/src/lib/class-media-limits.ts',
    'apps/web/src/lib/class-media-store.ts',
    'apps/web/src/lib/class-media-variant.ts',
    'apps/web/src/lib/onboarding-gateway.ts',
    'apps/web/src/lib/onboarding-server.ts',
    'scripts/class-media/fixtures.mjs',
    'scripts/class-media/local-db.py',
    'scripts/class-media/local-fixture.mjs',
    'supabase/migrations/20261124235018_ex25_synthetic_class_media.sql',
    'supabase/migrations/20261125094228_ex25_hosted_variant_protocol.sql',
    'supabase/migrations/20261125094402_ex25_staging_storage_policy.sql',
    'supabase/migrations/20261125145344_ex25_align_staging_storage_proof.sql',
    'supabase/migrations/20261125151806_ex25_staff_gallery.sql',
  ],
  'platform-commerce': [
    'apps/web/src/app/api/platform-commerce/route.ts',
    'apps/web/src/lib/platform-commerce.ts',
    'apps/web/src/lib/platform-prepaid.ts',
    'apps/web/src/lib/platform-prepaid-contract.ts',
    'apps/web/src/lib/platform-prepaid-document.tsx',
    'apps/web/src/assets/payslip/NotoSansArabic-Regular.ttf',
    'apps/web/src/lib/payment-proof.ts',
    'apps/web/src/lib/class-media-variant.ts',
    'apps/web/src/lib/onboarding-gateway.ts',
    'apps/web/src/lib/onboarding-server.ts',
    'scripts/platform-commerce/test_prepaid_workspace.mjs',
    'apps/web/public/brand/academy-mark.svg',
    'apps/web/src/app/api/appearance/route.ts',
    'supabase/migrations/20261218120000_apex_user_appearance_preferences.sql',
    'supabase/migrations/20261211120000_ex30_capacity_limits_and_audit.sql',
    'supabase/migrations/20261212120000_ex30_credits_refunds_finance_retention.sql',
    'supabase/migrations/20261206120000_ex30_functional_commercial_completion.sql',
    'supabase/migrations/20261206130000_ex30_synthetic_demo_preview.sql',
    'supabase/migrations/20261207120000_ex30_manual_prepaid_launch.sql',
    'supabase/migrations/20261208120000_ex30_prepaid_history_documents.sql',
    'supabase/migrations/20261209120000_ex30_owner_settings_and_demo_reactivation.sql',
    'scripts/working-day/owner_fixture.mjs',
    'scripts/working-day/owner_db.py',
    'supabase/migrations/20261122075500_ex23_platform_commerce.sql',
    'supabase/migrations/20261126120047_ex30_versioned_monthly_offer.sql',
  ],
  'trainer-compensation':['apps/web/src/app/api/trainer-compensation/route.ts','apps/web/src/lib/trainer-compensation.ts','apps/web/src/lib/onboarding-gateway.ts','scripts/working-day/owner_fixture.mjs','scripts/working-day/owner_db.py','supabase/migrations/20261122063506_ex22_trainer_compensation.sql'],billing:["apps/web/src/app/api/billing/route.ts","apps/web/src/lib/billing.ts","apps/web/src/lib/onboarding-gateway.ts","scripts/working-day/owner_fixture.mjs","scripts/working-day/owner_db.py","supabase/migrations/20261121195423_ex21_family_billing.sql","scripts/working-day/test_family_billing_generation.mjs","supabase/migrations/20261221180000_ex21_family_bill_generation.sql"],onboarding:['scripts/onboarding/save_followup.mjs','apps/web/public/brand/academy-mark.svg'],attendance:['scripts/attendance/save_followup.mjs'],'qr-attendance':['scripts/qr-attendance/save_followup.mjs'],programs:['scripts/programs/save_followup.mjs'],'session-changes':['scripts/session-changes/save_followup.mjs'],corrections:['scripts/review-decisions/save_followup.mjs','scripts/review-decisions/trainer_submission.mjs'],development:['scripts/review-decisions/save_followup.mjs','scripts/review-decisions/trainer_submission.mjs','scripts/review-decisions/publication_lifecycle.mjs'],publication:['scripts/publication/save_followup.mjs'],'program-planning':['scripts/program-planning/save_followup.mjs'],planning:['scripts/planning/save_followup.mjs'],people:['scripts/people/profile_continuity.mjs','scripts/people/changed_query.mjs']};
testDependencies['trainer-compensation'].push('apps/web/src/lib/trainer-payslip.tsx','apps/web/src/components/trainer-arrival-panel.tsx','supabase/migrations/20261123175251_ex22_trainer_pay_periods.sql');
const tests=execFileSync('git',['ls-files','scripts/*/test_ui.mjs'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
const inputs=[...new Set([...uiFiles,...registers,...tests,...Object.values(connectedTests),...Object.values(testDependencies).flat(),'scripts/experience-review/static.mjs','scripts/experience-review/test.mjs','scripts/experience-review/capture.mjs','scripts/experience-review/collect.mjs','scripts/experience-review/build.mjs','scripts/experience-review/reviewer.html','design/app-experience-review/journeys.json'])].sort();
const hashes=Object.fromEntries(await Promise.all(inputs.map(async p=>[p,createHash('sha256').update(await readFile(resolve(root,p))).digest('hex')])));
if(process.argv.includes('--check')){const old=JSON.parse(await readFile(resolve(target,'manifest.json'),'utf8'));const drift=[...new Set([...Object.keys(hashes),...Object.keys(old.inputs)])].filter(k=>hashes[k]!==old.inputs[k]);if(drift.length)throw Error('Experience review is stale; recapture changed journeys and rebuild:\n'+drift.join('\n'));const html=await readFile(resolve(target,'AcademyOS-experience-review.html'));if(createHash('sha256').update(await readFile(resolve(target,'capture-pack.json.gz'))).digest('hex')!==old.capturePackSha256)throw Error('Capture archive changed outside generator');if(createHash('sha256').update(html).digest('hex')!==old.htmlSha256)throw Error('Review HTML modified outside generator');console.log('PASS: review inventory and source fingerprints current; rendered coverage is separate');process.exit(0)}
let records=[];if(process.argv.includes('--inventory-only'))records=JSON.parse(gunzipSync(await readFile(resolve(target,'capture-pack.json.gz'))));else{
  const files = (await readdir(resolve(target, 'captures'))).filter(x => x.endsWith('.jsonl')).sort();
  const seenStyles = new Set();
  for (const file of files) {
    // A single journey can exceed V8's string limit. Deduplicate repeated CSS as it arrives.
    const stream = createReadStream(resolve(target, 'captures', file), {encoding: 'utf8'});
    const lines = createInterface({input: stream, crlfDelay: Infinity});
    try {
      for await (const line of lines) {
        if (!line) continue;
        const record = JSON.parse(line);
        if (record.type === 'style') {
          if (seenStyles.has(record.id)) continue;
          seenStyles.add(record.id);
        }
        records.push(record);
      }
    } finally {
      stream.destroy();
    }
  }
}
for(const j of JSON.parse(await readFile(resolve(target,'journeys.json'),'utf8'))){const run=records.find(r=>r.type==='run'&&r.journey===j.id);if(!run||run.status!=='passed')throw Error('Missing passed capture run: '+j.id);for(const p of uiFiles)if(run.inputs[p]!==hashes[p])throw Error('Capture source drift '+j.id+': '+p);const test=j.id==='entry'?'scripts/experience-review/static.mjs':testSource(j.id);if(run.test!==hashes[test])throw Error('Capture test drift: '+j.id);for(const p of testDependencies[j.id]??[])if(run.dependencies?.[p]!==hashes[p])throw Error('Capture dependency drift '+j.id+': '+p);}
await writeFile(resolve(target,'capture-pack.json.gz'),gzipSync(JSON.stringify(records),{level:9}));
const styles={},frames=[],edges=[],gaps=[],dialogs=[],ids=new Map(),dedup=new Map();for(const r of records){if(r.type==='style')styles[r.id]=r.css;if(r.type==='frame'){r.html=r.html.replace(/ data-review-target="yes"/g,'');const key=createHash('sha256').update(JSON.stringify([r.journey,r.html,r.viewport,r.theme])).digest('hex');if(dedup.has(key)){ids.set(r.id,dedup.get(key));continue;}dedup.set(key,r.id);ids.set(r.id,r.id);frames.push(r)}if(r.type==='edge')edges.push(r);if(r.type==='gap')gaps.push(r);if(r.type==='dialog')dialogs.push(r)}
for(const e of edges){e.before=ids.get(e.before);e.after=ids.get(e.after)}
const sources=[],words=[];for(const p of uiFiles){const source=await readFile(resolve(root,p),'utf8');sources.push({path:p,source});if(!p.endsWith('.tsx'))continue;const ast=ts.createSourceFile(p,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);function visit(n){if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||ts.isJsxText(n)){const text=n.text.trim();if(text.length>1)words.push({path:p,line:ast.getLineAndCharacterOfPosition(n.getStart(ast)).line+1,text,kind:ts.isJsxText(n)?'JSX text':'source literal'});}ts.forEachChild(n,visit)}visit(ast)}
const tables=JSON.parse(execFileSync('python3',['-c',`import csv,json,sys;print(json.dumps({p:list(csv.DictReader(open(p))) for p in sys.argv[1:]}))`,...registers],{cwd:root,encoding:'utf8'}));
const config=JSON.parse(await readFile(resolve(target,'journeys.json'),'utf8'));
const pack={source:sha,built:new Date().toISOString(),scope:'Actual product DOM/CSS captured from existing local React checks with synthetic identity/transport. Read-only linked replay, not a live app, hosted authentication or authoritative persistence.',frames,edges:edges.filter(e=>e.before&&e.after),styles,words,sources,tables,journeys:config,gaps,dialogs,limits:['A recorded button replays an observed state transition. Unrecorded controls are listed as coverage gaps; editing fields here does not submit anything.','Provider-owned Clerk account/sign-in/OTP surfaces and live camera/QR printing are not reproduced. Their source boundaries and original evidence remain available.','Captured local checks use synthetic identity/HTTP adapters. Role simulation is not permission evidence. No API, login, camera, email or hosted data is used by this file.','Phone/tablet/desktop captures are selectable. Resizing a snapshot is an inspection aid, not another tested device. Fonts use the checked local harness fallback; OS/provider/browser differences need live review.','Source literal inventory includes conditional/technical strings as well as visible copy. Exact source locations are provided; extraction does not prove each string was rendered.','68 catalog screens and180 requirements are inventory, not implemented totals. Current action evidence supersedes older screen-register summaries only within its documented scope.','This baseline contains current flaws. Proposed improvements must be documented separately; no design approval, security review or full coverage is implied.']};
const template=await readFile(resolve(root,'scripts/experience-review/reviewer.html'),'utf8'),payload=gzipSync(JSON.stringify(pack),{level:9}).toString('base64');const html=template.replace('/*PAYLOAD*/',JSON.stringify(payload));await writeFile(resolve(target,'AcademyOS-experience-review.html'),html);
const manifest={source:sha,generatedAt:pack.built,inputs:hashes,capturePackSha256:createHash('sha256').update(await readFile(resolve(target,'capture-pack.json.gz'))).digest('hex'),htmlSha256:createHash('sha256').update(html).digest('hex'),frames:frames.length,transitions:pack.edges.length,sourceFiles:sources.length,sourceLiterals:words.length,journeys:config.map(j=>({id:j.id,frames:frames.filter(f=>f.journey===j.id).length})),captureGaps:gaps};await writeFile(resolve(target,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({frames:frames.length,transitions:pack.edges.length,sourceFiles:sources.length,literals:words.length,htmlBytes:Buffer.byteLength(html),captureGaps:gaps.length}));

// Reuse the finished review manifest without triggering another capture run.
execFileSync('python3',['-B',resolve(root,'scripts/design/experience_map.py')],{cwd:root,stdio:'inherit'});
