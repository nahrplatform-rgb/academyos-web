import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect} from '@playwright/test';
import sharp from 'sharp';

const endpoint = '/api/platform-commerce';

export async function verifyPrepaidWorkspace(fixture, platform, journeys) {
  assert.equal(await fixture.db({action:'commerce_enable_prepaid'}), true);
  const sample = await sharp({
    create:{width:520,height:230,channels:3,background:'#e1ece6'},
  }).composite([{input:Buffer.from('<svg width="520" height="230" xmlns="http://www.w3.org/2000/svg"><text x="32" y="65" font-size="28">Fictional transfer confirmation</text><text x="32" y="124" font-size="18">AcademyOS payment proof test only</text></svg>')}]).png().toBuffer();
  for (const {academy, locale, owner, outsider} of journeys) {
    const ar = locale === 'ar';
    const t = (en, translated) => ar ? translated : en;
    const button = (page, en, translated) => page.getByRole('button', {name:t(en, translated),exact:true});
    const field = (page, en, translated) => page.getByLabel(t(en, translated), {exact:true});
    const combo = (page, en, translated) => page.getByRole('combobox', {name:t(en, translated),exact:true});
    const billing = page => page.locator('section').filter({
      has:page.getByRole('heading',{name:t('Prepaid billing','الفوترة مسبقة الدفع'),exact:true}),
    }).first();
    const claimCard = (page, reference) => page.locator('article').filter({
      has:page.getByRole('heading',{name:`${t('Payment claim','طلب الدفع')} ${reference}`,exact:true}),
    });
    const wait = (page, action) => page.waitForResponse(r => new URL(r.url()).pathname === endpoint && r.request().postDataJSON()?.action === action);
    async function act(page, action, trigger, status=200) {
      const [response] = await Promise.all([wait(page, action), trigger()]);
      const result = await response.json();
      assert.equal(response.status(), status, JSON.stringify({action, error:result.error}));
      return result.data;
    }
    async function post(page, fields, status) {
      const response = await page.request.post(fixture.origin+endpoint, {
        data:{academy, ...fields}, headers:{origin:fixture.origin},
      });
      assert.equal(response.status(), status, fields.action);
      assert.match(response.headers()['cache-control'], /no-store/);
      return (await response.json()).data;
    }
    async function documentRequest(page, view, invoice, kind, status, targetAcademy = academy) {
      const response = await page.request.post(fixture.origin+endpoint, {
        data:{action:'prepaid_document',view,invoice,locale,kind,academy:targetAcademy},
        headers:{origin:fixture.origin},
      });
      assert.equal(response.status(),status,`prepaid_document ${view} ${kind}`);
      assert.match(response.headers()['cache-control'],/no-store/i);
      if (status !== 200) return;
      assert.match(response.headers()['cache-control'],/private/i);
      assert.match(response.headers()['content-type'],/^application\/pdf(?:;|$)/i);
      assert.match(response.headers()['content-disposition'],new RegExp(`attachment;.*prepaid-${kind}-${invoice}\\.pdf`, 'i'));
      const bytes = await response.body();
      assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
      if (process.env.UI_EVIDENCE_DIR && view === 'platform') {
        await mkdir(process.env.UI_EVIDENCE_DIR,{recursive:true});
        await writeFile(join(process.env.UI_EVIDENCE_DIR,`prepaid-${locale}-${kind}.pdf`),bytes);
      }
      return bytes;
    }
    async function download(page, kind, invoice) {
      const label = kind === 'invoice' ? t('Download invoice','تنزيل الفاتورة')
        : t('Download settlement receipt','تنزيل إيصال التسوية');
      const [file] = await Promise.all([page.waitForEvent('download'),
        page.getByRole('button',{name:label,exact:true}).click()]);
      assert.equal(file.suggestedFilename(),`prepaid-${kind}-${invoice}.pdf`);
      assert.equal((await readFile(await file.path())).subarray(0,5).toString(),'%PDF-');
    }
    async function archive(page, view, invoice) {
      await page.getByText(t('Browse all prepaid invoices','تصفح جميع فواتير الدفع المسبق'),{exact:true}).click();
      const row = page.getByRole('button',{name:t(`Open invoice ${invoice}`,`فتح الفاتورة ${invoice}`),exact:true});
      await row.press('Enter');
      await expect(page.getByRole('heading',{name:t('Prepaid invoice','فاتورة الدفع المسبق'),exact:true})).toBeFocused();
      await download(page,'invoice',invoice);
      await page.getByRole('button',{name:t('Back to current invoice','العودة إلى الفاتورة الحالية'),exact:true}).click();
      await expect(row).toBeFocused();
      if (view === 'platform') {
        await page.getByText(t('Prepaid billing audit','تدقيق الفوترة مسبقة الدفع'),{exact:true}).click();
      }
    }
    async function fillClaim(reference, amount, receipt = sample) {
      await combo(owner,'Payment method','طريقة الدفع').selectOption(ar ? 'wallet' : 'instapay');
      await field(owner,'Transferred amount','المبلغ المحوّل').fill(amount);
      await field(owner,'Transfer reference','مرجع التحويل').fill(reference);
      await field(owner,'Payment date','تاريخ الدفع').fill('2026-12-15');
      await field(owner,'Sender name as shown on the transfer','اسم المرسل كما يظهر في التحويل').fill('Synthetic sender');
      await field(owner,'Payment proof','إثبات الدفع').setInputFiles({name:'fictional.png',mimeType:'image/png',buffer:receipt});
    }
    async function lostReply(page, action, control) {
      let original, committed, sent = 0;
      const intercept = async route => {
        const body = route.request().postDataJSON();
        if (body.action !== action) return route.continue();
        original = body.operation;
        sent++;
        const reply = await route.fetch({maxRetries:0});
        assert.equal(reply.status(),200, JSON.stringify(await reply.json()));
        committed = (await reply.json()).data;
        await route.abort('failed');
      };
      await page.route(`**${endpoint}`, intercept);
      try {
        await control.click();
        await expect(page.getByRole('alert').filter({hasText:t('outcome is unknown','النتيجة غير معروفة')})).toBeVisible();
        assert.equal(await control.count() === 0 || await control.first().isDisabled(), true);
        await page.reload();
        const [response] = await Promise.all([wait(page,'operation'),
          button(page,'Check original operation','تحقق من العملية الأصلية').click()]);
        assert.equal(response.request().postDataJSON().operation, original);
        assert.deepEqual((await response.json()).data, committed);
        assert.equal(sent, 1);
        return committed;
      } finally { await page.unroute(`**${endpoint}`, intercept); }
    }

    await fixture.db({action:'commerce_clock',academy,day:'2026-12-15'});
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce`);
    const catalog = platform.getByRole('region',{name:t('Product catalog','كتالوج المنتجات')});
    await catalog.getByRole('button',{name:t('New plan draft','مسودة إضافة جديدة'),exact:true}).click();
    const draft = catalog.getByRole('form',{name:t('Catalog draft','مسودة الكتالوج')});
    const catalogName = `Fictional catalog ${locale}`;
    await draft.getByLabel(t('Catalog key','مفتاح الكتالوج')).fill(`fictional_${locale}`);
    await draft.getByLabel(t('Name','الاسم'),{exact:true}).fill(catalogName);
    await draft.getByLabel(t('Monthly price','السعر الشهري')).fill('1234.50');
    await draft.getByLabel(t('Effective date','تاريخ السريان')).fill('2026-12-15');
    if (!ar) {
      await draft.getByLabel('Program limit').fill('5');
      await draft.getByLabel('Storage limit (GB)').fill('9');
    }
    await act(platform,'catalog_save',()=>draft.getByRole('button',{name:t('Save draft','حفظ المسودة')}).click());
    const catalogRow = catalog.getByRole('listitem').filter({hasText:catalogName});
    await catalogRow.getByRole('button',{name:t('Publish version','نشر الإصدار')}).click();
    await lostReply(platform,'catalog_publish',catalogRow.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}));
    await expect(catalogRow).toContainText(t('Published','منشور'));
    await catalogRow.getByRole('button',{name:t('Retire version','إيقاف الإصدار')}).click();
    await act(platform,'catalog_retire',()=>catalogRow.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}).click());
    await expect(catalogRow).toContainText(t('Retired','متوقف'));

    await owner.setViewportSize(ar ? {width:390,height:844} : {width:1280,height:900});
    await owner.goto(`${fixture.origin}/${locale}/workspace/${academy}/platform-plan`);
    await expect(billing(owner)).toContainText(t('Automatic renewal is off.','التجديد التلقائي متوقف.'));
    await expect(owner.locator('.app-scene').first()).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    const term = combo(owner,'Prepaid term','مدة الدفع المسبق');
    const initial = await post(owner,{action:'prepaid_context',view:'owner'},200);
    assert.equal(initial.legacyClaimPending,false);
    assert.equal(initial.daysRemaining,0);
    await expect(term).toBeVisible();
    assert.deepEqual(await term.locator('option').evaluateAll(options=>options.map(option=>option.value)),['','1','3','6','12']);
    await act(owner,'prepaid_quote',()=>term.selectOption(ar ? '12' : '1'));
    await expect(billing(owner)).toContainText(t('Review prepaid quote','مراجعة عرض الدفع المسبق'));
    const months = ar ? '6' : '3';
    const quoted = await act(owner,'prepaid_quote',()=>term.selectOption(months));
    assert.equal(quoted.quote.months, Number(months));
    assert.equal(quoted.quote.planVersion, ar ? 2 : 1);
    assert.equal(quoted.quote.monthlyPrice, 100000);
    assert.equal(quoted.quote.discount, 0);
    assert.equal(quoted.quote.start, '2026-12-15');
    assert.equal(quoted.quote.end, ar ? '2027-06-14' : '2027-03-14');
    if (!ar) assert.ok(quoted.quote.lines.some(line=>line.kind === 'addon'));
    const issued = await act(owner,'prepaid_issue',()=>button(owner,'Confirm and issue invoice','تأكيد وإصدار الفاتورة').click());
    assert.equal(issued.amount, quoted.quote.amount);
    const invoice = issued.id;
    const issuedContext = await post(owner,{action:'prepaid_context',view:'owner'},200);
    assert.equal(issuedContext.current,invoice);
    await expect(billing(owner)).toContainText(t('Balance due','الرصيد المستحق'));
    await post(outsider,{action:'prepaid_context', view:'owner', invoice},403);
    await post(owner,{action:'prepaid_context',view:'platform'},403);
    await post(owner,{action:'prepaid_history',view:'owner',section:'audit'},403);
    await post(outsider,{action:'prepaid_history',view:'owner',section:'invoices'},403);
    await documentRequest(owner,'owner',invoice,'invoice',200);
    await documentRequest(owner,'owner',invoice,'receipt',409);
    await documentRequest(outsider,'owner',invoice,'invoice',403);
    await documentRequest(owner,'platform',invoice,'invoice',403);
    await post(owner,{action:'prepaid_claim',operation:randomUUID(),invoice,method:'instapay',amount:issued.amount,
      transferredOn:'2026-12-15',reference:'Synthetic invalid transfer',sender:'Synthetic sender',proofType:'image/png',
      proof:Buffer.from('Image contents are invalid').toString('base64')},422);

    await post(owner,{action:'prepaid_claim',operation:randomUUID(),invoice,method:'instapay',amount:issued.amount,
      transferredOn:'2026-12-15',reference:'Oversize synthetic transfer',sender:'Synthetic sender',proofType:'image/png',
      proof:Buffer.alloc(1024*1024+8192).toString('base64')},413);

    if (!ar) {
      await fillClaim('Synthetic short transfer',((issued.amount-100)/100).toFixed(2));
      assert.equal((await act(owner,'prepaid_claim',()=>
        button(owner,'Submit payment claim','تقديم طلب الدفع').click())).outcome,'underpayment');
      await platform.goto(`${fixture.origin}/${locale}/platform/commerce`);
      await combo(platform,'Academy','الأكاديمية').selectOption(academy);
      const short = claimCard(platform,'Synthetic short transfer');
      await expect(short.getByRole('button',{name:'Approve payment'})).toBeDisabled();
      await short.getByLabel('Review reason',{exact:true}).fill('Amount credited was below the invoice total');
      assert.equal((await act(platform,'prepaid_review',()=>
        short.getByRole('button',{name:'Reject payment'}).click())).decision,'rejected');
      await owner.reload();
      await expect(claimCard(owner,'Synthetic short transfer')).toContainText('Payment rejected');
      await expect(billing(owner)).toContainText(`Balance due ${(issued.amount/100).toFixed(2)}`);
    }
    const amount = ((issued.amount + (ar ? 1700 : 0))/100).toFixed(2);
    await fillClaim(`Synthetic prepaid ${locale}`,amount);
    const submit = button(owner,'Submit payment claim','تقديم طلب الدفع');
    const submitted = ar ? await act(owner,'prepaid_claim',()=>submit.click())
      : await lostReply(owner,'prepaid_claim',submit);
    await expect(billing(owner)).toContainText(t('Payment pending review','الدفع قيد المراجعة'));
    await expect(billing(owner)).toContainText(`${t('Balance due','الرصيد المستحق')} ${(issued.amount/100).toFixed(2)}`);
    await expect(submit).toHaveCount(0);
    const claim = submitted.id;
    await post(outsider,{action:'prepaid_proof',view:'owner',operation:randomUUID(),claim},403);
    await post(owner,{action:'prepaid_review',operation:randomUUID(),claim,version:1,credited:true,
      decision:'accepted',reason:'Fictional unauthorized acceptance'},403);

    await platform.setViewportSize(ar ? {width:390,height:844} : {width:1280,height:900});
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce`);
    await expect(platform.locator('.app-scene').first()).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    const overview = platform.getByRole('region',{name:t('Payment review','مراجعة الدفع')});
    const review = overview.locator(`a[href*="invoice=${invoice}"]`);
    await expect(review).toBeVisible();
    const balance = platform.getByRole('region',{name:t('Outstanding invoices','الفواتير غير المسددة')});
    await expect(balance.locator(`a[href*="invoice=${invoice}"]`)).toBeVisible();
    await review.press('Enter');
    await expect(platform).toHaveURL(new RegExp(`academy=${academy}&invoice=${invoice}`));
    await expect(platform.getByRole('heading',{name:t('Prepaid invoice','فاتورة الدفع المسبق'),exact:true})).toBeFocused();
    await expect(billing(platform)).toContainText(`Synthetic prepaid ${locale}`);
    await expect(button(platform,'Approve payment','اعتماد الدفع')).toBeDisabled();
    const proof = await act(platform,'prepaid_proof',()=>claimCard(platform,`Synthetic prepaid ${locale}`)
      .getByRole('button',{name:t('View private proof','عرض إثبات الدفع الخاص')}).click());
    assert.ok(Buffer.from(proof.image,'base64').subarray(0,3).equals(Buffer.from('ffd8ff','hex')));
    await expect(platform.getByRole('img',{name:t('Private payment proof','إثبات الدفع الخاص')})).toBeVisible();
    await button(platform,'Close proof','إغلاق الإثبات').click();
    await field(platform,'Review reason','سبب المراجعة').fill('Verified fictional account credit');
    await field(platform,'I confirmed the stated amount was credited to the account.',
      'أؤكد قيد المبلغ المذكور فعلياً في الحساب.').check();
    const approve = button(platform,'Approve payment','اعتماد الدفع');
    const settled = ar ? await lostReply(platform,'prepaid_review',approve) : await act(platform,'prepaid_review',()=>approve.click());
    assert.equal(settled.paidThrough,quoted.quote.end);
    assert.equal(settled.credit, ar ? 1700 : 0);
    await expect(billing(platform)).toContainText(t('Cash collected upfront','النقد المحصّل مقدماً'));
    await expect(billing(platform)).toContainText(`${t('Revenue recognized to date','الإيراد المعترف به حتى اليوم')} 0.00`);
    await expect(billing(platform)).toContainText(amount);

    await owner.reload();
    await expect(billing(owner)).toContainText(`${t('Balance due','الرصيد المستحق')} 0.00`);
    await expect(billing(owner)).toContainText(quoted.quote.end);
    await expect(billing(owner)).toContainText(t('Payment approved','تم اعتماد الدفع'));
    await expect(billing(owner)).toContainText(settled.settlement);
    const paidContext = await post(owner,{action:'prepaid_context',view:'owner',invoice},200);
    assert.equal(paidContext.invoices.find(item=>item.id===invoice).paid,issued.amount);
    assert.equal(paidContext.automaticRenewal,false);
    const ownerHistory = await post(owner,{action:'prepaid_history',view:'owner',section:'invoices'},200);
    const archived = ownerHistory.items.find(item=>item.id===invoice);
    assert.ok(archived, 'issued invoice must appear in the archive');
    assert.equal(archived.start,quoted.quote.start);
    assert.equal(archived.end,quoted.quote.end);
    assert.equal(archived.amount,issued.amount);
    await documentRequest(owner,'owner',invoice,'receipt',200);
    await archive(owner,'owner',invoice);
    await download(owner,'receipt',invoice);
    const platformHistory = await post(platform,{action:'prepaid_history',view:'platform',section:'invoices'},200);
    assert.deepEqual(platformHistory.items.find(item=>item.id===invoice),archived);
    const audit = await post(platform,{action:'prepaid_history',view:'platform',section:'audit'},200);
    assert.ok(audit.items.length > 0, 'billing audit must contain recorded activity');
    assert.equal(paidContext.invoices.find(item=>item.id===invoice).settlementId,settled.settlement);
    await documentRequest(platform,'platform',invoice,'invoice',200);
    await documentRequest(platform,'platform',invoice,'receipt',200);
    await archive(platform,'platform',invoice);
    await download(platform,'receipt',invoice);
    const settings = owner.getByRole('region',{name:t('Billing profile and renewal','ملف الفوترة والتجديد')});
    const billingName = settings.getByLabel(t('Billing name','اسم الفوترة'));
    const billingEmail = settings.getByLabel(t('Billing email','البريد الإلكتروني للفوترة'));
    await billingName.fill('Fictional billing profile');
    await billingEmail.fill('billing@example.invalid');
    await settings.getByRole('checkbox').uncheck();
    await lostReply(owner,'owner_settings_save',button(owner,'Save billing settings','حفظ إعدادات الفوترة'));
    await expect(billingName).toHaveValue('Fictional billing profile');
    await expect(settings.getByRole('checkbox')).not.toBeChecked();
    assert.equal((await post(owner,{action:'owner_settings_context'},200)).revision,1);
    await post(outsider,{action:'owner_settings_context'},403);
    await post(owner,{action:'platform_receivables'},403);
    const totals = await post(platform,{action:'platform_receivables'},200);
    assert.equal(totals.confirmedCash - totals.applied, ar ? 1700 : 0);
    assert.equal(totals.unappliedCredit, ar ? 1700 : 0);
    await platform.getByText(t('Commercial reconciliation','تسوية الحسابات التجارية'),{exact:true}).click();
    await expect(platform.getByText(t('Confirmed cash','النقد المؤكد'),{exact:true})).toBeVisible();
    const exception = platform.locator('details').filter({
      has:platform.getByText(t('Temporary program capacity','سعة البرامج المؤقتة'),{exact:true}),
    });
    await exception.locator('summary').click();
    const programContext = await post(owner,{action:'context',view:'owner'},200);
    const limit = programContext.subscription.programLimit + 2;
    await exception.getByLabel(t('New total program limit','الحد الإجمالي الجديد للبرامج')).fill(String(limit));
    await exception.getByLabel(t('Last day the limit applies','آخر يوم يسري فيه الحد')).fill('2026-12-15');
    await exception.getByLabel(t('Reason for the exception','سبب الاستثناء')).fill('Fictional seasonal capacity');
    await lostReply(platform,'platform_grant_program_exception',button(platform,'Grant temporary limit','منح حد مؤقت'));
    assert.equal((await post(owner,{action:'context',view:'owner'},200)).subscription.programLimit,limit);
    await fixture.db({action:'commerce_clock',academy,day:'2026-12-16'});
    assert.equal((await post(owner,{action:'context',view:'owner'},200)).subscription.programLimit,programContext.subscription.programLimit);
    const demo = await post(platform,{action:'create_demo',academy:undefined,name:'Fictional reactivation ' + locale,operation:randomUUID()},200);
    await platform.getByRole('link',{name:t('Back to commercial overview','العودة إلى النظرة التجارية العامة')}).click();
    await platform.getByRole('link',{name:t('Demos','العروض التجريبية'),exact:true}).click();
    const demoCard = platform.locator('article').filter({hasText:'Fictional reactivation ' + locale});
    const originalPreview = await post(platform,{action:'demo_preview',academy:demo.academyId},200);
    await act(platform,'hold_demo',()=>demoCard.getByRole('button',{name:t('Hold demo','إيقاف العرض')}).click());
    await post(platform,{action:'demo_preview',academy:demo.academyId},403);
    await lostReply(platform,'reactivate_demo',demoCard.getByRole('button',{name:t('Reactivate demo','إعادة تفعيل العرض')}));
    assert.deepEqual(await post(platform,{action:'demo_preview',academy:demo.academyId},200),originalPreview);
    await act(platform,'hold_demo',()=>demoCard.getByRole('button',{name:t('Hold demo','إيقاف العرض')}).click());
    await act(platform,'delete_demo',()=>demoCard.getByRole('button',{name:t('Delete demo','حذف العرض')}).click());
    await post(platform,{action:'demo_preview',academy:demo.academyId},403);
    if (ar) {
      await button(owner,'Cancel renewal','إلغاء التجديد').click();
      await lostReply(owner,'owner_cancel_renewal',button(owner,'Confirm cancellation','تأكيد الإلغاء'));
      await expect(settings).toContainText(quoted.quote.end);
      await expect(settings).toContainText(t('Renewal is cancelled.','تم إلغاء التجديد.'));
      await fixture.db({action:'commerce_clock',academy,day:'2027-06-15'});
      const after = await post(owner,{action:'prepaid_context',view:'owner'},200);
      assert.equal(after.needsCycleInvoice,false);
      assert.equal(after.paidThrough,quoted.quote.end);
    } else {
      await fixture.db({action:'commerce_clock',academy,day:'2027-03-15'});
      const auto = await act(owner,'prepaid_cycle',()=>owner.reload());
      assert.notEqual(auto.id,invoice);
      await expect(billing(owner)).toContainText('2027-03-15');
      const after = await post(owner,{action:'prepaid_context',view:'owner'},200);
      assert.equal(after.paidThrough,'2027-03-14');
      assert.equal(after.invoices.find(item=>item.id===auto.id).paid,0);
      assert.equal(after.invoices.find(item=>item.id===auto.id).start,'2027-03-15');
      await post(owner,{action:'prepaid_proof',view:'owner',operation:randomUUID(),claim},409);
      await platform.reload();
      await combo(platform,'Academy','الأكاديمية').selectOption(academy);
      await combo(platform,'Prepaid invoice history','سجل فواتير الدفع المسبق').selectOption(invoice);
      await expect(billing(platform)).toContainText('Proof retention has expired.');
      await act(platform,'prepaid_purge_proof',()=>claimCard(platform,`Synthetic prepaid ${locale}`)
        .getByRole('button',{name:'Delete expired proof'}).click());
      await expect(billing(platform)).toContainText('The expired proof was deleted.');
      assert.equal((await post(platform,{action:'prepaid_context',view:'platform',invoice},200)).invoices
        .find(item=>item.id===invoice).settlementId, settled.settlement);
    }
    console.log(`PASS ${locale} signed-in fixture prepaid selection, private proof, recovery, settlement, invoice archive and private PDF downloads`);
  }
}
