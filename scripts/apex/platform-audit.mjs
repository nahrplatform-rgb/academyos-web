// Isolated S06 review and S09 navigation smoke. No staging or provider calls.
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {chromium,firefox,webkit,expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';
import {acquireResource} from '../local/runtime.mjs';
import {root,reference,output,audit,inputs,pair,save,verify,differences} from './visual.mjs';

const [engine='chromium',mode='capture',previous]=process.argv.slice(2);
assert.ok(['chromium','webkit','firefox'].includes(engine));
assert.ok(['capture','check','compare'].includes(mode));
assert.equal(process.versions.node.split('.')[0],'24');
const cases=[['en',1440,900],['ar',390,844]];
const names=['original.png','pair.png',...cases.map(([locale])=>locale+'.png')];
const lease=await acquireResource(root,'browser-verification');
let browser,fixture,temp;
try {
  browser=await ({chromium,webkit,firefox})[engine].launch();
  const version=browser.version();
  const signature=await inputs(engine,version);
  let baseline;
  if(mode!=='capture'){
    assert.ok(previous && basename(previous)===previous && previous.startsWith(engine+'-'));
    baseline=join(output,previous);
    if(mode==='check'){
      await verify(baseline,engine,signature,names);
      console.log('Inputs and artifacts match. No visual or workflow acceptance implied.');
    } else {
      const old=JSON.parse(await readFile(join(baseline,'receipt.json'),'utf8'));
      await verify(baseline,engine,old.signature,names);
    }
  }
  if(mode!=='check'){
    temp=await mkdtemp(join(tmpdir(),'apex-s06-'));
    fixture=await ownerFixture(root,temp,{commerce:true});
    assert.match(fixture.origin,/^http:\/\/127\.0\.0\.1:\d+$/);
    assert.equal(await fixture.db({action:'commerce_enable_prepaid'}),true);
    await fixture.db({action:'commerce_seed_attention'});
    await fixture.db({action:'commerce_seed_covered'});
    const report={engine,version,created:new Date().toISOString(),scope:'S06 synthetic fixture, S09 entry only. Original left, app right. Visual judgment open.',cases:[]};
    const images={};
    for(const [locale,width,height] of cases){
      const options={viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block',colorScheme:'light'};
      if(locale==='en'){
        const original=await browser.newPage(options);
        const url=pathToFileURL(join(root,reference)).href;
        await original.route('**/*',r=>r.request().url()===url?r.continue():r.abort());
        await original.goto(url);
        await original.locator('#role').selectOption('platform');
        await expect(original.locator('body')).toContainText('Blue Wave Swim');
        await original.evaluate(()=>document.fonts.ready.then(()=>true));
        images['original.png']=await original.screenshot({animations:'disabled'});
        await original.close();
      }
      const context=await browser.newContext(options);
      await context.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
      await context.addCookies([{name:'family-day-actor',value:'user_platform',url:fixture.origin}]);
      const page=await context.newPage();
      await page.goto(fixture.origin+'/'+locale+'/platform/commerce');
      await expect(page.locator('.app-scene').first()).toHaveAttribute('dir',locale==='ar'?'rtl':'ltr');
      await expect(page.locator('#commercial-portfolio tbody tr')).toHaveCount(3);
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      const result=await audit(page);
      const name=locale+'.png';
      images[name]=await page.screenshot({animations:'disabled'});
      if(baseline) result.regression=await differences(await readFile(join(baseline,name)),images[name]);
      await page.locator('.portfolio-index a[href="#commercial-payment-review"]').click();
      await expect(page.locator('#commercial-payment-review')).toBeVisible();
      await page.locator('.portfolio-index a[href="#commercial-overview"]').click();
      await expect(page.locator('#commercial-overview')).toBeVisible();
      report.cases.push({locale,width,height,...result});
      await context.close();
    }
    images['pair.png']=await pair(images['original.png'],images['en.png']);
    assert.equal(await inputs(engine,version),signature,'Source changed while capturing');
    console.log(await save(engine,signature,report,images));
    for(const {locale,layout,accessibility,regression} of report.cases)
      console.log(locale,'overflow',layout.overflow,'axe',accessibility.violations,regression??'');
  }
}finally{
  try{await browser?.close();await fixture?.close();if(temp)await rm(temp,{recursive:true,force:true});}
  finally{await lease.release();}
}
