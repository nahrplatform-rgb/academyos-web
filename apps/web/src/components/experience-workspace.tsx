'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { listenForVisibleResume } from '@/lib/visible-resume';
import { useUser, UserButton } from '@clerk/nextjs';
import { WorkspaceReadFailure as ReadFailure, type WorkspaceReadOptions } from '@/lib/workspace-read-owner';
import { useWorkspaceReadOwner, useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell, { type NavigationItem } from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import CalendarRosterDisclosure from './calendar-roster-disclosure';
import {scheduleClock, ScheduleAxis} from './schedule-clock';
import {CalendarOptions, groupKey, isScheduleGroup, MonthWorkload, ResourceSchedule, type ScheduleGroup} from './schedule-views';
import ScheduleBriefing, {scheduledLoad} from './schedule-briefing';
import { Button, Select } from './ui/controls';
import { SkeletonPage } from './ui/skeleton';
import { ownerNavigation } from './owner-navigation';
import { addCivilDays, monthGridStart, shiftMonth, sessionTime, isCivilDay, formatCount, formatQuantity } from '@/lib/experience-format';
import {ownerTodayReturnHint,ownerTodayTaskHint,ownerTodayReviewSource,ownerSessionSourceSuffix} from '@/lib/owner-session-navigation';
import {useOwnerWorkspaceDevice,WorkspaceDeviceTools} from './owner-workspace-device';
import {rememberWorkspaceLaunch} from '@/lib/workspace-launch';
import type { CalendarCursor, CurrentCalendarProjection, CalendarProjection, CalendarSession, ExperienceContext } from '@/lib/experience-projections';
type Role='owner'|'trainer'|'guardian';
type Props={locale:string;academy:string;role:Role;calendar?:boolean;anchor?:string;initialLink?:string;prepared?:boolean;publicOffline?:boolean};
type HomeTask={id:string;title?:string;kind:'program'|'publication'|'correction'|'feedback'|'attendance';program?:string;event?:string;player?:string};
type Panel={tasks?:HomeTask[];state:'ready'|'unavailable';count?:number;items?:CalendarSession[];more?:boolean;item?:{id:string;title?:string;starts_at?:string;ends_at?:string;timezone?:string;date?:string;status?:string;created_at?:string}|null};
type Home={context:ExperienceContext&{setup_required?:boolean;player_name?:string};as_of?:string;setup_required?:boolean;panels?:Record<string,Panel>};
type Link={id:string;display_name:string;branch_name:string};
type ViewPosition={center:number;document:number};
type ResumeRecovery={
 position:ViewPosition;
 searchSelection:{start:number;end:number}|null;
 focusRetry:boolean;
};
export default function ExperienceWorkspace(props:Props){
 const workspaceSubject=useWorkspaceSubject();
 const session=useUser();
 const subject=workspaceSubject??(session.isLoaded?session.user?.id??null:null);
 const ar=props.locale==='ar';
 const nextLocale=ar?'en':'ar';
 const t=(en:string,a:string)=>ar?a:en;
 const title=props.calendar?t('Training calendar','تقويم التدريب'):props.role==='trainer'?t('Your day, ready','يومك جاهز'):props.role==='guardian'?t('Your player, connected','كل ما يخص لاعبك'):t('Academy operations','عمليات الأكاديمية');
 const roleSeg=props.role==='owner'?'':`/${props.role}`;
 const langHref=`/${nextLocale}/workspace/${props.academy}${roleSeg}/${props.calendar?'calendar':'home'}`;
 const nav=props.role==='owner'?ownerNavigation(props.locale,props.academy,props.calendar?'calendar':'home'):[{href:`/${props.locale}/workspace/${props.academy}${roleSeg}/home`,label:t('Home','الرئيسية'),current:!props.calendar},{href:`/${props.locale}/workspace/${props.academy}${roleSeg}/calendar`,label:t('Calendar','التقويم'),current:Boolean(props.calendar)}];
 if(!subject&&!session.isLoaded)return <WorkspaceShell prefetch={props.prepared?false:undefined} locale={props.locale} role={props.role} module={props.role==='guardian'?'family':props.calendar?'training':'operations'} context={t('Academy workspace','مساحة الأكاديمية')} title={title} homeHref={`/${props.locale}/workspace`} languageHref={langHref} navigation={nav} account={<UserButton/>}><SkeletonPage variant={props.calendar?'calendar':'today'} delayMs={150} label={title}/></WorkspaceShell>;
 if(!subject)return <WorkspaceShell prefetch={props.prepared?false:undefined} locale={props.locale} role={props.role} module={props.role==='guardian'?'family':props.calendar?'training':'operations'} context={t('Academy workspace','مساحة الأكاديمية')} title={title} homeHref={`/${props.locale}/workspace`} languageHref={langHref} navigation={nav} account={<UserButton/>}><section className="journey-card apex-focus-card"><p role="alert">{t('Sign in to continue.','سجّل الدخول للمتابعة.')}</p><div className="journey-actions"><Link className="button primary" prefetch={false} href={`/${props.locale}/sign-in`}>{t('Sign in','تسجيل الدخول')}</Link></div></section></WorkspaceShell>;
 return <ExperienceJourney {...props} subject={subject} key={`${subject}:${props.academy}:${props.role}:${props.calendar}:${props.initialLink??''}`}/>;
}
export function ExperienceJourney({locale,academy,role,calendar=false,anchor,initialLink,subject,prepared=false,publicOffline=false}:Props&{subject:string}){
 const router=useRouter();
 const pathname=usePathname();
 const device=useOwnerWorkspaceDevice({subject,academy,priority:'calendar',prepared:prepared&&role==='owner'&&calendar,publicOffline,anchor});
 const {approved,active:deviceActive,offline,calendar:readCalendar,context:readContext,needMonth,remove}=device;
 const accessRevoked=device.phase==='denied';
 const [fromDevice,setFromDevice]=useState(false),[missingCoverage,setMissingCoverage]=useState(false),[checking,setChecking]=useState(false);
 const lastChecked=useRef(false),resumeCheck=useRef(false),forceFreshNext=useRef(false);
 const readOwner=useWorkspaceReadOwner(subject,academy);
 const[home,setHome]=useState<Home|null>(null),[loaded,setData]=useState<{projection:CalendarProjection;cursor:CalendarCursor|null}|null>(null),[links,setLinks]=useState<Link[]>([]),[link,setLink]=useState(''),[moreLinks,setMoreLinks]=useState(false),[linkAfter,setLinkAfter]=useState<string|null>(null),[from,setFrom]=useState(()=>isCivilDay(anchor)?anchor:''),[view,setView]=useState<'week'|'month'>('week'),[selected,setSelected]=useState<CalendarSession|null>(null),[pages,setPages]=useState<(CalendarCursor|null)[]>([]),[cursor,setCursor]=useState<CalendarCursor|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[filter,setFilter]=useState(''),[revision,setRevision]=useState(0);
 // The resolved cold-entry anchor is display/navigation state, not another read trigger.
 // Day and Agenda are presentations of the authorized page. Keep its cursor and query bounds.
 const [canvas,setCanvas]=useState<'board'|'list'|'day'>('board');
 const [dayAnchor,setDayAnchor]=useState('');
 const [group,setGroup]=useState<ScheduleGroup>('session');
 const [workload,setWorkload]=useState(false);
 const [hourSize,setHourSize]=useState(52);
 const clockViewport=useRef<HTMLDivElement>(null);
 const focusDay=useRef(false);
 const dayReturn=useRef<{day:string; more:boolean; position:ViewPosition}|null>(null);
 const dateOpener=useRef<HTMLButtonElement|null>(null);
 const [agendaDate,setAgendaDate]=useState<string|null>(null);
 const currentAnchor=useRef('');
 const entryLink=useRef(initialLink);
 const localWinner=useRef(0);
 const[resolvedAnchor,setResolvedAnchor]=useState('');
 const displayedFrom=from||resolvedAnchor;
 // Hide a different window or page immediately, including during a prepared read.
 // A quiet recheck of this exact window keeps the checked rows and selection.
 const windowFrom=isCivilDay(displayedFrom) ? (view==='month'?monthGridStart(displayedFrom):displayedFrom) : null;
 const data=loaded && loaded.cursor===cursor && loaded.projection.from===windowFrom && windowFrom &&
  loaded.projection.to===addCivilDays(windowFrom,view==='month'?41:6) ? loaded.projection : null;
 const[restored,setRestored]=useState(false),[selectedKey,setSelectedKey]=useState<{program:string;day:string}|null>(null);const cacheKey=`academyos:experience:${subject}:${academy}:${role}:${calendar?'calendar':'home'}`;
 const ar=locale==='ar',nextLocale=ar?'en':'ar',t=(en:string,a:string)=>ar?a:en,base=`/${locale}/workspace/${academy}`,roleBase=role==='owner'?base:`${base}/${role}`,generation=useRef(0),rowOpener=useRef<HTMLButtonElement|null>(null),selectionRef=useRef<{program:string;day:string}|null>(null),reading=useRef(false),controllers=useRef(new Set<AbortController>());
 const fallbackLangHref=role==='owner'?`/${nextLocale}/workspace/${academy}/${calendar?'calendar':'home'}`:`/${nextLocale}/workspace/${academy}/${role}/${calendar?'calendar':'home'}`;
 const languageHref=pathname&&/^\/(en|ar)(?=\/|$)/.test(pathname)?pathname.replace(/^\/(en|ar)(?=\/|$)/,`/${nextLocale}`):fallbackLangHref;
 const scene=useRef<HTMLDivElement|null>(null),taskHeader=useRef<HTMLElement|null>(null),headerContent=useRef<HTMLDivElement|null>(null),resultsRegion=useRef<HTMLDivElement|null>(null),headerContext=useRef<HTMLParagraphElement|null>(null),periodSummary=useRef<HTMLParagraphElement|null>(null),operationsSummary=useRef<HTMLElement|null>(null),taskGrid=useRef<HTMLElement|null>(null),[checkingHeight,setCheckingHeight]=useState(0),[checkingRegions,setCheckingRegions]=useState({context:0,summary:0,operationsSummary:0,tasks:0,header:0,headerWidth:0,toolbar:0});
 const scrollPosition=useRef<ViewPosition>({center:0,document:0}),pendingPosition=useRef<ViewPosition|null>(null),departurePosition=useRef<ViewPosition|null>(null);
 const resumeRecovery=useRef<ResumeRecovery|null>(null),searchInput=useRef<HTMLInputElement>(null),reloadButton=useRef<HTMLButtonElement>(null);
 const queueReturn=useRef<string|null>(null);
 const reserveGeometry=useCallback(()=>{setCheckingHeight(resultsRegion.current?.getBoundingClientRect().height??0);setCheckingRegions({headerWidth:headerContent.current?.getBoundingClientRect().width??0,header:taskHeader.current?.getBoundingClientRect().height??0,toolbar:scene.current?.querySelector('.window-toolbar')?.getBoundingClientRect().height??0,context:headerContext.current?.getBoundingClientRect().height??0,summary:periodSummary.current?.getBoundingClientRect().height??0,operationsSummary:operationsSummary.current?.getBoundingClientRect().height??0,tasks:taskGrid.current?.getBoundingClientRect().height??0});},[]);
 const rememberSelection=useCallback((value:{program:string;day:string}|null)=>{selectionRef.current=value;setSelectedKey(value);},[]);
 const request=useCallback(async<T,>(path:string,body:Record<string,unknown>,signal:AbortSignal,options?:WorkspaceReadOptions<T>):Promise<T>=>{
  return readOwner.read<T>(role,path,body,signal,{staleTime:45_000,...options});
 },[readOwner,role]);
 useEffect(()=>{document.documentElement.lang=locale;document.documentElement.dir=ar?'rtl':'ltr';},[locale,ar]);
 useEffect(()=>{
  let live=true;
  queueMicrotask(()=>{
   if(!live)return;
   const hint=role==='owner'&&!calendar?ownerTodayReturnHint(window.location.hash):null;
   try{
    const saved=JSON.parse(sessionStorage.getItem(cacheKey)??'null');
    if(saved&&(!prepared||!isCivilDay(anchor)||saved.entryAnchor===anchor)){
     const previousHint=typeof saved.attendanceTask==='string'?ownerTodayTaskHint('attendance',saved.attendanceTask):null;
     if(hint&&hint===(saved.todayTask??previousHint))queueReturn.current=hint;
     if(saved.position&&['center','document'].every(key=>Number.isFinite(saved.position[key])&&saved.position[key]>=0&&saved.position[key]<=1000000)){
      scrollPosition.current={center:saved.position.center,document:saved.position.document};
      pendingPosition.current={...scrollPosition.current};
     }
     if(isCivilDay(saved.from))setFrom(saved.from);
     if(role==='owner'&&calendar){
      if(isScheduleGroup(saved.group))setGroup(saved.group);
      setWorkload(saved.workload===true);
      if([52,78,104].includes(saved.hourSize))setHourSize(saved.hourSize);
      if(saved.canvas==='list')setCanvas('list');
      if(saved.canvas==='day'&&isCivilDay(saved.dayAnchor)&&isCivilDay(saved.from)
       && saved.dayAnchor>=(saved.view==='month'?monthGridStart(saved.from):saved.from)
       && saved.dayAnchor<=addCivilDays(saved.view==='month'?monthGridStart(saved.from):saved.from,saved.view==='month'?41:6)){setDayAnchor(saved.dayAnchor);setCanvas('day');}
      if(saved.canvas==='board'&&isCivilDay(saved.agendaDate))setAgendaDate(saved.agendaDate);
     }
     if(saved.view==='week'||saved.view==='month')setView(saved.view);
     if(typeof saved.filter==='string'&&saved.filter.length<=80)setFilter(saved.filter);
     if(typeof saved.selection?.program==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(saved.selection.program)&&typeof saved.selection.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(saved.selection.day)){
      rememberSelection({program:saved.selection.program,day:saved.selection.day});
     }
    }
   }catch{/* Continue without stored navigation context. */}
   if(hint)window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
   setRestored(true);
  });
  return()=>{live=false;resumeRecovery.current=null;};
 },[cacheKey,rememberSelection,anchor,prepared,role,calendar]);
 useEffect(()=>{
  if(!restored)return;
  try{
   sessionStorage.setItem(cacheKey,JSON.stringify({entryAnchor:anchor,from:displayedFrom,view,filter,
    ...(calendar && role==='owner'?{canvas,dayAnchor,agendaDate,hourSize,group,workload}:{}),
    selection:selectionRef.current,todayTask:queueReturn.current,position:scrollPosition.current}));
  }catch{/* Navigation remains available when storage is unavailable. */}
 },[cacheKey,restored,anchor,displayedFrom,view,filter,selectedKey,canvas,dayAnchor,agendaDate,hourSize,group,workload,calendar,role]);
 // Navigation coordinates only: never persist the projection or restore before authority.
 useEffect(()=>{if(!restored)return;const node=scene.current;
  const remember=()=>{try{const saved=JSON.parse(sessionStorage.getItem(cacheKey)??'null');if(saved)sessionStorage.setItem(cacheKey,JSON.stringify({...saved,todayTask:queueReturn.current,position:departurePosition.current??scrollPosition.current}));}catch{}};
  const track=(event:Event)=>{if(pendingPosition.current)return;const target=event.target;if(target instanceof HTMLElement&&target.classList.contains('workspace-center'))scrollPosition.current.center=target.scrollTop;else if(event.target===document)scrollPosition.current.document=window.scrollY;};
  node?.addEventListener('scroll',track,true);window.addEventListener('scroll',track,{passive:true});window.addEventListener('pagehide',remember);
  return()=>{remember();node?.removeEventListener('scroll',track,true);window.removeEventListener('scroll',track);window.removeEventListener('pagehide',remember);};
 },[cacheKey,restored]);
 useEffect(()=>{
  if(busy||!restored)return;
  const recovery=resumeRecovery.current;
  if(error){
   if(pendingPosition.current){pendingPosition.current=null;scrollPosition.current={center:0,document:0};}
   if(recovery?.focusRetry){
    recovery.focusRetry=false;
    if(document.activeElement===document.body)reloadButton.current?.focus({preventScroll:true});
   }
   return;
  }
  const position=recovery?.position??pendingPosition.current;
  if(!position)return;
  if(recovery&&(!home||home.setup_required||accessRevoked)){resumeRecovery.current=null;return;}
  const frame=requestAnimationFrame(()=>{
   if((resumeRecovery.current?.position??pendingPosition.current)!==position)return;
   const center=scene.current?.querySelector<HTMLElement>('.workspace-center');
   if(center)center.scrollTop=position.center;
   window.scrollTo({top:position.document,behavior:'instant'});
   if(recovery?.searchSelection&&searchInput.current){
    searchInput.current.focus({preventScroll:true});
    searchInput.current.setSelectionRange(recovery.searchSelection.start,recovery.searchSelection.end);
   }
   resumeRecovery.current=null;
   pendingPosition.current=null;
   scrollPosition.current={center:center?.scrollTop??0,document:window.scrollY};
  });
  return()=>cancelAnimationFrame(frame);
 },[busy,error,restored,home,accessRevoked]);
 useEffect(()=>{
  if(busy||!restored||role!=='owner'||calendar||error||!home||home.setup_required||!queueReturn.current)return;
  const id=queueReturn.current;
  const frame=requestAnimationFrame(()=>{
   if(queueReturn.current!==id)return;
   const item=scene.current?.querySelector<HTMLAnchorElement>(`[data-owner-today-task="${id}"]`);
   const destination=item??scene.current?.querySelector<HTMLElement>('#owner-today-attention');
   destination?.focus({preventScroll:Boolean(item)});
   queueReturn.current=null;
   try{
    const saved=JSON.parse(sessionStorage.getItem(cacheKey)??'null');
    if(saved)sessionStorage.setItem(cacheKey,JSON.stringify({...saved,todayTask:null}));
   }catch{}
  });
  return()=>cancelAnimationFrame(frame);
 },[busy,restored,role,calendar,error,home,cacheKey]);
 useEffect(()=>{
  const cancelReturn=(event:Event)=>{
   const activatingRetry=event.target===reloadButton.current&&(
    event.type==='pointerdown'||event.type==='touchstart'||(event instanceof KeyboardEvent&&(event.key==='Enter'||event.key===' '))
   );
   if(!activatingRetry)resumeRecovery.current=null;
   if(!queueReturn.current)return;
   queueReturn.current=null;pendingPosition.current=null;
   try{
    const saved=JSON.parse(sessionStorage.getItem(cacheKey)??'null');
    if(saved)sessionStorage.setItem(cacheKey,JSON.stringify({...saved,todayTask:null}));
   }catch{}
  };
  const events=['pointerdown','keydown','wheel','touchstart'] as const;
  for(const event of events)window.addEventListener(event,cancelReturn,{capture:true,passive:true});
  return()=>{for(const event of events)window.removeEventListener(event,cancelReturn,true);};
 },[cacheKey]);
 useEffect(()=>{const pending=controllers.current;return()=>{for(const c of pending)c.abort();pending.clear();};},[]);
 useEffect(()=>{
  function refresh(){
   if(approved||offline||reading.current||accessRevoked)return;
   const keep=lastChecked.current;
   resumeCheck.current=keep;forceFreshNext.current=true;reading.current=true;generation.current++;reserveGeometry();setChecking(keep);setBusy(true);
   if(!keep){setHome(null);setData(null);setSelected(null);}
   setRevision(x=>x+1);
  }
  return listenForVisibleResume(refresh);
 },[approved,offline,role,accessRevoked,rememberSelection,reserveGeometry]);
 useEffect(()=>{
  if(!restored||role!=='guardian')return;
  reading.current=true;const c=new AbortController(),pending=controllers.current;pending.add(c);let live=true;queueMicrotask(()=>{if(live){setBusy(true);setError('');}});
  request<{items:Link[];more:boolean}>('/api/guardians',{action:'links',after:linkAfter},c.signal).then(r=>{if(!live)return;setLinks(r.items);setMoreLinks(r.more);const requested=entryLink.current;setLink(current=>requested??(r.items.some(x=>x.id===current)?current:r.items[0]?.id??''));if(!r.items.length&&!requested){reading.current=false;rememberSelection(null);setSelected(null);setBusy(false);}}).catch(e=>{if(!live)return;setLinks([]);setLink('');setHome(null);setData(null);setSelected(null);rememberSelection(null);reading.current=false;setError(e instanceof ReadFailure?e.code:'unavailable');setBusy(false);});
  return()=>{live=false;c.abort();pending.delete(c);};
 },[restored,role,linkAfter,request,revision,rememberSelection]);
 const applyCalendar=useCallback((result:CalendarProjection,local:boolean,preserveMissing=false)=>{
   lastChecked.current=true;setData({projection:result,cursor});setHome({context:result.context,as_of:result.as_of});
   setFromDevice(local);setMissingCoverage(false);setError('');
   const chosen=result.items.find(i=>i.program===selectionRef.current?.program&&i.day===selectionRef.current?.day)??null;
   if(chosen)rememberSelection({program:chosen.program,day:chosen.day});
   else if(!preserveMissing)rememberSelection(null);
   setSelected(chosen);
 },[rememberSelection,cursor]);
 useEffect(()=>{
  if(!restored||role==='guardian'&&!link)return;
  reading.current=true;
  const c=new AbortController(),pending=controllers.current;
  pending.add(c);
  const ticket=++generation.current;let live=true;
  const current=()=>live&&ticket===generation.current;
  let rechecking=false;
  function loading(){
    if(!current())return;
    rechecking=resumeCheck.current&&lastChecked.current;
    resumeCheck.current=false;reserveGeometry();setChecking(rechecking);setBusy(true);setError('');
    if(!rechecking){lastChecked.current=false;if(!calendar){setHome(null);setData(null);setFromDevice(false);}setSelected(null);setMissingCoverage(false);}
  }
  const forceFresh=forceFreshNext.current;forceFreshNext.current=false;
  void(async()=>{
   try{
    let periodAnchor=from||currentAnchor.current;
    if(calendar&&role==='owner'&&(deviceActive||offline)){
     const context=await readContext().catch(()=>null);
     if(!current())return;
     periodAnchor=periodAnchor||context?.today||'';
     if(periodAnchor){
      if(!from&&!currentAnchor.current){currentAnchor.current=periodAnchor;setResolvedAnchor(periodAnchor);}
      const first=view==='month'?monthGridStart(periodAnchor):periodAnchor;
      const result=await readCalendar(periodAnchor,first,addCivilDays(first,view==='week'?6:41),cursor).catch(()=>null);
      if(!current())return;
      if(result){applyCalendar(result,true,true);return;}
      if(approved&&!offline)needMonth(periodAnchor);
     }
     if(offline){
      setData(null);setSelected(null);setFromDevice(false);
      setHome(context?{context}:null);setMissingCoverage(true);setError('');
      return;
     }
    }
    if(accessRevoked)return;
    loading();
    if(calendar&&periodAnchor){
     const first=view==='month'?monthGridStart(periodAnchor):periodAnchor;
     const result=await request<CalendarProjection>('/api/experience',{action:`${role}_calendar`,...(role==='guardian'?{link}:{}),from:first,to:addCivilDays(first,view==='week'?6:41),cursor},c.signal,{
      forceFresh,
      onRevalidated:fresh=>{if(current()&&localWinner.current!==ticket)applyCalendar(fresh,false);},
     });
     if(current()&&localWinner.current!==ticket)applyCalendar(result,false);
     return;
    }
    if(calendar&&role==='owner'){
     const result=await request<CurrentCalendarProjection>('/api/experience',{action:'owner_current_calendar',view},c.signal,{
      forceFresh,
      onRevalidated:fresh=>{
       if(!current())return;
       if(fresh.setup_required){setHome(fresh);rememberSelection(null);return;}
       if(isCivilDay(fresh.anchor)){
        currentAnchor.current=fresh.anchor;setResolvedAnchor(fresh.anchor);
        if(localWinner.current!==ticket)applyCalendar(fresh,false);
       }
      },
     });
     if(!current())return;
     if(result.setup_required){setHome(result);rememberSelection(null);return;}
     if(!isCivilDay(result.anchor))throw new ReadFailure('unavailable');
     currentAnchor.current=result.anchor;setResolvedAnchor(result.anchor);
     if(localWinner.current!==ticket)applyCalendar(result,false);
     return;
    }
    const h=await request<Home>('/api/experience',{action:`${role}_home`,...(role==='guardian'?{link}:{})},c.signal,{
     forceFresh,
     onRevalidated:fresh=>{
      if(!current())return;
      lastChecked.current=!fresh.setup_required;setHome(fresh);
      const chosen=fresh.panels?.today?.items?.find(i=>i.program===selectionRef.current?.program&&i.day===selectionRef.current?.day)??null;
      rememberSelection(chosen?{program:chosen.program,day:chosen.day}:null);setSelected(chosen);
     },
    });
    if(!current())return;
    lastChecked.current=!h.setup_required;setHome(h);
    const chosen=h.panels?.today?.items?.find(i=>i.program===selectionRef.current?.program&&i.day===selectionRef.current?.day)??null;
    rememberSelection(chosen?{program:chosen.program,day:chosen.day}:null);setSelected(chosen);
    if(calendar&&!h.setup_required&&!from)setFrom(h.context.today);
   }catch(e){
    if(!current())return;
    const code=e instanceof ReadFailure?(e.status===401?'authentication_required':e.code):'unavailable';
    if(code==='unavailable'&&rechecking){
     // The failure masks the results. Keep only navigation coordinates for a checked retry.
     const focused=document.activeElement,input=searchInput.current;
     const searchSelection=input&&focused===input&&input.selectionStart!==null&&input.selectionEnd!==null
      ?{start:input.selectionStart,end:input.selectionEnd}:null;
     resumeRecovery.current={
      position:{center:scene.current?.querySelector('.workspace-center')?.scrollTop??0,document:window.scrollY},
      searchSelection,focusRetry:Boolean(focused&&(
       resultsRegion.current?.contains(focused)||focused.closest('.workspace-detail-dialog')
      )),
     };
    }else if(code!=='unavailable')resumeRecovery.current=null;
    setAgendaDate(null);dayReturn.current=null;lastChecked.current=false;setError(code);setHome(null);setData(null);setSelected(null);setFromDevice(false);
    if(code==='denied'||code==='setup_required'){
      if(approved)void remove();
      rememberSelection(null);setLinks([]);setLink('');
    }
   }
   finally{if(current()){reading.current=false;setBusy(false);setChecking(false);}}
  })();
  return()=>{live=false;c.abort();pending.delete(c);};
 },[restored,role,calendar,link,from,view,cursor,revision,request,rememberSelection,reserveGeometry,
    deviceActive,offline,approved,readCalendar,readContext,needMonth,remove,applyCalendar,accessRevoked]);
 useEffect(()=>{
  if(!restored||!calendar||role!=='owner'||!deviceActive)return;
  const ticket=generation.current;let live=true;
  void(async()=>{
    const period=from||currentAnchor.current||(await readContext().catch(()=>null))?.today;
    if(!period)return;
    const first=view==='month'?monthGridStart(period):period;
    const result=await readCalendar(period,first,addCivilDays(first,view==='week'?6:41),cursor).catch(()=>null);
    if(!live||ticket!==generation.current)return;
    if(!result){
      if(fromDevice&&!reading.current){
        setData(null);setSelected(null);setHome(null);setFromDevice(false);setMissingCoverage(true);
        if(!offline)needMonth(period);
      }
      return;
    }
    localWinner.current=ticket;
    if(!from&&!currentAnchor.current){currentAnchor.current=period;setResolvedAnchor(period);}
    applyCalendar(result,true,true);
  })();
  return()=>{live=false;};
 },[restored,calendar,role,deviceActive,device.coverage,from,view,cursor,readContext,readCalendar,applyCalendar,fromDevice,offline,needMonth]);
 function clearSession(){setAgendaDate(null);rememberSelection(null);setSelected(null);}
 function resetPeriod(day:string){
  clearSession();
  if(canvas==='day'){
   setDayAnchor(day);
   if(data && day>=data.from && day<=data.to)return;
   dayReturn.current=null;
  }
  setFrom(day);setCursor(null);setPages([]);
 }
 function showAgenda(day:string,opener:HTMLButtonElement){
  dateOpener.current=opener;
  rememberSelection(null);setSelected(null);setAgendaDate(day);
 }
 function showDay(day:string){
  if(!isCivilDay(day))return;
  if(agendaDate && canvas==='board'){
   dayReturn.current={day,more:Boolean(dateOpener.current?.classList.contains('show-day-sessions')),
    position:{center:scene.current?.querySelector('.workspace-center')?.scrollTop??0,document:window.scrollY}};
  }
  focusDay.current=canvas!=='day';
  clearSession();setDayAnchor(day);setCanvas('day');
 }
 function showPeriod(next:'week'|'month'|'list',restoreOrigin=false){
  const origin=restoreOrigin?dayReturn.current:null;
  // A view change follows the open day. Explicit Back restores its original grid and page.
  const reanchor=!restoreOrigin && dayView && next!=='list' && activeDate!==displayedFrom;
  if(reanchor)setFrom(activeDate);
  dayReturn.current=null;
  if(canvas!=='board'||next==='list')clearSession();else setAgendaDate(null);
  setCanvas(next==='list'?'list':'board');
  if(next!=='list' && (next!==view||reanchor)){setView(next);setCursor(null);setPages([]);}
  if(origin && next===view){
   requestAnimationFrame(()=>{
    const center=scene.current?.querySelector('.workspace-center');
    if(center)center.scrollTop=origin.position.center;
    window.scrollTo({top:origin.position.document,behavior:'instant'});
    const opener=scene.current?.querySelector<HTMLButtonElement>(`[data-agenda-date="${origin.day}"]`);
    const more=opener?.closest('section')?.querySelector<HTMLButtonElement>('.show-day-sessions');
    (origin.more && more?.getClientRects().length?more:opener)?.focus({preventScroll:true});
   });
  }
 }
 function refreshView(){
  if(approved){device.refresh();return;}
  const recovery=resumeRecovery.current;
  if(recovery&&document.activeElement===reloadButton.current)recovery.focusRetry=true;
  forceFreshNext.current=true;
  setRevision(value=>value+1);
 }
 const childQuery=role==='guardian'&&link?`?link=${link}`:'';
 const calendarHref=`${roleBase}/calendar${role==='owner'&&!calendar&&home?.context.today?`?anchor=${home.context.today}`:childQuery}`;
 const nav:NavigationItem[]=role==='owner'?ownerNavigation(locale,academy,calendar?'calendar':'home').map(item=>item.href===`${base}/calendar`?{...item,href:calendarHref}:item):[
  {href:`${roleBase}/home`,label:t('Home','الرئيسية'),current:!calendar,module:role==='guardian'?'family':'operations'},
  {href:`${roleBase}/calendar`,label:t('Calendar','التقويم'),current:calendar,module:'training'},
  {href:role==='trainer'?`${base}/trainer/schedule`:`${base}/guardian/training`,label:role==='trainer'?t('My sessions','تدريباتي'):t('Training & attendance','التدريبات والحضور'),module:'attendance'},
  {href:role==='trainer'?`${base}/development?from=trainer`:`${base}/guardian/development`,label:t('Development','التطور'),module:'development'},
 ];
 function changeLinkedPlayer(next:string){
  entryLink.current=undefined;rememberSelection(null);setHome(null);setData(null);setSelected(null);setLink(next);setCursor(null);setPages([]);
 }
 function destination(item:CalendarSession){return role==='owner'?`${base}/programs/${item.program}/${item.day}?from=${item.date}&return=${calendar?'calendar':'home'}`:role==='trainer'?`${base}/attendance/${item.id}?from=trainer`:`${base}/guardian/training?link=${link}&event=${item.id}&from=${item.date}`;}
 const ownerToday = role === 'owner' && !calendar;
 const ownerCalendar = role === 'owner' && calendar;
 const protectedViewGone=accessRevoked||(fromDevice&&!deviceActive);
 useEffect(()=>{
  if(!ownerCalendar||!deviceActive||accessRevoked||!fromDevice||!data||!isCivilDay(displayedFrom))return;
  if(!offline&&(device.phase!=='ready'||device.shellUnavailable))return;
  const first=view==='month'?monthGridStart(displayedFrom):displayedFrom;
  if(data.from!==first||data.to!==addCivilDays(first,view==='week'?6:41))return;
  rememberWorkspaceLaunch(subject,{locale,anchor:displayedFrom});
 },[ownerCalendar,deviceActive,accessRevoked,fromDevice,data,displayedFrom,offline,device.phase,device.shellUnavailable,view,subject,locale]);
 const ownerOperations = role === 'owner';
 function sessionStatus(item: CalendarSession) {
  return {draft:t('Draft','مسودة'),published:t('Published','منشور'),moved:t('Moved','منقول'),cancelled:t('Cancelled','ملغى')}[item.state];
 }
 function openSession(item: CalendarSession, opener: HTMLButtonElement) {
  rowOpener.current=opener;
  rememberSelection({program:item.program,day:item.day});
  setSelected(item);
 }
 function row(item: CalendarSession) {
  const time = sessionTime(locale, item.timezone, item.starts_at, item.ends_at);
  const stateLabel = sessionStatus(item);
  return <li key={`${item.program}:${item.day}`} style={clock?.positions.get(item)}>
   <Button className={ownerToday ? "experience-session operations-session" : ownerCalendar ? "experience-session operations-calendar-event" : "experience-session"} data-occurrence={`${item.program}:${item.day}`} data-state={item.state} aria-pressed={selected?.program===item.program&&selected?.day===item.day} onClick={e=>{
    setAgendaDate(null);
    openSession(item,e.currentTarget);
   }}>
    {ownerCalendar && canvas==='board' && view==='month' && <span className="month-start" aria-hidden="true">{time.time.split(' – ')[0]}</span>}
    {ownerCalendar && !clock && !monthView && <bdi className="session-zone">{item.timezone}</bdi>}
    {(clock || resource) && <bdi className="slot-start" aria-hidden="true">{time.time.split(' – ')[0]}</bdi>}
    <span className="session-clock">{!ownerOperations&&<b>{time.date}</b>}<bdi>{time.time}</bdi></span>
    <span className="session-name"><strong>{item.title}</strong><span>{!ownerToday&&<>{item.branch} · </>}{ar?item.sport_ar:item.sport}</span></span>
    {clock && dayView && !resource && <span className="slot-context">{item.branch} · <bdi>{item.roster_count??'—'} / {item.capacity??'—'}</bdi></span>}
    {ownerToday&&<span className="operations-roster"><span className="visually-hidden">{t('Roster','قائمة اللاعبين')}: </span><bdi>{item.roster_count??'—'}</bdi></span>}
    <span className={`session-state state-${item.state}`}>{stateLabel}{item.published&&item.state!=='cancelled'&&Date.parse(item.starts_at)>Date.parse(home?.as_of??'')&&<span className="session-upcoming">{!ownerOperations&&' · '}{t('Scheduled','مجدول')}</span>}</span>
    {ownerCalendar && item.state !== 'cancelled' && item.missing_register === true && <span className="session-state state-draft" data-exception="missing-register">{t('Missing register','سجل مفقود')}</span>}
    {ownerCalendar && item.state !== 'cancelled' && !item.published && item.state !== 'draft' && <span className="session-state state-draft" data-exception="unpublished">{t('Unpublished','غير منشور')}</span>}
   </Button>
  </li>;
 }

 const labels:Record<string,string>={unfinished_programs:t('Finish draft programs','إكمال مسودات البرامج'),private_publication_reviews:t('Publication preparations','تجهيزات النشر'),corrections:t('Correction requests','طلبات التصحيح'),feedback_reviews:t('Feedback awaiting review','ملاحظات بانتظار المراجعة'),invitations:t('Pending invitations','دعوات معلقة'),incomplete_attendance:t('Registers needing marks','سجلات تحتاج حضوراً'),feedback_drafts:t('My feedback drafts','مسودات ملاحظاتي')};
 const taskHref:Record<string,string>={unfinished_programs:`${base}/programs`,private_publication_reviews:`${base}/programs`,corrections:`${base}/attendance/corrections`,feedback_reviews:`${base}/development`,invitations:`${base}/staff`,incomplete_attendance:role==='owner'?`${base}/calendar`:`${base}/trainer/schedule`,feedback_drafts:`${base}/development`};
 const ownerTaskAction: Record<string,string> = {
  unfinished_programs:t('Open programs','فتح البرامج'),
  private_publication_reviews:t('Open programs','فتح البرامج'),
  corrections:t('Open corrections','فتح التصحيحات'),
  feedback_reviews:t('Open development','فتح التطور'),
  invitations:t('Open staff','فتح الموظفين'),
  incomplete_attendance:t('Open calendar','فتح التقويم'),
 };
 function taskLabel(task:HomeTask){if(task.kind==='publication')return task.title==='withdraw'?t('Review withdrawal','مراجعة سحب النشر'):t('Review publication','مراجعة النشر');if(task.title)return task.title;return ({program:t('Resume this program','متابعة هذا البرنامج'),correction:t('Review requested correction','مراجعة التصحيح المطلوب'),feedback:role==='trainer'?t('Continue feedback','متابعة الملاحظات'):t('Review submitted feedback','مراجعة الملاحظات المقدمة'),attendance:t('Open this register','فتح سجل الحضور')})[task.kind];}
 function exactTask(task:HomeTask){
  if(task.kind==='program')return `${base}/programs/${task.id}${ownerToday?ownerTodayTaskHint('program',task.id)??'':''}`;
  const reviewSource=ownerToday?ownerTodayReviewSource(task.id):'';
  if(task.kind==='publication')return `${base}/programs/${task.program}/publish?job=${task.id}${reviewSource}`;
  if(task.kind==='attendance')return `${base}/attendance/${task.id}${ownerToday?ownerSessionSourceSuffix('#',{returnTo:'home',attendanceTask:task.id}):role==='trainer'?'?from=trainer':''}`;
  if(task.kind==='correction')return `${base}/attendance/corrections?event=${task.event}&request=${task.id}${reviewSource}`;
  return `${base}/development?event=${task.event}&player=${task.player}${reviewSource}`;
 }
 function todayTaskHint(task:HomeTask){
  if(!ownerToday)return undefined;
  if(task.kind==='program'||task.kind==='attendance'||task.kind==='correction'||task.kind==='publication')return ownerTodayTaskHint(task.kind,task.id)??undefined;
  if(task.kind==='feedback')return ownerTodayTaskHint('development',task.id)??undefined;
  return undefined;
 }
 const today=home?.panels?.today;
 const registerAttention=home?.panels?.incomplete_attendance;
 const todayItems=today?.items??[];
 // The register queue spans a different window. Its count cannot be divided by today's classes.
 const completeDay=today?.state==='ready' && !today.more && today.count===todayItems.length;
 const {places:todayPlaces,capacity:todayCapacity}=scheduledLoad(todayItems);
 const occupancyPct=completeDay && todayPlaces!==null && todayCapacity!==null
  ? Math.round(todayPlaces/todayCapacity*100) : null;
 const displayCount=(panel:Panel|undefined)=>panel?.state==='ready'&&typeof panel.count==='number'
  ? formatCount(locale,panel.count)
  : t('Unavailable','غير متاح');
 const sessions=calendar?data?.items:today?.items;
 const dayView=ownerCalendar && canvas==='day' && isCivilDay(dayAnchor);
 // Let the phone sheet close first. Deferring a further frame can steal
 // focus from a fast keyboard return to the original period.
 useEffect(()=>{
  if(dayView && focusDay.current){
   focusDay.current=false;
   scene.current?.querySelector<HTMLHeadingElement>('#owner-calendar-period')?.focus();
  }
 },[dayView]);
 const activeDate=dayView?dayAnchor:displayedFrom;
 function matches(item:CalendarSession,query:string){
  const needle=query.toLocaleLowerCase();
  return !query || [item.title,item.branch,...(ownerCalendar?[item.sport,item.sport_ar]:[])].some(text=>text?.toLocaleLowerCase().includes(needle));
 }
 const visible=sessions?.filter(item=>(!dayView || item.date===dayAnchor) && matches(item,filter));
 const groupable=ownerCalendar && (dayView || (canvas==='board' && view==='week'));
 const resource=groupable && group!=='session'?group:null;
 // Horizontal resource slots reserve space for a readable start, name and status.
 const clock=groupable && (!resource || dayView) && visible
  ? scheduleClock(visible,resource ? hourSize / 52 * 88 : hourSize,resource?item=>groupKey(item,resource,ar):undefined) : null;
 const partial=Boolean(cursor || data?.more || data?.items.length!==data?.total);
 function changeScale(next:number){
  const viewport=clockViewport.current;
  if(!viewport || next===hourSize)return;
  const top=viewport.scrollTop/hourSize, left=viewport.scrollLeft/hourSize;
  setHourSize(next);
  requestAnimationFrame(()=>{
   if(!viewport.isConnected)return;
   if(resource)viewport.scrollLeft=left*next;
   else viewport.scrollTop=top*next;
  });
 }
 const boardStart=dayView?dayAnchor:data?.from;
 const monthView=canvas==='board'&&view==='month';
 const showWorkload=ownerCalendar && monthView && workload;
 const dateLocale = ar?'ar-EG':'en-GB';
 const month = view==='month'&&isCivilDay(displayedFrom)?displayedFrom.slice(0,7):null;
 const weekStart = data?.from || (isCivilDay(displayedFrom)?displayedFrom:'');
 const weekEnd = data?.to || (weekStart?addCivilDays(weekStart,6):'');
 // Render the period after restoring navigation. Node and the browser can format the same range differently.
 const periodLabel = !ownerCalendar||!restored?'':dayView
   ? new Intl.DateTimeFormat(dateLocale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(dayAnchor+'T12:00:00Z'))
   :month
   ? new Intl.DateTimeFormat(dateLocale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`))
   : weekStart&&weekEnd
     ? new Intl.DateTimeFormat(dateLocale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).formatRange(new Date(`${weekStart}T12:00:00Z`),new Date(`${weekEnd}T12:00:00Z`))
     : '';
 const weekDay = ownerCalendar?new Intl.DateTimeFormat(dateLocale,{weekday:'short',timeZone:'UTC'}):null;
 const monthDay = ownerCalendar?new Intl.DateTimeFormat(dateLocale,{day:'numeric',month:'short',timeZone:'UTC'}):null;
 const pageSearch = restored&&<label>{t('Search this loaded page','البحث في هذه الصفحة المحملة')}<input ref={searchInput} type="search" value={filter} onChange={e=>{
   const query=e.target.value;
   setFilter(query);
   if(ownerCalendar && selected && !matches(selected,query))clearSession();
  }}/></label>;
 const loadingPeriod=ownerCalendar&&!data&&busy&&!missingCoverage;
 const periodSummaryContent = calendar&&(data||busy)&&<p role={loadingPeriod?'status':undefined} ref={periodSummary} style={{minHeight:busy&&checkingRegions.summary?checkingRegions.summary:undefined}}>{data && dayView?<>
   {formatQuantity(locale,visible?.length??0,'session')} · {data.more||cursor?t('Loaded page only','الصفحة المحمّلة فقط'):t('On this date','في هذا التاريخ')}
  </>:data?<>
   {!ownerCalendar&&<><bdi>{data.from} — {data.to}</bdi> · </>}
   {formatQuantity(locale,data.total,'session')} {t('in this period','في هذه الفترة')}
   {month&&(data.more||cursor||data.items.some(item=>!item.date.startsWith(month)))&&` · ${t('Includes surrounding dates','يشمل التواريخ المجاورة')}`}
   {(!ownerCalendar||data.more||cursor)&&<> · {formatCount(locale,data.items.length)} {t('on this page','في هذه الصفحة')}</>}
   {data.more&&` · ${t('More pages available','توجد صفحات أخرى')}`}
  </>:loadingPeriod?t('Loading period…','جارٍ تحميل الفترة…'):<span aria-hidden="true">&#160;</span>}</p>;
 const title=calendar?t('Training calendar','تقويم التدريب'):role==='trainer'?t('Your day, ready','يومك جاهز'):role==='guardian'?t('Your player, connected','كل ما يخص لاعبك'):t('Academy operations','عمليات الأكاديمية');
 const nextSession=ownerToday && home?.as_of && !error && !protectedViewGone && today?.state==='ready'
  ? visible?.find(item=>item.state!=='cancelled' && item.published && Date.parse(item.starts_at)>Date.parse(home.as_of!)) : undefined;
 const dayPreview=nextSession && <section className="schedule-briefing">
   <div className="schedule-scope">
    <span className="eyebrow">{t('Next published session','التدريب المنشور التالي')}</span>
    <h3>{nextSession.title}</h3>
    <p><bdi>{sessionTime(locale,nextSession.timezone,nextSession.starts_at,nextSession.ends_at).time}</bdi> · {nextSession.timezone}</p>
    <p>{nextSession.branch} · {ar?nextSession.sport_ar:nextSession.sport}</p>
    {(today?.more||filter)&&<p>{t('Within these results','ضمن هذه النتائج')}</p>}
   </div>
   <Button onClick={()=>scene.current?.querySelector<HTMLButtonElement>(`[data-occurrence="${CSS.escape(nextSession.program+':'+nextSession.day)}"]`)?.click()}>
    {t('Show session details','عرض تفاصيل التدريب')}
   </Button>
 </section>;
 const agenda=ownerCalendar && !missingCoverage && !error && !protectedViewGone && data && agendaDate && agendaDate>=data.from && agendaDate<=data.to ? agendaDate : null;
 const briefing=ownerCalendar && !error && !protectedViewGone && !missingCoverage && data && (!busy || checking) &&
  <ScheduleBriefing locale={locale} rows={visible??[]} period={periodLabel} firstDate={data.from} month={month}
   day={agenda??(dayView?dayAnchor:null)} openDay={agenda?showDay:undefined} partial={partial} filtered={Boolean(filter)}
   onSelect={openSession} status={sessionStatus} showExceptions={true}/>;
 function backFromSession(){
  const key=selectionRef.current;
  const opener=rowOpener.current;
  rememberSelection(null);setSelected(null);
  if(agenda&&!key)setAgendaDate(null);
  requestAnimationFrame(()=>{
   const target=agenda ? key ? `[data-agenda-item="${CSS.escape(key.program+key.day)}"]` : `[data-agenda-date="${agenda}"]`
     : key ? `[data-occurrence="${CSS.escape(key.program+':'+key.day)}"]` : '';
   const button=agenda && !key && dateOpener.current?.isConnected && dateOpener.current.getClientRects().length ? dateOpener.current
    : (!agenda && opener?.isConnected) ? opener
    : showWorkload && selected && !agenda ? scene.current?.querySelector<HTMLButtonElement>(`[data-agenda-date="${CSS.escape(selected.date)}"]`)
    : target ? scene.current?.querySelector<HTMLButtonElement>(target) : null;
   if(button?.getClientRects().length){
    button.focus({preventScroll:true});
    if(agenda&&key || button.getBoundingClientRect().bottom>window.innerHeight-64 || button.getBoundingClientRect().top<0)button.scrollIntoView({block:'nearest',inline:'nearest'});
   }
   else searchInput.current?.focus({preventScroll:true});
  });
 }
 const selectedTime = selected && sessionTime(locale,selected.timezone,selected.starts_at,selected.ends_at);
 const ownerInspector = selected && selectedTime && <div className="operations-inspection apex-inspector-card">
  <div className="apex-inspector-hero">
   <div className="apex-inspector-top">
    <span className="apex-inspector-eyebrow">{t('Session briefing','ملخص الجلسة')}</span>
    <span className={`session-state state-${selected.state}`}>{sessionStatus(selected)}</span>
   </div>
   <h3>{selected.title}</h3>
   <p className="apex-inspector-date">{selectedTime.date}</p>
  </div>
  <dl className="apex-inspector-dl">
   <div><dt>{t('Time','الوقت')}</dt><dd><bdi>{selectedTime.time}</bdi><br/><small>{selected.timezone}</small></dd></div>
   <div><dt>{t('Branch','الفرع')}</dt><dd>{selected.branch}</dd></div>
   <div><dt>{t('Sport','الرياضة')}</dt><dd>{ar?selected.sport_ar:selected.sport}</dd></div>
   <div><dt>{t('Roster','قائمة اللاعبين')}</dt><dd><bdi>{selected.roster_count??'—'} / {selected.capacity??'—'}</bdi></dd></div>
  </dl>
  {ownerCalendar && !offline && !fromDevice && !busy && !error && !protectedViewGone &&
    <CalendarRosterDisclosure key={`${subject}:${academy}:${selected.program}:${selected.day}`}
      locale={locale} program={selected.program} day={selected.day} reader={readOwner}/>}
  {ownerCalendar && selected.state !== 'cancelled' && (selected.missing_register === true || !selected.published) && (
    <div className="journey-actions" role="region" aria-label={t('Read-only operational exceptions','مؤشرات استثناءات تشغيلية')}>
      {selected.missing_register === true && !offline && (
        <Link prefetch={false} className="button" href={`${base}/attendance/${selected.id}`}>{t('Open attendance register','فتح سجل الحضور')}</Link>
      )}
      {!selected.published && !offline && (
        <Link prefetch={false} className="button" href={`${base}/programs/${selected.program}/${selected.day}?from=${selected.date}&return=calendar`}>{t('Open program workflow','فتح مسار البرنامج')}</Link>
      )}
    </div>
  )}
  {selected.state==='cancelled'
   ? <p className="apex-inspector-note">{t('Cancelled. Retained history stays available to the Owner.','ملغى. يبقى السجل المحفوظ متاحاً للمالك.')}</p>
   : offline?<p className="apex-inspector-note">{t('Connect to open planning for this date.','اتصل بالإنترنت لفتح التخطيط لهذا التاريخ.')}</p>:<Link prefetch={false} className="button apex-inspector-cta" href={destination(selected)} aria-disabled={busy&&!checking} onClick={e=>{if(busy&&!checking)e.preventDefault();}}>{t('Open this date','فتح هذا التاريخ')}</Link>}
 </div>;
 const roleInspector = selected && selectedTime && <div className="operations-inspection apex-inspector-card">
  <div className="apex-inspector-hero">
   <div className="apex-inspector-top">
    <span className="apex-inspector-eyebrow">{role==='trainer'?t('Coaching briefing','ملخص التدريب'):t('Training briefing','ملخص التدريب')}</span>
    <span className={`session-state state-${selected.state}`}>{sessionStatus(selected)}</span>
   </div>
   <h3>{selected.title}</h3>
   <p className="apex-inspector-date">{selectedTime.date}</p>
  </div>
  <dl className="apex-inspector-dl">
   <div><dt>{t('Time','الوقت')}</dt><dd><bdi>{selectedTime.time}</bdi><br/><small>{selected.timezone}</small></dd></div>
   <div><dt>{t('Branch','الفرع')}</dt><dd>{selected.branch}</dd></div>
   <div><dt>{t('Sport','الرياضة')}</dt><dd>{ar?selected.sport_ar:selected.sport}</dd></div>
   {role!=='guardian'&&<div><dt>{t('Roster','قائمة اللاعبين')}</dt><dd><bdi>{selected.roster_count??'—'} / {selected.capacity??'—'}</bdi></dd></div>}
  </dl>
  {selected.state==='cancelled'
   ? <p className="apex-inspector-note">{t('Cancelled. Retained history stays available to the Owner.','ملغى. يبقى السجل المحفوظ متاحاً للمالك.')}</p>
   : <Link prefetch={false} className="button apex-inspector-cta" href={destination(selected)} aria-disabled={busy&&!checking} onClick={e=>{if(busy&&!checking)e.preventDefault();}}>{role==='trainer'?t('Open register','فتح سجل الحضور'):t('Open player training','فتح تدريبات اللاعب')}</Link>}
 </div>;
 const initialLoading=busy&&!home&&!data&&!error&&!accessRevoked&&!missingCoverage&&!checking;
 return <div ref={scene} className={ownerCalendar ? "owner-operations operations-calendar" : ownerToday ? "owner-operations" : undefined} onClickCapture={event=>{const anchor=event.target instanceof Element?event.target.closest('a[href]'):null;if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!(anchor instanceof HTMLAnchorElement)||anchor.target==='_blank'||anchor.getAttribute('href')?.startsWith('#'))return;const task=anchor.getAttribute('data-owner-today-task');if(ownerToday&&task){queueReturn.current=task;rememberSelection(null);}const center=scene.current?.querySelector<HTMLElement>('.workspace-center');departurePosition.current={center:center?.scrollTop??0,document:window.scrollY};}}><WorkspaceShell prefetch={prepared?false:undefined} scopeLabel={ownerToday?home?.context.branch_name:undefined} toolbarMinHeight={busy?checkingRegions.toolbar:0} locale={locale} role={role} module={role==='guardian'?'family':calendar?'training':'operations'} context={(!protectedViewGone&&home?.context.academy_name)||t('Academy workspace','مساحة الأكاديمية')} title={title} homeHref={`/${locale}/workspace`} languageHref={languageHref} onNavigate={e=>{
  if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const href=e.currentTarget.getAttribute('href');
  const isLang=e.currentTarget.hasAttribute('hreflang');
  if(publicOffline){
   e.preventDefault();
   if(!href)return;
   const dest=isLang&&typeof window!=='undefined'&&!href.includes('?')?href+window.location.search:href;
   const path=new URL(dest,window.location.origin);
   if(path.pathname.endsWith('/players')||path.pathname.endsWith('/calendar'))window.location.assign(path.href);
   return;
  }
  if(isLang&&href){
   e.preventDefault();
   const dest=typeof window!=='undefined'&&!href.includes('?')?href+window.location.search:href;
   router.push(dest);
  }
 }}
 account={publicOffline?null:<UserButton/>} tools={<WorkspaceDeviceTools device={device} locale={locale} verified={Boolean(home&&!home.setup_required)&&!error&&!accessRevoked}/>} navigation={nav} guardianLink={role==='guardian'?link:undefined}>
 {initialLoading?<SkeletonPage variant={calendar?'calendar':'today'} delayMs={150} label={title}/>:<WorkspacePanes arabic={ar} title={briefing && !selected ? (agenda?t('Day agenda','جدول اليوم'):t('Briefing','الملخص')):dayPreview&&!selected?t('Next published session','التدريب المنشور التالي'):t('Session details','تفاصيل التدريب')} selected={Boolean(ownerOperations?selected||agenda:selectedKey)&&!error&&!protectedViewGone}
    collapseEmptyInspector={!calendar&&!selected&&!briefing&&!dayPreview&&!(busy&&selectedKey)}
    blocked={busy&&!checking} selectionKey={selectedKey?`${selectedKey.program}:${selectedKey.day}`:agenda??''} onBack={backFromSession}
    inspector={selected&&!protectedViewGone?(ownerOperations?ownerInspector:roleInspector):busy&&selectedKey?<p role="status">{t('Loading details…','جارٍ تحميل التفاصيل…')}</p>:briefing||dayPreview||<div className="inspector-empty"><h3>{t('A useful next step','خطوتك التالية')}</h3><p>{t('Choose a session to see its context and open the right task.','اختر تدريباً لعرض سياقه وفتح المهمة المناسبة.')}</p></div>}>
 <header ref={taskHeader} style={{minHeight:busy&&checkingRegions.header?checkingRegions.header:undefined}} className="task-header"><div ref={headerContent} style={{minWidth:busy&&checkingRegions.headerWidth?`min(100%, ${checkingRegions.headerWidth}px)`:undefined}}>{!ownerOperations&&<p className="eyebrow">{role==='trainer'?t('Trainer','مدرب'):t('Guardian','ولي الأمر')}</p>}<h1>{title}</h1>{(home?.context.today||busy)&&<p ref={headerContext} style={{minHeight:busy&&checkingRegions.context?checkingRegions.context:undefined}}>{home?.context.today?<><bdi>{ownerCalendar?t('Session times follow each branch timezone.','تتبع أوقات التدريبات المنطقة الزمنية لكل فرع.'):ownerToday?new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{dateStyle:'full',timeZone:'UTC'}).format(new Date(home.context.today+'T12:00:00Z')):home.context.today}</bdi>{!ownerOperations&&<> · <bdi>{home.context.timezone}</bdi></>}</>:<span aria-hidden="true">&#160;</span>}</p>}</div><div className={ownerOperations?"operations-header-actions":undefined}>
 {ownerToday&&(home&&!home.setup_required
  ? <Link prefetch={false} className="operations-calendar-link" href={calendarHref}>{t('Open calendar','فتح التقويم')}</Link>
  : busy&&checkingRegions.operationsSummary>0&&<span aria-hidden="true" className="operations-calendar-link operations-placeholder">{t('Open calendar','فتح التقويم')}</span>)}
 {ownerCalendar&&!publicOffline&&<Link prefetch={false} className="operations-calendar-programs-link ui-button" href={`${base}/programs`}>{t('Programs','البرامج')}</Link>}
 {ownerCalendar && !protectedViewGone && !error && <CalendarOptions locale={locale} storageKey={`${cacheKey}:view`}
  busy={busy} view={{from:displayedFrom,view,canvas,dayAnchor:dayView?dayAnchor:'',group,hourSize,workload}}
  restore={saved=>{
   clearSession();dayReturn.current=null;pendingPosition.current=null;
   setPages([]);setCursor(null);setFrom(saved.from);setView(saved.view);setCanvas(saved.canvas);
   setDayAnchor(saved.dayAnchor);setGroup(saved.group);setHourSize(saved.hourSize);setWorkload(saved.workload);
  }}/>}
 <Button ref={reloadButton} className="experience-reload" aria-label={t('Refresh','تحديث')} disabled={busy||offline||accessRevoked} onClick={refreshView}>{t('Refresh','تحديث')}</Button>
 </div></header>
 {ownerCalendar&&!publicOffline&&<nav className="apex-tabs" aria-label={t('Schedule views','طرق عرض الجدول')}>
  <Link prefetch={false} href={`${base}/calendar`} className="btn primary" aria-current="page">{t('Calendar','التقويم')}</Link>
  <Link prefetch={false} href={`${base}/programs`}>{t('Programs','البرامج')}</Link>
 </nav>}
 {role==='guardian'&&<section className="experience-player-picker"><label>{t('Player','اللاعب')}<Select disabled={busy} value={link} onChange={e=>changeLinkedPlayer(e.target.value)}>{link&&!links.some(x=>x.id===link)&&<option value={link}>{t('Selected linked player','اللاعب المرتبط المحدد')}</option>}{links.map(x=><option key={x.id} value={x.id}>{x.display_name} · {x.branch_name}</option>)}</Select></label>{moreLinks&&<Button disabled={busy} onClick={()=>{changeLinkedPlayer('');setLinkAfter(links.at(-1)?.id??null);}}>{t('More linked players','لاعبون مرتبطون آخرون')}</Button>}{linkAfter&&<Button disabled={busy} onClick={()=>{changeLinkedPlayer('');setLinkAfter(null);}}>{t('First players','أول اللاعبين')}</Button>}</section>}
 {(error||accessRevoked)&&<p role="alert">{accessRevoked||error==='denied'?t('Access is no longer available. Choose your current workspace.','لم تعد الصلاحية متاحة. اختر مساحة عملك الحالية.'):error==='authentication_required'?t('Sign in again, then reload this view.','سجّل الدخول مجددًا، ثم أعد تحميل هذا العرض.'):t('This view is unavailable. Refresh to try again.','هذا العرض غير متاح. حدّثه للمحاولة مجددًا.')}</p>}{error&&calendar&&!accessRevoked&&<Button disabled={busy} onClick={()=>{resumeRecovery.current=null;clearSession();setCanvas('board');setDayAnchor('');setCursor(null);setPages([]);currentAnchor.current='';setResolvedAnchor('');setFrom('');setRevision(x=>x+1);}}>{t('Return to the current period','العودة للفترة الحالية')}</Button>}
 {!busy&&!error&&home?.setup_required&&<section className="journey-card"><h2>{t('Finish academy setup','أكمل إعداد الأكاديمية')}</h2><p>{t('Your saved setup is ready to resume.','يمكنك استئناف الإعداد المحفوظ.')}</p><Link prefetch={false} className="button" href={base}>{t('Continue setup','متابعة الإعداد')}</Link></section>}
 {!busy&&!error&&role==='guardian'&&!links.length&&<section className="journey-card"><h2>{t('No active player links','لا ارتباطات نشطة بلاعبين')}</h2><p>{t('Ask the academy to review your invitation or current access.','اطلب من الأكاديمية مراجعة دعوتك أو صلاحيتك الحالية.')}</p></section>}
 {(home||calendar||restored)&&!home?.setup_required&&!error&&!protectedViewGone&&<div ref={resultsRegion} style={{display:'flow-root',minHeight:busy&&checkingHeight?checkingHeight:undefined}}>
 {calendar&&(ownerCalendar?<section className="calendar-toolbar operations-calendar-toolbar apex-scheduling-bar" aria-busy={busy} aria-label={t('Calendar controls','أدوات التقويم')}>
  <div className="operations-period-actions" role="group" aria-label={t('Change period','تغيير الفترة')}>
   <Button aria-label={t('Previous period','الفترة السابقة')} disabled={!displayedFrom||(busy&&checking)} onClick={()=>resetPeriod(dayView?addCivilDays(activeDate,-1):view==='week'?addCivilDays(displayedFrom,-7):shiftMonth(displayedFrom,-1))}><span aria-hidden="true" className="directional">‹</span></Button>
   <h2 id="owner-calendar-period" tabIndex={-1}>{periodLabel||t('Sessions in this period','تدريبات هذه الفترة')}</h2>
   <Button aria-label={t('Next period','الفترة التالية')} disabled={!displayedFrom||(busy&&checking)} onClick={()=>resetPeriod(dayView?addCivilDays(activeDate,1):view==='week'?addCivilDays(displayedFrom,7):shiftMonth(displayedFrom,1))}><span aria-hidden="true" className="directional">›</span></Button>
  </div>
  <div className="operations-calendar-views" role="group" aria-label={t('Calendar view','عرض التقويم')}>
   <Button disabled={!data||busy} aria-pressed={dayView} onClick={()=>showDay(agenda??activeDate)}>{t('Day','يوم')}</Button>
   <Button disabled={busy&&checking} aria-pressed={canvas==='board'&&view==='week'} onClick={()=>showPeriod('week')}>{t('Week','أسبوع')}</Button>
   <Button disabled={busy&&checking} aria-pressed={canvas==='board'&&view==='month'} onClick={()=>showPeriod('month')}>{t('Month','شهر')}</Button>
   <Button disabled={!data||busy} aria-pressed={canvas==='list'} onClick={()=>showPeriod('list')}>{t('Agenda','الأجندة')}</Button>
  </div>
  <div className="operations-calendar-jump">
   <Button disabled={busy||!home} onClick={()=>{if(home)resetPeriod(home.context.today);}}>{t('Today','اليوم')}</Button>
   <label><span>{t('Go to date','انتقل إلى تاريخ')}</span><input type="date" value={activeDate} disabled={busy&&checking} onChange={e=>{if(e.target.value)resetPeriod(e.target.value);}}/></label>
  </div>
 </section>:<section className="calendar-toolbar" aria-busy={busy}><div className="journey-actions"><Button disabled={busy} aria-pressed={view==='week'} onClick={()=>{setAgendaDate(null);setView('week');setCursor(null);setPages([]);}}>{t('Week','أسبوع')}</Button><Button disabled={busy} aria-pressed={view==='month'} onClick={()=>{setAgendaDate(null);setView('month');setCursor(null);setPages([]);}}>{t('Month','شهر')}</Button><Button disabled={!displayedFrom||busy} onClick={()=>resetPeriod(view==='week'?addCivilDays(displayedFrom,-7):shiftMonth(displayedFrom,-1))}>{t('Previous period','الفترة السابقة')}</Button><Button disabled={busy||!home} onClick={()=>{if(home)resetPeriod(home.context.today);}}>{t('Today','اليوم')}</Button><Button disabled={!displayedFrom||busy} onClick={()=>resetPeriod(view==='week'?addCivilDays(displayedFrom,7):shiftMonth(displayedFrom,1))}>{t('Next period','الفترة التالية')}</Button></div><label>{t('Go to date','انتقل إلى تاريخ')}<input type="date" value={displayedFrom} disabled={busy} onChange={e=>{if(e.target.value)resetPeriod(e.target.value);}}/></label></section>)}
 {ownerToday&&home&&<nav ref={operationsSummary} className="operations-summary apex-home-bento" aria-label={t('Operations summary','ملخص العمليات')}>
  <div className="apex-bento-card apex-bento-hero">
   <svg className="apex-bento-art" viewBox="0 0 150 150" fill="none" aria-hidden="true">
    <circle cx="88" cy="72" r="62" stroke="var(--glacier)" strokeOpacity="0.48" />
    <circle cx="88" cy="72" r="47" stroke="var(--hero-ring)" strokeOpacity="0.5" />
    <circle cx="88" cy="72" r="32" stroke="var(--hero-ring)" strokeOpacity="0.45" />
    <circle cx="88" cy="72" r="11" fill="var(--highlight)" fillOpacity="0.92" />
    <circle cx="88" cy="25" r="4" fill="var(--highlight)" />
    <circle cx="132" cy="112" r="5" fill="var(--glacier)" />
   </svg>
   <span className="eyebrow">{t("Today's rhythm",'إيقاع اليوم')}</span>
   <a className="operations-metric" data-tone="training" href="#owner-today-schedule">
    <strong>{displayCount(today)}</strong><span>{t('Sessions today','جلسات اليوم')}</span>
    {home.context.branch_name&&<small>{home.context.branch_name}</small>}
   </a>
   <p className="apex-bento-meta"><bdi>{completeDay && todayPlaces!==null?formatCount(locale,todayPlaces):'—'}</bdi> {t('scheduled places','مقاعد مجدولة')}</p>
  </div>
  <div className="apex-bento-card apex-bento-mint">
   <span className="eyebrow">{t('Attendance queue','متابعة الحضور')}</span>
   <a className="operations-metric" data-tone="attendance" href="#owner-today-attention">
    <strong>{displayCount(registerAttention)}</strong><span>{t('Registers needing marks','سجلات تحتاج حضوراً')}</span>
    <small>{t('Across the academy','على مستوى الأكاديمية')}</small>
   </a>
   <p className="apex-bento-meta">{t('Published sessions in the marking window','التدريبات المنشورة ضمن فترة التسجيل')}</p>
  </div>
  <div className="apex-bento-card apex-bento-lime">
   <span className="eyebrow">{t('Class occupancy','إشغال التدريبات')}</span>
   <div className="apex-occupancy-row">
    {occupancyPct!==null&&<svg className="apex-occupancy-ring" viewBox="0 0 70 70" width="64" height="64" aria-hidden="true">
     <circle cx="35" cy="35" r="28" fill="none" stroke="var(--occupancy-track)" strokeWidth="8"/>
     <circle cx="35" cy="35" r="28" fill="none" stroke="var(--occupancy-ring)" strokeWidth="8" strokeDasharray={`${(Math.min(100,occupancyPct??0)*1.76).toFixed(1)} 176`} strokeLinecap="round" transform="rotate(-90 35 35)"/>
    </svg>}
    <div className="apex-occupancy-copy">
     <strong>{occupancyPct!==null?`${formatCount(locale,occupancyPct)}%`:'—'}</strong>
     <span>{today?.more?t('Partial schedule','جدول غير مكتمل'):occupancyPct===null?t('Capacity unavailable','السعة غير متاحة'):t('Excludes cancellations','باستثناء الإلغاءات')}</span>
     <small><bdi>{completeDay && todayPlaces!==null?formatCount(locale,todayPlaces):'—'} / {completeDay && todayCapacity!==null?formatCount(locale,todayCapacity):'—'}</bdi></small>
    </div>
   </div>
  </div>
 </nav>}
 {ownerToday&&busy&&!home&&checkingRegions.operationsSummary>0&&
  <nav ref={operationsSummary} aria-hidden="true" className="operations-summary apex-home-bento" style={{minHeight:checkingRegions.operationsSummary}}/>}
 <div className={ownerToday?"today-workbench":undefined}>
 <section className="experience-sessions" aria-labelledby={ownerCalendar?'owner-calendar-period':undefined}>
 {ownerCalendar?<div className="operations-calendar-search">{pageSearch}
  {groupable && <label className="schedule-group">{t('Group by','تجميع حسب')}
   <Select value={group} onChange={e=>{if(isScheduleGroup(e.target.value))setGroup(e.target.value);}}>
    <option value="session">{t('Sessions','التدريبات')}</option>
    <option value="branch">{t('Branch name','اسم الفرع')}</option>
    <option value="program">{t('Program','البرنامج')}</option>
    <option value="sport">{t('Sport name','اسم الرياضة')}</option>
   </Select>
  </label>}
  {monthView && <div role="group" className="operations-calendar-views month-modes" aria-label={t('Month display','طريقة عرض الشهر')}>
   <Button aria-pressed={!workload} onClick={()=>setWorkload(false)}>{t('Schedule','الجدول')}</Button>
   <Button aria-pressed={workload} onClick={()=>setWorkload(true)}>{t('Workload','عبء التدريب')}</Button>
  </div>}
  {periodSummaryContent}</div>:<>
  <header><div><h2 id={ownerToday?'owner-today-schedule':undefined} tabIndex={ownerToday?-1:undefined}>{calendar?t('Sessions in this period','تدريبات هذه الفترة'):t('Today’s sessions','تدريبات اليوم')}</h2>{!calendar&&!ownerToday&&today?.state==='ready'&&typeof today.count==='number'&&<p className="experience-scope-count"><bdi>{new Intl.NumberFormat(locale).format(today.count)}</bdi> {t('in your current scope','ضمن نطاقك الحالي')}</p>}</div>{!calendar&&(ownerToday?<small><bdi>{home?.context.timezone}</bdi></small>:<Link prefetch={false} href={calendarHref}>{t('Open calendar','فتح التقويم')}</Link>)}</header>
  {periodSummaryContent}{pageSearch}
 </>}
 {missingCoverage&&<p role="status">{offline?t('This period is not on this device yet. Connect to prepare it.','هذه الفترة غير متاحة على هذا الجهاز بعد. اتصل بالإنترنت لتحضيرها.'):device.phase==='preparing'?t('Preparing this period on your device…','جارٍ تحضير هذه الفترة على جهازك…'):t('This period is not ready on this device. Check for changes to try again.','هذه الفترة غير جاهزة على هذا الجهاز. تحقّق من التغييرات للمحاولة مجددًا.')}</p>}
 {!missingCoverage&&!busy&&visible?.length===0&&<div className={ownerCalendar?'operations-calendar-empty':undefined}><p>{filter?t('No match on this page. Clear the search or check another page.','لا تطابق في هذه الصفحة. امسح البحث أو افحص صفحة أخرى.'):dayView && (cursor||data?.more||data?.items.length!==data?.total)?t('No sessions for this date on the loaded page.','لا توجد تدريبات لهذا التاريخ في الصفحة المحمّلة.'):dayView?t('No sessions on this date.','لا تدريبات في هذا التاريخ.'):calendar&&data&&data.total>0?t('No sessions on this page. Return to the previous page.','لا تدريبات في هذه الصفحة. عُد إلى الصفحة السابقة.'):t('No sessions in this selection.','لا تدريبات ضمن هذا الاختيار.')}</p>{ownerCalendar&&filter&&<Button onClick={()=>setFilter('')}>{t('Clear search','مسح البحث')}</Button>}</div>}
 {!calendar&&home?.panels?.today?.state==='unavailable'&&<p>{(ownerToday?t('Today’s schedule is unavailable. Reload this view to try again.','جدول اليوم غير متاح. أعد تحميل العرض للمحاولة.'):t('Training view unavailable for this link. Ask the academy to review access.','عرض التدريب غير متاح لهذا الارتباط. اطلب من الأكاديمية مراجعة الصلاحية.'))}</p>}
 {ownerToday&&!!visible?.length&&<div className="operations-schedule-head" aria-hidden="true">
  <span>{t('Time','الوقت')}</span><span>{t('Session','الجلسة')}</span><span>{t('Roster','القائمة')}</span><span>{t('Schedule','الجدول')}</span>
 </div>}
 {dayView && data && <Button className="schedule-return" onClick={()=>showPeriod(view,true)}>{view==='month'?t('Back to month','العودة للشهر'):t('Back to week','العودة للأسبوع')}</Button>}
 {ownerCalendar && data && !missingCoverage && (showWorkload || resource) && <p className="schedule-scope-note">
  {partial && <strong>{t('Loaded page only','الصفحة المحمّلة فقط')} · </strong>}
  {filter && <strong>{t('Search results','نتائج البحث')} · </strong>}
  {t('Scheduled hours exclude cancellations.','الساعات المجدولة لا تشمل التدريبات الملغاة.')}
 </p>}
 {showWorkload && data && visible && month && !missingCoverage ? <div className="operations-calendar-content"><MonthWorkload locale={locale} rows={visible} month={month}
  first={data.from} today={home?.context.today} agenda={agenda} showAgenda={showAgenda} partial={partial}/></div>
 :ownerCalendar && canvas==='list' && data && visible?<>
  <div className="schedule-list">
   {Array.from(new Set(visible.map(item=>item.date))).map(day=><section key={day}>
    <h3>{new Intl.DateTimeFormat(dateLocale,{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'))}</h3>
    <ul className="experience-session-list">{visible.filter(item=>item.date===day).map(row)}</ul>
   </section>)}
  </div>
 </>:ownerCalendar&&weekDay&&monthDay&&data&&boardStart&&!!visible?.length?<>
  <div className="operations-calendar-content">
   {clock && <div className="schedule-zone">
    <bdi>{clock.timezone}</bdi>
    <div role="group" aria-label={t('Time scale','مقياس الوقت')}>
     <Button aria-label={t('Zoom out','تصغير')} disabled={hourSize===52} onClick={()=>changeScale(hourSize-26)}>−</Button>
     <bdi>{formatCount(locale,100*hourSize/52)}%</bdi>
     <Button aria-label={t('Zoom in','تكبير')} disabled={hourSize===104} onClick={()=>changeScale(hourSize+26)}>+</Button>
    </div>
   </div>}
   {resource ? <ResourceSchedule group={resource} locale={locale} rows={visible} first={boardStart} today={home?.context.today}
     agenda={agenda} showAgenda={showAgenda} day={dayView} row={row} clock={clock} viewport={clockViewport}/> :
   <div ref={clockViewport} className={clock?'schedule-viewport':undefined}>
   <div className={monthView?'calendar-grid operations-month-board':`operations-week-board${dayView?' is-single-day':''}${clock?' has-clock':''}`}
    style={clock?{'--hour-size':`${clock.scale}px`,'--axis-size':`${clock.hours.length*clock.scale}px`,'--min-board':`${52+(dayView?1:7)*Math.max(96,clock.maxLanes*82)}px`} as React.CSSProperties:undefined}
    aria-label={monthView?t('Monthly calendar','التقويم الشهري'):dayView?t('Daily calendar','التقويم اليومي'):t('Weekly calendar','التقويم الأسبوعي')}>
    {clock && <ScheduleAxis clock={clock} locale={locale}/>}
    {Array.from({length:dayView?1:monthView?42:7},(_,i)=>addCivilDays(boardStart,i)).map(day=>{
     const items=visible.filter(item=>item.date===day);
     const dayDate=new Date(day+'T12:00:00Z');
     const isToday=day===home?.context.today;
     return <section className={`operations-calendar-day${monthView?' calendar-day':''}${monthView&&month&&!day.startsWith(month)?' adjacent-month':''}${items.length?'':' is-empty'}${isToday?' is-today':''}`} key={day} aria-labelledby={`calendar-day-${day}`}>
      <header><h3 id={`calendar-day-${day}`}>
       {dayView ? <span>{weekDay.format(dayDate)} · {monthDay.format(dayDate)}</span> : <button type="button" data-agenda-date={day} aria-pressed={agenda===day} disabled={busy&&!checking}
        onClick={event=>showAgenda(day,event.currentTarget)}>
        <span>{weekDay.format(dayDate)}</span> <bdi aria-current={isToday?'date':undefined}>{monthDay.format(dayDate)}</bdi>
       </button>}
      </h3>{isToday&&<span className="operations-day-today">{t('Today','اليوم')}</span>}</header>
      <ul>{items.map(row)}</ul>
      {monthView&&items.length>2&&<button type="button" className="show-day-sessions" onClick={event=>showAgenda(day,event.currentTarget)}>{t(`+${items.length-2} more`,`+${formatCount(locale,items.length-2)} أخرى`)}</button>}
      {!items.length&&<p className="operations-day-empty">{filter?t('No matches on this page','لا تطابق في هذه الصفحة'):data.more||!!cursor?t('No sessions on this page','لا تدريبات في هذه الصفحة'):t('No sessions','لا تدريبات')}</p>}
     </section>;
    })}
   </div>
   </div>}
  </div>
  <footer className="apex-cal-foot" aria-label={t('Calendar legend','دليل ألوان التقويم')}>
   <span className="apex-cal-legend"><i className="apex-dot is-published" aria-hidden="true"/>{t('Published','منشور')}</span>
   <span className="apex-cal-legend"><i className="apex-dot is-draft" aria-hidden="true"/>{t('Draft','مسودة')}</span>
   <span className="apex-cal-legend"><i className="apex-dot is-moved" aria-hidden="true"/>{t('Moved','منقول')}</span>
   <span className="apex-cal-legend"><i className="apex-dot is-cancelled" aria-hidden="true"/>{t('Cancelled','ملغى')}</span>
   <span className="apex-cal-count"><bdi>{formatQuantity(locale,visible.length,'session')}</bdi></span>
  </footer>
 </>:!ownerCalendar&&calendar&&view==='month'&&data?<div className="calendar-grid" aria-label={t('Monthly calendar','التقويم الشهري')}>{Array.from({length:42},(_,i)=>addCivilDays(data.from,i)).map(day=><section className="calendar-day" key={day}><h3><bdi>{new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'))}</bdi></h3><ul>{visible?.filter(s=>s.date===day).map(row)}</ul></section>)}</div>:<ul className="experience-session-list">{visible?.map(row)}</ul>}
 {calendar&&data&&<div className="journey-actions"><Button disabled={busy||!pages.length} onClick={()=>{clearSession();dayReturn.current=null;setCursor(pages.at(-1)??null);setPages(x=>x.slice(0,-1));}}>{t('Previous page','الصفحة السابقة')}</Button><Button disabled={busy||!data.more||!data.next} onClick={()=>{clearSession();dayReturn.current=null;setPages(x=>[...x,cursor]);setCursor(data.next);}}>{t('More sessions','تدريبات أخرى')}</Button></div>}
 {!calendar&&today?.more&&<p><Link prefetch={false} href={calendarHref}>{ownerToday?t('Continue in calendar','المتابعة في التقويم'):t('See all today’s sessions','عرض كل تدريبات اليوم')}</Link></p>}
 </section>
 {!calendar&&<section ref={taskGrid} style={{minHeight:busy&&checkingRegions.tasks?checkingRegions.tasks:undefined}} className="experience-task-grid" aria-labelledby={ownerToday?"owner-today-attention":"workspace-task-heading"}>
  <h2 id={ownerToday?"owner-today-attention":"workspace-task-heading"} tabIndex={ownerToday?-1:undefined}>{ownerToday?t('Needs your attention','يحتاج انتباهك'):t('Tasks and reviews','المهام والمراجعات')}</h2>
  {Object.entries(home?.panels??{}).filter(([key])=>labels[key]).sort(([aKey,a],[bKey,b])=>Number(a.state==='ready'&&a.count===0)-Number(b.state==='ready'&&b.count===0)||(ownerToday?Number(bKey==='incomplete_attendance')-Number(aKey==='incomplete_attendance'):0)).map(([key,panel])=>{
   const taskCount = panel.tasks?.length ?? 0;
   const showGroupAction = taskCount === 0 || (key !== 'incomplete_attendance' && typeof panel.count === 'number' && panel.count > taskCount);
   const tone = key.includes('feedback')?'development':key.includes('attendance')||key==='corrections'?'attendance':key==='invitations'?'people':'training';
   return <section key={key} className={`experience-task-card${panel.state==='ready'&&panel.count===0?' is-empty':''} module-${tone}`}>
    {ownerToday
      ? <div className="operations-task-title"><h3>{labels[key]}</h3><strong>{displayCount(panel)}</strong></div>
      : <><h3>{labels[key]}</h3><strong>{displayCount(panel)}</strong></>}
    {ownerToday&&showGroupAction&&<Link prefetch={false} className="operations-task-destination" href={taskHref[key]}>{ownerTaskAction[key]} <span aria-hidden="true" className="task-arrow">→</span></Link>}
    {!!taskCount&&<ul>{panel.tasks?.map(task=><li key={task.id}>
     <Link prefetch={false} href={exactTask(task)} data-owner-today-task={todayTaskHint(task)}>{ownerToday&&task.kind==='attendance'
      ? <><strong>{taskLabel(task)}</strong><span>{t('Open register','فتح سجل الحضور')}</span></>
      : taskLabel(task)}</Link>
    </li>)}</ul>}
    {!ownerToday&&<Link prefetch={false} href={taskHref[key]}>{t('Open workspace','فتح مساحة العمل')} →</Link>}
   </section>;
  })}
 </section>}
 </div>
 {!calendar&&role!=='owner'&&<section className="experience-task-grid apex-role-summary-grid">{(role==='guardian'?['next_session','recent_attendance','latest_feedback']:['next_session']).map(key=>{const p=home?.panels?.[key],item=p?.item;return <section key={key} className={`experience-task-card apex-role-summary-card module-${key==='latest_feedback'?'development':'family'}`}><h2>{key==='next_session'?t('Next session','التدريب القادم'):key==='recent_attendance'?t('Latest session attendance','حضور آخر تدريب'):t('Latest published feedback','آخر ملاحظات منشورة')}</h2>{p?.state==='unavailable'?<p>{t('Unavailable for this link','غير متاح لهذا الارتباط')}</p>:item?<><h3>{item.title}</h3>{item.starts_at&&item.ends_at&&item.timezone&&<><p className="apex-role-meta"><bdi>{sessionTime(locale,item.timezone,item.starts_at,item.ends_at).date} · {sessionTime(locale,item.timezone,item.starts_at,item.ends_at).time}</bdi></p><p className="apex-role-status-pill">{new Date(item.starts_at)>new Date()?t('Scheduled','مجدول'):item.status==='present'?t('Present','حاضر'):item.status==='absent'?t('Absent','غائب'):t('Unmarked','غير مسجل')}</p></>}<Link prefetch={false} className="apex-role-card-link" href={key==='latest_feedback'?`${base}/guardian/development?link=${link}&assessment=${item.id}`:role==='trainer'?`${base}/attendance/${item.id}?from=trainer`:`${base}/guardian/training?link=${link}&event=${item.id}&from=${item.date??home?.context.today}`}>{t('Open details','فتح التفاصيل')}</Link></>:<p className="apex-role-empty">{key==='next_session'?t('No upcoming published session.','لا تدريب منشور قادم.'):key==='recent_attendance'?t('No completed published session yet.','لا تدريب منشور منتهٍ بعد.'):t('Nothing published yet.','لم يُنشر شيء بعد.')}</p>}</section>;})}</section>}
 {home?.as_of&&(!calendar||data)&&<p className="experience-freshness">{t('Checked at','تم التحقق في')} <bdi>{new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{timeStyle:'short',timeZone:home.context.timezone}).format(new Date(home.as_of))}</bdi>{fromDevice?` · ${t('From your prepared device.','من البيانات المحضّرة على جهازك.')}`:''}</p>}
 </div>}
 </WorkspacePanes>}</WorkspaceShell></div>;
}
