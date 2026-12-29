import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import sharp from 'sharp';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from '../working-day/owner_fixture.mjs';

const temp = await mkdtemp(join(tmpdir(), 'academy-p01-'));
const phone = process.argv.includes('--ar-phone') || process.argv.includes('--phone');
const ar = process.argv.includes('--ar-phone') || process.argv.includes('--ar');
const dark = process.argv.includes('--dark');
const locale = ar ? 'ar' : 'en';
const t = (en, arabic) => ar ? arabic : en;
const prepaid = process.argv.includes('--prepaid');
let fixture, browser;
try {
  fixture = await ownerFixture(resolve(import.meta.dirname, '../..'), temp, {commerce:true});
  await fixture.db({action:'commerce_enable_prepaid'});
  await fixture.db({action:'commerce_clock', academy:fixture.data.commerceAcademies[0], day:'2026-12-31'});
  const {academy, invoice, claim} = await fixture.db({action:'commerce_seed_attention', noClaim:prepaid, academy:fixture.data.commerceAcademies[0]});
  await fixture.db({action:'commerce_clock', academy, day:'2027-01-08'});
  browser = await chromium.launch();
  async function actor(subject) {
    const context = await browser.newContext(phone ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',colorScheme:dark?'dark':'light'} : {viewport:{width:1440,height:900},reducedMotion:'reduce'});
    await context.addCookies([{name:'family-day-actor',value:subject,url:fixture.origin}]);
    return context.newPage();
  }
  const platform = await actor('user_platform');
  platform.setDefaultTimeout(8000);
  const owner = await actor('user_owner');
  const outsider = await actor('user_other_owner');
  async function checkPhone(page) {
    await expect(page.getByRole('main')).toHaveCSS('direction',ar?'rtl':'ltr');
    if (!ar) {
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      return;
    }
    const toggle = page.getByRole('button',{name:'تبديل المظهر'}).filter({visible:true});
    await expect(toggle).toHaveCount(1);
    const body = page.locator('body');
    if (await body.evaluate(el=>el.classList.contains('dark')) !== dark) await toggle.click();
    await expect.poll(()=>body.evaluate(el=>el.classList.contains('dark'))).toBe(dark);
    assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
  }
  const endpoint = fixture.origin + '/api/platform-commerce';
  async function post(page, data, status=200) {
    const response = await page.request.post(endpoint,{headers:{origin:fixture.origin},data:{academy,...data}});
    const body = await response.json();
    assert.equal(response.status(),status,JSON.stringify({action:data.action,error:body.error}));
    return body.data;
  }
  const read = () => post(platform,{action:'context',view:'platform'});
  const restricted = await fixture.db({action:'commerce_restriction_checks',academy});
  assert.equal(restricted.registrationBlocked,true);
  assert.equal(restricted.playersAfter,restricted.playersBefore);
  await post(outsider,{action:'context',view:'owner'},403);
  await platform.goto(fixture.origin+'/'+locale+'/platform/commerce#commercial-academies');
  const row = platform.locator('tr[data-academy-id="'+academy+'"]');
  await row.getByRole('button',{name:t('Billing','الفوترة'),exact:true}).click();
  await expect(platform).toHaveURL(new RegExp('academy='+academy+'.*view=billing$'));
  await expect(platform.locator('main .po-status-pill').first()).toHaveText(t('Restricted','مقيّد'));
  assert.equal((await read()).invoice.balance,100000);

  if (prepaid) {
    await checkPhone(platform);
    async function act(page, action, control) {
      const [response] = await Promise.all([
        page.waitForResponse(r=>r.url()===endpoint && r.request().postDataJSON()?.action===action),
        control.click(),
      ]);
      const body = await response.json();
      assert.equal(response.status(),200,JSON.stringify({action,error:body.error}));
      return {data:body.data, request:response.request().postDataJSON()};
    }
    const readPrepaid = page => post(page,{action:'prepaid_context',view:'owner'});
    assert.deepEqual((await read()).claims,[]);
    await owner.goto(fixture.origin+'/'+locale+'/workspace/'+academy+'/platform-plan');
    await checkPhone(owner);
    await owner.getByRole('combobox',{name:t('Prepaid term','مدة الدفع المسبق')}).selectOption('1');
    const issued = await act(owner,'prepaid_issue',owner.getByRole('button',{name:t('Confirm and issue invoice','تأكيد وإصدار الفاتورة')}));
    const current = (await readPrepaid(owner)).invoices.find(item=>item.id===issued.data.id);
    assert.ok(current && current.paid===0 && current.amount>0);
    assert.equal((await fixture.db({action:'commerce_restriction_checks',academy})).registrationBlocked,true);
    const proofAction = owner.locator('span').filter({hasText:/PNG.*JPEG/}).locator('..').getByRole('button',{name:t('Submit payment proof','إرسال إثبات دفع'),exact:true});
    await expect(proofAction).toHaveCount(1);
    await proofAction.click();
    await owner.getByLabel(t('Transferred amount','المبلغ المحوّل')).fill((current.amount/100).toFixed(2));
    await owner.getByRole('combobox',{name:t('Payment method','طريقة الدفع')}).selectOption('instapay');
    await owner.getByLabel(t('Transfer reference','مرجع التحويل')).fill('Synthetic P01 prepaid recovery');
    await owner.getByLabel(t('Payment date','تاريخ الدفع')).fill('2027-01-08');
    await owner.getByLabel(t('Sender name as shown on the transfer','اسم المرسل كما يظهر في التحويل')).fill('Synthetic sender');
    const format = ar ? 'jpeg' : 'png';
    const proof = await sharp({create:{width:320,height:220,channels:3,background:'#e1ece6'}}).toFormat(format).toBuffer();
    await owner.getByLabel(t('Payment proof (PNG or JPEG)','إثبات الدفع (PNG أو JPEG)'),{exact:true}).setInputFiles({name:'synthetic.'+format,mimeType:'image/'+format,buffer:proof});
    const submitted = await act(owner,'prepaid_claim',owner.getByRole('button',{name:t('Submit payment claim','تقديم طلب الدفع')}));
    await post(outsider,{action:'prepaid_context',view:'owner'},403);
    assert.equal((await readPrepaid(owner)).invoices.find(item=>item.id===current.id).paid,0);
    assert.equal((await fixture.db({action:'commerce_restriction_checks',academy})).registrationBlocked,true);
    await platform.reload();
    const invoicesTab = platform.getByRole('tab',{name:t('Billing & invoices (1 proof)','الفواتير (1 إثبات)')});
    await invoicesTab.focus();
    await expect(invoicesTab).toBeFocused();
    await invoicesTab.press('Enter');
    await expect(invoicesTab).toHaveAttribute('aria-selected','true');
    const card = platform.locator('.po-list-row').filter({hasText:'Synthetic P01 prepaid recovery'});
    await act(platform,'prepaid_proof',card.getByRole('button',{name:t('Inspect & decide','معاينة واتخاذ قرار')}));
    await expect(platform.getByRole('img',{name:t('Payment proof','إثبات الدفع')})).toBeVisible();
    await expect(platform.getByRole('button',{name:t('Accept & settle','قبول وتسوية')})).toBeDisabled();
    await expect(platform.getByRole('button',{name:t('Reject claim','رفض الطلب')})).toBeDisabled();
    await platform.getByRole('dialog').getByLabel(t('Review reason (required)','سبب المراجعة (مطلوب)')).fill('Verified synthetic transfer');
    const settled = await act(platform,'prepaid_review',platform.getByRole('button',{name:t('Accept & settle','قبول وتسوية')}));
    assert.ok(settled.data.settlement);
    await post(owner,{...settled.request,operation:randomUUID()},403);
    assert.deepEqual(await post(platform,settled.request),settled.data);
    await platform.reload();
    await owner.reload();
    await expect(owner.getByText(t('Active','نشط'),{exact:true})).toBeVisible();
    const paid = (await readPrepaid(owner)).invoices.find(item=>item.id===current.id);
    assert.equal(paid.paid,current.amount);
    assert.equal(paid.amount-paid.paid,0);
    assert.equal((await fixture.db({action:'commerce_audit',academy})).settlements,1);
    const restored = await fixture.db({action:'commerce_registration_probe',academy});
    assert.equal(restored.allowed,true,restored.error);
    assert.equal(restored.total,restored.before+1);
    await expect(platform.locator('main .po-status-pill').first()).toHaveText(t('Active','نشط'));
    await platform.getByRole('button',{name:ar?/العودة إلى الأكاديميات/:/Back to academies/}).click();
    await expect(row).toContainText(t('Active','نشط'));
    console.log('PASS P01 prepaid recovery with no historical claim, denied roles, exact retry, persisted balance and restored registration');
  } else {
  async function review(id, decision) {
    await platform.getByRole('tab',{name:t('Billing & invoices','الفواتير والمسبق')}).click();
    await platform.getByLabel('Claim to review').selectOption(id);
    await platform.getByRole('combobox',{name:/^Decision/}).selectOption(decision);
    await platform.getByLabel('Review reason').fill('Synthetic '+decision+' review');
    const confirm = platform.getByRole('button',{name:'Confirm review'});
    await expect(confirm).toBeDisabled();
    await platform.getByLabel('I reviewed this claim').check();
    const [response] = await Promise.all([
      platform.waitForResponse(r=>r.url()===endpoint && r.request().postDataJSON()?.action==='review'),
      confirm.click(),
    ]);
    assert.equal(response.status(),200,await response.text());
    return response.request().postDataJSON();
  }

  const unauthorized = {action:'review',operation:randomUUID(),claim,version:1,decision:'accepted',reason:'Synthetic denial'};
  await post(owner,unauthorized,403);
  await review(claim,'rejected');
  assert.equal((await read()).invoice.balance,100000);
  assert.equal((await fixture.db({action:'commerce_restriction_checks',academy})).registrationBlocked,true);
  await post(owner,{action:'claim',operation:randomUUID(),invoice,amount:100000,reference:'Synthetic recovery transfer'},409);
  // Replay review of a claim already received before the prepaid transition.
  const pending = await fixture.db({action:'commerce_seed_historical_claim',academy,invoice});
  await platform.reload();
  const replay = await review(pending,'accepted');
  await post(platform,replay);
  await platform.reload();
  const paid = await read();
  assert.equal(paid.invoice.id,invoice);
  assert.equal(paid.invoice.balance,0);
  assert.deepEqual(await fixture.db({action:'commerce_audit',academy}),{settlements:1,approvals:2});
  const restored = await fixture.db({action:'commerce_registration_probe',academy});
  assert.equal(restored.allowed,true,restored.error);
  assert.equal(restored.total,restored.before+1);
  await expect(platform.locator('main .po-status-pill').first()).toHaveText(t('Active','نشط'));
  await platform.getByRole('button',{name:ar?/العودة إلى الأكاديميات/:/Back to academies/}).click();
  await expect(row).toContainText(t('Active','نشط'));
  await post(outsider,{action:'context',view:'owner'},403);
  console.log('PASS P01 restricted registration, rejected and unauthorized review, exact retry, one persisted settlement, zero balance and restored registration');
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
