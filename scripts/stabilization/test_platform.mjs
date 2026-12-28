import assert from 'node:assert/strict';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium,expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';

const temp=await mkdtemp(join(tmpdir(),'academy-platform-check-'));
const captureDir = process.env.ACADEMY_FINANCE_CAPTURE_DIR;
if (captureDir) await mkdir(captureDir, {recursive:true});
let fixture,browser;
try {
  fixture=await ownerFixture(resolve(import.meta.dirname,'../..'),temp,{commerce:true});
  await fixture.db({action:'commerce_enable_prepaid'});
  browser=await chromium.launch();
  for (const locale of ['en','ar']) {
    const ar=locale==='ar';
    const page=await browser.newPage();
    await page.context().addCookies([{name:'family-day-actor',value:'user_platform',url:fixture.origin}]);
    page.on('pageerror',e=>console.error(e.message.slice(0,150)));
    page.on('response',r=>{if (r.status()>=400) console.error(new URL(r.url()).pathname,r.status())});
    const admission=fixture.origin+'/'+locale+'/platform';
    await page.goto(admission);
    await page.getByRole('button',{name:ar?'+ إنشاء أكاديمية اختبار':'+ Create synthetic academy'}).click();
    const form=page.locator('#po-admission-form');
    await form.locator('input[type=email]').fill('synthetic@example.invalid');
    await form.locator('input:not([type=email])').fill('Synthetic appointment');
    await page.getByRole('button',{name:ar?'مراجعة التعيين ←':'Review appointment →'}).click();
    await expect(page.getByRole('button',{name:ar?'تأكيد التعيين':'Confirm appointment'})).toBeVisible();
    await page.getByRole('button',{name:ar?'→ تعديل':'← Edit'}).click();
    await expect(form.locator('input[type=email]')).toHaveValue('synthetic@example.invalid');
    await page.getByRole('button',{name:ar?'إلغاء':'Cancel',exact:true}).click();
    for(const width of [1440,360]){
      await page.setViewportSize({width,height:900});
      for(const section of ['overview','academies','payment-review','finance','catalog','demos-audit']){
        const hash='#commercial-'+section;
        if(width===360 && ['finance','demos-audit'].includes(section)) await page.locator('.po-mobile-dock button').click();
        await page.locator('a[href$="'+hash+'"]:visible').filter({visible:true}).and(page.locator('.po-nav-item, .po-dock-btn')).click();
        await expect(page.locator(hash)).toBeVisible({timeout:10000});
        assert.equal(new URL(page.url()).hash,hash);
        if (captureDir && ['payment-review','finance','catalog'].includes(section)) {
          await page.screenshot({path:join(captureDir,`${section}-${locale}-${width}.png`)});
        }
      }
      await page.goBack();
      await expect(page.locator('#commercial-catalog')).toBeVisible();
      console.log('PASS',locale,width,'six platform views and Back');
    }
    await page.context().close();
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
