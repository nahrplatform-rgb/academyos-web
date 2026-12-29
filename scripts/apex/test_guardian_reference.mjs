import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,expect} from '@playwright/test';

const root=resolve(import.meta.dirname,'../..');
const sourcePath='design/apex-reference/local-pack/nov30/apex-complete/application.html';
const evidence=resolve(root,'docs/07-handoff/evidence/apex-phase11-guardian-home-2026-12-23/original');
await mkdir(evidence,{recursive:true});
const source=await readFile(resolve(root,sourcePath));
const browser=await chromium.launch();
const errors=[];
const screenshots=[];

async function settle(page){
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await Promise.allSettled(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished));
  });
}

async function observe(locale,width,height,tag){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https?:\/\//,route=>route.abort());
  await page.addInitScript(({locale})=>localStorage.setItem('academy-apex-signature-v1',JSON.stringify({lang:locale,theme:'light'})),{locale});
  await page.goto(pathToFileURL(resolve(root,sourcePath)).href);
  await page.evaluate(()=>window.NextPreview.changeRole('Guardian'));
  await expect(page.locator('h1')).toHaveText('Your family’s training.');
  await settle(page);
  assert.equal(await page.evaluate(()=>window.NextPreview.snapshot().role),'Guardian');
  assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),false);
  const homeText=await page.locator('body').innerText();
  assert.match(homeText,/Next session/);
  assert.match(homeText,/Your authorized schedule and next steps/);
  const rows=page.locator('.tablewrap tbody tr');
  const count=await rows.count();
  assert.ok(count>0,'The original family home has an example session');
  await page.screenshot({path:resolve(evidence,`${tag}-home.png`),fullPage:true});
  screenshots.push(`${tag}-home.png`);

  const selected=rows.first();
  const selectedText=await selected.innerText();
  const sessionTitle=await selected.locator('td').nth(1).locator('strong').innerText();
  await selected.click();
  await expect(page.locator('.panel')).toBeVisible();
  const detail=await page.locator('.panel').innerText();
  assert.ok(sessionTitle.trim().length>0);
  assert.ok(detail.includes(sessionTitle),`Original detail should retain selected session ${sessionTitle}`);
  await settle(page);
  await page.screenshot({path:resolve(evidence,`${tag}-selected-session.png`),fullPage:true});
  screenshots.push(`${tag}-selected-session.png`);
  await page.getByRole('button',{name:'Back in panel'}).click();
  await expect(page.locator('.panel')).toHaveCount(0);
  await expect(selected).toHaveClass(/selected/);
  await page.close();
  return {viewport:{width,height},sessions:count,selectedSession:sessionTitle,selectedRow:selectedText.replace(/\s+/g,' ').trim(),detailContainsSelectedText:true};
}

try{
  const desktop=await observe('EN',1440,1000,'en-desktop');
  const phone=await observe('RTL',390,844,'rtl-phone');
  assert.deepEqual(errors,[]);
  const screenshotSha256=Object.fromEntries(await Promise.all(screenshots.map(async name=>[
    name,createHash('sha256').update(await readFile(resolve(evidence,name))).digest('hex'),
  ])));
  const receipt={
    recordedAtUtc:new Date().toISOString(),
    result:'passed',
    reference:'November 30 Apex Signature local application.html',
    sourcePath,
    sourceSha256:createHash('sha256').update(source).digest('hex'),
    browser:browser.version(),
    motion:'no-preference',
    desktop:{...desktop,role:'Guardian',locale:'English'},
    mobile:{...phone,role:'Guardian',locale:'Arabic RTL'},
    screenshots,
    screenshotSha256,
    pageErrors:errors,
    limits:[
      'Reference prototype content only; no current-product data, route, permission or guardian-link claim.',
      'Visible operational counts and sample session values are prototype content, not approved current projections.',
      'The prototype exposes role switching and synthetic-review labels for preview operation; these controls/commentary are not approved customer UI.',
      'Local file fixture, external requests blocked; no real-world effects.',
    ],
  };
  await writeFile(resolve(evidence,'receipt.json'),`${JSON.stringify(receipt,null,2)}\n`);
  console.log(JSON.stringify({result:'passed',desktop,phone,screenshots:screenshots.length,pageErrors:errors.length}));
}finally{await browser.close();}
