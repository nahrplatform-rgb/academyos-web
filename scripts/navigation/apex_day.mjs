import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Production Next, existing Owner pages, disposable projections. No write endpoint.
export async function checkApexDay(browser,origin,context,session,evidence){
 const report=[];
 for(const locale of ['en','ar'])for(const width of [1440,360])for(const alternate of [false,true]){
  const ar=locale==='ar',phone=width===360,t=(en,arabic)=>ar?arabic:en;
  const dark=ar!==alternate,theme=dark?'dark':'light',height=phone?844:alternate?900:960;
  const page=await browser.newPage({viewport:{width,height},hasTouch:phone,reducedMotion:'reduce'});
  const base=`${origin}/${locale}/workspace/${context.academy_id}`;
  const requests=[],errors=[],documents=[];
  const today='2026-11-23',as_of='2026-11-23T11:00:00Z';
  const academy={...context,today,branch_name:t('Central branch','الفرع الرئيسي')};
  const dates=[...Array.from({length:29},(_,i)=>i+1),23,23,23,23,32];
  const titles=ar?['مهارات الكرة','الناشئون','تدريب الحراس','أساسيات التمرير','تدريب الفريق']:['Ball control','Juniors','Goalkeepers','Passing skills','Team practice'];
  const items=dates.map((d,i)=>{
   const date=d>30?'2026-12-02':`2026-11-${String(d).padStart(2,'0')}`;
   const hour=d===23?[8,10,12,14,16][i===22?0:i-28]:9+i%8;
   const id=`00000000-0000-4000-8000-${String(3600+i).padStart(12,'0')}`;
   const at=h=>`${date}T${String(h).padStart(2,'0')}:00:00Z`;
   const state=i===29?'cancelled':i===30?'moved':i%5===0?'draft':'published';
   return {...session,branch:i%3?academy.branch_name:t('Pool','المسبح'),id,program:id,
    ...(i%3?{}:{sport:'Swimming',sport_ar:'السباحة'}),day:state==='moved'?'2026-11-22':date,date,
    starts_at:at(hour),ends_at:at(hour+1),title:titles[i%5],capacity:20,roster_count:state==='cancelled'?20:12,
    state,published:state==='published'||state==='moved'};
  }).sort((a,b)=>a.starts_at.localeCompare(b.starts_at));
  let partial=false,deny=false,unknown=false,clockCase='usual';
  function changedSchedule(){
   const source=items.filter(item=>item.date===today);
   const at=time=>`${today}T${time}:00Z`;
   const slots=[['07:00','08:30'],['08:00','09:00'],['09:00','10:30'],['13:00','13:15'],['13:15','14:15']];
   return source.map((item,i)=>({...item,starts_at:at(slots[i][0]),ends_at:at(slots[i][1]),state:'published',published:true,
    timezone:clockCase==='mixed' && i===0?'Europe/London':'Africa/Cairo',branch:i%2?t('Second branch','الفرع الثاني'):academy.branch_name}));
  }
  page.setDefaultTimeout(5500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',req=>{if(req.isNavigationRequest()&&req.resourceType()==='document')documents.push(req.url());});
  await page.route('**/api/**',async route=>{
   const body=route.request().postDataJSON();requests.push(body.action);
   assert.equal(body.academy,context.academy_id);assert.ok(['owner_home','owner_calendar'].includes(body.action));
   if(deny)return route.fulfill({status:403,json:{error:'denied'}});
   if(body.action==='owner_home'){
    const sessions=items.filter(item=>item.date===today).map((row,i)=>unknown&&i===0?{...row,capacity:null}:row);
    return route.fulfill({json:{data:{context:academy,as_of,panels:{
     today:{state:'ready',count:partial?8:5,items:sessions,more:partial},
     incomplete_attendance:{state:'ready',count:7},unfinished_programs:{state:'ready',count:2},
     feedback_reviews:{state:'ready',count:3},corrections:{state:'ready',count:1},invitations:{state:'ready',count:0},
    }}}});
   }
   const rows=(clockCase==='usual'?items:changedSchedule()).filter(item=>item.date>=body.from&&item.date<=body.to);
   return route.fulfill({json:{data:{context:academy,as_of,from:body.from,to:body.to,total:rows.length+(partial?10:0),items:rows,more:partial,next:null}}});
  });
  const button=(en,arabic)=>page.getByRole('button',{name:t(en,arabic),exact:true});
  const snap=async name=>{
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
   await page.screenshot({path:join(evidence,`${name}-${locale}-${width}${alternate?'-'+theme:''}.png`)});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`${name} horizontal overflow`);
  };
  const brief=page.locator('.schedule-briefing');
  const rows=page.locator('.experience-session');
  const activate=target=>phone?target.tap():target.press('Enter');
  try{
   await page.goto(base+'/home');await expect(rows).toHaveCount(5);
   if(dark)await page.locator('.theme-toggle:visible').first().click();
   await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
   await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
   await snap('today');
   await expect(page.locator('.apex-occupancy-copy strong')).toHaveText(t('60%','٦٠%'));
   await expect(page.locator('.apex-bento-progress')).toHaveCount(0);
   await expect(page.locator('a[data-tone=attendance] strong')).toHaveText(t('7','٧'));
   if(phone)await activate(button('Details & context','التفاصيل والسياق'));
   {
    await activate(button('Show session details','عرض تفاصيل التدريب'));
    await expect(page.locator('.operations-inspection')).toContainText(titles[0]);
    await activate(button('Back','رجوع'));await expect(rows.nth(2)).toBeFocused();
    if(phone){await expect(page.locator('dialog[open]')).toHaveCount(0);await expect(rows.nth(2)).toBeInViewport();}
   }
   const reload=async()=>{await page.locator('.experience-reload').click();await expect(page.locator('.experience-reload')).toBeEnabled();};
   unknown=true;await reload();await expect(page.locator('.apex-occupancy-copy strong')).toHaveText('—');
   unknown=false;partial=true;await reload();await expect(page.locator('.apex-occupancy-copy strong')).toHaveText('—');
   partial=false;await page.locator('.task-header').getByRole('link',{name:t('Open calendar','فتح التقويم'),exact:true}).click();
   await expect(page).toHaveURL(base+'/calendar?anchor='+today);await expect(rows).toHaveCount(11);
   await snap('week');
   const group=page.getByRole('combobox',{name:t('Group by','تجميع حسب'),exact:true});
   const groupRows=page.locator('.schedule-resource');
   const weekReads=requests.length;
   await group.selectOption('sport');await expect(groupRows).toHaveCount(2);
   await expect(groupRows.filter({hasText:t('Swimming','السباحة')})).toHaveCount(1);
   await expect(rows).toHaveCount(11);await snap('sports');
   const sportSearch=page.getByRole('searchbox');
   await sportSearch.fill(t('Swimming','السباحة'));await expect(groupRows).toHaveCount(1);await expect(rows).toHaveCount(3);
   await sportSearch.fill('');await group.selectOption('branch');await expect(groupRows).toHaveCount(2);await snap('branches');
   await group.selectOption('program');await expect(groupRows).toHaveCount(11);
   assert.ok(await groupRows.locator('h3').filter({hasText:titles[0]}).count()>1,'Same title, different programs');
   await group.selectOption('sport');
   const moved=page.locator('.schedule-resource [data-state=moved]');
   await activate(moved);await expect(page.locator('.operations-inspection')).toContainText(titles[0]);
   await activate(button('Back','رجوع'));await expect(moved).toBeFocused();
   await activate(button('Day','يوم'));await expect(group).toHaveValue('sport');
   await expect(rows).toHaveCount(5);await snap('sport-day');
   const checkGroups=async()=>{
    const boxes=await rows.evaluateAll(buttons=>buttons.map(button=>{
     const {top,bottom,left,right,width,height}=button.getBoundingClientRect(),row=button.closest('.schedule-resource').getBoundingClientRect();
     return {top,bottom,left,right,width,height,contained:top>=row.top && bottom<=row.bottom && button.scrollHeight<=button.clientHeight+1};
    }));
    for(const [i,a] of boxes.entries()){
     assert.ok(a.width>=44 && a.height>=44 && a.contained,`Resource label or hit area outside the row ${JSON.stringify(a)}`);
     for(const b of boxes.slice(i+1))assert.ok(a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right,'Resource sessions overlap');
    }
   };
   await checkGroups();
   await activate(button('Back to week','العودة للأسبوع'));await expect(groupRows).toHaveCount(2);
   assert.equal(requests.length,weekReads,'Local resource changes and day drill');
   await group.selectOption('session');
   await button('Month','شهر').click();await expect(rows).toHaveCount(34);
   await expect(brief.locator('[data-brief-count]')).toHaveText(t('33','٣٣'));
   await expect(brief.locator('[data-brief-hours]')).toHaveText(t('32','٣٢'));
   await snap('month');
   const reads=requests.length,day=page.locator(`[data-agenda-date="${today}"]`);
   const workload=button('Workload','عبء التدريب'),schedule=button('Schedule','الجدول');
   await activate(workload);await expect(page.locator('.schedule-workload button')).toHaveCount(42);
   await expect(day).toHaveAttribute('data-hours','4');await expect(day).toHaveAttribute('data-count','5');
   await expect(page.locator('[data-agenda-date="2026-11-30"]')).toHaveAttribute('data-hours','0');
   await snap('workload');
   const options=page.locator('.calendar-options summary'),status=page.locator('.calendar-options [role=status]');
   const save=button('Save calendar view','حفظ عرض التقويم'),restore=button('Restore saved view','استعادة العرض المحفوظ');
   await activate(options);await activate(restore);await expect(status).toHaveText(t('No saved view in this tab.','لا يوجد عرض محفوظ في علامة التبويب هذه.'));
   await activate(save);await expect(status).toHaveText(t('View saved in this tab.','حُفظ العرض في علامة التبويب هذه.'));
   await snap('options');
   const key=`academyos:experience:user_synthetic_navigation:${context.academy_id}:owner:calendar:view`;
   const saved=await page.evaluate(key=>sessionStorage.getItem(key),key);
   assert.deepEqual(JSON.parse(saved),{from:today,view:'month',canvas:'board',dayAnchor:'',group:'session',hourSize:52,workload:true});
   await page.keyboard.press('Escape');await expect(options).toBeFocused();
   await activate(schedule);await page.getByRole('searchbox').fill(titles[0]);
   await activate(options);await activate(restore);await expect(options).toBeFocused();
   await expect(workload).toHaveAttribute('aria-pressed','true');await expect(day).toHaveAttribute('data-count','1');
   await page.getByRole('searchbox').fill('');
   await page.evaluate(key=>sessionStorage.setItem(key,JSON.stringify({group:'invalid'})),key);
   await activate(options);await activate(restore);await expect(status).toHaveText(t('Saved view unavailable.','العرض المحفوظ غير متاح.'));
   await page.evaluate(({key,saved})=>sessionStorage.setItem(key,saved),{key,saved});
   await page.keyboard.press('Escape');await expect(options).toBeFocused();
   assert.equal(requests.length,reads);
   assert.ok(await page.locator('.schedule-workload button').evaluateAll((nodes,phone)=>nodes.every(node=>
    node.clientWidth>=(phone?110:70)&&node.clientHeight>=44&&node.scrollWidth<=node.clientWidth+1&&node.scrollHeight<=node.clientHeight+1),phone),'Readable workload cells');
   await activate(day);await expect(page.locator('.schedule-agenda button')).toHaveCount(5);
   await activate(button('Open day','فتح اليوم'));await expect(rows).toHaveCount(5);
   await activate(button('Back to month','العودة للشهر'));await expect(day).toBeFocused();
   await expect(workload).toHaveAttribute('aria-pressed','true');
   await page.getByRole('searchbox').fill(titles[0]);await expect(day).toHaveAttribute('data-count','1');
   await expect(page.locator('.schedule-scope-note')).toContainText(t('Search results','نتائج البحث'));
   await page.getByRole('searchbox').fill('');await activate(schedule);
   await activate(day);await expect(page.locator('.schedule-agenda button')).toHaveCount(5);
   await snap('agenda');
   const entry=page.locator('.schedule-agenda button').nth(2);
   await activate(entry);await expect(page.locator('.operations-inspection')).toContainText(titles[0]);
   await expect(page.getByRole('link',{name:t('Open this date','فتح هذا التاريخ')})).toHaveAttribute('href',/2026-11-22\?from=2026-11-23&return=calendar$/);
   const back=button('Back','رجوع');await activate(back);await expect(entry).toBeFocused();
   await activate(back);await expect(day).toBeFocused();await expect(rows).toHaveCount(34);
   const more=page.locator('.show-day-sessions');
   const opener=phone?day:more;
   await activate(opener);await activate(entry);await activate(back);await expect(entry).toBeFocused();
   await activate(back);await expect(opener).toBeFocused();
   await activate(opener);await activate(button('Open day','فتح اليوم'));
   await expect(rows).toHaveCount(5);await expect(button('Day','يوم')).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('#owner-calendar-period')).toBeFocused();await snap('day');
   if(phone){
    const first=await rows.first().boundingBox(),dock=await page.locator('.workspace-dock').boundingBox();
    assert.ok(first.y>=0 && first.y+first.height<=dock.y,'First class is fully above phone controls');
   }
   await button('Next period','الفترة التالية').click();await expect(rows).toHaveCount(1);
   await button('Previous period','الفترة السابقة').click();await expect(rows).toHaveCount(5);
   await button('Back to month','العودة للشهر').click();await expect(opener).toBeFocused();
   await button('Agenda','الأجندة').click();await expect(page.locator('.schedule-list .experience-session')).toHaveCount(34);
   await button('Month','شهر').click();await expect(day).toBeVisible();
   await page.getByRole('searchbox').fill(titles[0]);
   await expect(brief.locator('[data-brief-count]')).toHaveText(t('7','٧'));
   await page.getByRole('searchbox').fill('');assert.equal(requests.length,reads);
   const dec=page.locator('[data-agenda-date="2026-12-02"]');
   await activate(dec);await activate(button('Open day','فتح اليوم'));await expect(rows).toHaveCount(1);
   const date=page.getByLabel(t('Go to date','انتقل إلى تاريخ'),{exact:true});
   await expect(date).toHaveValue('2026-12-02');
   await activate(button('Week','أسبوع'));await expect(date).toHaveValue('2026-12-02');
   await expect(rows).toHaveCount(1);
   await activate(button('Today','اليوم'));await expect(rows).toHaveCount(11);
   await activate(button('Month','شهر'));await expect(rows).toHaveCount(34);
   clockCase='overlap';await reload();await expect(rows).toHaveCount(5);
   await activate(button('Day','يوم'));await snap('overlap');
   const slots=await rows.evaluateAll(nodes=>nodes.map(node=>{
    const {left,right,top,bottom,width,height}=node.getBoundingClientRect();return {left,right,top,bottom,width,height};
   }));
   for(const [i,a] of slots.entries()){
    assert.ok(a.width>=44&&a.height>=44,'All slots remain actionable');
    for(const b of slots.slice(i+1))assert.ok(a.bottom<=b.top||b.bottom<=a.top||a.left>=b.right||b.left>=a.right,'No covered session');
   }
   if(!phone){
    const [a,b,c]=slots;
    assert.ok(a.top<b.top&&a.bottom>b.top&&a.height>b.height,'Overlapping time intervals share a clock');
    assert.ok((ar?a.left>b.left:a.left<b.left),'First lane follows reading direction');
    assert.ok(Math.abs(1.5*(b.height+4)-(a.height+4))<1,'Ninety and sixty minutes use one scale');
    assert.ok(c.top>=b.bottom,'A touching start does not cover the previous slot');
    const viewport=page.locator('.schedule-viewport');
    const offset=await viewport.evaluate(el=>{el.scrollTop=26;return el.scrollTop});
    assert.ok(offset>0);const before=requests.length;
    await activate(button('Zoom in','تكبير'));
    await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeCloseTo(offset*1.5,0);
    await expect.poll(async()=>(await rows.first().boundingBox()).height).toBeCloseTo((a.height+4)*1.5-4,0);
    await activate(button('Zoom out','تصغير'));
    await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeCloseTo(offset,0);
    assert.equal(requests.length,before,'Scaling does not read or write');
   }
   await activate(rows.nth(3));await expect(page.locator('.operations-inspection')).toContainText(titles[1]);
   await activate(back);await expect(rows.nth(3)).toBeFocused();
   await group.selectOption('branch');await checkGroups();
   if(!phone){
    const viewport=page.locator('.resource-board'),header=groupRows.first().locator('header');
    const x=(await header.boundingBox()).x;
    const offset=await viewport.evaluate((el,ar)=>{el.scrollLeft=ar?-62:62;return el.scrollLeft},ar);
    assert.equal(Math.abs(offset),62);assert.equal((await header.boundingBox()).x,x);
    await activate(button('Zoom in','تكبير'));await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeCloseTo(offset*1.5,0);
    await checkGroups();await activate(button('Zoom out','تصغير'));
    await expect.poll(()=>viewport.evaluate(el=>el.scrollLeft)).toBeCloseTo(offset,0);
   }
   await group.selectOption('session');
   clockCase='mixed';await reload();await expect(page.locator('.schedule-axis')).toHaveCount(0);await expect(rows).toHaveCount(5);
   await activate(rows.first());await expect(page.locator('.operations-inspection')).toContainText('Europe/London');await activate(back);
   await group.selectOption('branch');await expect(page.locator('.resource-board.timed')).toHaveCount(0);
   await expect(page.locator('.resource-board .session-zone').filter({hasText:'Europe/London'})).toBeVisible();
   await group.selectOption('session');
   clockCase='usual';await activate(button('Back to month','العودة للشهر'));
   partial=true;await reload();await expect(brief).toContainText(t('Loaded page only','الصفحة المحمّلة فقط'));
   await activate(workload);
   await expect(page.locator('.schedule-scope-note')).toContainText(t('Loaded page only','الصفحة المحمّلة فقط'));
   await expect(page.locator('[data-agenda-date="2026-11-30"]')).toHaveAttribute('data-hours','unknown');
   await activate(schedule);
   await activate(button('Day','يوم'));await date.fill('2026-11-30');await expect(rows).toHaveCount(0);
   await expect(page.getByText(t('No sessions for this date on the loaded page.','لا توجد تدريبات لهذا التاريخ في الصفحة المحمّلة.'),{exact:true})).toBeVisible();
   await activate(button('Today','اليوم'));await expect(rows).toHaveCount(5);
   await activate(rows.nth(2));await expect(page.locator('.operations-inspection')).toBeVisible();
   if(phone)await activate(back);
   await page.getByRole('searchbox').fill(titles[1]);await expect(page.locator('.operations-inspection')).toHaveCount(0);
   await page.getByRole('searchbox').fill('');
   await group.selectOption('branch');await expect(groupRows).toHaveCount(2);
   await activate(options);await activate(restore);await expect(workload).toHaveAttribute('aria-pressed','true');
   await expect(day).toHaveAttribute('data-count','5');await expect(page.locator('.operations-inspection')).toHaveCount(0);
   await activate(schedule);await activate(button('Day','يوم'));await expect(group).toHaveValue('session');
   await group.selectOption('branch');await expect(groupRows).toHaveCount(2);
   deny=true;await reload();await expect(groupRows).toHaveCount(0);await expect(rows).toHaveCount(0);await expect(brief).toHaveCount(0);
   await expect(page.locator('body')).not.toContainText(titles[0]);
   assert.equal(documents.length,1);assert.deepEqual(errors,[]);report.push({locale,width,height,theme,requests,documents:documents.length,slots,errors});
  }catch(error){await snap('failure');throw error;}finally{await page.close();}
 }
 await writeFile(join(evidence,'apex-day.json'),JSON.stringify(report,null,2));
 console.log('PASS Owner day, workload, group by sport/branch/program, drill, two-level return, clock, zoom, mixed-zone fallback, partial, filtered, denied, EN/AR light/dark 1440/360');
}
