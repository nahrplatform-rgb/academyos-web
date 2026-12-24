import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,expect} from '@playwright/test';

const root=resolve(import.meta.dirname,'../..');
const sourcePath='design/apex-reference/local-pack/nov30/apex-complete/application.html';
const evidence=resolve(root,'docs/07-handoff/evidence/apex-phase11-calendar-2026-12-22/original');
await mkdir(evidence,{recursive:true});
const source=await readFile(resolve(root,sourcePath));
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.route(/^https?:\/\//,route=>route.abort());

async function openCalendar(locale='EN',width=1440,height=1000){
  await page.setViewportSize({width,height});
  await page.addInitScript(({locale})=>{
    localStorage.setItem('academy-apex-signature-v1',JSON.stringify({lang:locale,theme:'light'}));
  },{locale});
  await page.goto(pathToFileURL(resolve(root,sourcePath)).href);
  const nav=width>850?page.locator('.nav').filter({hasText:'Scheduling'}):page.locator('.mobilebar button').filter({hasText:'Scheduling'});
  await expect(nav).toBeVisible();
  await nav.click();
  await expect(page.locator('.calendar')).toBeVisible();
  await expect(page.locator('.event').first()).toBeVisible();
  if(width>850)await expect(page.locator('.panel .panelheading')).toHaveText('Weekly briefing',{timeout:5000});
}

try{
  await openCalendar('EN',1440,1000);
  const desktopCount=await page.locator('.event').count();
  assert.equal(desktopCount,29,'Original populated Owner week should show its reference sessions');
  const desktopPreference=await page.evaluate(()=>({locale:window.NextPreview.appearance().lang,motion:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'no-preference',active:window.NextPreview.snapshot().active}));
  await page.screenshot({path:resolve(evidence,'calendar-en-desktop-unselected.png')});
  const session=page.locator('.event').first();
  const sessionName=await session.locator('strong').innerText();
  await session.click();
  await expect(page.locator('.panel .panelheading')).toHaveText(sessionName);
  await expect(page.locator('.panel')).toContainText(sessionName);
  await page.screenshot({path:resolve(evidence,'calendar-en-desktop-selected.png')});
  await page.getByRole('button',{name:'Back in panel'}).click();
  await expect(page.locator('.panel')).toHaveCount(0);
  await expect(session).toHaveClass(/selected/);
  await page.getByRole('button',{name:'Week',exact:true}).click();
  await page.getByRole('button',{name:'Show briefing'}).click();
  await expect(page.locator('.panel .panelheading')).toHaveText('Weekly briefing');

  await openCalendar('RTL',390,844);
  const mobilePreference=await page.evaluate(()=>({locale:window.NextPreview.appearance().lang,motion:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'no-preference',active:window.NextPreview.snapshot().active}));
  assert.equal(mobilePreference.locale,'RTL');
  assert.equal(mobilePreference.active,'calendar');
  await page.screenshot({path:resolve(evidence,'calendar-ar-390-unselected.png')});
  const mobileSession=page.locator('.event').first();
  const mobileName=await mobileSession.locator('strong').innerText();
  await mobileSession.click();
  await expect(page.locator('.panel')).toBeVisible();
  await expect(page.locator('.panel .panelheading')).toHaveText(mobileName);
  await page.screenshot({path:resolve(evidence,'calendar-ar-390-selected.png')});
  await page.getByRole('button',{name:'Back in panel'}).click();
  await expect(page.locator('.panel')).toHaveCount(0);
  await expect(mobileSession).toHaveClass(/selected/);
  await page.getByRole('button',{name:'Week',exact:true}).click();
  await page.getByRole('button',{name:'Show briefing'}).click();
  await expect(page.locator('.panel .panelheading')).toHaveText('Weekly briefing');
  assert.deepEqual(errors,[]);
  const files=['calendar-en-desktop-unselected.png','calendar-en-desktop-selected.png','calendar-ar-390-unselected.png','calendar-ar-390-selected.png'];
  const hashes=Object.fromEntries(await Promise.all(files.map(async file=>[file,createHash('sha256').update(await readFile(resolve(evidence,file))).digest('hex')])));
  const receipt={recordedAtUtc:new Date().toISOString(),result:'passed',reference:'November 30 Apex Signature local application.html',sourcePath,sourceSha256:createHash('sha256').update(source).digest('hex'),browser:browser.version(),desktop:{viewport:{width:1440,height:1000},sessionCount:desktopCount,preference:desktopPreference,task:'Scheduling → open first published session → return to weekly briefing'},mobile:{viewport:{width:390,height:844},preference:mobilePreference,task:'RTL Scheduling → open session → return to weekly briefing'},screenshots:files,screenshotSha256:hashes,pageErrors:errors,limits:['Reference prototype data only; not current product data, permissions, route or persistence evidence.','The reference has no Arabic content variant; RTL capture verifies mirrored navigation and layout only.','Local file fixture, no external requests or real-world effects.']};
  await writeFile(resolve(evidence,'receipt.json'),`${JSON.stringify(receipt,null,2)}\n`);
  console.log(JSON.stringify({result:'passed',desktopCount,desktopPreference,mobilePreference,screenshots:files,pageErrors:errors.length}));
}finally{await page.close();await browser.close();}
