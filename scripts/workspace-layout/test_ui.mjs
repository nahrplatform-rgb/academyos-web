// Actual shared shell/panes with long fictional content. Structural UI evidence only.
import {build} from 'esbuild';import {chromium,expect} from '@playwright/test';import assert from 'node:assert/strict';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve} from 'node:path';import {tmpdir} from 'node:os';
const root=resolve(import.meta.dirname,'../..'),mode=process.env.UI_REACT_MODE==='development'?'development':'production';
const source=`import React,{useState} from 'react';import{createRoot}from'react-dom/client';import {RegisterAccountContext} from '${root}/apps/web/src/components/register-account-context.tsx';import Shell from '${root}/apps/web/src/components/workspace-shell.tsx';import Panes from '${root}/apps/web/src/components/workspace-panes.tsx';function App(){const params=new URLSearchParams(location.search),ar=params.has('ar'),role=params.get('role')||undefined,anon=params.has('anon'),withHistory=params.has('history'),shortInspector=params.has('short');const[selected,setSelected]=useState(null),[draft,setDraft]=useState('');const t=(a,b)=>ar?b:a;const historyProps=withHistory?{history:[{id:'h0',label:t('Overview','نظرة عامة'),onSelect:()=>setSelected(0)},{id:'h1',label:t('Detail 1','تفصيل 1'),onSelect:()=>setSelected(1)}],canForward:true,onForward:()=>setSelected(s=>s===null?0:s+1)}:{};const [actor,setActor]=useState(params.get('actor')||'user_fictional');window.changeActor=setActor;return <RegisterAccountContext value={anon?null:params.has('controlled')?{subject:actor,controlled:true,allowed:true,signingOut:false,cleanupFailed:false,manage:()=>window.fixtureAccountActions.push('manage'),signOut:locale=>window.fixtureAccountActions.push('signout:'+locale)}:{subject:actor}}><Shell role={role} onNavigate={e=>{if(params.has('guard'))e.preventDefault();}} locale={ar?'ar':'en'} context="Fictional Academy" title={t('Workspace layout','تخطيط مساحة العمل')} homeHref="#home" languageHref="#language" account={anon?undefined:<button className="workspace-icon-button" aria-label="Fictional account"><span aria-hidden="true">A</span></button>} navigation={role?[{href:'/'+(ar?'ar':'en')+'/workspace/00000000-0000-4000-8000-000000000001/'+(params.get('section')||'programs'),label:'Existing task',current:true}]:Array.from({length:30},(_,i)=>({href:'#nav-'+i,label:t('Navigation '+i,'التنقل '+i)}))}><Panes arabic={ar} selected={selected!==null} selectionKey={String(selected)} title={t('Selected record','السجل المختار')} onBack={()=>setSelected(null)} {...historyProps} inspector={<>{Array.from({length:shortInspector?3:60},(_,i)=><p key={i}>Fictional detail {i}</p>)}</>}><h1>{t('Long working list','قائمة العمل الطويلة')}</h1><label>{t('Draft note','ملاحظة مسودة')}<input value={draft} onChange={event=>setDraft(event.target.value)}/></label>{Array.from({length:100},(_,i)=><p key={i}><button onClick={()=>setSelected(i)}>Record {i}</button></p>)}</Panes></Shell></RegisterAccountContext>}createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);`;
const compiled=await build({stdin:{contents:source,resolveDir:root,loader:'tsx'},bundle:true,write:false,jsx:'automatic',plugins:[{name:'test-link',setup(b){b.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'test'}));b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='navigation'?`export const usePathname=()=>location.pathname;export const useParams=()=>({locale:location.pathname.split('/')[1]||'en'});export function useRouter(){return{push:url=>window.location.assign(url),replace:url=>window.location.replace(url),refresh:()=>{}}}`:`import React from 'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}`,loader:'tsx',resolveDir:root}));}}],define:{'process.env.NODE_ENV':JSON.stringify(mode)}});
const css=await readFile(root+'/apps/web/src/app/globals.css','utf8');
const markSvg=await readFile(root+'/apps/web/public/brand/academy-mark.svg','utf8');
const apiAppearanceRequests=[];
const server=createServer((req,res)=>{if(req.url?.startsWith('/api/appearance'))apiAppearanceRequests.push(req.url);if(req.url==='/brand/academy-mark.svg'){res.setHeader('Content-Type','image/svg+xml');res.end(markSvg);return;}res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript':'text/html');res.end(req.url==='/bundle.js'?compiled.outputFiles[0].text:`<!doctype html><html lang="${req.url.includes('ar')?'ar':'en'}"><title>Fictional workspace</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script src="/bundle.js"></script>`);});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch(),page=await browser.newPage({viewport:{width:1440,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));const out=resolve(process.env.UI_EVIDENCE_DIR??resolve(tmpdir(),'academyos-layout-ui'));await mkdir(out,{recursive:true});
async function open(ar=false){await page.goto(`http://127.0.0.1:${server.address().port}/?${ar?'ar':''}`);await page.getByRole('heading',{level:1}).waitFor();}
async function reset(){await page.locator('.layout-menu summary').click();await page.getByRole('button',{name:/Reset layout|إعادة ضبط التخطيط/,exact:true}).click();await page.locator('.layout-menu summary').click();}
try{
 for(const ar of [false,true]){
 await page.setViewportSize({width:1440,height:600});await open(ar);await reset();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),true,'Desktop document must not grow with its columns');
 await page.locator('.workspace-center').evaluate(e=>e.scrollTop=600);await page.locator('.workspace-inspector').evaluate(e=>e.scrollTop=350);
 assert.equal(await page.locator('.workspace-center').evaluate(e=>e.scrollTop),600);assert.equal(await page.locator('.workspace-inspector').evaluate(e=>e.scrollTop),350);assert.equal(await page.locator('.workspace-nav-body').evaluate(e=>e.scrollTop),0);assert.equal(await page.evaluate(()=>scrollY),0);
 await page.locator('.workspace-nav-body').evaluate(e=>e.scrollTop=250);assert.equal(await page.locator('.workspace-center').evaluate(e=>e.scrollTop),600);
 const divider=page.getByRole('separator',{name:ar?'تغيير عرض التفاصيل':'Resize details',exact:true});await divider.focus();await divider.press('End');await expect(divider).toHaveAttribute('aria-valuenow','420');await divider.press('Home');await expect(divider).toHaveAttribute('aria-valuenow','260');await divider.press(ar?'ArrowRight':'ArrowLeft');await expect(divider).toHaveAttribute('aria-valuenow','276');
 const box=await divider.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+50);await page.mouse.down();await page.mouse.move(box.x+(ar?100:-100),box.y+50);await page.mouse.up();assert.ok(Number(await divider.getAttribute('aria-valuenow'))>350);
 const draft=page.getByRole('textbox',{name:ar?'ملاحظة مسودة':'Draft note',exact:true});
 await draft.fill('Retained draft');
 await page.locator('.workspace-center').evaluate(e=>e.scrollTop=600);
 const toggle=page.getByRole('button',{name:ar?'إخفاء التفاصيل':'Hide details',exact:true}),toggleBox=await toggle.boundingBox();assert.ok(toggleBox.width>=44&&toggleBox.height>=44);await expect(page.locator('.workspace-inspector .inspector-heading').getByRole('button',{name:ar?'إخفاء التفاصيل':'Hide details',exact:true})).toBeVisible();await page.mouse.click(toggleBox.x+toggleBox.width/2,toggleBox.y+toggleBox.height/2);await expect(page.locator('.workspace-inspector')).toBeHidden();assert.equal(await page.locator('.workspace-center').evaluate(e=>e.scrollTop),600);const show=page.getByRole('button',{name:ar?'إظهار التفاصيل':'Show details',exact:true}),showBox=await show.boundingBox();assert.ok(showBox.width>=44&&showBox.height>=44);await expect(show).toBeFocused();await page.mouse.click(showBox.x+showBox.width/2,showBox.y+showBox.height/2);await expect(page.locator('.inspector-heading h2')).toBeFocused();
 await expect(draft).toHaveValue('Retained draft');
 assert.equal(await page.locator('.workspace-center').evaluate(e=>e.scrollTop),600);
 await expect(page.locator('.workspace-center').getByRole('button',{name:/^(Hide details|Show details|إخفاء التفاصيل|إظهار التفاصيل)$/})).toHaveCount(0);
 await page.locator('.layout-menu summary').click();await page.getByRole('button',{name:ar?'تصغير التنقل':'Compact navigation',exact:true}).click();await expect(page.locator('.app-scene')).toHaveAttribute('data-navigation','compact');await page.locator('.layout-menu summary').click();
 await page.reload();await expect(page.locator('.app-scene')).toHaveAttribute('data-navigation','compact');const prefs=JSON.parse(await page.evaluate(()=>localStorage.getItem('academyos:layout:v1')));assert.deepEqual(Object.keys(prefs).sort(),['compact','detailsHidden','inspectorWidth','navigationHidden','navigationWidth']);
 await reset();await expect(page.locator('.app-scene')).toHaveAttribute('data-navigation','expanded');await expect(divider).toHaveAttribute('aria-valuenow','276');
 const navigation=page.getByRole('separator',{name:ar?'تغيير عرض التنقل':'Resize navigation',exact:true});
 await expect(navigation).toHaveAttribute('aria-valuenow','220');
 await navigation.press(ar?'ArrowLeft':'ArrowRight');
 await expect(navigation).toHaveAttribute('aria-valuenow','236');
 const navigationBox=await navigation.boundingBox();
 await page.mouse.move(navigationBox.x+navigationBox.width/2,navigationBox.y+60);
 await page.mouse.down();await page.mouse.move(navigationBox.x+(ar?-60:60),navigationBox.y+60);await page.mouse.up();
 assert.ok(Number(await navigation.getAttribute('aria-valuenow'))>280);
 await navigation.press('End');await expect(navigation).toHaveAttribute('aria-valuenow','336');
 await page.getByRole('button',{name:ar?'إخفاء التنقل':'Hide navigation',exact:true}).click();
 await expect(page.locator('.workspace-nav-body')).toBeHidden();
 await expect(page.locator('.workspace-sidebar .workspace-utilities')).toBeVisible();
 assert.ok((await page.locator('.workspace-sidebar').boundingBox()).width<=64);
 await expect(navigation).toBeHidden();
 await page.getByRole('button',{name:ar?'إظهار التنقل':'Show navigation',exact:true}).click();
 await expect(navigation).toHaveAttribute('aria-valuenow','336');
 await navigation.press('Enter');await expect(navigation).toHaveAttribute('aria-valuenow','220');
 const appearance=page.getByRole('button',{name:ar?'الوضع الداكن':'Dark mode',exact:true});
 await expect(appearance).toBeVisible();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
 await appearance.click();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');
 await page.getByRole('button',{name:ar?'الوضع الفاتح':'Light mode',exact:true}).click();
 await page.screenshot({path:resolve(out,`desktop-${ar?'ar':'en'}.png`)});
 const retained=await page.getByRole('button',{name:'Record 4',exact:true}).elementHandle();await retained.focus();await page.setViewportSize({width:1024,height:700});await expect(page.getByRole('button',{name:ar?'التفاصيل والسياق':'Details & context',exact:true})).toBeVisible();assert.equal(await retained.evaluate(e=>e.isConnected),true,'Breakpoint must retain the working-list DOM');await expect(page.getByRole('button',{name:'Record 4',exact:true})).toBeFocused();await page.setViewportSize({width:1440,height:600});await expect(divider).toBeVisible();assert.equal(await retained.evaluate(e=>e.isConnected),true);await expect(page.getByRole('button',{name:'Record 4',exact:true})).toBeFocused();
 for(const width of [1280,1024,768,720,390,360,320]){await page.setViewportSize({width,height:700});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`${width} overflow`);if(width<1280)await expect(divider).toBeHidden();if(width<768){assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),'Phone retains natural page scroll');const record=page.getByRole('button',{name:'Record 4',exact:true});await record.click();const sheet=page.locator('dialog.workspace-detail-dialog[open]');await expect(sheet).toBeVisible();await expect(sheet.locator('h2')).toBeFocused();await sheet.press('Escape');await expect(sheet).toHaveCount(0);await expect(record).toBeFocused();}}
 }
 for(const role of ['owner','trainer','guardian']) for(const ar of [false,true]) {
  await page.setViewportSize({width:1440,height:800});
  await page.goto(`http://127.0.0.1:${server.address().port}/?role=${role}&guard=1${ar?'&ar':''}`);
  const sidebar=page.locator('.workspace-sidebar');
  await expect(sidebar.locator('.workspace-identity')).toContainText('Fictional Academy');
  await expect(page.locator('.window-toolbar')).toBeHidden();
  await expect(sidebar.getByRole('link',{name:ar?'تبديل مساحة العمل':'Switch workspace',exact:true})).toBeVisible();
  const menu=sidebar.locator('.workspace-navigation');
  assert.equal(await menu.getByRole('link',{name:ar?'تبديل مساحة العمل':'Switch workspace',exact:true}).count(),0,'Switching is outside daily task navigation');
  const targets=await menu.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
  assert.ok(targets.every(h => !/^\/(?:en|ar)\/platform(?:\/|$)/.test(h)), 'Academy navigation never adds Platform administration');
  const planLinks = targets.filter(h => h.endsWith('/platform-plan'));
  assert.deepEqual(planLinks, [],
    'Academy billing links stay in the current Academy Owner workspace');
  if(role!=='owner')assert.ok(targets.every(h=>h.includes('/'+role+'/')||role==='trainer'&&h.endsWith('/development')),'Recipient menu stays role-specific');
  const before=page.url();await sidebar.getByRole('link',{name:ar?'تبديل مساحة العمل':'Switch workspace',exact:true}).click();assert.equal(page.url(),before,'Switch respects the domain navigation guard');
  await page.getByRole('link',{name:ar?'AcademyOS — رئيسية مساحة العمل':'AcademyOS workspace home',exact:true}).click();assert.equal(page.url(),before,'Workspace brand respects the domain navigation guard');
  await page.setViewportSize({width:390,height:800});
  const openMenu=page.getByRole('button',{name:ar?'القائمة':'Menu',exact:true});
  const drawer=page.locator('.workspace-drawer');
  const toolbar=page.locator('.window-toolbar');
  await expect(toolbar.getByRole('link',{name:ar?'English':'العربية',exact:true})).toBeVisible();
  await expect(toolbar.getByRole('button',{name:'Fictional account',exact:true})).toBeVisible();
  await expect(toolbar.locator('.workspace-connection')).toContainText(ar?'متصل':'Online');
  await openMenu.press('Enter');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('.workspace-identity')).toContainText('Fictional Academy');
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(openMenu).toBeFocused();
  const footer=page.locator('.workspace-dock');
  await expect(footer.locator('.workspace-utilities')).toHaveCount(0);
  await expect(page.getByRole('link',{name:ar?'English':'العربية',exact:true})).toHaveCount(1);
  assert.ok(((await footer.boundingBox())?.height ?? 0) <= 68, 'Phone dock stays a single navigation row');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Phone navigation must reflow');
  if (role!=='owner') {
   for (const width of [390,360,320]) {
    await page.setViewportSize({width,height:844});
    const links=footer.locator('.workspace-bottom-nav a');
    await expect(links).toHaveCount(targets.length);
    const rendered=await links.evaluateAll(nodes=>nodes.map(a=>{
     const label=a.querySelector('span'), box=a.getBoundingClientRect();
     return {label:label.textContent,href:a.getAttribute('href'),fits:label.scrollWidth<=label.clientWidth+1 &&
       a.scrollHeight<=a.clientHeight+1 && box.left>=0 && box.right<=innerWidth && box.width>=44 && box.height>=44};
    }));
    assert.deepEqual(rendered.map(x=>x.href),targets);
    assert.deepEqual(rendered.filter(x=>!x.fits),[],`Clipped ${role} links at ${width} (${ar?'AR':'EN'})`);
   }
  }
  if(role==='owner'){await page.goto(`http://127.0.0.1:${server.address().port}/?role=owner&section=players/00000000-0000-4000-8000-000000000002/guardians${ar?'&ar':''}`);await expect(page.locator('.workspace-sidebar .workspace-navigation a[aria-current=page]')).toHaveAttribute('href',`/${ar?'ar':'en'}/workspace/00000000-0000-4000-8000-000000000001/players`);assert.deepEqual(await page.locator('.workspace-sidebar .workspace-navigation a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),targets,'Owner menus stay consistent across task families');}
 }
 const anonApiBaseline=apiAppearanceRequests.length;
 for(const ar of [false,true]){
  await page.setViewportSize({width:1440,height:800});
  await page.goto(`http://127.0.0.1:${server.address().port}/?anon=1&history=1${ar?'&ar':''}`);
  await page.getByRole('heading',{level:1}).waitFor();
  await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
  await page.reload();
  await page.getByRole('heading',{level:1}).waitFor();

  const brandMark=page.locator('.workspace-sidebar .brand .mark img[src="/brand/academy-mark.svg"]');
  await expect(brandMark).toBeVisible();
  assert.equal(await brandMark.evaluate(img=>img.complete&&img.naturalWidth>0),true,'Brand mark SVG loads cleanly');

  const topbar=page.locator('.apex-topbar');
  const tabsNav=topbar.locator('nav.tabs');
  await expect(tabsNav).toBeVisible();
  await expect(tabsNav.locator('.tab.active')).toHaveCount(1);
  await expect(tabsNav.locator('.tab.active a[aria-current="page"]')).toBeVisible();

  const searchTrigger=topbar.locator('.search');
  const cmdDialog=page.locator('dialog.modal.cmd');
  const cmdInput=cmdDialog.locator('input[type="search"]');
  await page.keyboard.press('Control+k');
  await expect(cmdDialog).toBeVisible();
  await expect(cmdInput).toBeFocused();
  await cmdInput.press('Escape');
  await expect(cmdDialog).not.toBeVisible();
  await expect(searchTrigger).toBeFocused();

  await searchTrigger.click();
  await expect(cmdDialog).toBeVisible();
  await expect(cmdInput).toBeFocused();
  await expect(cmdDialog.locator('[role="option"]')).toHaveCount(30);
  await cmdInput.fill('12');
  await expect(cmdDialog.locator('[role="option"]')).toHaveCount(1);
  await expect(cmdDialog.locator('[role="option"]').first()).toContainText(ar?'التنقل 12':'Navigation 12');
  await cmdInput.fill('zzz-no-match');
  await expect(cmdDialog.locator('[role="option"]')).toHaveCount(0);
  await expect(cmdDialog.locator('.empty')).toBeVisible();
  await cmdInput.fill('');
  await expect(cmdDialog.locator('[role="option"]')).toHaveCount(30);
  await cmdInput.press('ArrowDown');
  await expect(cmdDialog.locator('[role="option"]').nth(1)).toHaveAttribute('aria-selected','true');
  await cmdInput.press('Escape');
  await expect(cmdDialog).not.toBeVisible();
  await expect(searchTrigger).toBeFocused();

  const appearanceBtn=topbar.locator('button.apex-appearance-btn');
  await appearanceBtn.click();
  const studio=page.getByRole('dialog',{name:ar?'استوديو المظهر':'Appearance studio',exact:true});
  await expect(studio).toBeVisible();
  await expect(studio.locator('.preset-tile')).toHaveCount(6);
  await expect(studio.locator('.material-tile')).toHaveCount(4);
  await expect(studio.locator('.color-grid input[type="color"]')).toHaveCount(7);

  await studio.getByRole('button',{name:new RegExp(ar?'Apex الليلي':'Apex Midnight')}).click();
  await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('body')).toHaveClass(/\bdark\b/);

  await studio.getByRole('button',{name:new RegExp(ar?'Apex الفاتح':'Apex Light')}).click();
  await expect(page.locator('body')).toHaveAttribute('data-preset','light');
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.locator('body')).not.toHaveClass(/\bdark\b/);

  await studio.getByRole('button',{name:ar?'مطفي':'Matte',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-material','Matte');

  await studio.locator('.color-grid input[type="color"]').first().fill('#112233');
  await expect(page.locator('body')).toHaveAttribute('data-custom-accent','');

  await studio.getByRole('button',{name:ar?'استعادة Signature':'Restore Signature',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-preset','signature');
  await expect(page.locator('body')).toHaveAttribute('data-rail','carbon');
  await expect(page.locator('body')).toHaveAttribute('data-material','Liquid glass');
  await expect(page.locator('body')).toHaveAttribute('data-contrast','Bold');
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.locator('body')).not.toHaveClass(/\bdark\b/);
  assert.equal(await page.evaluate(()=>document.body.hasAttribute('data-custom-accent')),false);

  await studio.getByRole('button',{name:ar?'تم':'Done',exact:true}).click();
  await expect(studio).toHaveCount(0);
  await expect(appearanceBtn).toBeFocused();

  await appearanceBtn.click();
  await expect(studio).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(studio).toHaveCount(0);

  await page.getByRole('button',{name:'Record 4',exact:true}).click();
  const panes=page.locator('.workspace-panes');
  await expect(panes).toHaveClass(/\bpane-selected\b/);
  await page.getByRole('button',{name:ar?'التالي':'Forward',exact:true}).click();

  const pinBtn=page.getByRole('button',{name:ar?'تثبيت اللوحة':'Pin panel',exact:true});
  await expect(pinBtn).toHaveAttribute('aria-pressed','false');
  await pinBtn.click();
  const unpinBtn=page.getByRole('button',{name:ar?'إلغاء تثبيت اللوحة':'Unpin panel',exact:true});
  await expect(unpinBtn).toHaveAttribute('aria-pressed','true');
  await expect(panes).toHaveAttribute('data-pinned','true');
  await page.locator('.inspector-heading h2').focus();
  await page.keyboard.press('Escape');
  await expect(panes).toHaveClass(/\bpane-selected\b/);
  await unpinBtn.click();
  await expect(pinBtn).toHaveAttribute('aria-pressed','false');
  await expect(panes).toHaveAttribute('data-pinned','false');
  await page.locator('.inspector-heading h2').focus();
  await page.keyboard.press('Escape');
  await expect(panes).not.toHaveClass(/\bpane-selected\b/);

  const expandBtn=page.getByRole('button',{name:ar?'توسيع اللوحة':'Expand panel',exact:true});
  await expect(expandBtn).toHaveAttribute('aria-pressed','false');
  await expandBtn.click();
  const standardBtn=page.getByRole('button',{name:ar?'عرض قياسي':'Standard width',exact:true});
  await expect(standardBtn).toHaveAttribute('aria-pressed','true');
  assert.ok(Number.parseInt(await panes.evaluate(el=>el.style.getPropertyValue('--inspector-width')),10)>276);
  await standardBtn.click();
  await expect(expandBtn).toHaveAttribute('aria-pressed','false');

  for(const width of [390,360,320]){
   await page.setViewportSize({width,height:700});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`Wave1 ${width} overflow`);
  }
  await page.setViewportSize({width:390,height:700});
  await appearanceBtn.click();
  await expect(studio).toBeVisible();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Studio 390 overflow');
  await page.keyboard.press('Escape');
  await expect(studio).toHaveCount(0);

  await page.setViewportSize({width:1440,height:800});
  await page.goto(`http://127.0.0.1:${server.address().port}/?role=owner&section=home&anon=1${ar?'&ar':''}`);
  await page.getByRole('heading',{level:1}).waitFor();
  await page.goto(`http://127.0.0.1:${server.address().port}/?role=owner&section=players&anon=1${ar?'&ar':''}`);
  await page.getByRole('heading',{level:1}).waitFor();
  await expect(tabsNav.locator('.tab')).toHaveCount(2);
  await expect(tabsNav.locator('.tab.active a[aria-current="page"]')).toHaveAttribute('href',`/${ar?'ar':'en'}/workspace/00000000-0000-4000-8000-000000000001/players`);
  await tabsNav.locator('.tab').first().getByRole('button').click();
  await expect(tabsNav.locator('.tab')).toHaveCount(1);
  await expect(tabsNav.locator('.tab button')).toHaveCount(0);

  await searchTrigger.click();
  await expect(cmdDialog).toBeVisible();
  const cmdHrefs=await cmdDialog.locator('[role="option"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')||''));
  assert.ok(cmdHrefs.length>0&&cmdHrefs.every(h=>!/^\/(?:en|ar)\/platform(?:\/|$)/.test(h)),'Command search never leaks platform routes');
  await page.keyboard.press('Escape');

  await page.goto(`http://127.0.0.1:${server.address().port}/?anon=1&history=1&short=1${ar?'&ar':''}`);
  await page.getByRole('heading',{level:1}).waitFor();
  const historyNav=page.getByRole('navigation',{name:ar?'مسار التفاصيل':'Inspector history',exact:true});
  await expect(historyNav).toBeVisible();
  await historyNav.getByRole('button',{name:ar?'تفصيل 1':'Detail 1',exact:true}).click();
  await expect(page.locator('.workspace-panes')).toHaveClass(/\bpane-selected\b/);
  // Explicit saves must survive reload. A failed personal-list write leaves a retryable draft.
  const draft = page.getByRole('textbox',{name:ar?'ملاحظة مسودة':'Draft note',exact:true});
  await draft.fill('Draft retained across appearance changes');
  await appearanceBtn.click();
  const appearanceName = studio.getByRole('textbox',{name:ar?'اسم المظهر':'Appearance name',exact:true});
  const save = studio.getByRole('button',{name:ar?'حفظ جديد':'Save new',exact:true});
  const update = studio.getByRole('button',{name:ar?'تحديث المظهر المحدد':'Update selected appearance',exact:true});
  const personal = studio.locator('.personal-row');
  const notice = studio.locator('.studio-notice');
  const blockPersonal = () => page.evaluate(()=>{
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'academy-apex-personal-v2:browser') throw new DOMException('Synthetic quota','QuotaExceededError');
      return write.call(this,key,value);
    };
    window.restorePersonalWrites = () => { Storage.prototype.setItem = write; };
  });
  const retry = () => page.evaluate(()=>window.restorePersonalWrites());
  const failed = ar?'تعذّر حفظ التغيير في هذا المتصفح':'Could not save the change on this browser';
  await appearanceName.fill('My fixture');
  await blockPersonal();
  await save.click();
  await expect(notice).toContainText(failed);
  await expect(personal).toHaveCount(0);
  await expect(appearanceName).toHaveValue('My fixture');
  await retry();
  await save.click();
  await expect(personal).toHaveCount(1);
  await expect(notice).toContainText(ar?'تم الحفظ في هذا المتصفح':'Saved on this browser');
  await save.click();
  await expect(notice).toContainText(ar?'هذا الاسم مستخدم':'That name is already in use');
  await appearanceName.fill('Revised fixture');
  await blockPersonal();
  await update.click();
  await expect(notice).toContainText(failed);
  await expect(personal).toContainText('My fixture');
  await retry();
  await update.click();
  await expect(personal).toContainText('Revised fixture');
  await page.keyboard.press('Escape');
  await expect(appearanceBtn).toBeFocused();
  await expect(draft).toHaveValue('Draft retained across appearance changes');
  await page.reload();
  await appearanceBtn.click();
  await personal.getByRole('button').first().click();
  await expect(appearanceName).toHaveValue('Revised fixture');
  const remove = personal.getByRole('button',{name:ar?'حذف Revised fixture':'Delete Revised fixture',exact:true});
  await remove.click();
  await personal.getByRole('button',{name:ar?'إلغاء':'Cancel',exact:true}).click();
  await expect(personal).toHaveCount(1);
  await remove.click();
  const confirm = personal.getByRole('button',{name:ar?'حذف':'Confirm',exact:true});
  await blockPersonal();
  await confirm.click();
  await expect(notice).toContainText(failed);
  await expect(personal).toHaveCount(1);
  await retry();
  await confirm.click();
  await expect(personal).toHaveCount(0);
  await page.reload();
  await appearanceBtn.click();
  await expect(studio).toBeVisible();
  await expect(personal).toHaveCount(0);
  await page.keyboard.press('Escape');
 }
 // Studio controls and first viewport, with local-only settings and a real task draft.
 for(const ar of [false,true]) {
  const locale=ar?'ar':'en';
  await page.goto(`http://127.0.0.1:${server.address().port}/${locale}/?anon=1${ar?'&ar':''}`);
  await expect(page).toHaveTitle('Fictional workspace');
  await expect(page.getByRole('heading',{level:1})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
  const trigger=page.locator('.apex-topbar .apex-appearance-btn');
  const draft=page.getByRole('textbox',{name:ar?'ملاحظة مسودة':'Draft note'});
  await draft.fill('Fictional draft 32');
  await trigger.click();
  const studio=page.locator('.signature-studio');
  const restore=studio.getByRole('button',{name:ar?'استعادة Signature':'Restore Signature',exact:true});
  await restore.click();
  for(const [width,height] of [[1440,960],[1440,900],[360,844],[320,640],[720,450]]) {
   await page.setViewportSize({width,height});
   for(const [index,preset,theme] of [[0,'signature','light'],[3,'midnight','dark']]) {
    await studio.locator('.preset-tile').nth(index).click();
    await expect(page.locator('body')).toHaveAttribute('data-preset',preset);
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await studio.locator('.studio-body').evaluate(e=>e.scrollTop=0);
    await page.screenshot({path:resolve(out,`studio-${locale}-${width}x${height}-${theme}.png`)});
    const box=await studio.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=width+1 && box.y+box.height<=height+1,JSON.stringify(box));
    const clipped=await studio.evaluate(el=>[el, ...el.querySelectorAll('.studio-body, button, .color-tile, .studio-footer, .studio-choice, .personal-save')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
    assert.deepEqual(clipped,[],`${locale} ${width} ${theme} ${JSON.stringify(clipped)}`);
    await expect(studio.locator('.studio-footer button').last()).toBeInViewport();
   }
  }
  await page.setViewportSize({width:360,height:844});
  for (const [i,key] of ['signature','light','hybrid','midnight','pit','hours'].entries()) {
   const tile=studio.locator('.preset-tile').nth(i);
   await tile.click();await expect(tile).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('body')).toHaveAttribute('data-preset',key);
  }
  for(const [i,mat] of ['Titanium','Liquid glass','Atmospheric','Matte'].entries()){
   await studio.locator('.material-tile').nth(i).click();
   await expect(page.locator('body')).toHaveAttribute('data-material',mat);
  }
  for(const [i,value] of ['15','65'].entries()){
   const slider=studio.locator('input[type=range]').nth(i);
   await slider.fill(value);await expect(slider).toHaveValue(value);
  }
  const choices=studio.locator('.studio-choice');
  for(const [i,choice] of [0,0,1,0].entries())await choices.nth(i).getByRole('button').nth(choice).click();
  await expect(page.locator('body')).toHaveAttribute('data-density','comfortable');
  await expect(page.locator('body')).toHaveAttribute('data-rail','light');
  await expect(page.locator('body')).toHaveAttribute('data-contrast','Soft');
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  for(const [i,slot] of ['accent','chart','highlight','signal','glacier','lilac','champagne'].entries()) {
   const value=i===0?'#ffffff':`#12345${i}`;
   await studio.locator('input[type=color]').nth(i).fill(value);
   await expect.poll(()=>page.evaluate(slot=>document.documentElement.style.getPropertyValue('--'+slot),slot)).toBe(value);
  }
  const done=studio.getByRole('button',{name:ar?'تم':'Done',exact:true});
  const colors=()=>done.evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]);
  await expect.poll(colors).toEqual(['rgb(255, 255, 255)','rgb(0, 0, 0)']);
  await studio.locator('input[type=color]').first().fill('#000000');
  await expect.poll(colors).toEqual(['rgb(0, 0, 0)','rgb(255, 255, 255)']);
  await restore.click();
  assert.deepEqual(await page.evaluate(()=>[document.body.dataset.density,document.body.dataset.rail,document.documentElement.style.getPropertyValue('--glass'),document.documentElement.style.getPropertyValue('--intensity')]),['compact','carbon','0.85','90%']);
  await done.click();await expect(trigger).toBeFocused();await expect(draft).toHaveValue('Fictional draft 32');
 }
 assert.equal(apiAppearanceRequests.length,anonApiBaseline,'Anonymous fixture mode makes zero /api/appearance requests');
 await page.setViewportSize({width:1440,height:900});
 // Controlled account transport. A held GET may not replace a newer local choice.
 for (const ar of [false,true]) {
  let waiting=false, writes=0;
  const sent=[];
  const existing={id:'p1',name:'Account only',appearance:{key:'hybrid'}};
  const release = Promise.withResolvers();
  const accountRoute = async route => {
   if (route.request().method()==='GET') {
    waiting=true;
    await release.promise;
    return route.fulfill({json:{data:{activeAppearance:{key:'light'},savedAppearances:[existing]}}});
   }
   assert.equal(route.request().method(),'PUT');
   writes++;
   sent.push(route.request().postDataJSON());
   return route.fulfill(writes===1 ? {status:503,json:{error:'unavailable'}} : {json:{data:sent.at(-1)}});
  };
  await page.route('**/api/appearance',accountRoute);
  try {
   await open(ar);
   const trigger = page.locator('.apex-topbar .apex-appearance-btn');
   await trigger.click();
   await expect.poll(()=>waiting).toBe(true);
   const studio=page.locator('.signature-studio');
   await studio.getByRole('button',{name:new RegExp(ar?'Apex الليلي':'Apex Midnight')}).click();
   await page.screenshot({path:resolve(out,`pending-${ar?'ar':'en'}.png`)});
   const received = page.waitForResponse(r=>r.url().endsWith('/api/appearance') && r.request().method()==='GET');
   release.resolve();
   await (await received).finished();
   const warning = studio.getByRole('alert');
   await expect(warning).toContainText(ar?'تعذّر تأكيد المظهر في حسابك':'Account sync could not be confirmed');
   await expect(page.locator('body')).toHaveAttribute('data-preset','midnight');
   await studio.getByRole('button',{name:ar?'استعادة Signature':'Restore Signature',exact:true}).click();
   await expect(warning).toHaveCount(0);
   assert.equal(writes,2);
   assert.deepEqual(sent.map(x=>x.activeAppearance.key),['midnight','signature']);
   assert.deepEqual(sent.map(x=>x.savedAppearances.map(a=>a.id)),[['p1'],['p1']], 'Never replace unloaded personal settings with an empty list');
   await expect(page.locator('body')).toHaveAttribute('data-preset','signature');
   await page.keyboard.press('Escape');
   await expect(trigger).toBeFocused();
  } finally {
   release.resolve();
   await page.unroute('**/api/appearance',accountRoute);
  }
 }
 for(const ar of [false,true]){
  await page.setViewportSize({width:1440,height:800});await open(ar);
  const record=page.getByRole('button',{name:'Record 4',exact:true});
  await record.click();await expect(page.locator('.inspector-heading h2')).toBeFocused();
  await page.locator('.inspector-actions').getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
  await expect(record).toBeFocused();
  await page.setViewportSize({width:1024,height:700});
  const context=page.getByRole('button',{name:ar?'التفاصيل والسياق':'Details & context',exact:true});
  await context.click();
  const sheet=page.locator('dialog.workspace-detail-dialog[open]');
  await expect(sheet.locator('h2')).toBeFocused();
  await sheet.getByRole('button',{name:ar?'رجوع':'Back',exact:true}).click();
  await expect(sheet).toHaveCount(0);await expect(context).toBeFocused();
 }
 for(const ar of [false,true]){
  await page.setViewportSize({width:1440,height:800});
  await page.addInitScript(()=>{window.fixtureAccountActions=[];});
  await page.goto(`http://127.0.0.1:${server.address().port}/?controlled=1${ar?'&ar':''}`);
  const account=page.locator('details.layout-menu').filter({has:page.getByText(ar?'إدارة الحساب':'Manage account',{exact:true})});
  const summary=account.locator('summary');
  await summary.focus();await summary.press('Enter');
  await account.getByRole('button',{name:ar?'إدارة الحساب':'Manage account',exact:true}).click();
  await account.getByRole('button',{name:ar?'تسجيل الخروج':'Sign out',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.fixtureAccountActions),['manage','signout:'+(ar?'ar':'en')]);
  await page.keyboard.press('Escape');await expect(summary).toBeFocused();
 }
 assert.deepEqual(errors,[]);await writeFile(resolve(out,'receipt.json'),JSON.stringify({mode,scope:'actual shell/panes; fictional long list/details; no data API or domain permission proof',checks:'independent 3-column scrolling, short desktop, keyboard/pointer RTL sizing, clamps, compact/reset/persistence, exact presentation-only storage, desktop sidebars and navigation footer, collapsed detail access with retained input and scroll, one accessible phone footer and separate navigation drawer,320360390720768102412801440 reflow, phone dialog Escape and focus return, apex brand mark, workspace tabs, command search, appearance studio 6 presets/4 materials/7 color slots/restore signature, pin/expand/history inspector, anonymous zero /api/appearance calls',errors},null,2));console.log('PASS adaptive workspace '+mode);
}finally{await browser.close();await new Promise(r=>server.close(r));}
