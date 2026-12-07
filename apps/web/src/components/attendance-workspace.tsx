"use client";
import {useEffect,useRef,useState,useSyncExternalStore,type MouseEvent} from 'react';
import {useUser,UserButton} from '@clerk/nextjs';
import dynamic from 'next/dynamic';
import {useRouter} from 'next/navigation';
import {formatCount,formatQuantity} from '@/lib/experience-format';
import {ownerSessionReturn,ownerSessionSourceSuffix,useOwnerSessionSource} from '@/lib/owner-session-navigation';
import WorkspaceShell,{PublicWorkspace} from './workspace-shell';
import {useRegisterAccount} from './register-account-context';
import type {PreparedRegisterView} from './prepared-register-panel';
import {readRegisterSlot,registerSlotLock,cleanRegisterSlot,subscribeRegisterSlot} from '@/lib/register-device-slots';
import WorkspacePanes from './workspace-panes';
import {Button,Input,Select} from './ui/controls';
import {isAttendanceReceipt,isRegisterReceipt} from '@/lib/attendance';
import type {AttendanceRoster,AttendancePlayer,AttendanceHistory} from '@/lib/attendance';
const PreparedRegisterPanel=dynamic(()=>import('./prepared-register-panel'));
type FocusPresentation={from:string;href:string;onReturn:(changed?:boolean)=>void};
type Props={locale:string;academy:string;event:string;deviceSubject?:string;focus?:FocusPresentation};
class Failure extends Error{constructor(public code:string){super(code);}}
function FocusStatus({locale,focus,children}:{locale:string;focus:FocusPresentation;children:React.ReactNode}) {
 return <div className="ax-register-initial">
  <Button data-ax-focus-exit onClick={()=>focus.onReturn()}>{locale==='ar'?'العودة إلى التقويم':'Back to calendar'}</Button>
  {children}
 </div>;
}
export default function AttendanceWorkspace(props:Props){
 const session=useUser(),[expired,setExpired]=useState(false);
 useEffect(()=>{if(session.isLoaded)return;const timer=setTimeout(()=>setExpired(true),15000);return()=>clearTimeout(timer);},[session.isLoaded]);
 if(props.focus&&(!session.isLoaded||!session.user||props.deviceSubject&&props.deviceSubject!==session.user.id)){
  const ar=props.locale==='ar';
  return <FocusStatus locale={props.locale} focus={props.focus}>
   <p role="status">{session.isLoaded||expired?(ar?'تحقّق من تسجيل الدخول.':'Check your sign-in.'):(ar?'تحميل الدخول…':'Loading sign-in…')}</p>
  </FocusStatus>;
 }
 if(!session.isLoaded)return <PublicWorkspace locale={props.locale} title="AcademyOS"><p role="status">{props.locale==='ar'?(expired?'تعذر تحميل الدخول.':'تحميل الدخول…'):(expired?'Sign-in unavailable.':'Loading sign-in…')}</p>{expired&&<Button onClick={()=>window.location.reload()}>{props.locale==='ar'?'إعادة المحاولة':'Retry'}</Button>}</PublicWorkspace>;
 if(!session.user)return <PublicWorkspace locale={props.locale} title="AcademyOS"><a href={`/${props.locale}/sign-in`}>{props.locale==='ar'?'تسجيل الدخول':'Sign in again'}</a></PublicWorkspace>;
 if(props.deviceSubject&&props.deviceSubject!==session.user.id)return <PublicWorkspace locale={props.locale} title="AcademyOS"><p role="status">{props.locale==='ar'?'أعد فتح مساحة العمل للتحقّق من حسابك.':'Reopen the workspace to verify your current account.'}</p></PublicWorkspace>;
 return <AttendanceEntry {...props} subject={session.user.id} key={`${session.user.id}:${props.academy}:${props.event}`}/>;
}
/** A compatible prepared register is the normal task. The online original
 * locator has priority over local navigation and must reconcile on its old path. */
