import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect} from '@playwright/test';
import sharp from 'sharp';

const endpoint = '/api/platform-commerce';

export async function verifyPrepaidWorkspace(fixture, platform, journeys) {
  assert.equal(await fixture.db({action:"commerce_enable_prepaid"}), true);
  const sample = await sharp({
    create:{width:520,height:230,channels:3,background:'#e1ece6'},
  }).composite([{input:Buffer.from('<svg width="520" height="230" xmlns="http://www.w3.org/2000/svg"><text x="32" y="65" font-size="28">Fictional transfer confirmation</text><text x="32" y="124" font-size="18">AcademyOS payment proof test only</text></svg>')}]).png().toBuffer();
  for (const {academy, locale, owner, outsider, dueCycleOnly = false, expectedPlanVersion} of journeys) {
    const ar = locale === 'ar';
    const t = (en, translated) => ar ? translated : en;
    const prepaidReference = `Synthetic prepaid ${locale}${dueCycleOnly ? ' due-cycle' : ''}`;
    const button = (page, en, translated) => page.getByRole('button', {name:t(en, translated),exact:true});
    const field = (page, en, translated) => page.getByLabel(t(en, translated), {exact:true});
    const combo = (page, en, translated) => page.getByRole('combobox', {name:t(en, translated),exact:true});
    const billing = page => page.locator('section').filter({
      has:page.getByRole('heading',{name:t('Prepaid billing','الفوترة مسبقة الدفع'),exact:true}),
    }).first();
    const invoiceValue = (page, label, amount) => expect(billing(page)
      .locator('dt').filter({hasText:label}).locator('..').locator('dd')).toHaveText(amount);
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
    async function platformNavigation(page) {
      const desktop = page.locator('.workspace-nav-body .workspace-navigation');
      if (await desktop.isVisible().catch(() => false)) return desktop;
      const drawer = page.locator('.workspace-drawer .workspace-navigation');
      if (!(await drawer.isVisible().catch(() => false))) {
        await page.getByRole('button',{name:t('Menu','القائمة')}).click();
      }
      return drawer;
    }
    async function openPlatformDestination(page, hash) {
      const nav = await platformNavigation(page);
      const link = nav.locator(`a[href$="${hash}"]`);
      await link.click();
      return link;
    }
    async function checkLayout(page, name) {
      const original = page.viewportSize();
      const scene = page.locator('main.commercial-canvas');
      await expect(scene).toHaveCSS('direction', ar ? 'rtl' : 'ltr');
      const initialDark = await page.locator('body').evaluate(node => node.classList.contains('dark'));
      for (const dark of [initialDark, !initialDark]) {
        await page.setViewportSize({ width: 1440, height: 900 });
        const toggle = page.locator('.theme-toggle:visible').first();
        if (dark !== initialDark) await toggle.click();
        for (const width of [1440, 1280, 390, 360]) {
          await page.setViewportSize({ width, height: width < 400 ? 844 : width === 1440 ? 960 : 900 });
          await expect.poll(() => page.locator('body').evaluate(node => node.classList.contains('dark'))).toBe(dark);
          const main = page.locator('main.commercial-canvas');
          assert.equal(await main.evaluate(node=>getComputedStyle(node).getPropertyValue('--accent').trim().toLowerCase()),
            dark ? '#8aa4ff' : '#2656e8');
          await main.evaluate(async node => {
            await document.fonts.ready;
            window.scrollTo(0,0);
            for (let parent=node; parent; parent=parent.parentElement) parent.scrollTop=0;
          });
          await expect.poll(() => main.evaluate(node => node.getAnimations({subtree:true})
            .filter(a=>a instanceof CSSTransition && a.playState === 'running').length)).toBe(0);
          await expect(main.locator('h1')).toBeVisible();
          await expect(page.locator('nextjs-portal [data-nextjs-dialog-overlay]')).toHaveCount(0);
          if (process.env.APEX_CAPTURE_DIR) {
            await page.screenshot({path:join(process.env.APEX_CAPTURE_DIR, `${name}-${locale}-${width}-${dark?'dark':'light'}.png`)});
          }
          const overflow = await main.evaluate(node => [document.documentElement,node,...node.querySelectorAll('.contract-layout,.portfolio-layout,.profile-grid')]
            .filter(el=>el.scrollWidth > el.clientWidth+1).map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth]));
          assert.deepEqual(overflow, [], `${name} ${locale} ${width}: ${JSON.stringify(overflow)}`);
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.locator('.theme-toggle:visible').first().click();
      await page.setViewportSize(original);
    }
    async function archive(page, view, invoice) {
      await page.getByText(t('Browse all prepaid invoices','تصفح جميع فواتير الدفع المسبق'),{exact:true}).click();
      const row = page.getByRole('button',{name:t(`Open invoice ${invoice}`,`فتح الفاتورة ${invoice}`),exact:true});
      await row.press('Enter');
      await expect(page.getByRole('heading',{name:t('Prepaid invoice','فاتورة الدفع المسبق'),exact:true})).toBeFocused();
      const selected = page.locator('.apex-settlement-card').filter({has:page.getByRole('heading',{name:t('Prepaid invoice','فاتورة الدفع المسبق'),exact:true})}).last();
      await expect(selected).toContainText(invoice);
      await expect(selected).toContainText(quoted.quote.start);
      await expect(selected).toContainText(quoted.quote.end);
      await expect(selected).toContainText((issued.amount/100).toFixed(2));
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
    const acceptedTermsBeforeCatalog = await post(owner,{action:'context',view:'owner'},200);
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce`);
    await openPlatformDestination(platform, '#commercial-catalog');
    const catalog = platform.getByRole('region',{name:t('Product catalog','كتالوج المنتجات')});
    if (process.env.APEX_CAPTURE_DIR && !ar) {
      const original = platform.viewportSize();
      await platform.setViewportSize({width:1440,height:960});
      await expect(catalog).toBeVisible();
      await platform.evaluate(()=>document.fonts.ready.then(()=>true));
      await platform.screenshot({path:join(process.env.APEX_CAPTURE_DIR,'overview-en.png')});
      await platform.setViewportSize(original);
    }
    const catalogKinds = catalog.getByRole('group',{name:t('Catalog type','نوع الكتالوج'),exact:true});
    const planTab = catalogKinds.getByRole('button',{name:t('Plans','الخطط'),exact:true});
    const addonTab = catalogKinds.getByRole('button',{name:t('Add-ons','الإضافات'),exact:true});
    const catalogSnapshotResponse = await platform.request.post(`${fixture.origin}${endpoint}`, {
      data:{action:'platform_catalog'}, headers:{origin:fixture.origin},
    });
    assert.equal(catalogSnapshotResponse.status(),200);
    const catalogSnapshot = (await catalogSnapshotResponse.json()).data;
    const expectedAddonCount = catalogSnapshot.items.filter(item=>item.kind==='addon').length;
    const expectedPlanCount = catalogSnapshot.items.filter(item=>item.kind==='plan').length;
    assert.ok(expectedAddonCount>0,'synthetic catalog includes add-on versions');
    const initialKind = expectedPlanCount > 0 ? 'plan' : 'addon';
    const initialTab = initialKind === 'plan' ? planTab : addonTab;
    const otherTab = initialKind === 'plan' ? addonTab : planTab;
    await expect(initialTab).toHaveAttribute('aria-pressed','true');
    await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(initialKind === 'plan' ? expectedPlanCount : 0);
    await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(initialKind === 'addon' ? expectedAddonCount : 0);
    await otherTab.focus();
    await otherTab.press('Enter');
    await expect(otherTab).toHaveAttribute('aria-pressed','true');
    await expect(platform).toHaveURL(/catalogKind=addon/);
    await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(initialKind === 'plan' ? 0 : expectedPlanCount);
    await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(initialKind === 'addon' ? 0 : expectedAddonCount);
    if (initialKind === 'addon') await expect(catalog.getByRole('button',{name:t('New plan draft','مسودة خطة جديدة'),exact:true})).toBeVisible();
    else await expect(catalog.getByRole('button',{name:t('New add-on draft','مسودة إضافة جديدة'),exact:true})).toBeVisible();
    await planTab.focus();
    await planTab.press('Enter');
    await expect(planTab).toHaveAttribute('aria-pressed','true');
    await expect(platform).toHaveURL(/catalogKind=plan/);
    await expect(catalog.locator('tr[data-catalog-kind="plan"]')).toHaveCount(expectedPlanCount);
    await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(0);
    await expect(catalog.locator('.catalog-lifecycle-summary')).toContainText(t('Lifecycle in loaded results','دورة الحياة ضمن النتائج المحمّلة'));
    await expect(catalog.locator('thead')).toContainText(t('Monthly price','السعر الشهري'));
    await expect(catalog.locator('thead')).toContainText(t('Terms','الشروط'));
    const publishedPlanRow = catalog.locator(
      'tr[data-catalog-kind="plan"]:has(.catalog-status[data-status="published"])',
    ).first();
    await expect(publishedPlanRow).toBeVisible();
    const previousPrice = await publishedPlanRow.locator('td').nth(1).innerText();
    await publishedPlanRow.getByRole('button',{name:t('Draft a new version','إعداد إصدار جديد'),exact:true}).click();
    const versionDraft = catalog.getByRole('form',{name:t('Catalog draft','مسودة الكتالوج')});
    const comparedName = `Fictional version comparison ${locale}${dueCycleOnly ? ' due-cycle' : ''}`;
    await versionDraft.getByLabel(t('Name','الاسم'),{exact:true}).fill(comparedName);
    const versionPriceInput = versionDraft.getByLabel(t('Monthly price','السعر الشهري'));
    await versionPriceInput.click();
    await versionPriceInput.fill('1234.50');
    await versionDraft.getByLabel(t('Effective date','تاريخ السريان')).fill('2026-12-15');
    const formValidity = await versionDraft.evaluate(form => ({
      valid:form.checkValidity(),
      invalid:Array.from(form.elements).filter(element => 'validity' in element && !element.validity.valid)
        .map(element => ({name:element.name, value:element.value, message:element.validationMessage})),
    }));
    assert.equal(formValidity.valid,true,JSON.stringify(formValidity));
    await act(platform,'catalog_save',()=>versionDraft.getByRole('button',{name:t('Save draft','حفظ المسودة')}).click());
    const comparedRow = catalog.locator('tr[data-catalog-kind="plan"]').filter({hasText:comparedName});
    await expect(comparedRow).toContainText(t('Draft','مسودة'));
    await comparedRow.getByRole('button',{name:t('Publish version','نشر الإصدار'),exact:true}).click();
    const comparisonDialog = catalog.locator('.catalog-confirmation-dialog');
    const comparison = comparisonDialog.locator('.catalog-version-comparison');
    await expect(comparison).toContainText(t('Previous version','الإصدار السابق'));
    await expect(comparison).toContainText(t('Proposed version','الإصدار المقترح'));
    await expect(comparison).toContainText(previousPrice.trim().split(/\s+/)[0]);
    await expect(comparison).toContainText('1234.50');
    await expect(comparison).toContainText(t('Terms','الشروط'));
    if (process.env.APEX_CAPTURE_DIR && !dueCycleOnly) {
      const originalViewport = platform.viewportSize();
      await mkdir(process.env.APEX_CAPTURE_DIR,{recursive:true});
      await platform.setViewportSize({width:ar ? 390 : 1440,height:ar ? 844 : 900});
      await platform.evaluate(()=>document.fonts.ready.then(()=>true));
      const confirmationAction = comparisonDialog.getByRole('button',{name:t('Confirm','تأكيد'),exact:true});
      const actionBounds = await confirmationAction.evaluate(button => {
        const rect = button.getBoundingClientRect();
        return {top:rect.top,bottom:rect.bottom,viewport:window.innerHeight};
      });
      assert.ok(actionBounds.top >= 0 && actionBounds.bottom <= actionBounds.viewport,
        `catalog confirmation action is visible without scrolling: ${JSON.stringify(actionBounds)}`);
      await platform.screenshot({path:join(process.env.APEX_CAPTURE_DIR,
        `catalog-version-comparison-${locale}-${ar ? '390' : '1440'}.png`)});
      if (originalViewport) await platform.setViewportSize(originalViewport);
    }
    await comparisonDialog.getByRole('button',{name:t('Cancel','إلغاء'),exact:true}).click();
    await expect(comparedRow).toContainText(t('Draft','مسودة'));
    const newPlanDraft = catalog.getByRole('button',{name:t('New plan draft','مسودة خطة جديدة'),exact:true});
    await newPlanDraft.click();
    const draftDialog = catalog.locator('.apex-catalog-dialog').first();
    await expect(draftDialog).toBeVisible();
    const draftKey = draftDialog.getByLabel(t('Catalog key','مفتاح الكتالوج'));
    await expect(draftKey).toBeFocused();
    await draftKey.press('Escape');
    await expect(draftDialog).toBeHidden();
    await expect(newPlanDraft).toBeFocused();
    await newPlanDraft.click();
    const draft = catalog.getByRole('form',{name:t('Catalog draft','مسودة الكتالوج')});
    const catalogName = `Fictional catalog ${locale}${dueCycleOnly ? ' due-cycle' : ''}`;
    await draftKey.fill(`fictional_${locale}${dueCycleOnly ? '_due_cycle' : ''}`);
    await draft.getByLabel(t('Name','الاسم'),{exact:true}).fill(catalogName);
    await draft.getByLabel(t('Monthly price','السعر الشهري')).fill('1234.50');
    await draft.getByLabel(t('Effective date','تاريخ السريان')).fill('2026-12-15');
    await draft.getByLabel(t('Program limit','حد البرامج')).fill('5');
    await draft.getByLabel(t('Storage limit (GB)','حد التخزين (غيغابايت)')).fill('9');
    const newPlanValidity = await draft.evaluate(form => ({
      valid:form.checkValidity(),
      invalid:Array.from(form.elements).filter(element => 'validity' in element && !element.validity.valid)
        .map(element => ({labels:Array.from(element.labels ?? []).map(label => label.textContent?.trim()), value:element.value, message:element.validationMessage})),
    }));
    assert.equal(newPlanValidity.valid,true,JSON.stringify(newPlanValidity));
    await act(platform,'catalog_save',()=>draft.getByRole('button',{name:t('Save draft','حفظ المسودة')}).click());
    const catalogRow = catalog.locator('tr[data-catalog-kind="plan"]').filter({hasText:catalogName});
    await expect(catalogRow).toHaveCount(1);
    await expect(catalogRow).toContainText(t('fictional units','وحدة افتراضية'));
    await catalogRow.getByRole('button',{name:t('Publish version','نشر الإصدار')}).click();
    const planConfirmation = catalog.locator('.catalog-confirmation-dialog');
    await expect(planConfirmation).toBeVisible();
    await expect(planConfirmation).toContainText(t('Existing agreements','الاتفاقيات الحالية'));
    await expect(planConfirmation).toContainText(t('Unchanged','دون تغيير'));
    await planConfirmation.getByRole('button',{name:t('Cancel','إلغاء'),exact:true}).click();
    await expect(planConfirmation).toBeHidden();
    await expect(catalogRow.getByRole('button',{name:t('Publish version','نشر الإصدار')})).toBeFocused();
    await catalogRow.getByRole('button',{name:t('Publish version','نشر الإصدار')}).click();
    await lostReply(platform,'catalog_publish',planConfirmation.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}));
    await expect(catalogRow).toContainText(t('Published','منشور'));
    await catalogRow.getByRole('button',{name:t('Retire version','إيقاف الإصدار')}).click();
    const retireConfirmation = catalog.locator('.catalog-confirmation-dialog');
    await expect(retireConfirmation).toBeVisible();
    // AC08. Commit the real retirement, then fail only the following context read.
    let retirements = 0, reads = 0;
    const failRead = async route => {
      const action = route.request().postDataJSON().action;
      if (action === 'catalog_retire') retirements++;
      if (retirements && action === 'context' && ++reads === 1) return route.abort('failed');
      await route.continue();
    };
    await platform.route(`**${endpoint}`, failRead);
    try {
      await act(platform,'catalog_retire',()=>retireConfirmation.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}).click());
      const alert = platform.locator('.apex-recovery-panel[role=alert]');
      await expect(alert).toContainText(t('Changes saved. The latest details could not be loaded.', 'تم حفظ التغييرات. تعذّر تحميل أحدث التفاصيل.'));
      await expect(alert).not.toContainText(t('confirm the operation','تأكيدها'));
      await expect(catalog).toHaveCount(0);
      await act(platform,'context',()=>button(platform,'Reload details','إعادة تحميل التفاصيل').click());
      await expect(catalogRow).toContainText(t('Retired','متوقف'));
      await expect(alert).toHaveCount(0);
      assert.deepEqual([retirements, reads], [1, 2]);
    } finally { await platform.unroute(`**${endpoint}`, failRead); }
    await expect(catalogRow).toContainText(t('Retired','متوقف'));

    if (!dueCycleOnly) {
      await addonTab.focus();
      await addonTab.press('Enter');
      await expect(platform).toHaveURL(/catalogKind=addon/);
      await platform.reload();
      await expect(addonTab).toHaveAttribute('aria-pressed','true');
      await expect(catalog.getByRole('heading',{name:t('Offer versions','إصدارات العروض'),exact:true})).toBeVisible();
      await expect(catalog.locator('.catalog-lifecycle-summary')).toContainText(t('Lifecycle in loaded results','دورة الحياة ضمن النتائج المحمّلة'));
      const addOnName = `Synthetic storage add-on ${locale}`;
      await catalog.getByRole('button',{name:t('New add-on draft','مسودة إضافة جديدة'),exact:true}).click();
      const addOnDraft = catalog.getByRole('form',{name:t('Catalog draft','مسودة الكتالوج')});
      assert.equal(await addOnDraft.evaluate(form => form.checkValidity()), false,
        'an incomplete add-on draft is held by native required-field validation');
      await addOnDraft.getByLabel(t('Catalog key','مفتاح الكتالوج')).fill(`synthetic_${locale}_storage`);
      await addOnDraft.getByLabel(t('Name','الاسم'),{exact:true}).fill(addOnName);
      await addOnDraft.getByLabel(t('Monthly price','السعر الشهري')).fill('25.50');
      await addOnDraft.getByLabel(t('Effective date','تاريخ السريان')).fill('2026-12-15');
      await addOnDraft.getByLabel(t('Pricing unit','وحدة التسعير')).selectOption('storage_gb');
      await addOnDraft.getByLabel(t('Minimum eligible plan version','أدنى إصدار خطة مؤهل')).fill('1');
      assert.equal(await addOnDraft.evaluate(form => form.checkValidity()), true,
        'a complete add-on draft passes the browser form constraints');
      await act(platform,'catalog_save',()=>addOnDraft.getByRole('button',{name:t('Save draft','حفظ المسودة')}).click());
      const addOnRow = catalog.locator('tr[data-catalog-kind="addon"]').filter({hasText:addOnName});
      await expect(addOnRow).toContainText(t('Draft','مسودة'));
      await expect(addOnRow).toContainText(t('Per GB','لكل غيغابايت'));
      await expect(addOnRow).toContainText(t('Minimum plan version','أدنى إصدار خطة'));
      await addOnRow.getByRole('button',{name:t('Publish version','نشر الإصدار')}).click();
      const addOnConfirmation = catalog.locator('.catalog-confirmation-dialog');
      await expect(addOnConfirmation).toBeVisible();
      await addOnConfirmation.getByRole('button',{name:t('Cancel','إلغاء'),exact:true}).click();
      await expect(addOnRow).toContainText(t('Draft','مسودة'));
      await expect(addOnRow.getByRole('button',{name:t('Publish version','نشر الإصدار')})).toBeFocused();
      await addOnRow.getByRole('button',{name:t('Publish version','نشر الإصدار')}).click();
      await lostReply(platform,'catalog_publish',addOnConfirmation.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}));
      await expect(addOnRow).toContainText(t('Published','منشور'));
      await expect(addOnRow).toContainText(t('Add-on','إضافة'));
      await expect(addOnRow).not.toContainText(`synthetic_${locale}_storage`);
      const catalogSearch = catalog.getByRole('searchbox',{name:t('Search catalog versions','البحث في إصدارات الكتالوج')});
      const catalogLifecycle = catalog.getByRole('combobox',{name:t('Filter catalog by lifecycle','تصفية الكتالوج حسب الحالة')});
      await catalogSearch.fill(addOnName);
      await expect(catalog.locator('tr[data-catalog-kind="addon"]')).toHaveCount(1);
      await catalogLifecycle.selectOption('draft');
      await expect(catalog.getByRole('button',{name:t('No matches · Clear filters','لا توجد نتائج · مسح التصفية')})).toBeVisible();
      await catalog.getByRole('button',{name:t('No matches · Clear filters','لا توجد نتائج · مسح التصفية')}).click();
      await expect(catalogSearch).toHaveValue('');
      await expect(catalogLifecycle).toHaveValue('all');
      await expect(addOnRow).toBeVisible();
      if (process.env.APEX_CAPTURE_DIR && !ar) {
        const original = platform.viewportSize();
        await platform.setViewportSize({width:1440,height:960});
        await expect(addonTab).toHaveAttribute('aria-pressed','true');
        await expect(platform.getByRole('status').filter({hasText:t('Refreshing…','جارٍ التحديث…')})).toHaveCount(0);
        await expect(addOnRow).toBeVisible();
        await platform.evaluate(()=>document.fonts.ready.then(()=>true));
        await platform.screenshot({path:join(process.env.APEX_CAPTURE_DIR,'addon-published-after-recovery-en-1440.png')});
        await platform.setViewportSize(original);
      }
      await addOnRow.getByRole('button',{name:t('Retire version','إيقاف الإصدار')}).click();
      const retireAddOn = catalog.locator('.catalog-confirmation-dialog');
      await expect(retireAddOn).toBeVisible();
      await act(platform,'catalog_retire',()=>retireAddOn.getByRole('button',{name:t('Confirm','تأكيد'),exact:true}).click());
      await expect(addOnRow).toContainText(t('Retired','متوقف'));

      for (const payload of [
        { action: 'platform_catalog' },
        { action: 'catalog_save', operation: randomUUID(), kind: 'addon', family: `denied_${locale}_catalog`,
          name: 'Denied synthetic catalog draft', price: 2550, programLimit: 1, storageBytes: 1000000000,
          unit: 'flat', eligibleFrom: 1, effectiveOn: '2026-12-15' },
      ]) {
        const denied = await owner.request.post(`${fixture.origin}${endpoint}`, {
          data: payload, headers: { origin: fixture.origin },
        });
        assert.equal(denied.status(), 403, `${locale} Academy Owner cannot read or mutate the Platform Owner catalog`);
        const body = await denied.json();
        assert.equal(body.error, 'denied');
        assert.equal('data' in body, false, 'catalog denial returns no private projection or write result');
      }
    }

    const acceptedTermsAfterCatalog = await post(owner,{action:'context',view:'owner'},200);
    assert.deepEqual({
      subscription: acceptedTermsAfterCatalog.subscription,
      capacity: acceptedTermsAfterCatalog.capacity,
      commercialStatus: acceptedTermsAfterCatalog.commercialStatus,
    }, {
      subscription: acceptedTermsBeforeCatalog.subscription,
      capacity: acceptedTermsBeforeCatalog.capacity,
      commercialStatus: acceptedTermsBeforeCatalog.commercialStatus,
    }, 'catalog version changes must preserve the current academy agreement and capacity');

    await owner.setViewportSize(ar ? {width:390,height:844} : {width:1280,height:900});
    await owner.goto(`${fixture.origin}/${locale}/workspace/${academy}/platform-plan`);
    await expect(billing(owner)).toContainText(t('Automatic renewal is off.','التجديد التلقائي متوقف.'));
    await expect(owner.locator('main.commercial-canvas')).toHaveCSS('direction', ar ? 'rtl' : 'ltr');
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
    assert.equal(quoted.quote.planVersion, expectedPlanVersion ?? (ar ? 2 : 1));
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
      await openPlatformDestination(platform, '#commercial-academies');
      await combo(platform,'Open academy billing','فتح فواتير الأكاديمية').selectOption(academy);
      await button(platform,'Open full billing details','فتح تفاصيل الفوترة كاملة').click();
      const paymentSection = button(platform,'Invoices and payments','الفواتير والمدفوعات');
      await paymentSection.click();
      await expect(paymentSection).toHaveAttribute('aria-pressed','true');
      const short = claimCard(platform,'Synthetic short transfer');
      await expect(short.getByRole('button',{name:'Approve payment'})).toBeDisabled();
      await short.getByLabel('Review reason',{exact:true}).fill('Amount credited was below the invoice total');
      assert.equal((await act(platform,'prepaid_review',()=>
        short.getByRole('button',{name:'Reject payment'}).click())).decision,'rejected');
      await owner.reload();
      await expect(claimCard(owner,'Synthetic short transfer')).toContainText('Payment rejected');
      await invoiceValue(owner, t('Balance due','الرصيد المستحق'), (issued.amount/100).toFixed(2));
    }
    const amount = ((issued.amount + (ar ? 1700 : 0))/100).toFixed(2);
    await fillClaim(prepaidReference,amount);
    const submit = button(owner,'Submit payment claim','تقديم طلب الدفع');
    const submitted = ar ? await act(owner,'prepaid_claim',()=>submit.click())
      : await lostReply(owner,'prepaid_claim',submit);
    await expect(billing(owner)).toContainText(t('Payment pending review','الدفع قيد المراجعة'));
    await invoiceValue(owner, t('Balance due','الرصيد المستحق'), (issued.amount/100).toFixed(2));
    await expect(submit).toHaveCount(0);
    const claim = submitted.id;
    await post(outsider,{action:'prepaid_proof',view:'owner',operation:randomUUID(),claim},403);
    await post(owner,{action:'prepaid_review',operation:randomUUID(),claim,version:1,credited:true,
      decision:'accepted',reason:'Fictional unauthorized acceptance'},403);

    await platform.setViewportSize(ar ? {width:390,height:844} : {width:1280,height:900});
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce`);
    await expect(platform.locator('main.commercial-canvas')).toHaveCSS('direction', ar ? 'rtl' : 'ltr');
    let nav = await platformNavigation(platform);
    await expect(nav.getByRole('link')).toHaveCount(7);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', new RegExp(`/platform/commerce#commercial-overview$`));
    await expect(platform.getByRole('region',{name:t('Product catalog','كتالوج المنتجات')})).toHaveCount(0);
    await expect(platform.getByRole('heading',{name:t('Synthetic demo management','إدارة العروض التجريبية الافتراضية')})).toHaveCount(0);
    await openPlatformDestination(platform, '#commercial-academies');
    const savedSearch = platform.getByRole('searchbox',{name:t('Search listed academies','البحث في الأكاديميات المعروضة')});
    await savedSearch.fill('retained synthetic query');
    await openPlatformDestination(platform, '#commercial-catalog');
    await expect(platform.getByRole('region',{name:t('Product catalog','كتالوج المنتجات')})).toBeVisible();
    if (process.env.APEX_PLATFORM_NAV_EVIDENCE) {
      await mkdir(process.env.APEX_PLATFORM_NAV_EVIDENCE,{recursive:true});
      const viewport = platform.viewportSize();
      for (const width of [1440, 390]) {
        await platform.setViewportSize({width,height:900});
        await platform.evaluate(()=>{ window.scrollTo(0,0); for (let el=document.querySelector('main');el;el=el.parentElement) el.scrollTop=0; });
        await platform.screenshot({path:join(process.env.APEX_PLATFORM_NAV_EVIDENCE,`catalog-${locale}-${width}.png`)});
      }
      await platform.setViewportSize(viewport);
    }
    await platform.goBack();
    await expect(savedSearch).toHaveValue('retained synthetic query');
    await savedSearch.fill('');
    await platform.goForward();
    nav = await platformNavigation(platform);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute('href', new RegExp(`/platform/commerce#commercial-catalog$`));
    await openPlatformDestination(platform, '#commercial-overview');
    await platform.route(`**${endpoint}`, async route => {
      if (route.request().postDataJSON()?.action === 'platform_finance_summary') return route.abort('failed');
      return route.continue();
    });
    await openPlatformDestination(platform, '#commercial-finance');
    await expect(platform.locator('#commercial-finance').getByRole('alert')).toContainText(t('Platform finance summary is unavailable.','ملخص مالية المنصة غير متاح.'));
    await platform.unroute(`**${endpoint}`);
    await platform.getByRole('button',{name:t('Try again','حاول مجدداً')}).click();
    await expect(platform.locator('#commercial-finance')).toContainText(t('Net MRR','صافي الإيراد الشهري المتكرر'));
    await openPlatformDestination(platform, '#commercial-payment-review');
    const overview = platform.getByRole('region',{name:t('Payment review','مراجعة الدفع')});
    const review = overview.locator(`a[href*="invoice=${invoice}"]`);
    await expect(review).toBeVisible();
    const balance = platform.getByRole('region',{name:t('Outstanding invoices','الفواتير غير المسددة')});
    await expect(balance.locator(`a[href*="invoice=${invoice}"]`)).toBeVisible();
    await checkLayout(platform,'portfolio');
    await openPlatformDestination(platform, '#commercial-academies');
    const search = platform.getByRole('searchbox',{name:t('Search listed academies','البحث في الأكاديميات المعروضة')});
    await search.fill('no-such-academy');
    await button(platform,'No matches · Clear filters','لا توجد نتائج · مسح التصفية').click();
    await expect(search).toHaveValue('');
    await openPlatformDestination(platform, '#commercial-finance');
    await expect(platform.locator('#commercial-finance')).toContainText(t('Net MRR','صافي الإيراد الشهري المتكرر'));
    await openPlatformDestination(platform, '#commercial-demos-audit');
    const activity = platform.locator('#commercial-audit');
    await activity.locator('summary').click();
    await expect(activity).toContainText(t('Commercial events','الأحداث التجارية'));
    await expect(activity.locator('li').filter({hasText:t('Payment claim submitted','قُدّم طلب دفع')}).first()).toBeVisible();
    let auditPageFailure = 'armed';
    let failedAuditCursor;
    let retryAuditCursor;
    let failedAuditIds = [];
    let retriedAuditIds = [];
    await platform.route(`**${endpoint}`, async route => {
      const request = route.request();
      if (request.method() !== 'POST' || request.postDataJSON()?.action !== 'commercial_audit') return route.continue();
      const input = request.postDataJSON();
      if (auditPageFailure === 'armed' && typeof input.before === 'number') {
        failedAuditCursor = input.before;
        const response = await route.fetch({maxRetries:0});
        failedAuditIds = (await response.json()).data.items.map(item => item.id);
        auditPageFailure = 'failed';
        return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'unavailable'})});
      }
      if (auditPageFailure === 'failed') {
        retryAuditCursor = typeof input.before === 'number' ? input.before : null;
        const response = await route.fetch({maxRetries:0});
        retriedAuditIds = (await response.json()).data.items.map(item => item.id);
        auditPageFailure = 'recovered';
        return route.fulfill({response});
      }
      return route.continue();
    });
    await activity.getByRole('button',{name:t('Older events','أحداث أقدم')}).click();
    await expect(activity.getByRole('alert')).toContainText(t('Audit history is unavailable.','سجل التدقيق غير متاح.'));
    await activity.getByRole('button',{name:t('Try again','حاول مجدداً')}).click();
    await expect(activity).toContainText(t('Commercial events','الأحداث التجارية'));
    assert.equal(auditPageFailure,'recovered');
    assert.equal(typeof failedAuditCursor,'number');
    assert.equal(retryAuditCursor,failedAuditCursor,'audit retry must use the cursor of the page that failed');
    assert.ok(failedAuditIds.length > 0,'failed older page had audit rows to recover');
    assert.deepEqual(retriedAuditIds,failedAuditIds,'retry must restore the same older audit page');
    await platform.unroute(`**${endpoint}`);
    await activity.getByRole('button',{name:t('First page','الصفحة الأولى')}).click();
    await openPlatformDestination(platform, '#commercial-payment-review');
    await review.press('Enter');
    await expect(platform).toHaveURL(new RegExp(`academy=${academy}&invoice=${invoice}`));
    await expect(platform.getByRole('heading',{name:t('Prepaid invoice','فاتورة الدفع المسبق'),exact:true})).toBeFocused();
    await expect(billing(platform)).toContainText(prepaidReference);
    await expect(button(platform,'Approve payment','اعتماد الدفع')).toBeDisabled();
    // Keep A's signed read in flight until the real selector has loaded B.
    const selectAcademy = combo(platform,'Switch academy','تغيير الأكاديمية');
    const other = fixture.data.commerceAcademies[0];
    assert.notEqual(other, academy);
    const reason = field(platform,'Review reason','سبب المراجعة');
    await reason.fill('Unsubmitted review for A');
    const gate = Promise.withResolvers();
    let held = false;
    const deferProof = async route => {
      if (route.request().postDataJSON().action !== 'prepaid_proof') return route.continue();
      const response = await route.fetch({maxRetries:0});
      held = true;
      await gate.promise;
      await route.fulfill({response});
    };
    await platform.route(`**${endpoint}`, deferProof);
    try {
      await claimCard(platform,prepaidReference)
        .getByRole('button',{name:t('View private proof','عرض إثبات الدفع الخاص')}).click();
      await expect.poll(()=>held).toBe(true);
      await act(platform,'context',()=>selectAcademy.selectOption(other));
      await expect(selectAcademy).toHaveValue(other);
      await expect(billing(platform)).toBeVisible();
      const released = wait(platform,'prepaid_proof');
      gate.resolve();
      const late = await released;
      assert.equal(late.status(),200);
      await late.finished();
      await platform.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await expect(selectAcademy).toHaveValue(other);
      await expect(platform.locator('img[src^="blob:"]')).toHaveCount(0);
      await expect(claimCard(platform,prepaidReference)).toHaveCount(0);
      await expect(reason).toHaveCount(0);
      await expect(button(platform,'Approve payment','اعتماد الدفع')).toHaveCount(0);
    } finally {
      gate.resolve();
      await platform.unroute(`**${endpoint}`, deferProof);
    }
    await selectAcademy.selectOption(academy);
    await expect(reason).toHaveValue('');
    await expect(button(platform,'Approve payment','اعتماد الدفع')).toBeDisabled();
    await expect(field(platform,'I confirmed the stated amount was credited to the account.',
      'أؤكد قيد المبلغ المذكور فعلياً في الحساب.')).toBeDisabled();
    const proof = await act(platform,'prepaid_proof',()=>claimCard(platform,prepaidReference)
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
    await invoiceValue(platform, t('Revenue recognized to date','الإيراد المعترف به حتى اليوم'), '0.00');
    await expect(billing(platform)).toContainText(amount);

    await owner.reload();
    await invoiceValue(owner, t('Balance due','الرصيد المستحق'), '0.00');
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
    const agreement = await post(owner,{action:'context',view:'owner'},200);
    const summary = owner.locator('.contract-summary');
    await expect(summary).toContainText(agreement.commercialStatus.paidThrough);
    await expect(summary).toContainText((agreement.subscription.price/100).toFixed(2));
    await expect(summary).toContainText(t('fictional units','وحدة افتراضية'));
    const programs = agreement.capacity.resources.program;
    await expect(owner.locator('.contract-usage')).toContainText(`${programs.used} / ${programs.effective}`);
    await expect(owner.locator('.limit-notice')).toHaveCount(programs.used >= programs.effective ? 1 : 0);
    await checkLayout(owner,'paid');
    await owner.locator('a[href="#commercial-capacity"]').press('Enter');
    await expect(owner.locator('#commercial-capacity table')).toBeVisible();
    await owner.locator('#invoice-entry').press('Enter');
    await expect(owner.locator('#prepaid-billing')).toBeFocused();
    await archive(owner,'owner',invoice);
    await owner.locator('.contract-return').click();
    await expect(owner.locator('#invoice-entry')).toBeFocused();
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
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce?academy=${academy}&from=academies#academy-billing`);
    await button(platform,'Open full billing details','فتح تفاصيل الفوترة كاملة').click();
    const platformPlan = platform.locator('section.apex-plan-card').filter({
      has:platform.getByRole('heading',{name:t('Current plan','الخطة الحالية'),exact:true}),
    });
    await expect(platformPlan).toBeVisible();
    await expect(platformPlan).toContainText(t('Status','الحالة'));
    await expect(platformPlan).not.toContainText(t('Trial','الفترة التجريبية'));
    await expect(platformPlan).not.toContainText(t('Billing period','فترة الفوترة'));
    await expect(platformPlan).not.toContainText(t('Due date','تاريخ الاستحقاق'));
    await expect(platformPlan).not.toContainText(t('Grace ends','نهاية السماح'));
    await expect(platform.locator('#commercial-status')).toHaveCount(0);
    await expect(platform.locator('#commercial-next-step')).toContainText(t('Next step','الخطوة التالية'));
    const billingSection = button(platform,'Invoices and payments','الفواتير والمدفوعات');
    await billingSection.click();
    await expect(billingSection).toHaveAttribute('aria-pressed','true');
    await expect(billing(platform)).toContainText(quoted.quote.end);
    const planSection = button(platform,'Plan and subscription','الخطة والاشتراك');
    await planSection.click();
    await expect(planSection).toHaveAttribute('aria-pressed','true');
    await expect(platform.getByRole('link',{name:t('Back to academies','العودة إلى الأكاديميات'),exact:true})).toBeVisible();
    await checkLayout(platform,'platform-active');
    await platform.getByRole('link',{name:t('Back to academies','العودة إلى الأكاديميات'),exact:true}).click();
    await expect(platform).toHaveURL(/#commercial-academies$/);
    await expect(platform.locator('#commercial-academies')).toBeVisible();
    await platform.goBack();
    await expect(platformPlan).toBeVisible();
    await platform.goto(`${fixture.origin}/${locale}/platform/commerce?academy=${academy}&from=payment-review#academy-billing`);
    const settings = owner.getByRole('region',{name:t('Billing profile and renewal','ملف الفوترة والتجديد')});
    const billingName = settings.getByLabel(t('Billing name','اسم الفوترة'));
    const billingEmail = settings.getByLabel(t('Billing email','البريد الإلكتروني للفوترة'));
    await owner.locator('.commercial-heading a').click();
    await expect(owner.locator('#academy-billing-settings-title')).toBeFocused();
    const reminder = settings.locator('.reminder-choice input');
    await expect(reminder).toBeChecked();
    const dimensions = await reminder.evaluate(node=>[node.offsetWidth,node.offsetHeight,node.parentElement.offsetHeight]);
    assert.ok(dimensions[0] <= 22 && dimensions[1] <= 22 && dimensions[2] >= 44, JSON.stringify(dimensions));
    await settings.locator('.reminder-choice').click();
    await expect(reminder).not.toBeChecked();
    await reminder.press('Space');
    await expect(reminder).toBeChecked();
    await expect(reminder).toBeFocused();
    assert.equal(await reminder.evaluate(el=>getComputedStyle(el).outlineStyle !== 'none'),true);
    await billingName.fill('Fictional billing profile');
    await billingEmail.fill('invalid');
    assert.equal(await billingEmail.evaluate(input=>input.validity.typeMismatch), true);
    await button(owner,'Save billing settings','حفظ إعدادات الفوترة').click();
    await expect(billingEmail).toBeFocused();
    await expect(billingName).toHaveValue('Fictional billing profile');
    assert.equal((await post(owner,{action:'owner_settings_context'},200)).revision,0);
    if (process.env.APEX_CAPTURE_DIR) await owner.screenshot({path:join(process.env.APEX_CAPTURE_DIR, `profile-${locale}.png`)});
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
    const financeSection = button(platform,'Finance and records','المالية والسجلات');
    await financeSection.click();
    await expect(financeSection).toHaveAttribute('aria-pressed','true');
    await platform.getByText(t('Commercial reconciliation','تسوية الحسابات التجارية'),{exact:true}).click();
    await expect(platform.getByText(t('Confirmed cash','النقد المؤكد'),{exact:true})).toBeVisible();
    const usageSection = button(platform,'Usage and limits','الاستخدام والحدود');
    await usageSection.click();
    await expect(usageSection).toHaveAttribute('aria-pressed','true');
    const exception = platform.locator('details').filter({
      has:platform.getByText(t('Temporary capacity exception','استثناء سعة مؤقت'),{exact:true}),
    });
    await exception.locator('summary').click();
    const programContext = await post(owner,{action:'context',view:'owner'},200);
    const limit = programContext.subscription.programLimit + 2;
    await exception.getByLabel(t('New total limit','الحد الإجمالي الجديد')).fill(String(limit));
    await exception.getByLabel(t('Last day the limit applies','آخر يوم يسري فيه الحد')).fill('2026-12-15');
    await exception.getByLabel(t('Reason for the exception','سبب الاستثناء')).fill('Fictional seasonal capacity');
    await lostReply(platform,'platform_grant_capacity_exception',button(platform,'Grant temporary limit','منح حد مؤقت'));
    assert.equal((await post(owner,{action:'context',view:'owner'},200)).subscription.programLimit,limit);
    await fixture.db({action:'commerce_clock',academy,day:'2026-12-16'});
    assert.equal((await post(owner,{action:'context',view:'owner'},200)).subscription.programLimit,programContext.subscription.programLimit);
    const demo = await post(platform,{action:'create_demo',academy:undefined,name:'Fictional reactivation ' + locale,operation:randomUUID()},200);
    await platform.getByRole('link',{name:t('Back to payment review','العودة إلى مراجعة الدفع')}).click();
    await openPlatformDestination(platform,'#commercial-demos-audit');
    const demoCard = platform.locator('article').filter({hasText:'Fictional reactivation ' + locale});
    const originalPreview = await post(platform,{action:'demo_preview',academy:demo.academyId},200);
    await act(platform,'hold_demo',()=>demoCard.getByRole('button',{name:t('Hold demo','إيقاف العرض')}).click());
    await post(platform,{action:'demo_preview',academy:demo.academyId},403);
    await lostReply(platform,'reactivate_demo',demoCard.getByRole('button',{name:t('Reactivate demo','إعادة تفعيل العرض')}));
    assert.deepEqual(await post(platform,{action:'demo_preview',academy:demo.academyId},200),originalPreview);
    await act(platform,'hold_demo',()=>demoCard.getByRole('button',{name:t('Hold demo','إيقاف العرض')}).click());
    await act(platform,'delete_demo',()=>demoCard.getByRole('button',{name:t('Delete demo','حذف العرض')}).click());
    await post(platform,{action:'demo_preview',academy:demo.academyId},403);
    if (ar && !dueCycleOnly) {
      await button(owner,'Cancel renewal','إلغاء التجديد').click();
      await lostReply(owner,'owner_cancel_renewal',button(owner,'Confirm cancellation','تأكيد الإلغاء'));
      await expect(settings).toContainText(quoted.quote.end);
      await expect(settings).toContainText(t('Renewal is cancelled.','تم إلغاء التجديد.'));
      await fixture.db({action:'commerce_clock',academy,day:'2027-06-15'});
      const after = await post(owner,{action:'prepaid_context',view:'owner'},200);
      assert.equal(after.needsCycleInvoice,false);
      assert.equal(after.paidThrough,quoted.quote.end);
    } else {
      const cycleStartDate = new Date(`${quoted.quote.end}T00:00:00Z`);
      cycleStartDate.setUTCDate(cycleStartDate.getUTCDate() + 1);
      const cycleStart = cycleStartDate.toISOString().slice(0,10);
      await fixture.db({action:'commerce_clock',academy,day:cycleStart});
      await platform.reload();
      await openPlatformDestination(platform,'#commercial-academies');
      await combo(platform,'Open academy billing','فتح فواتير الأكاديمية').selectOption(academy);
      await button(platform,'Open full billing details','فتح تفاصيل الفوترة كاملة').click();
      const cycleSection = button(platform,'Invoices and payments','الفواتير والمدفوعات');
      await cycleSection.click();
      await expect(cycleSection).toHaveAttribute('aria-pressed','true');
      const issueNext = button(platform,'Issue next invoice','إصدار الفاتورة التالية');
      await expect(issueNext).toBeVisible();
      const cycleInvoice = await act(platform,'prepaid_cycle',()=>issueNext.click());
      assert.notEqual(cycleInvoice.id,invoice);
      await expect(billing(platform)).toContainText(cycleStart);
      const after = await post(owner,{action:'prepaid_context',view:'owner'},200);
      assert.equal(after.paidThrough,quoted.quote.end);
      assert.equal(after.invoices.find(item=>item.id===cycleInvoice.id).paid,0);
      assert.equal(after.invoices.find(item=>item.id===cycleInvoice.id).start,cycleStart);
      assert.equal(after.needsCycleInvoice,false);
      await post(owner,{action:'prepaid_cycle',view:'platform',operation:randomUUID()},403);
      await post(owner,{action:'prepaid_proof',view:'owner',operation:randomUUID(),claim},409);
      await platform.reload();
      await openPlatformDestination(platform, '#commercial-academies');
      await combo(platform,'Open academy billing','فتح فواتير الأكاديمية').selectOption(academy);
      await button(platform,'Open full billing details','فتح تفاصيل الفوترة كاملة').click();
      const paymentSection = button(platform,'Invoices and payments','الفواتير والمدفوعات');
      await paymentSection.click();
      await expect(paymentSection).toHaveAttribute('aria-pressed','true');
      await combo(platform,'Prepaid invoice history','سجل فواتير الدفع المسبق').selectOption(invoice);
      await expect(billing(platform)).toContainText(t('Proof retention has expired.','انتهت مدة الاحتفاظ بالإثبات.'));
      await act(platform,'prepaid_purge_proof',()=>claimCard(platform,prepaidReference)
        .getByRole('button',{name:t('Delete expired proof','حذف الإثبات منتهي الصلاحية'),exact:true}).click());
      await expect(billing(platform)).toContainText(t('The expired proof was deleted.','حُذف الإثبات بعد انتهاء مدة الاحتفاظ.'));
      assert.equal((await post(platform,{action:'prepaid_context',view:'platform',invoice},200)).invoices
        .find(item=>item.id===invoice).settlementId, settled.settlement);
    }
    console.log(`PASS ${locale} signed-in fixture prepaid selection, private proof, recovery, settlement, invoice archive and private PDF downloads`);
  }
}
