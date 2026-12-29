import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';

const root=resolve(import.meta.dirname,'../..');
const evidence=resolve(root,process.env.APEX_LANDING_MOTION_EVIDENCE??'docs/07-handoff/evidence/apex-landing-motion-observation-2026-12-19/scroll-retest');
const receiptPath=resolve(evidence,'receipt.json');
const origin=process.env.APEX_LANDING_MOTION_ORIGIN??'http://localhost:3000';
if(!['http://localhost:3000','http://localhost:3100'].includes(origin)) throw new Error('Use an approved local browser origin.');
const checkOnly=process.argv.includes('--check');
const clerkOrigin=process.env.CLERK_ASSET_ORIGIN;
if(!checkOnly) assert.ok(clerkOrigin,'Set CLERK_ASSET_ORIGIN to the configured Clerk asset origin');
const sources=[
  'scripts/apex/test_landing_motion.mjs',
  'apps/web/src/components/apex/apex-cinematic-landing.tsx',
  'apps/web/src/app/globals.css',
];
const hashes=Object.fromEntries(await Promise.all(sources.map(async path=>[
  path,createHash('sha256').update(await readFile(resolve(root,path))).digest('hex'),
])));

if(checkOnly){
  const saved=JSON.parse(await readFile(receiptPath,'utf8'));
  assert.deepEqual(saved.sourceSha256,hashes);
  assert.equal(saved.result,'passed');
  assert.equal(saved.atRest.progressBefore,0);
  assert.equal(saved.atRest.progressAfterWait,0);
  assert.equal(saved.scrolled.progress,39);
  assert.equal(saved.scrolled.chapter,1);
  assert.equal(saved.reducedMotion.mode,'reduced');
  assert.equal(saved.pageErrors.length,0);
  console.log('PASS landing motion receipt matches current sources');
  process.exit(0);
}

await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
const page=await context.newPage();
page.setDefaultTimeout(15000);
const blocked=[];
const pageErrors=[];
page.on('pageerror',error=>pageErrors.push(error.message));
await page.route('**/*',async route=>{
  const request=route.request();
  const url=new URL(request.url());
  const method=request.method();
  if(url.origin===origin && ['GET','HEAD'].includes(method)) return route.continue();
  if(url.origin===clerkOrigin && ['GET','HEAD'].includes(method)) return route.continue();
  blocked.push({origin:url.origin,method,path:url.pathname});
  return route.abort();
});

async function readFilmState(){
  return page.evaluate(()=>{
    const root=document.querySelector('.apex-landing');
    const film=document.querySelector('.apex-film');
    const stage=document.querySelector('.apex-film-stage');
    const progress=document.querySelector('.apex-film-track');
    return {
      mode:root?.getAttribute('data-motion')??null,
      chapter:Number(stage?.getAttribute('data-chapter')),
      progress:Number(progress?.getAttribute('aria-valuenow')),
      scrollY:Math.round(window.scrollY),
    };
  });
}

try{
  const response=await page.goto(`${origin}/ar`,{waitUntil:'domcontentloaded'});
  assert.equal(response?.status(),200,'Arabic landing route should load locally');
  await expect(page.locator('.apex-landing[data-motion="full"]')).toBeVisible();
  const atRestBefore=await readFilmState();
  await page.waitForTimeout(1200);
  const atRestAfter=await readFilmState();
  assert.equal(atRestBefore.chapter,0);
  assert.equal(atRestBefore.progress,0);
  assert.deepEqual(
    {chapter:atRestAfter.chapter,progress:atRestAfter.progress},
    {chapter:atRestBefore.chapter,progress:atRestBefore.progress},
    'The opening film should not advance while the page is idle',
  );
  await page.screenshot({path:resolve(evidence,'landing-ar-rest.png'),fullPage:false});

  await page.evaluate(()=>{
    const film=document.querySelector('.apex-film');
    if(!film) throw new Error('Opening film is missing');
    const scrollable=film.offsetHeight-window.innerHeight;
    if(scrollable<=0) throw new Error('Opening film has no scroll-controlled range');
    const top=film.getBoundingClientRect().top+window.scrollY+scrollable*0.39;
    window.scrollTo({top,behavior:'instant'});
  });
  await expect.poll(async()=> (await readFilmState()).progress,{timeout:5000}).toBe(39);
  const scrolled=await readFilmState();
  assert.equal(scrolled.chapter,1,'39 percent should select the second chapter');
  await page.screenshot({path:resolve(evidence,'landing-ar-scroll-39.png'),fullPage:false});

  await page.getByRole('button',{name:'تقليل الحركة',exact:true}).click();
  await expect(page.locator('.apex-landing[data-motion="reduced"]')).toBeVisible();
  const reducedMotion=await readFilmState();
  const scrollNote=await page.locator('.apex-scroll-note').innerText();
  assert.ok(!scrollNote.includes('%'),'Reduced motion should remove the live scroll percentage');
  await page.screenshot({path:resolve(evidence,'landing-ar-reduced-motion.png'),fullPage:false});
  assert.equal(pageErrors.length,0,`Unexpected browser errors: ${pageErrors.join(' | ')}`);

  const receipt={
    recordedAtUtc:new Date().toISOString(),
    result:'passed',
    origin,
    route:'/ar',
    routeStatus:response.status(),
    viewport:{width:1440,height:1000},
    atRest:{waitMs:1200,chapterBefore:atRestBefore.chapter,progressBefore:atRestBefore.progress,chapterAfterWait:atRestAfter.chapter,progressAfterWait:atRestAfter.progress},
    scrolled:{progress:scrolled.progress,chapter:scrolled.chapter,meaning:'The visible percentage follows document scroll position.'},
    reducedMotion:{mode:reducedMotion.mode,chapter:reducedMotion.chapter,scrollNote,meaning:'The actual Reduce motion control switches to the static presentation.'},
    blockedExternalRequests:blocked,
    pageErrors,
    screenshots:['landing-ar-rest.png','landing-ar-scroll-39.png','landing-ar-reduced-motion.png'],
    sourceSha256:hashes,
    limits:['Anonymous local route only. No sign-in, account, invitation or business action.',
      'Configured Clerk GET assets only. All other external requests and all non-GET requests were blocked before transmission.',
      'This test verifies idle, scroll and reduced-motion behavior. It does not measure refresh-rate smoothness or physical-device rendering.'],
  };
  await writeFile(receiptPath,`${JSON.stringify(receipt,null,2)}\n`);
  console.log(JSON.stringify({landingMotion:'passed',atRest:receipt.atRest,scrolled:receipt.scrolled,reducedMotion:receipt.reducedMotion,blockedExternalRequests:blocked.length,pageErrors:pageErrors.length}));
}finally{
  await context.close();
  await browser.close();
}
