import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,expect} from '@playwright/test';

const root=resolve(import.meta.dirname,'../..');
const sourcePath='design/apex-reference/local-pack/nov30/apex-complete/application.html';
const evidence=resolve(root,'docs/07-handoff/evidence/apex-phase11-trainer-attendance-2026-12-23/original');
await mkdir(evidence,{recursive:true});
const source=await readFile(resolve(root,sourcePath));
const browser=await chromium.launch();
const errors=[];
const screenshots=[];
async function settle(page){
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await Promise.allSettled(document.getAnimations().filter(animation=>animation instanceof CSSTransition).map(animation=>animation.finished));
  });
}
async function open(locale,width,height){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https?:\/\//,route=>route.abort());
  await page.addInitScript(({locale})=>localStorage.setItem('academy-apex-signature-v1',JSON.stringify({lang:locale,theme:'light'})),{locale});
  await page.goto(pathToFileURL(resolve(root,sourcePath)).href);
  await page.evaluate(()=>window.NextPreview.changeRole('Trainer'));
  const nav=width>850?page.locator('.nav').filter({hasText:'Scheduling'}):page.locator('.mobilebar button').filter({hasText:'Scheduling'});
  await expect(nav).toBeVisible();
  await nav.click();
  await expect(page.locator('.calendar')).toBeVisible();
  await expect(page.locator('.event').first()).toBeVisible();
  await settle(page);
  return page;
}
async function enterRegister(page,locale,tag){
  const events=page.locator('.event');
  const total=await events.count();
  let chosen;
  for(let index=0;index<total;index++){
    const event=events.nth(index);
    await event.click();
    const panel=page.locator('.panel');
    await expect(panel).toBeVisible();
    const content=await panel.innerText();
    if(!content.includes('Cancelled')){chosen={event,content};await settle(page);break;}
    await page.getByRole('button',{name:'Back in panel'}).click();
  }
  assert.ok(chosen,'Reference must contain an active Trainer session');
  assert.match(chosen.content,/Attendance/);
  const sessionName=await chosen.event.locator('strong').innerText();
  await settle(page);
  await page.screenshot({path:resolve(evidence,`${tag}-session.png`)});
  screenshots.push(`${tag}-session.png`);
  await page.getByRole('button',{name:'Open register details'}).click();
  await expect(page.locator('.panel .panelheading')).toHaveText('Attendance register');
  await expect(page.locator('.panel')).toContainText(sessionName);
  await expect(page.locator('.panel')).toContainText('Synthetic register subset. No live writes or verified attendance evidence.');
  await settle(page);
  await page.screenshot({path:resolve(evidence,`${tag}-attendance-register.png`)});
  screenshots.push(`${tag}-attendance-register.png`);
  await page.getByRole('button',{name:'Back in panel'}).click();
  await expect(page.locator('.panel .panelheading')).toHaveText(sessionName);
  await page.getByRole('button',{name:'Back in panel'}).click();
  await expect(page.locator('.panel')).toHaveCount(0);
  await expect(chosen.event).toHaveClass(/selected/);
  return {sessionName,total};
}

try{
  const desktop=await open('EN',1440,1000);
  assert.equal(await desktop.evaluate(()=>window.NextPreview.snapshot().role),'Trainer');
  await settle(desktop);
  await desktop.screenshot({path:resolve(evidence,'en-desktop-trainer-home.png')});
  screenshots.push('en-desktop-trainer-home.png');
  const desktopResult=await enterRegister(desktop,'EN','en-desktop');
  await desktop.close();

  const phone=await open('RTL',390,844);
  assert.equal(await phone.evaluate(()=>window.NextPreview.appearance().lang),'RTL');
  await expect(phone.locator('.mobilebar')).toBeVisible();
  await settle(phone);
  await phone.screenshot({path:resolve(evidence,'rtl-phone-trainer-home.png')});
  screenshots.push('rtl-phone-trainer-home.png');
  const phoneResult=await enterRegister(phone,'RTL','rtl-phone');
  assert.deepEqual(errors,[]);
  const hashes=Object.fromEntries(await Promise.all(screenshots.map(async name=>[name,createHash('sha256').update(await readFile(resolve(evidence,name))).digest('hex')])));
  const receipt={recordedAtUtc:new Date().toISOString(),result:'passed',reference:'November 30 Apex Signature local application.html',sourcePath,sourceSha256:createHash('sha256').update(source).digest('hex'),browser:browser.version(),motion:'no-preference',desktop:{viewport:{width:1440,height:1000},role:'Trainer',sessions:desktopResult.total,selected:desktopResult.sessionName,task:'Scheduling → open active session → Attendance register → back to session and selected week'},mobile:{viewport:{width:390,height:844},layout:'RTL mirrored navigation and detail sheet',role:'Trainer',sessions:phoneResult.total,selected:phoneResult.sessionName,task:'Scheduling → open active session → Attendance register → back to session and selected week'},screenshots,screenshotSha256:hashes,pageErrors:errors,limits:['Reference prototype content only; no current-product data, route or permission claim.','The register is an illustrative subset and explicitly has no live writes or verified attendance evidence.','The prototype exposes role switching and synthetic-review labels for preview operation; those controls/commentary are not approved customer UI.','Local file fixture, external requests blocked; no real-world effects.']};
  await writeFile(resolve(evidence,'receipt.json'),`${JSON.stringify(receipt,null,2)}\n`);
  await phone.close();
  console.log(JSON.stringify({result:'passed',desktopResult,phoneResult,screenshots:screenshots.length,pageErrors:errors.length}));
}finally{await browser.close();}