function AttendanceEntry(props:Props&{subject:string}) {
 const account=useRegisterAccount();
 const [onlinePlayer,setOnlinePlayer]=useState<string|null>(null);
 const [localView,setLocalView]=useState<PreparedRegisterView|undefined>(undefined);
 const inspect=(id:string,view:PreparedRegisterView)=>{setLocalView(view);setOnlinePlayer(id);};
 const eligible=props.deviceSubject===props.subject&&account?.allowed&&account.subject===props.subject;
 const mode=useSyncExternalStore(listener=>subscribeRegisterSlot(props.subject,props.academy,props.event,listener),()=>{
   try {
     const original=sessionStorage.getItem(`attendance:${props.subject}:${props.academy}:${props.event}`);
     if(original&&/^[a-f0-9-]{36}$/i.test(original))return 'original';
     const slot=eligible?readRegisterSlot(props.subject,props.academy,props.event):null;
     // A reservation without a granted namespace cannot contain local work.
     // Keep its identity for an exact retry, but do not trap normal online use.
     return slot?.event===props.event&&slot.namespace?'prepared':'online';
   }catch{return 'online';}
 },()=> 'opening');
 if(mode==='opening'){
  const status=<p role="status">{props.locale==='ar'?'جارٍ فتح الحضور…':'Opening attendance…'}</p>;
  return props.focus?<FocusStatus locale={props.locale} focus={props.focus}>{status}</FocusStatus>:<PublicWorkspace locale={props.locale} title="AcademyOS">{status}</PublicWorkspace>;
 }
 const local=eligible&&mode!=='original'&&!onlinePlayer&&mode==='prepared';
 if(local&&props.focus)return <FocusStatus locale={props.locale} focus={props.focus}>
  <p>{props.locale==='ar'?'السجل جاهز على هذا الجهاز.':'This register is prepared on this device.'}</p>
  <a className="button" href={props.focus.href}>{props.locale==='ar'?'فتح السجل المُحضّر':'Open prepared register'}</a>
 </FocusStatus>;
 return local?<PreparedRegisterPanel locale={props.locale} scope={props} normal account={<UserButton/>} initialView={localView}
   onInspect={inspect} onCancel={()=>setOnlinePlayer('online')}/>:
   <AttendanceJourney {...props} locale={localView?.locale??props.locale} initialPlayer={onlinePlayer==='online'||onlinePlayer==='setup'?undefined:onlinePlayer??undefined}
     allowPrepare={Boolean(eligible)&&!props.focus} onSetup={()=>setOnlinePlayer('setup')} onInspect={inspect}
     onLocalReturn={mode==='prepared'?()=>setOnlinePlayer(null):undefined}/>;
}
function AttendanceJourney({locale:initialLocale,academy,event,subject,deviceSubject,focus,initialPlayer,allowPrepare,onLocalReturn,onSetup,onInspect}:Props&{subject:string;initialPlayer?:string;allowPrepare?:boolean;onLocalReturn?:()=>void;onSetup:()=>void;onInspect:(id:string,view:PreparedRegisterView)=>void}){
 const routeSource=useOwnerSessionSource();
 const sessionSource=focus?{returnTo:'calendar' as const,from:focus.from}:routeSource;
 const [setupOpen,setSetupOpen]=useState(false);
 const setupOpener=useRef<HTMLButtonElement>(null),restoreSetupFocus=useRef(false);
 useEffect(()=>{
   if(setupOpen||!restoreSetupFocus.current)return;
   restoreSetupFocus.current=false;
   const menu=setupOpener.current?.closest('details');
   if(menu)menu.open=true;
   setupOpener.current?.focus();
 },[setupOpen]);
 const onPrepare=allowPrepare?()=>{onSetup();setSetupOpen(true);}:undefined;
 const router=useRouter(),[locale,setLocale]=useState(initialLocale),ar=locale==='ar',t=(en:string,a:string)=>ar?a:en;
 const[data,setData]=useState<AttendanceRoster|null>(null),[selected,setSelected]=useState<AttendancePlayer|null>(null),[history,setHistory]=useState<AttendanceHistory|null>(null),[historyError,setHistoryError]=useState(false);
 const[stage,setStage]=useState<'detail'|'edit'|'review'|'unknown'>('detail'),[intent,setIntent]=useState<'present'|'absent'>('present'),[reason,setReason]=useState(''),[ack,setAck]=useState(false),[pending,setPending]=useState<string|null>(null);
 const[busy,setBusy]=useState(false),[readMode,setReadMode]=useState<'history'|'resume'|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[denied,setDenied]=useState(false),[readFailed,setReadFailed]=useState(false),[cursor,setCursor]=useState<string|null>(null);
 const [draft,setDraft]=useState<Record<string,{player:AttendancePlayer;status:'present'|'absent'}>>({}),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[registerReview,setRegisterReview]=useState(false);
 const savedDuringFocus=useRef(false);
 useEffect(()=>{if(notice==='saved')savedDuringFocus.current=true;},[notice]);
 const dialog=useRef<HTMLDialogElement>(null),registerOpener=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(registerReview)dialog.current?.showModal();else dialog.current?.close();},[registerReview]);
 const opener=useRef<HTMLButtonElement|null>(null);
 const live=useRef(false),lock=useRef(false),controllers=useRef(new Set<AbortController>()),key=`attendance:${subject}:${academy}:${event}`;
 const uncertain=!!pending||stage==='unknown',dirty=stage==='edit'||stage==='review'||Object.keys(draft).length>0;
 const historyBusy=readMode==='history',resumeBusy=readMode==='resume';
 useEffect(()=>{
   if(deviceSubject!==subject||!denied&&data?.owner!==false)return;
   try {
     if(readRegisterSlot(subject,academy,event)?.event!==event)return;
     void registerSlotLock(subject,academy,async()=>{
       const slot=readRegisterSlot(subject,academy,event);
       if(slot?.event===event&&slot.mode!=='sealed')await cleanRegisterSlot(subject,academy,slot,'known_denial');
     }).catch(()=>{}); // A failed cleanup remains fenced and the online denial stays visible.
   }catch {/* The private device panel is not available in this state. */}
 },[deviceSubject,subject,academy,event,denied,data?.owner]);
 useEffect(()=>{live.current=true;const set=controllers.current;return()=>{live.current=false;set.forEach(c=>c.abort());};},[]);
 async function call<T>(body:Record<string,unknown>):Promise<T>{const c=new AbortController();controllers.current.add(c);try{const r=await fetch('/api/attendance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({academy,event,...body}),cache:'no-store',signal:AbortSignal.any([c.signal,AbortSignal.timeout(15000)])});const d=await r.json();if(!live.current)throw new Failure('aborted');if(!r.ok||d.error||d.data?.error)throw new Failure(r.status===401?'authentication_required':d.error??d.data?.error??'unavailable');return d.data as T;}finally{controllers.current.delete(c);}}
 function fail(e:unknown){const code=e instanceof Failure?e.code:'unavailable';setError(code);setAck(false);if(code==='authentication_required')setReadFailed(true);if(code==='denied'){setDenied(true);setData(null);setSelected(null);setHistory(null);setNotice('');setReason('');setStage('detail');setDraft({});setRegisterReview(false);}}
 // Secondary history and clean resume checks keep the checked task mounted.
 // Initial/required reads, writes, failed checks and unknown outcomes stay fenced.
 async function run(fn:()=>Promise<unknown>,purpose:'task'|'history'|'resume'='task'){if(lock.current)return;lock.current=true;setBusy(true);setReadMode(purpose==='task'?null:purpose);setError('');try{await fn();}catch(e){if(live.current)fail(e);}finally{lock.current=false;if(live.current){setBusy(false);setReadMode(null);}}}
 async function read(after:string|null=null,keepVisible=false){if(!keepVisible)setReadFailed(true);try{let r=await call<AttendanceRoster>({action:'roster',after});
 if(after){setData(old=>({...r,players:[...(old?.players??[]),...r.players.filter(p=>!old?.players.some(x=>x.id===p.id))]}));}
 else {const target=data?.players.length??0;while(r.more&&r.players.length<target&&r.players.length<1000){const next=await call<AttendanceRoster>({action:'roster',after:r.players.at(-1)!.id});r={...next,players:[...r.players,...next.players]};}setData(r);}
 setCursor(r.more?r.players.at(-1)?.id??null:null);setDenied(false);setReadFailed(false);setSelected(old=>{const id=old?.id??initialPlayer;return id?r.players.find(p=>p.id===id)??null:null;});return r;
 }catch(e){if(live.current)setReadFailed(true);throw e;}
 }
 async function loadHistory(before?:number){if(!selected)return;setHistoryError(false);try{const r=await call<AttendanceHistory>({action:'history',player:selected.id,before});setHistory(r);}catch(e){setHistoryError(true);throw e;}}
 function forget(){try{sessionStorage.removeItem(key);}catch{/* A confirmed result stays known even if browser storage becomes unavailable. */}setPending(null);}
 useEffect(()=>{let mounted=true;queueMicrotask(()=>{if(!mounted)return;void run(async()=>{try{const op=sessionStorage.getItem(key);if(op&&/^[a-f0-9-]{36}$/i.test(op)){setPending(op);setStage('unknown');}}catch{/* Storage availability is rechecked before every consequential write. */}await read(null);});});return()=>{mounted=false;};
 // Current principal/academy/event remount the journey. Abort old requests on unmount.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{const refresh=()=>{if(!setupOpen&&!lock.current&&!dirty&&!uncertain)void run(async()=>{await read(null,true);setHistory(null);},'resume');};window.addEventListener('focus',refresh);window.addEventListener('online',refresh);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};});
 useEffect(()=>{if(!dirty&&!uncertain)return;const guard=(e:BeforeUnloadEvent)=>{e.preventDefault();};window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);},[dirty,uncertain]);
 const clearDetails=()=>{if(busy||uncertain)return;if((stage==='edit'||stage==='review')&&!window.confirm(t('Discard this unsaved choice?','تجاهل الاختيار غير المحفوظ؟')))return;setStage('detail');setSelected(null);setHistory(null);requestAnimationFrame(()=>opener.current?.focus());};
 function returnFromFocus(){
  if(!focus||busy||lock.current||uncertain)return;
  if(dirty&&!window.confirm(t('Discard this unsaved attendance choice?','تجاهل اختيار الحضور غير المحفوظ؟')))return;
  focus.onReturn(savedDuringFocus.current);
 }
 function navigate(e:MouseEvent<HTMLAnchorElement>){e.preventDefault();if(busy||uncertain)return;const href=e.currentTarget.getAttribute('href');if(href==='#register'){clearDetails();return;}if(href==='#language'){setLocale(ar?'en':'ar');return;}if(dirty&&!window.confirm(t('Discard this unsaved attendance choice?','تجاهل اختيار الحضور غير المحفوظ؟')))return;if(href)router.push(href);}
 async function save(){if(!selected||!data||!ack||uncertain)return;await run(async()=>{const op=crypto.randomUUID();try{sessionStorage.setItem(key,op);}catch{throw new Failure('storage_unavailable');}setPending(op);try{const receipt=await call({action:'mark',player:selected.id,status:intent,version:selected.version,reason:selected.version?reason.trim():null,captured_at:new Date().toISOString(),op});if(!isAttendanceReceipt(receipt,event)||receipt.player!==selected.id||receipt.status!==intent||receipt.version!==selected.version+1)throw new Failure('unavailable');forget();setStage('detail');setHistory(null);setNotice('saved');try{await read();}catch(e){fail(e);setReadFailed(true);}}catch(e){const code=e instanceof Failure?e.code:'unavailable';if(['denied','invalid','limited','stale','conflict','owner_correction_required','window_closed'].includes(code)){forget();setStage('detail');fail(e);if(code==='stale')await read();}else{setStage('unknown');fail(e);}}});}
 async function saveRegister(){if(!data||uncertain||!Object.keys(draft).length)return;const choices=Object.values(draft);setNotice('');setRegisterReview(false);await run(async()=>{const op=crypto.randomUUID();try{sessionStorage.setItem(key,op);}catch{throw new Failure('storage_unavailable');}setPending(op);let committed=false;try{const r=await call({action:'register',marks:choices.map(x=>({player:x.player.id,status:x.status,version:0})),captured_at:new Date().toISOString(),op});if(!isRegisterReceipt(r,event,op)||r.count!==choices.length)throw new Failure('unavailable');committed=true;forget();setDraft({});setNotice('saved');setHistory(null);await read();}catch(e){if(committed){fail(e);setReadFailed(true);return;}const code=e instanceof Failure?e.code:'unavailable';if(['denied','invalid','limited','stale','conflict','window_closed'].includes(code)){forget();setStage('detail');fail(e);}else{setStage('unknown');fail(e);}}});}
 async function reconcile(){if(!pending)return;await run(async()=>{const r=await call<{cancelled?:boolean}>({action:'reconcile',op:pending});if(r.cancelled!==true&&!isAttendanceReceipt(r,event)&&!isRegisterReceipt(r,event,pending))throw new Failure('unavailable');forget();setStage('detail');setHistory(null);if(!r.cancelled)setDraft({});setNotice(r.cancelled?'not_committed':'saved');await read();});}
 async function latest(){await run(async()=>{await read();});}
 const labels:Record<string,string>={authentication_required:uncertain?t('Sign in again to check the original save. Your saved work stays protected.','سجّل الدخول مجددًا للتحقق من الحفظ الأصلي. يبقى عملك المحفوظ محميًا.'):t('Sign in again to check this register. Your saved work stays protected.','سجّل الدخول مجدداً للتحقق من هذه القائمة. يبقى عملك المحفوظ محمياً.'),denied:t('Access unavailable. Choose an available workspace for this account.','الصلاحية غير متاحة. اختر مساحة عمل متاحة لهذا الحساب.'),window_closed:t('Attendance recording is unavailable now. This register is read-only.','تسجيل الحضور غير متاح الآن. هذا السجل للقراءة فقط.'),owner_correction_required:t('Only the Academy Owner can correct a committed mark.','يمكن لمالك الأكاديمية فقط تصحيح تسجيل محفوظ.'),stale:t('A newer mark was saved. Your choice was not saved; review the current result.','حُفظ تسجيل أحدث. لم يُحفظ اختيارك؛ راجع النتيجة الحالية.'),conflict:t('Operation conflict. Check the current register and original operation.','تعارض العملية. راجع السجل الحالي والعملية الأصلية.'),invalid:t('Check this attendance choice and correction reason.','راجع اختيار الحضور وسبب التصحيح.'),limited:t('Too many requests. Wait briefly and retry.','طلبات كثيرة. انتظر قليلاً وأعد المحاولة.'),storage_unavailable:t('This browser cannot store the recovery reference. Nothing was submitted. Allow site storage and try again.','تعذّر حفظ مرجع الاستعادة في المتصفح. لم يُرسل شيء. اسمح بتخزين الموقع وأعد المحاولة.')};
 const status=(v:string|null)=>v==='present'?t('Present','حاضر'):v==='absent'?t('Absent','غائب'):t('Unmarked','لم يُسجّل');
 const timeFormat=new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:data?.projection.timezone??'UTC'});
 const format=(date:string)=>timeFormat.format(new Date(date));
 function choose(p:AttendancePlayer){if(busy||uncertain)return;if((stage==='edit'||stage==='review')&&!window.confirm(t('Discard this unsaved choice?','تجاهل الاختيار غير المحفوظ؟')))return;setSelected(p);setHistory(null);setHistoryError(false);setStage('detail');setError('');setNotice('');}
 const messages=<>{busy&&(!resumeBusy||selected)&&<p role="status">{historyBusy?t('Loading attendance history…','جارٍ تحميل السجل…'):t('Checking current access and saved state…','التحقق من الصلاحية والحالة المحفوظة…')}</p>}{error&&<p role="alert">{labels[error]??(uncertain?t('The save is not confirmed. Check the original save before trying again.','لم يتأكد الحفظ. تحقّق من الحفظ الأصلي قبل المحاولة مجددًا.'):t('Could not load the requested view. Try again.','تعذّر تحميل العرض المطلوب. أعد المحاولة.'))}</p>}{notice&&<p role="status">{notice==='saved'?(busy&&!historyBusy&&!resumeBusy?t('Save confirmed. Loading the current register…','تأكد الحفظ. جارٍ تحميل القائمة الحالية…'):readFailed?t('Save confirmed; result read unavailable. Retry reading, not saving.','تأكد الحفظ؛ تعذرت قراءة النتيجة. أعد القراءة وليس الحفظ.'):t('Saved. Current result shown below.','حُفظ. النتيجة الحالية أدناه.')):t('The original save was not recorded. Review the register before choosing again.','لم يُسجّل الحفظ الأصلي. راجع القائمة قبل اختيار جديد.')}</p>}</>;
 const detail=<section>{(selected||uncertain)&&messages}{uncertain?<div className="journey-card apex-focus-card"><h2>{t('Outcome unknown','النتيجة غير معروفة')}</h2><p>{t('Check the original save before another save.','تحقّق من الحفظ الأصلي قبل إجراء حفظ آخر.')}</p><Button disabled={busy} onClick={()=>void reconcile()}>{t('Check original save','التحقق من الحفظ الأصلي')}</Button></div>:readFailed||!data?<div className="journey-card apex-focus-card"><Button disabled={busy} onClick={()=>void run(()=>read())}>{t('Retry roster','إعادة تحميل القائمة')}</Button></div>:selected?<><div className="journey-card apex-register-card"><h2>{selected.name}</h2><p>{data.projection.name} · <bdi>{data.scheduled_day}</bdi></p><p>{[data.projection.branch, ar ? data.projection.sport_ar : data.projection.sport].filter(Boolean).join(" · ")} · <bdi>{data.projection.timezone}</bdi></p><p>{format(data.starts_at)} — {format(data.ends_at)}</p></div>{stage==='edit'||stage==='review'?<form className="journey-card apex-focus-card" onSubmit={e=>{e.preventDefault();if(stage==='edit'){setStage('review');setAck(false);}else void save();}}><fieldset disabled={busy}><legend>{selected.version?t('Correct attendance','تصحيح الحضور'):t('Record attendance','تسجيل الحضور')}</legend>{stage==='edit'?<><label>{t('Attendance','الحضور')}<Select value={intent} onChange={e=>setIntent(e.target.value as 'present'|'absent')}><option value="present">{status('present')}</option><option value="absent">{status('absent')}</option></Select></label>{selected.version>0&&<label>{t('Reason for correction','سبب التصحيح')}<Input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>}<Button type="submit" disabled={!data.open||selected.status===intent||!!selected.version&&!reason.trim()}>{t('Review attendance','مراجعة الحضور')}</Button></>:<><p>{t('Current → proposed','الحالي ← المقترح')}: {status(selected.status)} → <strong>{status(intent)}</strong></p>{selected.version>0&&<p>{reason}</p>}<label className="checkbox-row"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>{t('I checked this player, session and choice.','راجعت اللاعب والتدريب والاختيار.')}</label><div className="journey-actions"><Button className="button" type="submit" disabled={!ack||!data.open}>{t('Confirm attendance','تأكيد الحضور')}</Button><Button type="button" onClick={()=>{setStage('edit');setAck(false);}}>{t('Change choice','تغيير الاختيار')}</Button></div></>}</fieldset></form>:<><div className="journey-card apex-focus-card"><p><strong>{status(selected.status)}</strong></p><div className="journey-actions">{data.open&&selected.version>0&&data.owner?<Button disabled={busy||uncertain} onClick={()=>{setIntent(selected.status==='present'?'absent':'present');setReason('');setStage('edit');setNotice('');}}>{selected.version?t('Correct saved mark','تصحيح التسجيل المحفوظ'):t('Record attendance','تسجيل الحضور')}</Button>:selected.version>0&&!data.owner?<p><a href={`/${locale}/workspace/${academy}/attendance/corrections?event=${event}&player=${selected.id}`} onClick={navigate}>{t('Request correction','طلب تصحيح')}</a></p>:null}<Button disabled={busy} onClick={()=>void run(()=>loadHistory(),'history')}>{t('View history','عرض السجل')}</Button></div></div>{historyError&&<p role="alert">{t('History unavailable. Retry history.','السجل غير متاح. أعد تحميله.')}</p>}{history&&!historyError&&<div className="journey-card apex-register-card">{history.items.length?<ol>{history.items.map(h=><li key={h.version}><p>{status(h.before_status)} → {status(h.status)} <span className="badge apex-role-badge">{h.actor_role==='owner'?t('Academy Owner','مالك الأكاديمية'):t('Assigned Trainer','المدرب المعيّن')}</span></p><p>{format(h.received_at)}</p>{h.reason&&<p>{h.reason}</p>}</li>)}</ol>:<p>{t('No saved attendance history.','لا سجل حضور محفوظ.')}</p>}{history.more&&<Button disabled={busy} onClick={()=>void run(()=>loadHistory(history.items.at(-1)?.version),'history')}>{t('Earlier history','سجل أقدم')}</Button>}</div>}</>}</>:<><div className="journey-card apex-register-card"><h2>{t('Keep the roster in view','احتفظ بالقائمة أمامك')}</h2><p>{t('Choose Present or Absent in the register. Open a player only for saved history or a correction.','اختر حاضر أو غائب في القائمة. افتح اللاعب للسجل المحفوظ أو التصحيح.')}</p>{data&&<dl className="register-context"><dt>{t('Recording window','فترة التسجيل')}</dt><dd>{format(data.starts_at)} → {format(data.closes_at)}</dd><dt>{t('Branch time','توقيت الفرع')}</dt><dd><bdi>{data.projection.timezone}</bdi></dd><dt>{t('Saved marks','التسجيلات المحفوظة')}</dt><dd>{data.saved} / {data.count}</dd></dl>}</div><section className="journey-card apex-focus-card"><h3>{t('Protected history','سجل محفوظ')}</h3><p>{t('Recorded attendance protects this session’s time, roster and publication. Changing a saved mark uses correction.','الحضور المحفوظ يحمي وقت التدريب وقائمته ونشره. تغيير تسجيل محفوظ يتطلب التصحيح.')}</p></section></>}</section>;

 const counts={present:0,absent:0,unmarked:data?.players.length??0};
 if(data){for(const p of data.players){const value=p.status??draft[p.id]?.status;if(value){counts[value]++;counts.unmarked--;}}}
 // Loaded rows have exact status counts. Unloaded rows are explicitly outside the summary projection.
 const allLoaded=!!data&&!data.more;
 const backHref=data?.owner?`/${locale}/workspace/${academy}/programs/${data.program}/${data.day}${ownerSessionSourceSuffix('?',sessionSource)}`:`/${locale}/workspace/${academy}/trainer/schedule`;
 const showRoster=data&&!denied&&!readFailed&&!uncertain&&(!busy||historyBusy||resumeBusy);
 const sourceReturn=data?.owner?ownerSessionReturn(locale,academy,sessionSource):null;
 const registerControls=showRoster&&<div className="register-controls">
   {sourceReturn&&<a href={sourceReturn.href} aria-disabled={busy} onClick={navigate}>{sourceReturn.label}</a>}
   <details className="layout-menu register-action-menu">
     <summary>{t('Session actions','إجراءات التدريب')}</summary>
     <div>
       <a href={`/${locale}/workspace/${academy}/attendance/scan?event=${event}&day=${data.day}`} aria-disabled={busy} onClick={navigate}>{t('Scan player cards','مسح بطاقات اللاعبين')}</a>
       <a href={`/${locale}/workspace/${academy}/attendance/corrections?event=${event}`} aria-disabled={busy} onClick={navigate}>{t('Correction requests','طلبات التصحيح')}</a>
       <a href={backHref} aria-disabled={busy} onClick={navigate}>{t('Back to session','الرجوع إلى التدريب')}</a>
       {onPrepare&&data.owner&&<Button ref={setupOpener} disabled={dirty||busy||uncertain} onClick={onPrepare}>
         {t('Use a personal-device register','استخدم سجل الجهاز الشخصي')}</Button>}
     </div>
   </details>
 </div>;
 if(setupOpen&&data?.owner&&!denied&&!uncertain)return <PreparedRegisterPanel locale={locale} scope={{subject,academy,event}} normal account={<UserButton/>} onCancel={nextLocale=>{restoreSetupFocus.current=true;setLocale(nextLocale);setSetupOpen(false);}} onInspect={(id,view)=>{setLocale(view.locale);setSetupOpen(false);onInspect(id,view);void run(async()=>{const roster=await read();setSelected(roster.players.find(player=>player.id===id)??null);});}}/>;
 const registerBody=<>
<div className="register-heading">{focus?<h2>{data?.projection.name??t('Session attendance','حضور التدريب')}</h2>:<h1>{t('Session attendance','حضور التدريب')}</h1>}<span role={resumeBusy?'status':undefined} className={`attendance-status apex-role-badge ${Object.keys(draft).length?'unsaved':resumeBusy?'':'register-idle'}`}>{Object.keys(draft).length?t('Unsaved choices','اختيارات غير محفوظة'):resumeBusy?t('Checking changes','التحقق من التغييرات'):t('Current register','القائمة الحالية')}</span></div>{onLocalReturn&&<Button disabled={dirty||busy||uncertain} onClick={onLocalReturn}>{t('Back to register','العودة إلى الحضور')}</Button>}{!denied&&!selected&&!uncertain&&messages}{uncertain&&<div className="register-recovery">{detail}</div>}{denied?<p role="alert">{labels.denied}</p>:showRoster?<><p className="register-meta"><strong>{data.projection.name}</strong> · {[data.projection.branch, ar ? data.projection.sport_ar : data.projection.sport].filter(Boolean).join(" · ")} · <bdi>{timeFormat.formatRange(new Date(data.starts_at),new Date(data.ends_at))}</bdi> · <bdi>{data.projection.timezone}</bdi></p>{!data.open&&<p role="status">{labels.window_closed}</p>}<div className="register-summary" role="status">{(['present','absent','unmarked'] as const).map(v=><div key={v} className={v}><strong>{formatCount(locale,counts[v])}</strong>{status(v==='unmarked'?null:v)}</div>)}</div><p className="register-counts">{t(allLoaded?'Counts include unsaved selections.':'Status counts cover loaded players only. Unloaded players are not inferred absent.',allLoaded?'الأعداد تشمل الاختيارات غير المحفوظة.':'الأعداد تخص اللاعبين المحمّلين فقط. لا يُفترض غياب غير المحمّلين.')} {t('Saved','محفوظ')}: {formatCount(locale,data.saved)}</p>{data.protected&&<p>{t('Attendance recorded: date, roster and publication are protected from changes.','سُجّل حضور: التاريخ والقائمة والنشر محمية من التغيير.')}</p>}{data.players.length?<>
 <div className="register-filters"><label>{t('Find a loaded player','البحث في اللاعبين المحمّلين')}<Input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>{t('Show','عرض')}<Select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('All loaded','كل المحمّلين')}</option><option value="unmarked">{status(null)}</option><option value="selected">{t('Unsaved','غير محفوظ')}</option><option value="saved">{t('Saved','محفوظ')}</option></Select></label></div>
 <p className="register-loaded">{t('Loaded','المحمّل')}: {formatCount(locale,data.players.length)} / {formatCount(locale,data.count)} · {t('Selected, not saved','مختار غير محفوظ')}: {formatCount(locale,Object.keys(draft).length)}</p>
 {error==='stale'&&<Button disabled={busy} onClick={()=>void latest()}>{t('Load latest register; choices stay selected','تحميل القائمة الأحدث مع إبقاء الاختيارات')}</Button>}
 <ul className="register-roster">{data.players.filter(p=>p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())&&(filter==='all'||filter==='saved'&&p.version>0||filter==='selected'&&!!draft[p.id]||filter==='unmarked'&&!p.version)).map(p=><li key={p.id}>
 <div className="register-person"><span className="register-avatar" aria-hidden="true">{p.name.slice(0,1)}</span><div><Button disabled={busy||uncertain} aria-pressed={selected?.id===p.id} onClick={e=>{opener.current=e.currentTarget;choose(p);}}>{p.name}</Button><small>{p.version?t('Saved','محفوظ'):draft[p.id]?t('Not saved','غير محفوظ'):t('No saved mark','لا تسجيل محفوظ')}</small></div></div>
 {p.version?<div className="register-saved"><span className={`attendance-status ${p.status}`}>{status(p.status)}</span><Button disabled={busy||uncertain} onClick={e=>{opener.current=e.currentTarget;choose(p);}} aria-label={t('Details for ','تفاصيل ')+p.name}>{t('Details','التفاصيل')}</Button></div>:<div className="register-options" role="group" aria-label={p.name}>{(['present','absent','unmarked'] as const).map(v=><Button key={v} className={v} aria-pressed={(draft[p.id]?.status??'unmarked')===v} disabled={busy||uncertain||!data.open} onClick={()=>setDraft(old=>{const next={...old};if(v==='unmarked')delete next[p.id];else next[p.id]={player:p,status:v};return next;})}>{status(v==='unmarked'?null:v)}</Button>)}</div>}
 {p.version>0&&draft[p.id]&&<Button disabled={busy||uncertain} onClick={()=>setDraft(old=>{const next={...old};delete next[p.id];return next;})}>{t('Review newer saved mark; remove unsaved choice','مراجعة التسجيل الأحدث وإزالة الاختيار غير المحفوظ')}</Button>}
 </li>)}</ul>
 {data.more&&<Button disabled={busy||uncertain} onClick={()=>void run(()=>read(cursor))}>{t('Load next players — keep choices','تحميل التالي مع الاحتفاظ بالاختيارات')}</Button>}
 <div className="register-savebar apex-register-bar"><p>{t('Selected','المحدد')}: {formatQuantity(locale,Object.keys(draft).length,'change')}. {t('Unmarked never means Absent.','عدم التسجيل لا يعني الغياب.')}</p><Button className="register-primary" ref={registerOpener} disabled={busy||uncertain||!data.open||!Object.keys(draft).length||Object.keys(draft).some(id=>data.players.some(p=>p.id===id&&p.version>0))} onClick={()=>setRegisterReview(true)}>{t('Review register','مراجعة الحضور')}</Button></div>
 </>:<div className="journey-card apex-focus-card"><p>{t('No players on this published roster. No absence is assumed.','لا لاعبون بهذه القائمة المنشورة. لا نفترض الغياب.')}</p></div>}</>:!uncertain?<div className="journey-card apex-focus-card">{!busy&&!error&&<p role="status">{t('Load the register to see current attendance.','حمّل القائمة لعرض الحضور الحالي.')}</p>}<Button disabled={busy} onClick={()=>void run(()=>read())}>{t('Load roster','تحميل القائمة')}</Button></div>:null}</>;
 const review=<dialog ref={dialog} className="register-dialog" aria-labelledby="register-review-title" onCancel={e=>{e.preventDefault();setRegisterReview(false);registerOpener.current?.focus();}}><h2 id="register-review-title">{t('Review your register','مراجعة الحضور')}</h2><p>{t('All selected new marks save together. If any current check fails, none are saved.','تُحفظ الاختيارات الجديدة معاً. إذا فشل أي فحص فلا تُحفظ تسجيلات جديدة.')}</p><ul>{Object.values(draft).map(x=><li key={x.player.id}>{x.player.name} · {status(null)} → {status(x.status)}</li>)}</ul><p className="register-unmarked-note">{t('Unmarked','دون تسجيل حضور')}: {formatQuantity(locale,Math.max(0,(data?.count??0)-(data?.saved??0)-Object.keys(draft).length),'player')}. {t('They will not be recorded absent.','لن يُسجّلوا غائبين.')}</p><p>{t('Unselected players stay unmarked. Existing saved marks require correction.','يبقى غير المختارين دون تسجيل. التسجيلات المحفوظة تتطلب التصحيح.')}</p><Button onClick={()=>{setRegisterReview(false);registerOpener.current?.focus();}}>{t('Keep editing','متابعة الاختيار')}</Button><Button className="register-primary" onClick={()=>void saveRegister()}>{t('Save selected marks','حفظ التسجيلات المختارة')}</Button></dialog>;
 if(focus)return <div className="attendance-theme ax-register-focus">
  <header className="ax-between ax-register-header">
   <span className="ax-eyebrow">{t('Focus · attendance','تركيز · الحضور')}</span>
   <Button type="button" data-ax-focus-exit disabled={busy||uncertain} onClick={returnFromFocus}>{t('Back to calendar','العودة إلى التقويم')}</Button>
  </header>
  <div className="ax-register-body">
   {registerBody}
   {selected&&!uncertain&&<section className="ax-register-detail" aria-label={t('Player attendance','حضور اللاعب')}>
    <Button type="button" disabled={busy} onClick={clearDetails}>{t('Back to register','العودة إلى الحضور')}</Button>
    {detail}
   </section>}
  </div>
  {review}
 </div>;
 return <div className="attendance-theme"><WorkspaceShell role={data?.owner?'owner':data?'trainer':'workspace'} module="attendance" locale={locale} context={data?(data.owner?t('Academy Owner workspace','مساحة مالك الأكاديمية'):t('Trainer workspace','مساحة المدرب')):t('Academy workspace','مساحة الأكاديمية')} title={t('Training · Attendance','التدريب · الحضور')} homeHref={`/${locale}/workspace`} languageHref="#language" onNavigate={navigate} account={<UserButton/>} navigation={[{href:`/${locale}/workspace`,label:t('Your workspaces','مساحاتك')},{href:backHref,label:t('Session schedule','جدول التدريب')},{href:'#register',label:t('Attendance','الحضور'),current:true}]}><WorkspacePanes modalOnPhone contextLabel={t('Details','التفاصيل')} paneActions={registerControls} title={t('Player attendance','حضور اللاعب')} arabic={ar} selected={!!selected&&!uncertain} selectionKey={`${selected?.id}:${stage}`} blocked={busy||uncertain} onBack={clearDetails} inspector={denied||uncertain?null:detail}>{registerBody}</WorkspacePanes>
 {review}
 </WorkspaceShell></div>;
}
