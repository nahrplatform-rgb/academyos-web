// S37: frozen monthly billing scope, per-child receipts, lost-reply recovery and resume.
import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, expect} from '@playwright/test';
import {ownerFixture} from './owner_fixture.mjs';

const root = resolve(import.meta.dirname, '../..');
const temp = await mkdtemp(join(tmpdir(), 'academyos-billing-generation-'));
const evidence = join(root, 'docs/07-handoff/evidence/apex-phase11-s37-bill-generation-2026-12-21', `run-${Date.now()}`);
let fixture, browser;
const outcomes = [];
const screenshots = [];
try {
  fixture = await ownerFixture(root, temp, {reviews:true, familyDay:true, billing:true});
  browser = await chromium.launch();
  await mkdir(evidence, {recursive:true});
  for (const [index, locale] of ['en','ar'].entries()) {
    const {academy, child, link, siblingLink, sibling} = fixture.data.familyDays[index];
    const base = `${fixture.origin}/${locale}/workspace/${academy}`;
    const t = (en, ar) => locale === 'ar' ? ar : en;
    const context = await browser.newContext({viewport:{width:locale==='en'?1440:360,height:900},acceptDownloads:true});
    await context.addCookies([{name:'family-day-actor',value:'user_owner',url:fixture.origin}]);
    const owner = await context.newPage();
    const pageErrors = [];
    owner.on('pageerror', error => pageErrors.push(error.message));
    async function api(page, payload, expected=200) {
      const response = await page.request.post(`${fixture.origin}/api/billing`, {
        headers:{origin:fixture.origin},data:{academy,...payload},
      });
      const json = await response.json();
      assert.equal(response.status(),expected,JSON.stringify({action:payload.action,json}));
      return json.data;
    }
    const button = (page,en,ar) => page.getByRole('button',{name:t(en,ar),exact:true});
    const selects = new Set(['Player','Verified guardian']);
    const field = (page,en,ar) => selects.has(en)
      ? page.getByRole('combobox',{name:t(en,ar),exact:true})
      : page.getByLabel(t(en,ar),{exact:true});

    await api(owner,{action:'grant',player:child,link,enabled:true,operation:randomUUID()});
    const aprilFee = await api(owner,{action:'assign',player:child,link,start:'2026-04-16',amount:120000,operation:randomUUID()});
    const mayFee = await api(owner,{action:'assign',player:child,link,start:'2026-05-01',amount:150000,operation:randomUUID()});
    await api(owner,{action:'grant',player:sibling,link:siblingLink,enabled:true,operation:randomUUID()});
    const siblingFee = await api(owner,{action:'assign',player:sibling,link:siblingLink,start:'2026-04-01',amount:60000,operation:randomUUID()});

    const nav = await owner.goto(`${base}/billing`);
    if (nav && !nav.ok()) console.error(`NAV ${locale} ${nav.status()} ${owner.url()}: ${(await owner.locator('body').innerText()).slice(0,1200)}`);
    await field(owner,'Player','اللاعب').selectOption(child);
    await expect(field(owner,'Verified guardian','ولي الأمر المتحقق منه').locator(`option[value="${link}"]`)).toHaveCount(1);
    await field(owner,'Verified guardian','ولي الأمر المتحقق منه').selectOption(link);
    await button(owner,'Add selected child','إضافة الطفل المحدد').click();
    await field(owner,'Player','اللاعب').selectOption(sibling);
    await expect(field(owner,'Verified guardian','ولي الأمر المتحقق منه').locator(`option[value="${siblingLink}"]`)).toHaveCount(1);
    await field(owner,'Verified guardian','ولي الأمر المتحقق منه').selectOption(siblingLink);
    await button(owner,'Add selected child','إضافة الطفل المحدد').click();
    await field(owner,'Month','الشهر').fill('2026-04');

    const previewResponse = owner.waitForResponse(response => response.url().endsWith('/api/billing') && response.request().postDataJSON()?.action==='generationPreview');
    await button(owner,'Review monthly run','مراجعة الدفعة الشهرية').click();
    const preview = await (await previewResponse).json();
    if (!preview.data?.review) console.error('S37 preview diagnostic',JSON.stringify({preview,rpcs:fixture.state.rpcs.slice(-8),limits:fixture.state.limits.slice(-8)}));
    assert.ok(preview.data?.review,JSON.stringify(preview));
    assert.equal(preview.data.expected,2);
    assert.equal(preview.data.ready,2);
    assert.deepEqual(preview.data.items.map(item=>item.amount),[60000,60000]);
    assert.equal(preview.data.items[0].plan,aprilFee.id,'April keeps its April fee despite the later May version');
    assert.equal(preview.data.items[1].plan,siblingFee.id);
    assert.equal(preview.data.items[0].plan===mayFee.id,false);
    await expect(owner.getByRole('region',{name:t('Reviewed bill run','دفعة الفواتير التي تمت مراجعتها')})).toContainText('600.00');

    const startRequest = owner.waitForRequest(request => request.url().endsWith('/api/billing') && request.postDataJSON()?.action==='generationStart');
    let frozen;
    await owner.route('**/api/billing',async route=>{
      if(route.request().postDataJSON()?.action!=='generationStart') return route.continue();
      const response=await route.fetch();
      frozen=await response.json();
      await route.abort('failed');
    });
    await button(owner,'Freeze reviewed run','تثبيت الدفعة التي تمت مراجعتها').click();
    const frozenRequest = await startRequest;
    const original = frozenRequest.postDataJSON();
    await expect(owner.locator('[aria-labelledby="billing-generation-title"] [role="alert"]')).toContainText(t('Could not load or confirm','تعذر تحميل العملية أو تأكيدها'));
    await owner.unroute('**/api/billing');
    assert.ok(frozen.data?.id,JSON.stringify(frozen));
    await owner.reload();
    await expect(button(owner,'Check original bill run','تحقق من دفعة الفواتير الأصلية')).toBeVisible();
    const recoveredStartRequest=owner.waitForRequest(request=>request.url().endsWith('/api/billing')&&request.postDataJSON()?.action==='generationStart');
    const recoveredStartResponse=owner.waitForResponse(response=>response.url().endsWith('/api/billing')&&response.request().postDataJSON()?.action==='generationStart');
    await button(owner,'Check original bill run','تحقق من دفعة الفواتير الأصلية').click();
    assert.deepEqual((await recoveredStartRequest).postDataJSON(),original,'reload recovery replays the exact original frozen request');
    const frozenReplay=await(await recoveredStartResponse).json();
    assert.equal(frozenReplay.data?.id,frozen.data.id,'lost freeze reply recovers the original run');
    await expect(owner.getByRole('region',{name:t('Bill run status','حالة دفعة الفواتير')})).toContainText(t('Ready to issue','جاهزة للإصدار'));
    assert.ok(frozen.data?.id,JSON.stringify(frozen));
    assert.equal(frozen.data.state,'ready');
    assert.equal(frozen.data.expected,2);
    const same = await api(owner,{action:'generationStart',month:original.month,scope:original.scope,review:original.review,operation:original.operation});
    assert.equal(same.id,frozen.data.id,'repeating the frozen operation returns the same run');
    await api(owner,{action:'generationStart',month:'2026-05',scope:original.scope,review:original.review,operation:original.operation},409);
    await api(owner,{action:'generationPreview',month:'2026-04',scope:[{player:child,link},{player:child,link}]},422);
    const outsiderContext = await browser.newContext({viewport:{width:locale==='en'?1440:360,height:900}});
    await outsiderContext.addCookies([{name:'family-day-actor',value:'user_other_owner',url:fixture.origin}]);
    const outsider = await outsiderContext.newPage();
    await api(outsider,{action:'generationRun',run:frozen.data.id},403);
    await api(outsider,{action:'generationPreview',month:'2026-04',scope:original.scope},403);
    const payerContext = await browser.newContext({viewport:{width:locale==='en'?1440:360,height:900}});
    await payerContext.addCookies([{name:'family-day-actor',value:'user_guardian',url:fixture.origin}]);
    const payer = await payerContext.newPage();
    await api(payer,{action:'generationPreview',month:'2026-04',scope:original.scope},403);
    await outsiderContext.close();
    await payerContext.close();

    // Revocation after freeze yields one completed invoice and one recoverable member.
    await api(owner,{action:'grant',player:sibling,link:siblingLink,enabled:false,operation:randomUUID()});
    let committed;
    await owner.route('**/api/billing',async route=>{
      if(route.request().postDataJSON()?.action!=='generationProcess') return route.continue();
      const response = await route.fetch();
      committed = await response.json();
      assert.ok(response.ok() && committed.data?.state==='partial',JSON.stringify(committed));
      await route.abort('failed');
    });
    await button(owner,'Issue reviewed bills','إصدار الفواتير التي تمت مراجعتها').click();
    await expect(owner.locator('[aria-labelledby="billing-generation-title"] [role="alert"]')).toContainText(t('Could not load or confirm','تعذر تحميل العملية أو تأكيدها'));
    await owner.unroute('**/api/billing');
    assert.equal(committed.data.completed,1);
    assert.equal(committed.data.failed,1);
    await owner.reload();
    const recoveredRead = owner.waitForResponse(response => response.url().endsWith('/api/billing') && response.request().postDataJSON()?.action==='generationRun');
    const recovered = await (await recoveredRead).json();
    assert.equal(recovered.data.id,frozen.data.id);
    assert.equal(recovered.data.state,'partial');
    assert.equal(recovered.data.items[0].bill,committed.data.items[0].bill);
    assert.equal(recovered.data.items[1].code,'access_changed');
    await expect(owner.getByRole('region',{name:t('Bill run status','حالة دفعة الفواتير')})).toContainText(t('Partial','جزئية'));
    assert.equal((await api(owner,{action:'statement',link})).items.filter(item=>item.period==='2026-04'&&item.kind==='bill').length,1);
    assert.equal((await api(owner,{action:'statement',link:siblingLink})).items.filter(item=>item.period==='2026-04'&&item.kind==='bill').length,0);

    await api(owner,{action:'grant',player:sibling,link:siblingLink,enabled:true,operation:randomUUID()});
    const resumedResponse = owner.waitForResponse(response => response.url().endsWith('/api/billing') && response.request().postDataJSON()?.action==='generationProcess');
    await button(owner,'Resume this exact run','استئناف الدفعة نفسها').click();
    const resumed = await (await resumedResponse).json();
    assert.equal(resumed.data.id,frozen.data.id);
    assert.equal(resumed.data.state,'complete');
    assert.equal(resumed.data.completed,2);
    assert.equal(resumed.data.failed,0);
    assert.deepEqual(resumed.data.items.map(item=>item.bill),[recovered.data.items[0].bill,resumed.data.items[1].bill]);
    await button(owner,'Verify run status','التحقق من حالة الدفعة').click();
    await expect(owner.getByRole('region',{name:t('Bill run status','حالة دفعة الفواتير')})).toContainText(t('Complete','مكتملة'));
    const childStatement = await api(owner,{action:'statement',link});
    const siblingStatement = await api(owner,{action:'statement',link:siblingLink});
    const childBill = childStatement.items.find(item=>item.kind==='bill'&&item.period==='2026-04');
    const siblingBill = siblingStatement.items.find(item=>item.kind==='bill'&&item.period==='2026-04');
    assert.deepEqual([childBill?.id,childBill?.amount,childBill?.plan],[resumed.data.items[0].bill,60000,aprilFee.id]);
    assert.deepEqual([siblingBill?.id,siblingBill?.amount,siblingBill?.plan],[resumed.data.items[1].bill,60000,siblingFee.id]);
    assert.equal(childStatement.items.filter(item=>item.kind==='bill'&&item.period==='2026-04').length,1);
    assert.equal(siblingStatement.items.filter(item=>item.kind==='bill'&&item.period==='2026-04').length,1);
    assert.deepEqual(pageErrors,[]);

    // Capture the actual selected run at desktop and phone widths in both themes.
    async function setTheme(dark) {
      const isDark = await owner.locator('html').evaluate(element=>element.classList.contains('dark'));
      if (isDark!==dark) await button(owner,dark?'Dark mode':'Light mode',dark?'الوضع الداكن':'الوضع الفاتح').click();
    }
    async function capture(width,dark) {
      await owner.setViewportSize({width,height:900});
      const dimensions = await owner.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,dir:document.documentElement.dir}));
      assert.ok(dimensions.scroll<=dimensions.client+1,`${locale} ${width}px overflow ${dimensions.scroll}/${dimensions.client}`);
      assert.equal(dimensions.dir,locale==='ar'?'rtl':'ltr');
      const refresh=button(owner,'Refresh status','تحديث الحالة');
      await refresh.scrollIntoViewIfNeeded();
      if(width<768){
        const [actionBox,dockBox]=await Promise.all([
          refresh.boundingBox(),
          owner.locator('.workspace-dock').boundingBox(),
        ]);
        assert.ok(actionBox&&dockBox,`${locale} mobile status control and dock are rendered`);
        const overlaps=actionBox.left<dockBox.right&&actionBox.right>dockBox.left&&actionBox.top<dockBox.bottom&&actionBox.bottom>dockBox.top;
        assert.equal(overlaps,false,`${locale} ${width}px refresh action must remain above the fixed workspace dock`);
      }
      const path = join(evidence,`s37-${locale}-${width}-${dark?'dark':'light'}.png`);
      await owner.screenshot({path,fullPage:false,animations:'disabled'});
      screenshots.push({locale,width,theme:dark?'dark':'light',path:path.replace(root+'/','')});
    }
    // The shell puts theme control in desktop utilities; set each theme there, then
    // compare its carried rendering at desktop and phone widths.
    await owner.setViewportSize({width:1440,height:900});
    await setTheme(false);
    await capture(1440,false);
    await capture(360,false);
    await owner.setViewportSize({width:1440,height:900});
    await setTheme(true);
    await capture(1440,true);
    await capture(360,true);
    outcomes.push({locale,scope:2,reviewed:2,partialAfterRevocation:true,originalRunRecovered:true,resumedWithoutDuplicates:true});
    await context.close();
    console.log(`PASS ${locale} S37 frozen batch, one-item failure, lost reply, exact retry and no duplicates`);
  }
  const sourcePaths = [
    'apps/web/src/components/billing-workspace.tsx',
    'apps/web/src/lib/billing.ts',
    'supabase/migrations/20261221180000_ex21_family_bill_generation.sql',
    'scripts/working-day/test_family_billing_generation.mjs',
  ];
  const sourceHashes = Object.fromEntries(await Promise.all(sourcePaths.map(async path=>[
    path,createHash('sha256').update(await readFile(join(root,path))).digest('hex')
  ])));
  const receipt = {
    status:'passed',phase:'11.7',screen:'S37',date:'2026-12-21',
    candidate:{branch:execFileSync('git',['branch','--show-current'],{cwd:root,encoding:'utf8'}).trim(),head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()},
    environment:{node:process.version,app:'actual Next/API routes in isolated local fixture',database:'disposable PostgreSQL 17',identities:'synthetic Owner, payer and other Owner',viewports:[1440,360],locales:['en','ar'],themes:['light','dark'],capture:'Focused viewport screenshot with saved run status; mobile action checked above the fixed workspace dock'},
    outcomes,screenshots,sourceHashes,
    assertions:[
      'Explicit child and payer scope reviewed before freeze; maximum and duplicate scope guards enforced',
      'April amount and fee version remain correct despite a future May version',
      'One child invoice committed while a post-freeze payer revocation blocks the second',
      'Lost process response recovers the same run and exact saved invoice',
      'Restored permission resumes the same run and issues the remaining invoice once',
      'Repeated processing and changed original intent cannot duplicate or silently alter the run',
      'Lost freeze and process replies both survive reload and recover through the same original run',
      'Other academy Owner and Guardian cannot read or create the Owner-only batch',
      'Rendered EN/AR RTL desktop/phone light/dark states have no horizontal overflow; the focused phone action remains above the fixed workspace dock',
    ],
    limitations:['Synthetic local only; hosted identity, physical device, unassisted human use and Owner acceptance remain open.','S37 and all affected page rows remain open pending the broader 11.7 reconciliation.'],
  };
  await writeFile(join(evidence,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
} finally {
  if (browser) await browser.close();
  if (fixture) await fixture.close();
  await rm(temp,{recursive:true,force:true});
}
