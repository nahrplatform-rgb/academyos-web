import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect} from '@playwright/test';

// SH02. Real routes and actions. Only allow fictional, scoped, read-only projections.
export async function checkPlayerRelationships(browser,origin,context,evidence){
 const results=[];
 for(const locale of ['en','ar'])for(const width of [1440,360]){
  const ar=locale==='ar', phone=width===360;
  const root=`${origin}/${locale}/workspace/${context.academy_id}/players`;
  const term=ar?'لاعبة':'Player';
  const items=Array.from({length:22},(_,i)=>({
   id:`00000000-0000-4000-8000-${String(2400+i).padStart(12,'0')}`,
   display_name:i===0?'Other':`${term} ${i} ${i===21?'ليلى لاعبة افتراضية ذات اسم طويل للاختبار':''}`.trim(),
   branch_name:i%2?context.branch_name:'Second Demo Branch',
  }));
  const player=items.at(-1);
  for(const [kind,section] of [['card','actions'],['guardians','actions'],['guardians','profile'],['card','profile']]){
   const guardian=kind==='guardians', key=`${kind}-${section}-${locale}-${width}`, paged=section==='profile';
   const page=await browser.newPage({viewport:{width,height:phone?844:1000}});
   page.setDefaultTimeout(5500);
   const errors=[],calls=[],docs=[],warnings=[],prefetches=new Set();
   page.on('response',response=>{
    if(response.status()===404&&response.request().headers()['next-router-prefetch']==='1')prefetches.add(new URL(response.url()).pathname);
   });
   let deny='',removed=false,gate,retry=false;
   const earlier=Array.from({length:25},(_,i)=>({...player,id:`00000000-0000-4000-8000-${String(1700+i).padStart(12,'0')}`,display_name:`${term} A${i}`}));
   const hold=action=>gate={action,release:Promise.withResolvers()};
   page.on('pageerror',err=>errors.push(err.message));
   page.on('console',msg=>{if(['error','warning'].includes(msg.type()))warnings.push([msg.type(),new URL(msg.location().url||origin).pathname,msg.text().slice(0,86)]);});
   page.on('request',req=>{if(req.isNavigationRequest()&&req.resourceType()==='document')docs.push(req.url());});
   await page.route('**/api/**',async route=>{
    const request=route.request(), path=new URL(request.url()).pathname;
    const body=request.postDataJSON(),action=body?.action;
    calls.push(action);
    assert.equal(body.academy,context.academy_id);
    assert.equal(path,action==='owner-list'?'/api/guardians':['context','card'].includes(action)?'/api/qr':'/api/people');
    if(action==='profile')assert.ok([earlier[0].id,player.id].includes(body.player));
    else if(['owner-list','card'].includes(action))assert.equal(body.player,player.id);
    if(gate?.action===action){await gate.release.promise;}
    if(retry && action==='profile'){retry=false;return route.fulfill({status:503,json:{error:'unavailable'}});}
    if(deny===action)return route.fulfill({status:403,json:{error:'denied'}});
    const reply=data=>route.fulfill({json:{data}});
    switch(action){
     case 'list':
      if(paged && !body.after)return reply({...context,items:earlier,more:true});
      if(paged)assert.equal(body.after,earlier.at(-1).id);
      return reply({...context,items:items.filter(row=>row.display_name.startsWith(body.query??'')&&!(removed&&row===player)),more:false});
     case 'profile':return reply({...[...earlier,...items].find(row=>row.id===body.player),version:1,archived:false});
     case 'owner-list':return reply({player,items:[],more:false});
     case 'context':return reply({owner:true,branch:context.branch_id,branch_name:context.branch_name,timezone:context.timezone,settings:{before:30,after:30}});
     case 'card':return reply({player:player.id,name:player.display_name,version:0,card:null,active:false,branch:context.branch_id});
     default:throw Error('Unexpected operating request');
    }
   });
   const query=page.locator('#player-search'),rows=page.locator('.people-directory tbody tr');
   const open=rows.last().getByRole('button');
   const profile=page.locator('.apex-profile-hero');
   const actions=page.locator(`#player-profile-tab-${section}`);
   const trigger=page.locator(`#player-profile-panel-${section} a[href$="/${kind}"]`);
   const back=page.getByRole('link',{name:ar?'العودة لملف اللاعب':'Back to player profile',exact:true});
   const panelBack=page.locator('.inspector-actions').getByRole('button').first();
   const position=()=>page.evaluate(()=>[document.querySelector('.workspace-center').scrollTop,scrollY]);
   const activate=target=>phone?target.click():target.press('Enter');
   const capture=async state=>{
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    await expect(page.locator('nextjs-portal')).toHaveCount(0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
    await page.screenshot({path:join(evidence,`${key}-${state}.png`)});
   };
   try{
    await page.goto(root);await expect(rows).toHaveCount(paged?25:22);
    if(ar!==paged)await page.locator('.theme-toggle:visible').first().click();
    if(kind==='guardians'&&section==='profile'&&(width===1440||phone)){
     const referenceTheme=await page.locator('html').getAttribute('data-theme');
     if(referenceTheme!=='light')await page.locator('.theme-toggle:visible').first().click();
     const first=rows.first().getByRole('button');
     await first.click();await expect(profile).toContainText(earlier[0].display_name);
     if(phone){
      const nav=page.locator('.workspace-bottom-nav'),more=nav.getByRole('button',{name:ar?'المزيد':'More',exact:true});
      assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),false,'S16 phone replay uses normal motion preference');
      await expect(nav).toBeVisible();await expect(nav.locator('a')).toHaveCount(4);await expect(more).toBeVisible();
      const hrefs=await nav.locator('a').evaluateAll(anchors=>anchors.map(anchor=>new URL(anchor.href).pathname));
      for(const suffix of ['/home','/calendar','/players','/staff'])assert.ok(hrefs.some(href=>href.endsWith(suffix)),`Owner phone navigation retains ${suffix}`);
      const geometry=await page.locator('dialog.workspace-detail-dialog').evaluate(dialog=>{
       const panel=dialog.getBoundingClientRect(),dock=document.querySelector('.workspace-dock').getBoundingClientRect(),toolbar=document.querySelector('.window-toolbar').getBoundingClientRect(),backdrop=getComputedStyle(dialog,'::backdrop');
       return {left:panel.left,right:panel.right,bottom:panel.bottom,dockTop:dock.top,dockHeight:dock.height,toolbarTop:toolbar.top,toolbarBottom:toolbar.bottom,position:getComputedStyle(dialog).position,modal:dialog.matches(':modal'),backdrop:backdrop.backgroundColor,backdropFilter:backdrop.backdropFilter};
      });
      assert.equal(geometry.position,'fixed');assert.equal(geometry.modal,false,'Selected profile remains a non-modal contextual panel');assert.ok(geometry.left>=4&&geometry.left<=8&&geometry.right<=356&&geometry.right>=352,'Owner phone profile uses the reference-width bottom sheet');
      assert.ok(geometry.bottom<=geometry.dockTop+1,'Profile sheet leaves the fixed bottom navigation visible');
      assert.ok(geometry.bottom-geometry.dockTop<2,'Profile sheet meets the fixed bottom navigation without a large gap');
      assert.ok(geometry.dockHeight<=68,`Selected profile leaves a single-row fixed dock: ${JSON.stringify(geometry)}`);
      await expect(page.locator('.workspace-dock .workspace-utilities')).toHaveCount(0);
      assert.equal(geometry.backdrop,'rgba(0, 0, 0, 0)','Profile selection does not dim or blur the directory and navigation');
      assert.equal(geometry.backdropFilter,'none','Profile selection preserves the visible directory and navigation');
     }
     await capture('reference-first-selected-light');
     const setSelectedTheme=async theme=>{
      if(await page.locator('html').getAttribute('data-theme')!==theme)await page.locator('.theme-toggle:visible').first().click();
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      await expect(phone?page.locator('dialog.workspace-detail-dialog'):page.locator('.workspace-inspector')).toBeVisible();
     };
     await setSelectedTheme('dark');
     await capture('reference-first-selected-dark');
     await setSelectedTheme('light');
     await panelBack.click();await expect(page).toHaveURL(root);await expect(first).toBeFocused();
     if(phone){
      await expect(page.locator('.workspace-dock .workspace-utilities')).toHaveCount(0);
      const returnedDock=await page.locator('.workspace-dock').boundingBox();
      assert.ok((returnedDock?.height ?? 0) <= 68, 'Directory phone dock remains a single row after closing profile');
      const more=page.locator('.workspace-bottom-nav').getByRole('button',{name:ar?'المزيد':'More',exact:true});
      await more.click();const drawer=page.locator('dialog.workspace-drawer');await expect(drawer).toBeVisible();
      await page.keyboard.press('Escape');await expect(drawer).not.toBeVisible();await expect(more).toBeFocused();
     }
     if(referenceTheme!=='light')await page.locator('.theme-toggle:visible').first().click();
    }
    await query.fill(term);
    if(paged){
     await expect.poll(()=>calls.filter(a=>a==='list').length).toBe(2);
     await page.getByRole('button',{name:ar?'الصفحة التالية':'Next page',exact:true}).click();
    }
    await expect(rows).toHaveCount(21);
    await open.click();await expect(profile).toContainText(player.display_name);
    if(!paged)await actions.click();await expect(trigger).toBeVisible();
    const scroll=await position();assert.ok(Math.max(...scroll)>0);
    await activate(trigger);await expect(page).toHaveURL(`${root}/${player.id}/${kind}`);
    const title=guardian?(ar?'دعوات أولياء الأمور':'Guardian appointments'):(ar?'بطاقة QR للاعب':'Player QR card');
    await expect(page.getByRole('heading',{name:title,exact:true}).first()).toBeAttached();
    await expect(page).toHaveTitle(guardian?/Guardians|أولياء أمور اللاعب/:/QR/);
    await expect(page.locator('body')).toContainText(player.display_name);
    await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
    await expect(page.locator('html')).toHaveAttribute('data-theme',ar!==paged?'dark':'light');
    await capture('opened');
    if(guardian){
     await expect(back).toBeVisible();
     await page.getByRole('button',{name:ar?'دعوة ولي أمر':'Invite guardian',exact:true}).click();
     const email=page.locator('input[type=email]');await email.fill('draft@example.invalid');
     if(phone)await panelBack.click();
     await back.click();
     const confirm=page.locator('dialog.confirm-dialog[open]');
     await confirm.getByRole('button').first().click();
     if(phone)await page.getByRole('button',{name:ar?'دعوة ولي أمر':'Invite guardian',exact:true}).click();
     await expect(email).toHaveValue('draft@example.invalid');
     if(phone)await panelBack.click();
    }
    const held=hold('profile');
    retry= !guardian && paged;
    await activate(guardian || (!phone && paged) ? back : panelBack);
    if(guardian)await page.locator('dialog.confirm-dialog[open]').getByRole('button').last().click();
    await expect(page).toHaveURL(root+'?player='+player.id);
    await expect.poll(()=>calls.at(-1)).toBe('profile');
    await expect(profile).toHaveCount(0);await expect(trigger).toHaveCount(0);
    held.release.resolve();gate=null;
    if (!guardian && paged){
     await expect(rows).toHaveCount(21);await expect(profile).toHaveCount(0);
     await page.getByRole('button',{name:ar?'إعادة تحميل الملف':'Retry loading profile',exact:true}).click();
    }
    await expect(profile).toContainText(player.display_name);
    await expect(rows).toHaveCount(21);await expect(query).toHaveValue(term);
    await expect(actions).toHaveAttribute('aria-selected','true');
    await expect(trigger).toBeFocused();await expect(trigger).toBeInViewport();
    await expect.poll(position).toEqual(scroll);
    await capture('returned');
    await panelBack.click();await expect(open).toBeFocused();await expect(page).toHaveURL(root);
    await expect.poll(position).toEqual(scroll);
    // Re-enter inside the old 45 s cache window. A revoked relationship must not flash.
    await open.click();await actions.click();
    const child=guardian?'owner-list':'card';deny=child;
    const refused=hold(child);const prior=calls.length;
    await trigger.click();await expect(page).toHaveURL(`${root}/${player.id}/${kind}`);
    await expect.poll(()=>calls.slice(prior).includes(child)).toBe(true);
    await expect(page.locator('body')).not.toContainText(player.display_name);
    refused.release.resolve();gate=null;
    await expect(page.getByRole('alert').first()).toBeAttached();
    await expect(page.locator('body')).not.toContainText(player.display_name);
    await capture('refused');
    if(guardian){
     removed=true;deny='';const count=calls.filter(x=>x==='profile').length;
     await back.click();await expect(rows).toHaveCount(20);
     await expect(query).toHaveValue(term);await expect(profile).toHaveCount(0);
     assert.equal(calls.filter(x=>x==='profile').length,count);
     await expect(page.locator('body')).not.toContainText(player.display_name);
    }else{
     deny='profile';await panelBack.click();
     await expect(page.getByRole('heading',{name:ar?'الصلاحية غير متاحة':'Access unavailable'})).toBeVisible();
     await expect(rows).toHaveCount(0);await expect(profile).toHaveCount(0);
     await expect(page.locator('body')).not.toContainText(player.display_name);
    }
    assert.equal(docs.length,1);assert.deepEqual(errors,[]);
    for (const [type,path,text] of warnings){
     if(type==='error'&&text.includes('404')&&prefetches.has(path)&&/\/(staff|attendance\/scan|billing|gallery|support|development)$/.test(path))continue;
     if(type==='error'&&text.includes('403')&&['/api/people','/api/guardians','/api/qr'].includes(path))continue;
     if(type==='error'&&text.includes('503')&&path==='/api/people'&&!guardian&&paged)continue;
     assert.fail(`Unexpected browser ${type}: ${path} ${text}`);
    }
    results.push({key,motionPreference:'no-preference',scroll,calls,documents:docs.length,warnings});
   }catch(error){await page.screenshot({path:join(evidence,key+'-failure.png')});throw error;}
   finally{gate?.release.resolve();await page.close();}
  }
 }
 await writeFile(join(evidence,'relationships.json'),JSON.stringify(results,null,2));
 console.log('PASS scoped Guardian and QR return, held and denied reads, removed row, draft retention and focus EN/AR 1440/360');
}
