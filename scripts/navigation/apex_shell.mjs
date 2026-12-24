import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect} from '@playwright/test';

// Product Next routes, navigation handlers and guards with fictional identities and reads.
export async function checkApexShell(browser, origin, context, session, evidence) {
 const checked=[];
 for(const locale of ['en','ar'])for(const width of [1440,360]){
  const ar=locale==='ar', base=`${origin}/${locale}/workspace/${context.academy_id}`;
  const page=await browser.newPage({viewport:{width,height:width===360?844:900}});
  const calls=[],docs=[],errors=[],ownerHomeResponses=[];
  const trainerAcademy='00000000-0000-4000-8000-000000000002';
  let failNextOwnerHome=false;
  const inspectorResults=[];
  let ownerTodayRecoveryStatuses=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
   if(r.isNavigationRequest() && r.resourceType()==='document')docs.push(r.url());
   if(new URL(r.url()).pathname.startsWith('/api/'))calls.push(r.postDataJSON()?.action ?? r.method());
  });
  page.on('response',response=>{
   const request=response.request();
   if(new URL(response.url()).pathname==='/api/experience'&&request.postDataJSON()?.action==='owner_home')ownerHomeResponses.push(response.status());
  });
  await page.route('**/api/experience',async route=>{
   if(failNextOwnerHome&&route.request().postDataJSON()?.action==='owner_home'){
    failNextOwnerHome=false;
    return route.fulfill({status:503,json:{error:'synthetic_temporary_failure'}});
   }
   return route.continue();
  });
  const search=page.locator('.apex-topbar .search');
  const palette=page.locator('dialog.cmd');
  const input=palette.getByRole('combobox');
  const tabs=page.locator('.apex-topbar .tabs');
  const close=tabs.locator('.tab.active button');
  const filter=page.locator('main input[type=search]').first();
  const row=page.locator('.experience-session').first();
  const confirm=page.locator('dialog.confirm-dialog[open]');
  async function command(name){
   if(width===360)await search.click();else await page.keyboard.press('Control+k');
   await expect(input).toBeFocused();
   const before=calls.length;
   await input.fill('لا توجد وجهة '.repeat(12));
   await expect(palette.getByRole('option')).toHaveCount(0);
   await input.fill(name);
   await expect(palette.getByRole('option')).toHaveCount(1);
   await expect(palette.getByRole('option')).toHaveAttribute('aria-selected','true');
   console.log(`APEX command ${locale} ${width} ${name}: ${await palette.getByRole('option').getAttribute('href')}`);
   assert.equal(calls.length,before,'Filtering the navigation catalogue must be local');
   await input.press('Enter');
   await expect(palette).toBeHidden();
  }
  try {
   await page.goto(base+'/home');await expect(row).toBeVisible();
   await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
   const initialTheme=await page.locator('html').getAttribute('data-theme')??'light';
   await page.screenshot({path:join(evidence,`apex-shell-${locale}-${width}.png`),fullPage:false});
   const panes=page.locator('.workspace-panes');
   const inspector=page.locator('.workspace-inspector');
   const emptyToggle=page.getByRole('button',{name:ar?'التفاصيل والسياق':'Details & context',exact:true});
   const themeControl=page.locator('.theme-toggle:visible').first();
   async function setTheme(expected){
    const current=await page.locator('html').getAttribute('data-theme');
    if(current!==expected){await themeControl.click();await expect(page.locator('html')).toHaveAttribute('data-theme',expected);}
   }
   async function verifyOwnerTodayInspector(themeName,returnMethod){
    await setTheme(themeName);
    const collapsed=width>=1280?panes:page.locator('.phone-dialog-panes');
    let desktopColumnCount=null;
    if(width>=1280){
     await expect(collapsed).toHaveClass(/owner-today-empty-inspector/);
     await expect(inspector).toBeHidden();
     desktopColumnCount=await panes.evaluate(node=>getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length);
     assert.equal(desktopColumnCount,1,`Owner Today uses one content column while details are empty (${locale}, ${themeName})`);
    }else{
     await expect(emptyToggle).toHaveCount(0);
     await expect(page.locator('.workspace-detail-dialog[open]')).toHaveCount(0);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Owner Today has no horizontal overflow (${locale}, ${width}, ${themeName})`);
    await page.screenshot({path:join(evidence,`owner-today-empty-${locale}-${width}-${themeName}.png`),fullPage:false});
    await row.click();
    await expect(row).toHaveAttribute('aria-pressed','true');
    const detailHost=width>=1280?inspector:page.locator('.workspace-detail-dialog[open]');
    await expect(detailHost).toBeVisible();
    await expect(detailHost.getByRole('heading',{name:ar?'تفاصيل التدريب':'Session details',exact:true})).toBeVisible();
    await expect(detailHost.getByText('Fictional Routing Session',{exact:true})).toBeVisible();
    await page.screenshot({path:join(evidence,`owner-today-selected-${locale}-${width}-${themeName}.png`),fullPage:false});
    if(returnMethod==='escape')await page.keyboard.press('Escape');
    else await detailHost.getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
    await expect(row).toHaveAttribute('aria-pressed','false');
    await expect(row).toBeFocused();
    if(width>=1280)await expect(inspector).toBeHidden();
    else await expect(page.locator('.workspace-detail-dialog[open]')).toHaveCount(0);
    const returnFocusRestored=await row.evaluate(node=>document.activeElement===node);
    assert.equal(returnFocusRestored,true,`Owner Today restores focus to the selected session (${locale}, ${width}, ${themeName})`);
    const emptyPanelCollapsedAfterReturn=width>=1280?!(await inspector.isVisible()):await page.locator('.workspace-detail-dialog[open]').count()===0;
    assert.equal(emptyPanelCollapsedAfterReturn,true,`Owner Today collapses details after return (${locale}, ${width}, ${themeName})`);
    await page.screenshot({path:join(evidence,`owner-today-returned-${locale}-${width}-${themeName}.png`),fullPage:false});
    inspectorResults.push({theme:themeName,emptyPanelCollapsed:true,desktopColumnCount,selectedDetailsVisible:true,returnMethod,returnFocusRestored,emptyPanelCollapsedAfterReturn});
   }
   await verifyOwnerTodayInspector('light','escape');
   await verifyOwnerTodayInspector('dark','back');
   await setTheme(initialTheme);
   const failureStart=ownerHomeResponses.length;
   failNextOwnerHome=true;
   const refresh=page.getByRole('button',{name:ar?'تحديث':'Refresh',exact:true});
   await refresh.click();
   const failureMessage=ar?'هذا العرض غير متاح. حدّثه للمحاولة مجددًا.':'This view is unavailable. Refresh to try again.';
   const failureAlert=page.getByRole('alert').filter({hasText:failureMessage});
   await expect(failureAlert).toBeVisible();
   if(width>=1280){
    await expect(panes).toHaveClass(/owner-today-empty-inspector/);
    await expect(inspector).toBeHidden();
   }else{
    await expect(emptyToggle).toHaveCount(0);
    await expect(page.locator('.workspace-detail-dialog[open]')).toHaveCount(0);
   }
   await page.screenshot({path:join(evidence,`owner-today-error-${locale}-${width}-${initialTheme}.png`),fullPage:false});
   await refresh.click();
   await expect(row).toBeVisible();
   await expect(failureAlert).toHaveCount(0);
   await expect(row).toHaveAttribute('aria-pressed','false');
   if(width>=1280)await expect(inspector).toBeHidden();
   else await expect(emptyToggle).toHaveCount(0);
   ownerTodayRecoveryStatuses=ownerHomeResponses.slice(failureStart);
   assert.deepEqual(ownerTodayRecoveryStatuses,[503,200],`Owner Today recovery retries the current read (${locale}, ${width})`);
   await page.screenshot({path:join(evidence,`owner-today-error-recovered-${locale}-${width}-${initialTheme}.png`),fullPage:false});
   const brand=page.getByRole('link',{name:ar?'AcademyOS — رئيسية مساحة العمل':'AcademyOS workspace home',exact:true}).filter({visible:true});
   await expect(brand).toHaveAttribute('href',`/${locale}/workspace/${context.academy_id}/home`);
   if(width===360){
    const opener=page.getByRole('button',{name:ar?'القائمة':'Menu',exact:true});
    const drawer=page.locator('dialog.workspace-drawer');
    await opener.click();await expect(drawer).toBeVisible();
    await expect(opener).toHaveAttribute('aria-expanded','true');
    await page.keyboard.press('Escape');await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();await drawer.getByRole('button',{name:ar?'إغلاق':'Close',exact:true}).click();
    await expect(drawer).toBeHidden();await expect(opener).toBeFocused();
   }else{
    const menu=page.locator('details.layout-menu');
    const summary=menu.locator('summary');
    await summary.focus();await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('open','');
    await page.keyboard.press('Escape');await expect(menu).not.toHaveAttribute('open','');
    await expect(summary).toBeFocused();
    await summary.click();
    await menu.getByRole('button',{name:ar?'تصغير التنقل':'Compact navigation',exact:true}).click();
    await expect(page.locator('.app-scene')).toHaveAttribute('data-navigation','compact');
    await menu.getByRole('button',{name:ar?'إعادة ضبط التخطيط':'Reset layout',exact:true}).click();
    await expect(page.locator('.app-scene')).toHaveAttribute('data-navigation','expanded');
    await page.keyboard.press('Escape');await expect(summary).toBeFocused();
    const toggle=page.getByRole('button',{name:ar?'إخفاء التنقل':'Hide navigation',exact:true});
    await toggle.click();await expect(page.locator('.workspace-nav-body')).toBeHidden();
    const show=page.getByRole('button',{name:ar?'إظهار التنقل':'Show navigation',exact:true});
    await expect(show).toHaveAttribute('aria-expanded','false');
    await show.click();await expect(page.locator('.workspace-nav-body')).toBeVisible();
   }
   await filter.fill('Fictional');
   await search.click();await expect(input).toBeFocused();
   await input.press('ArrowUp');
   await expect(palette.getByRole('option').last()).toHaveAttribute('aria-selected','true');
   await expect(palette.getByRole('option').last()).toBeInViewport();
   await input.press('Escape');await expect(search).toBeFocused();
   await command(ar?'التقويم':'Calendar');
   await expect(page).toHaveURL(base+'/calendar?anchor='+session.day);await expect(row).toBeVisible();
   await expect(filter).toHaveValue('');
   await expect(tabs.locator('.tab')).toHaveCount(2);
   await expect(close).toBeInViewport();
   await close.press('Enter');
   await expect(page).toHaveURL(base+'/home');await expect(row).toBeVisible();
   await expect(tabs.locator('.tab')).toHaveCount(1);await expect(filter).toHaveValue('Fictional');
   await command(ar?'التقويم':'Calendar');
   await expect(page).toHaveURL(base+'/calendar?anchor='+session.day);await expect(row).toBeVisible();
   await row.click();
   await page.getByRole('link',{name:ar?'فتح هذا التاريخ':'Open this date',exact:true}).click();
   await page.getByRole('button',{name:ar?'تخطيط هذا التاريخ':'Plan this date',exact:true}).click();
   const capacity=page.getByLabel(ar?'سعة هذا التاريخ':'Capacity for this date',{exact:true});
   await capacity.fill('7');
   const original=page.url();
   await close.click();await expect(confirm).toBeVisible();
   await confirm.getByRole('button').first().click();
   await expect(confirm).toHaveCount(0);await expect(capacity).toHaveValue('7');
   await expect(tabs.locator('.tab')).toHaveCount(2);await expect(page).toHaveURL(original);
   await page.screenshot({path:join(evidence,`apex-dirty-${locale}-${width}.png`)});
   await close.click();await confirm.getByRole('button').last().click();
   await expect(page).toHaveURL(base+'/home');await expect(row).toBeVisible();
   await expect(tabs.locator('.tab')).toHaveCount(1);await expect(filter).toHaveValue('Fictional');
   // SH01. No directory or profile data may appear before the new list permits it.
   const rows=page.locator('.people-directory tbody tr');
   const query=page.locator('#player-search');
   const players=Array.from({length:22},(_,i)=>({
    id:`00000000-0000-4000-8000-${String(1200+i).padStart(12,'0')}`,
    display_name:i===0?'Other fixture':`${ar?'فريق تجريبي':'Fixture team'} ${i} ${i===21?'ليلى لاعبة افتراضية ذات اسم طويل للاختبار':''}`.trim(),
    branch_name:i%2?'Main Demo Branch':'Second Demo Branch',
   }));
   const player=players.at(-1), term=ar?'فريق':'Fixture';
   const profile=page.locator('.apex-profile-hero');
   const selection=page.getByRole('button',{name:player.display_name,exact:true});
   const calendar=tabs.locator('a[href*="/calendar"]');
   const directory=tabs.locator('a[href$="/players"]');
   let hold=false, deny=false;
   let held=false;const release=Promise.withResolvers();
   await page.route('**/api/people',async route=>{
    const request=route.request().postDataJSON();
    if(request.action==='profile'){
     assert.equal(request.player,player.id);
     return route.fulfill({json:{data:{...player,version:1,archived:false}}});
    }
    assert.equal(request.action,'list');
    if(hold){held=true;await release.promise;}
    if(deny)return route.fulfill({status:403,json:{error:'denied'}});
    const items=players.filter(item=>item.display_name.startsWith(request.query??''));
    return route.fulfill({json:{data:{...context,items,more:false}}});
   });
   await command(ar?'اللاعبون':'Players');
   await expect(rows).toHaveCount(22);
   await query.fill(term);await expect(rows).toHaveCount(21);
   await page.screenshot({path:join(evidence,`players-${locale}-${width}.png`)});
   const theme=page.locator('.theme-toggle:visible').first();
   const settle=()=>page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const transitions=document.getAnimations().filter(a=>a instanceof CSSTransition && a.effect?.getTiming().duration<=500);
    await Promise.allSettled(transitions.map(a=>a.finished));
   });
   const contrast=async()=>{
    const ratios=await page.evaluate(()=>{
     const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     function luminance(color){
      ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
      const [r,g,b]=Array.from(ctx.getImageData(0,0,1,1).data).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
     }
     return ['.people-directory thead','.apex-topbar .tab.active','.people-directory-header button'].map(selector=>{
      const style=getComputedStyle(document.querySelector(selector));
      const a=luminance(style.color),b=luminance(style.backgroundColor);
      return [selector,(Math.max(a,b)+.05)/(Math.min(a,b)+.05)];
     });
    });
    for(const [selector,ratio] of ratios)assert.ok(ratio>=4.5,`${selector} contrast ${ratio}`);
   };
   const dark=async()=>{await theme.click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');await settle();};
   const light=async()=>{await theme.click();await expect(page.locator('html')).toHaveAttribute('data-theme','light');await settle();};
   await settle();await contrast();await dark();await contrast();
   await page.screenshot({path:join(evidence,`players-dark-${locale}-${width}.png`)});
   await light();
   await selection.click();await expect(profile).toContainText(player.display_name);
   await page.screenshot({path:join(evidence,`profile-${locale}-${width}.png`)});
   if(width===360)await page.keyboard.press('Escape');
   await dark();
   if(width===360)await selection.click();
   await expect(profile).toContainText(player.display_name);
   await page.screenshot({path:join(evidence,`profile-dark-${locale}-${width}.png`)});
   const position=()=>page.evaluate(()=>[document.querySelector('.workspace-center')?.scrollTop||0,scrollY]);
   if(width===360)await page.keyboard.press('Escape');
   await light();
   const before=await position();
   assert.ok(Math.max(...before)>0,`Need a scrolled directory ${before}`);
   if(width===360)await expect(search).toBeInViewport();
   await command(ar?'التقويم':'Calendar');
   await expect(row).toBeVisible();
   await expect(filter).toHaveValue('');
   if(width===360){
    const sheet=page.locator('.workspace-detail-dialog[open]');
    await expect(sheet).toBeVisible();await page.keyboard.press('Escape');await expect(sheet).toHaveCount(0);
   }
   hold=true;
   await directory.click();
   await expect.poll(()=>calls.at(-1)).toBe('list');
   await expect.poll(()=>held).toBe(true);
   try {
    await expect(rows).toHaveCount(0);await expect(profile).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(player.display_name);
   }finally{release.resolve();}
   hold=false;
   await expect(rows).toHaveCount(21);
   await expect(query).toHaveValue(term);
   if(width===1440)await expect(profile).toContainText(player.display_name);
   await expect.poll(position).toEqual(before);
   await calendar.click();await expect(row).toBeVisible();
   deny=true;
   const profiles=calls.filter(x=>x==='profile').length;
   await directory.click();
   await expect(page.getByRole('heading',{name:ar?'الصلاحية غير متاحة':'Access unavailable'})).toBeVisible();
   await expect(rows).toHaveCount(0);await expect(profile).toHaveCount(0);
   assert.equal(calls.filter(x=>x==='profile').length,profiles);
   assert.equal(docs.length,1);assert.deepEqual(errors,[]);
   // Exercise the actual navigation link and brand return independently of the tab-close case.
   deny=false;
   await page.goto(base+'/home');await expect(row).toBeVisible();
   const drawer=page.locator('dialog.workspace-drawer');
   if(width===360)await page.getByRole('button',{name:ar?'القائمة':'Menu',exact:true}).click();
   const navigation=width===360?drawer:page.locator('.workspace-sidebar');
   const calendarLink=navigation.locator('a[href*="/calendar"]').first();
   await expect(calendarLink).toBeVisible();await calendarLink.click();
   await expect(page).toHaveURL(/\/calendar(?:\?|$)/);await expect(row).toBeVisible();
   await expect(drawer).toBeHidden();
   await brand.click();await expect(page).toHaveURL(base+'/home');await expect(row).toBeVisible();
   const skip=page.getByRole('link',{name:ar?'انتقل إلى المحتوى':'Skip to content',exact:true});
   await skip.focus();await page.keyboard.press('Enter');
   await expect(page).toHaveURL(base+'/home#main');
   await expect(page.locator('main#main')).toBeFocused();
   // Exercise the real route from an academy workspace to the authorized
   // workspace chooser, into the synthetic Platform workspace, then back to
   // the same academy. The adapter supplies only fictional read projections.
   const switchActions=[];
   let trackSwitchActions=true,contextScenario='normal';
   page.on('request',request=>{
    if(trackSwitchActions&&new URL(request.url()).pathname==='/api/onboarding')
     switchActions.push(request.postDataJSON()?.action);
   });
   await page.route('**/api/onboarding',async route=>{
    const action=route.request().postDataJSON()?.action;
    if(action==='context'){
     if(contextScenario==='denied')return route.fulfill({status:403,json:{error:'denied'}});
     if(contextScenario==='unavailable')return route.fulfill({status:503,json:{error:'unavailable'}});
     if(contextScenario==='empty')return route.fulfill({json:{data:{platform:false,memberships:[],more:false}}});
     return route.fulfill({json:{data:{platform:true,memberships:[
      {membership_id:'synthetic-membership-owner',academy_id:context.academy_id,
       academy_name:'Fictional Routing Academy',role:'owner'},
      {membership_id:'synthetic-membership-trainer',academy_id:trainerAcademy,
       academy_name:'Fictional Routing Academy B',role:'trainer'},
      {membership_id:'synthetic-membership-guardian',academy_id:context.academy_id,
       academy_name:'Fictional Routing Academy',role:'guardian'},
     ],more:false}}});
    }
    if(action==='platform')return route.fulfill({json:{data:{items:[],more:false}}});
    return route.fulfill({status:403,json:{error:'test_read_only'}});
   });
   async function openWorkspaceSwitcher(){
    if(width===360){
     const switchDrawer=page.locator('dialog.workspace-drawer');
     if(!(await switchDrawer.isVisible()))await page.getByRole('button',{name:ar?'القائمة':'Menu',exact:true}).click();
     await switchDrawer.getByRole('link',{name:ar?'تبديل مساحة العمل':'Switch workspace',exact:true}).click();
    }else{
     await page.locator('.workspace-sidebar').getByRole('link',{name:ar?'تبديل مساحة العمل':'Switch workspace',exact:true}).click();
    }
   }
   await setTheme('light');
   await openWorkspaceSwitcher();
   await page.waitForURL(`**/${locale}/workspace`);
   await expect(page.getByRole('heading',{name:ar?'اختر مساحتك':'Choose your workspace',exact:true})).toBeVisible();
   await expect(page.getByRole('heading',{name:ar?'أكاديمية واحدة متصلة.':'One connected academy.',exact:true})).toBeVisible();
   await expect(page.locator('html')).toHaveAttribute('data-theme','light');
   await expect(page.getByRole('link',{name:ar?'فتح مساحة المنصة':'Open Platform workspace',exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true})).toHaveAttribute('href',`/${locale}/workspace/${context.academy_id}/home`);
   await expect(page.getByRole('link',{name:ar?'فتح الصفحة الرئيسية للمدرب':'Open Trainer home',exact:true})).toHaveAttribute('href',`/${locale}/workspace/00000000-0000-4000-8000-000000000002/trainer/home`);
   await expect(page.getByRole('link',{name:ar?'فتح مساحة ولي الأمر':'Open Guardian workspace',exact:true})).toHaveAttribute('href',`/${locale}/workspace/${context.academy_id}/guardian`);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`multi-academy workspace chooser has no horizontal overflow (${locale}, ${width}, light)`);
   await page.screenshot({path:join(evidence,`apex-workspace-switch-list-${locale}-${width}-viewport.png`),fullPage:false});
   if(width===360){
    const platformLink=page.getByRole('link',{name:ar?'فتح مساحة المنصة':'Open Platform workspace',exact:true});
    await platformLink.scrollIntoViewIfNeeded();
    const [linkBox,dockBox]=await Promise.all([platformLink.boundingBox(),page.locator('.workspace-dock').boundingBox()]);
    assert.ok(linkBox,`mobile Platform workspace action has geometry (${locale})`);
    if(dockBox)assert.ok(linkBox.y+linkBox.height<=dockBox.y,`mobile Platform workspace action can scroll clear of the fixed dock (${locale})`);
    else assert.ok(linkBox.y+linkBox.height<=844,`mobile Platform workspace action fits cleanly in viewport without an unused bottom dock (${locale})`);
    await page.screenshot({path:join(evidence,`apex-workspace-switch-list-${locale}-${width}-scrolled-clear.png`),fullPage:false});
   }
   await page.screenshot({path:join(evidence,`apex-workspace-switch-list-${locale}-${width}.png`),fullPage:true});
   await setTheme('dark');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`multi-academy workspace chooser has no horizontal overflow (${locale}, ${width}, dark)`);
   await page.screenshot({path:join(evidence,`apex-workspace-switch-list-${locale}-${width}-dark-viewport.png`),fullPage:false});
   await page.screenshot({path:join(evidence,`apex-workspace-switch-list-${locale}-${width}-dark.png`),fullPage:true});
   await page.getByRole('link',{name:ar?'فتح مساحة المنصة':'Open Platform workspace',exact:true}).click();
   await page.waitForURL(`**/${locale}/platform`);
   await expect(page.getByRole('heading',{name:ar?'قبول الأكاديمية':'Academy admission',exact:true})).toBeVisible();
   const platformThemeAtEntry=await page.locator('html').getAttribute('data-theme');
   await setTheme('dark');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   await page.screenshot({path:join(evidence,`apex-workspace-switch-platform-${locale}-${width}.png`),fullPage:false});
   await openWorkspaceSwitcher();
   await page.waitForURL(`**/${locale}/workspace`);
   await expect(page.getByRole('heading',{name:ar?'اختر مساحتك':'Choose your workspace',exact:true})).toBeVisible();
   const chooserThemeAfterPlatform=await page.locator('html').getAttribute('data-theme');
   await page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true}).click();
   await page.waitForURL(base+'/home');
   await expect(page.locator('.experience-session')).toBeVisible();
   const academyThemeAfterReturn=await page.locator('html').getAttribute('data-theme');
   await setTheme('dark');
   await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
   await expect(page).toHaveURL(base+'/home');
   assert.deepEqual(switchActions,['context','platform','context'],'workspace switching performs only current context reads');
   await page.screenshot({path:join(evidence,`apex-workspace-switch-return-${locale}-${width}.png`),fullPage:false});
   trackSwitchActions=false;
   const roleSwitches=[];
   await openWorkspaceSwitcher();
   await page.getByRole('link',{name:ar?'فتح الصفحة الرئيسية للمدرب':'Open Trainer home',exact:true}).click();
   await page.waitForURL(`${origin}/${locale}/workspace/${trainerAcademy}/trainer/home`);
   await expect(page.getByRole('heading',{name:ar?'يومك جاهز':'Your day, ready',exact:true})).toBeVisible();
   await page.screenshot({path:join(evidence,`apex-workspace-switch-trainer-${locale}-${width}.png`),fullPage:false});
   roleSwitches.push('trainer academy B');
   await openWorkspaceSwitcher();
   const guardianLink='00000000-0000-4000-8000-000000000003';
   await page.route('**/api/guardians',async route=>{
    const body=route.request().postDataJSON();
    if(body.action!=='links')return route.fulfill({status:403,json:{error:'test_read_only'}});
    return route.fulfill({json:{data:{items:[{id:guardianLink,display_name:'Alex Demo',branch_name:'Main Demo Branch',academy_name:'Fictional Routing Academy'}],more:false}}});
   });
   await page.getByRole('link',{name:ar?'فتح مساحة ولي الأمر':'Open Guardian workspace',exact:true}).click();
   await page.waitForURL(base+'/guardian');
   await expect(page.getByRole('heading',{name:ar?'اللاعبون المرتبطون بك':'Your linked players',exact:true})).toBeVisible();
   await expect(page.getByText('Alex Demo',{exact:true})).toBeVisible();
   await expect(page.locator('main')).toContainText(ar?'الوصول الأسري':'Family access');
   await page.screenshot({path:join(evidence,`apex-workspace-switch-guardian-${locale}-${width}.png`),fullPage:false});
   roleSwitches.push('guardian academy A linked-player selection');
   await openWorkspaceSwitcher();
   await page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true}).click();
   await page.waitForURL(base+'/home');
   await expect(page.locator('.experience-session')).toBeVisible();
   roleSwitches.push('owner academy A return');
   assert.ok(['light','dark'].includes(platformThemeAtEntry));
   assert.ok(['light','dark'].includes(chooserThemeAfterPlatform));
   assert.ok(['light','dark'].includes(academyThemeAfterReturn));
   await page.goto(`${origin}/${locale}/workspace`);
   await expect(page.getByRole('link',{name:ar?'فتح الصفحة الرئيسية للمدرب':'Open Trainer home',exact:true})).toBeVisible();
   contextScenario='empty';
   await page.getByRole('button',{name:ar?'تحديث العرض':'Refresh view',exact:true}).click();
   await expect(page.getByText(ar?'لا توجد عضوية أكاديمية نشطة. استخدم دعوة صالحة من مسؤول الأكاديمية.':'No active academy membership. Use a valid invitation from your academy administrator.',{exact:true})).toBeVisible();
   await expect(page.getByRole('link',{name:ar?'فتح مساحة المنصة':'Open Platform workspace',exact:true})).toHaveCount(0);
   await expect(page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true})).toHaveCount(0);
   contextScenario='unavailable';
   await page.getByRole('button',{name:ar?'تحديث العرض':'Refresh view',exact:true}).click();
   await expect(page.getByRole('alert')).toBeVisible();
   await expect(page.getByRole('heading',{name:ar?'اختر مساحتك':'Choose your workspace',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:ar?'حاول مرة أخرى':'Try again',exact:true})).toBeVisible();
   contextScenario='normal';
   await page.getByRole('button',{name:ar?'حاول مرة أخرى':'Try again',exact:true}).click();
   await expect(page.getByRole('link',{name:ar?'فتح الصفحة الرئيسية للمدرب':'Open Trainer home',exact:true})).toBeVisible();
   contextScenario='denied';
   await page.getByRole('button',{name:ar?'تحديث العرض':'Refresh view',exact:true}).click();
   await expect(page.getByRole('alert')).toBeVisible();
   await expect(page.getByRole('link',{name:ar?'فتح الصفحة الرئيسية للمدرب':'Open Trainer home',exact:true})).toHaveCount(0);
   await expect(page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true})).toHaveCount(0);
   await expect(page.getByRole('heading',{name:ar?'اختر مساحتك':'Choose your workspace',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:ar?'التحقق من الصلاحية مجدداً':'Check access again',exact:true})).toBeVisible();
   contextScenario='normal';
   await page.getByRole('button',{name:ar?'التحقق من الصلاحية مجدداً':'Check access again',exact:true}).click();
   await expect(page.getByRole('link',{name:ar?'فتح الأكاديمية':'Open academy',exact:true})).toBeVisible();
   await setTheme(initialTheme);
   assert.deepEqual(errors,[]);
   checked.push({locale,width,calls,documents:docs.length,ownerTodayInspector:inspectorResults,ownerTodayErrorRecovery:{responseStatuses:ownerTodayRecoveryStatuses,message:failureMessage,paneStayedCollapsed:true,sessionListReturned:true},workspaceSwitch:{actions:switchActions,routes:[`/${locale}/workspace`,`/${locale}/platform`,base+'/home'],roleSwitches,memberships:['owner academy A','trainer academy B','guardian academy A'],lightDark:true,quickThemeToggle:'temporary preview; saved appearance persistence is a separate C5 check',themeAtRouteEntry:{platform:platformThemeAtEntry,chooserAfterPlatform:chooserThemeAfterPlatform,academyAfterReturn:academyThemeAfterReturn},localePreserved:true,emptyContext:true,unavailableRetry:true,deniedProjectionCleared:true},errors});
  }catch(e){await page.screenshot({path:join(evidence,'apex-shell-failure.png')});throw e;}
  finally{await page.close()}
 }
 await writeFile(join(evidence,'apex-shell.json'),JSON.stringify(checked,null,2));
 await writeFile(join(evidence,'workspace-switch.json'),JSON.stringify({
  status:'passed',runtime:process.version,sourceReceipt:'apex-inputs.json',
  scope:'actual Next production pages and product shell with fictional identity and read-only onboarding and experience API fixtures; no hosted identity or authorization claim',
  cases:checked.map(({locale,width,documents,workspaceSwitch,errors})=>({locale,width,documents,workspaceSwitch,errors})),
  screenshots:['apex-workspace-switch-list-{locale}-{width}.png','apex-workspace-switch-list-{locale}-{width}-dark.png','apex-workspace-switch-platform-{locale}-{width}.png','apex-workspace-switch-return-{locale}-{width}.png','apex-workspace-switch-trainer-{locale}-{width}.png','apex-workspace-switch-guardian-{locale}-{width}.png'],
 },null,2)+'\n');
 console.log('PASS Apex command, clean and dirty tab close, cancel and return in EN/AR at 360/1440');
}
