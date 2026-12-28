// EX-21: real product components and API, signed disposable PostgreSQL RPCs.
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(),'academy-desk-'));
let browser,fixture;
try {
  fixture = await ownerFixture(root, temp, {reviews:true, familyDay:true, billing:true});
  browser = await chromium.launch();
  for (const [index, locale] of ['en', 'ar'].entries()) {
    const {academy, child, link, siblingLink} = fixture.data.familyDays[index];
    const base = `${fixture.origin}/${locale}/workspace/${academy}`;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    async function actor(role) {
      const context = await browser.newContext({viewport:{width:1440,height:1000}, acceptDownloads:true});
      await context.addCookies([{name:'family-day-actor',value:'user_'+role,url:fixture.origin}]);
      return context.newPage();
    }
    const owner = await actor('owner'), payer = await actor('guardian'), outsider = await actor('other_owner');
    const errors = [];
    for (const page of [owner,payer,outsider]) page.on('pageerror', error => errors.push(error.message));
    async function api(page, payload, expected=200) {
      const response = await page.request.post(`${fixture.origin}/api/billing`, {headers:{origin:fixture.origin},data:{academy,...payload}});
      const json = await response.json();
      assert.equal(response.status(), expected, JSON.stringify({action:payload.action,json}));
      return json.data;
    }

    await api(payer,{action:'statement',link},403);
    await api(payer,{action:'statement',link:siblingLink},403);
    await api(outsider,{action:'players'},403);
    const players=await api(owner,{action:'players'});
    const name=players.items.find(p=>p.id===child).name;
    owner.setDefaultTimeout(6500);
    owner.on('response',r=>{if(r.status()>=400 && r.url().includes('/api/')) console.log(r.status(),new URL(r.url()).pathname)});
    await owner.goto(base+'/billing');
    const row=owner.getByRole('row').filter({has:owner.getByText(name,{exact:true})});
    await expect(row).toHaveCount(1);
    const toggle=row.getByRole('checkbox');
    async function write(action,element) {
      const result=owner.waitForResponse(r=>r.url().includes(action === 'set_self_pay' ? '/api/billing-desk' : '/api/billing') && r.request().postDataJSON()?.action===action);
      await element.click();
      const response=await result;
      assert.equal(response.status(),200,action+' '+await response.text());
      return (await response.json()).data;
    }
    await expect(toggle).not.toBeChecked();
    await write('set_self_pay',toggle);
    await expect(toggle).toBeChecked();
    await owner.reload();
    await expect(toggle).toBeChecked();
    await write('set_self_pay',toggle);
    await expect(toggle).not.toBeChecked();
    await row.getByText(name,{exact:true}).click();
    const button=(en,ar)=>owner.getByRole('button',{name:t(en,ar),exact:true});
    await write('grant',button('Grant payer','تفعيل كدافع'));
    await expect(button('Pause payer','إيقاف')).toBeVisible();
    const field=(en,ar)=>owner.getByLabel(t(en,ar),{exact:true});
    await button('Set fee','تعيين رسم').click();
    await field('Monthly fee amount','قيمة الرسم الشهري').fill('1000');
    await field('Effective start date','تاريخ البدء').fill('2026-05-01');
    await write('assign',button('Save fee assignment','حفظ الرسم'));
    await button('Issue bill','إصدار فاتورة').click();
    await field('Billing month','شهر الفاتورة').fill('2026-05');
    const preview=await write('preview',button('Preview bill','معاينة الفاتورة'));
    assert.equal(preview.amount,100000);
    await write('issue',button('Confirm & issue bill','تأكيد وإصدار الفاتورة'));
    const totals=async()=> (await api(payer,{action:'statement',link})).totals;
    assert.equal((await totals()).due,100000);
    await button('Record receipt','تسجيل إيصال').first().click();
    await field('Amount received','المبلغ المستلم').fill('1000');
    await field('Received date','تاريخ الاستلام').fill('2026-05-30');
    await owner.getByPlaceholder('0.00',{exact:true}).fill('1000');
    const submit=button('Record receipt','تسجيل الإيصال').last();
    await expect(submit).toBeDisabled();
    const verified=field('I verified receipt of these funds','تحققت من استلام هذه الأموال');
    await verified.check();
    await field('Amount received','المبلغ المستلم').fill('999');
    await expect(submit).toBeDisabled();
    await field('Amount received','المبلغ المستلم').fill('1000');
    await verified.check();
    await write('receipt',button('Record receipt','تسجيل الإيصال').last());
    assert.deepEqual(await totals(),{due:0,unapplied:0,net:100000});
    await expect(row).toContainText(t('Paid','مدفوع'));
    await owner.reload();
    await expect(row).toContainText(t('Paid','مدفوع'));
    async function desk(page, payload) {
      const response = await page.request.post(`${fixture.origin}/api/billing-desk`, {
        headers:{origin:fixture.origin}, data:{academy,...payload},
      });
      assert.equal(response.status(), 200, await response.text());
      return (await response.json()).data;
    }

    async function recoverProof(page, action, click, persistedAfterDrop) {
      const url = '**/api/billing-desk';
      const attempts = [];
      let handlerError;
      async function intercept(route) {
        const payload = route.request().postDataJSON();
        if (payload?.action !== action) return route.continue();
        try {
          const response = await route.fetch();
          assert.equal(response.status(), 200, await response.text());
          const {data} = await response.json();
          assert.ok(data?.id);
          attempts.push({payload,data});
          if (attempts.length === 1) return route.abort();
          return route.fulfill({response});
        } catch (error) {
          handlerError = error;
          return route.abort();
        }
      }
      await page.route(url, intercept);
      try {
        await click.click();
        await expect.poll(() => attempts.length || (handlerError && String(handlerError))).toBe(1);
        await persistedAfterDrop(attempts[0].data);
        // The first request committed, but its response is still unknown to the component.
        await click.click();
        await expect.poll(() => handlerError ? String(handlerError) : attempts.length).toBe(2);
        assert.match(attempts[0].payload.op, /^[0-9a-f-]{36}$/i);
        assert.deepEqual(attempts[1], attempts[0]);
        return attempts[0].data;
      } finally {
        await page.unroute(url, intercept);
      }
    }

    const reference = `R1-working-day-proof-${locale}`;
    const proofs = async () => (await desk(payer, {action:'guardian_proofs'})).proofs
      .filter(proof => proof.reference === reference);
    await payer.goto(base+'/guardian/billing');
    const selector = payer.locator('select').filter({has:payer.locator(`option[value="${link}"]`)});
    await selector.selectOption(link);
    const sendProof = payer.getByRole('button',{name:t('Submit proof','إرسال الإثبات'),exact:true});
    await payer.getByPlaceholder('600.00',{exact:true}).fill('350');
    await payer.getByPlaceholder('IPN-123456',{exact:true}).fill(reference);
    const submitted = await recoverProof(payer, 'submit_proof', sendProof, async result => {
      assert.equal(result.status, 'pending');
      assert.deepEqual((await proofs()).map(proof => [proof.id,proof.status]), [[result.id,'pending']]);
      assert.deepEqual(await totals(), {due:0,unapplied:0,net:100000});
    });
    await expect(payer.getByText(reference,{exact:true})).toHaveCount(1);
    assert.deepEqual((await proofs()).map(proof => proof.id), [submitted.id]);

    await owner.reload();
    await owner.getByRole('button',{name:t('Payment Proofs (1)','إثباتات الدفع (1)'),exact:true}).click();
    await expect(owner.getByText(reference,{exact:true})).toHaveCount(1);
    const approve = button('Approve & Post','اعتماد وترحيل');
    const approved = await recoverProof(owner, 'review_proof', approve, async result => {
      assert.equal(result.id, submitted.id);
      assert.equal(result.status, 'approved');
      assert.ok(result.posted_entry_id);
      assert.deepEqual((await proofs()).map(proof => [proof.id,proof.status]), [[result.id,'approved']]);
      assert.deepEqual(await totals(), {due:0,unapplied:35000,net:135000});
    });
    await expect(approve).toHaveCount(0);
    const statement = await api(payer,{action:'statement',link});
    assert.deepEqual(statement.totals, {due:0,unapplied:35000,net:135000});
    assert.deepEqual(statement.items.filter(item => item.kind === 'receipt' && item.amount === 35000)
      .map(item => item.id), [approved.posted_entry_id]);
    console.log('PASS',locale,'Guardian proof and Owner approval recovered from lost committed responses');
    assert.deepEqual(errors,[]);
    console.log('PASS',locale,'self-pay, grant, fee, bill, receipt and Guardian statement');
  }
} finally {
  await browser?.close();
  await fixture?.close();
  await rm(temp,{recursive:true,force:true});
}
