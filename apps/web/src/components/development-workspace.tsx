'use client';
import {useCallback,useEffect,useRef,useState,type MouseEvent}from'react';
import{useUser,UserButton}from'@clerk/nextjs';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import WorkspaceShell, { useWorkspacePresentationLocale } from './workspace-shell';
import WorkspacePanes from'./workspace-panes';
import {useWorkspaceReadOwner, useWorkspaceSubject} from './workspace-runtime';
import {useToast} from './ui/toast';
import {useConfirmDialog} from './ui/confirm-dialog';
import {SkeletonPage} from './ui/skeleton';
import{Button,Select}from'./ui/controls';
import{listenForVisibleResume}from'@/lib/visible-resume';
import{combineSignals,timeoutSignal}from'@/lib/abort-signal';
import {ownerTodayTaskReturn,useOwnerTodayReviewSource} from '@/lib/owner-session-navigation';
import {WorkspaceReadFailure, type WorkspaceCapability, type WorkspaceReadOptions} from '@/lib/workspace-read-owner';
import type{FeedbackFields,FeedbackDetail,FeedbackSummary,FeedbackHistory,FeedbackPublication}from'@/lib/development';
const emptyFeedback=():FeedbackFields=>({strengths:'',focus:'',next:'',private:''});
type Props={locale:string;academy:string;family?:boolean;initialEvent?:string;initialPlayer?:string;initialLink?:string;initialAssessment?:string};
type Query=Record<string,unknown>&{action:string};
type Listing={items:FeedbackSummary[];more:boolean;context?:{name:string}};
type FeedbackTarget={event:string;player:string};
type Pending=FeedbackTarget&{operation:string};
type OperationResult={cancelled?:boolean;operation?:string;event?:string;player?:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const READ_ACTIONS=new Set(['context','queue','sessions','roster','detail','history','links','family_list','family_detail']);
class Failure extends Error{constructor(public code:string){super(code);}}
const isAccessFailure=(code:string)=>code==='denied'||code==='sign_in_required';

function readOriginal(key:string):Pending|null {
 const raw=sessionStorage.getItem(key);
 if(raw===null)return null;
 let value;
 try{value=JSON.parse(raw);}catch{throw new Failure('recovery_unavailable');}
 if(!value||Object.keys(value).length!==3||![value.event,value.player,value.operation].every(id=>typeof id==='string'&&uuid.test(id)))
  throw new Failure('recovery_unavailable');
 return {event:value.event,player:value.player,operation:value.operation};
}

function confirmedOriginal(result:OperationResult,original:Pending){
 return result?.operation===original.operation&&result.event===original.event&&result.player===original.player;
}
export default function DevelopmentWorkspace(props:Props){
 const serverSubject=useWorkspaceSubject();
 const user=useUser();
 const subject=serverSubject??user.user?.id??null;
 const ar=props.locale==='ar';
 const t=(en:string,a:string)=>ar?a:en;
 const baseHref=`/${props.locale}/workspace/${props.academy}/${props.family?'guardian/':''}development`;
 if(!subject){
  return <div className="development-layout"><WorkspaceShell role={props.family?'guardian':'workspace'} module="development" locale={props.locale} context={props.family?t('Guardian workspace','مساحة ولي الأمر'):t('Academy workspace','مساحة الأكاديمية')} title={t('Development feedback','ملاحظات التطور')} homeHref={`/${props.locale}/workspace`} languageHref={`/${ar?'en':'ar'}/workspace/${props.academy}/${props.family?'guardian/':''}development`} navigation={[{href:baseHref,label:t('Development','التطور'),current:true}]} account={<UserButton/>}>
   {!user.isLoaded
    ?<SkeletonPage variant={props.initialEvent&&props.initialPlayer?'detail':'directory'} delayMs={150} label={t('Loading development…','جارٍ تحميل التطور…')}/>
    :<section className="development-workspace"><div className="apex-recovery-panel"><p role="alert">{t('Please sign in to view development feedback.','يرجى تسجيل الدخول لعرض ملاحظات التطور.')}</p><div className="journey-actions"><Link className="button primary" href={`/${props.locale}/sign-in`}>{t('Sign in','تسجيل الدخول')}</Link></div></div></section>}
  </WorkspaceShell></div>;
 }
 return <Journey key={`${subject}:${props.academy}:${props.family}:${props.initialEvent??''}:${props.initialPlayer??''}:${props.initialLink??''}:${props.initialAssessment??''}`} {...props} subject={subject}/>;
}
function Journey({locale: routeLocale,academy,family=false,initialEvent,initialPlayer,initialLink,initialAssessment,subject}:Props&{subject:string}){
 const router=useRouter();
 const readOwner=useWorkspaceReadOwner(subject,academy);
 const {showToast}=useToast();
 const {confirm}=useConfirmDialog();
 const reviewSource=useOwnerTodayReviewSource();
 const { locale, switchLanguage } = useWorkspacePresentationLocale(routeLocale);
 const exactTask=!family&&Boolean(initialEvent&&initialPlayer);
 const recoveryKey=`development:v1:${subject}:${academy}`;
 const resultTarget=useRef<FeedbackTarget|null>(null);
 const[role,setRole]=useState(''),[query,setQuery]=useState<Query|null>(null),[listing,setListing]=useState<Listing|null>(null),[stack,setStack]=useState<Query[]>([]),[detail,setDetail]=useState<FeedbackDetail|null>(null),[publication,setPublication]=useState<FeedbackPublication|null>(null);
 const[fields,setFields]=useState<FeedbackFields>(emptyFeedback),[language,setLanguage]=useState<'en'|'ar'>(locale==='ar'?'ar':'en'),[reason,setReason]=useState(''),[mode,setMode]=useState('view'),[busy,setBusy]=useState(true),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(''),[denied,setDenied]=useState(false),[pending,setPending]=useState<Pending|null>(null),[unknown,setUnknown]=useState(false),[confirmed,setConfirmed]=useState(false),[history,setHistory]=useState<FeedbackHistory[]>([]),[historyMore,setHistoryMore]=useState(false),[historyOpen,setHistoryOpen]=useState(false),[historyError,setHistoryError]=useState(''),[historyBusy,setHistoryBusy]=useState(false);
 const[from,setFrom]=useState(()=>{const d=new Date();d.setUTCDate(d.getUTCDate()-13);return d.toISOString().slice(0,10);}),[filter,setFilter]=useState('all'),[receipt,setReceipt]=useState('');
 const alive=useRef(true),generation=useRef(0),controller=useRef<AbortController|null>(null),opRunning=useRef(false),refreshingRef=useRef(false),dirtyRef=useRef(false),detailRef=useRef<FeedbackDetail|null>(null),queryRef=useRef<Query|null>(null),refreshRef=useRef<()=>void>(()=>{}),opener=useRef<HTMLButtonElement|null>(null),openerId=useRef('');
 const ar=locale==='ar',t=(en:string,a:string)=>ar?a:en,locked=!!pending||busy||confirmed,dirty=!!detail&&['edit','submit'].includes(mode)&&JSON.stringify(fields)!==JSON.stringify(detail.fields??emptyFeedback())||!!reason&&['return','withdraw'].includes(mode);
 useEffect(()=>{dirtyRef.current=dirty;detailRef.current=detail;queryRef.current=query;},[dirty,detail,query]);
 const capability:WorkspaceCapability=family?'guardian':role==='trainer'?'trainer':'owner';
 const message=(code:string)=>({denied:t('Access is unavailable. Return to your workspaces or sign in with the intended account.','الصلاحية غير متاحة. عد إلى مساحاتك أو سجل الدخول بالحساب المقصود.'),stale:t('A newer version exists. Reload it; retain and compare your text before reapplying.','يوجد إصدار أحدث. أعد تحميله وقارن نصك المحتفظ به قبل إعادة تطبيقه.'),conflict:t('This operation no longer matches the current state. Reload before trying again.','لم تعد العملية تطابق الحالة الحالية. أعد التحميل قبل المحاولة.'),state_changed:t('This revision is no longer editable or reviewable. Reload the current state.','لم يعد هذا الإصدار قابلاً للتحرير أو المراجعة. أعد تحميل الحالة الحالية.'),author_ineligible:t('The author’s original assignment is no longer current. Return this submission for a new reviewable version.','لم يعد تعيين المؤلف الأصلي سارياً. أعد الإرسال للحصول على إصدار جديد للمراجعة.'),not_ended:t('Feedback can be written after the session ends.','يمكن كتابة الملاحظات بعد انتهاء التدريب.'),limited:t('Too many requests. Wait briefly, then retry.','طلبات كثيرة. انتظر قليلاً ثم حاول مجدداً.'),invalid:t('Check the required text, field lengths and selected values.','تحقق من النصوص المطلوبة وأطوال الحقول والقيم المحددة.'),sign_in_required:t('Sign in again to check this feedback or recover the original save.','سجّل الدخول مجدداً للتحقق من الملاحظات أو استعادة الحفظ الأصلي.'),storage_unavailable:t('This browser could not keep a recovery reference. Nothing was submitted.','تعذر حفظ مرجع الاستعادة في هذا المتصفح. لم يُرسل شيء.'),recovery_unavailable:t('The saved recovery reference is unavailable. Keep this tab open and retry before saving.','مرجع الاستعادة المحفوظ غير متاح. أبقِ علامة التبويب مفتوحة وأعد المحاولة قبل الحفظ.')}[code]??t('Could not load or confirm the operation. Retry the current read.','تعذر تحميل العملية أو تأكيدها. أعد محاولة القراءة الحالية.'));
 const raw=useCallback(async<T,>(body:Record<string,unknown>,signal?:AbortSignal,options?:WorkspaceReadOptions<T>&{cap?:WorkspaceCapability}):Promise<T>=>{
  const action=typeof body.action==='string'?body.action:'';
  if(READ_ACTIONS.has(action)){
   const opController=signal?null:new AbortController();
   const activeSignal=signal??combineSignals([opController!.signal,timeoutSignal(15000)]);
   try{
    return await readOwner.read<T>(options?.cap??capability,'/api/development',body,activeSignal,{staleTime:45_000,...options});
   }catch(e){
    if(e instanceof WorkspaceReadFailure){
     if(e.status===401)throw new Failure('sign_in_required');
     if(e.status===403||e.code==='denied')throw new Failure('denied');
     throw new Failure(e.code);
    }
    throw e;
   }
  }
  const response=await fetch('/api/development',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({...body,academy}),cache:'no-store',signal:signal??AbortSignal.timeout(15000)});
  if(response.status===401)throw new Failure('sign_in_required');
  if(response.status===403)throw new Failure('denied');
  let result;
  try{result=await response.json();}catch{throw new Failure('unavailable');}
  if(!response.ok||result?.error||result?.data?.error)throw new Failure(result?.error??result?.data?.error??'unavailable');
  return result?.data as T;
 },[academy,capability,readOwner]);
 function hideOnAccessLoss(gen:number){return (error:WorkspaceReadFailure)=>{
  if(alive.current&&gen===generation.current)
   deny(error.status===401?'sign_in_required':error.code==='setup_required'?'setup_required':'denied');
 };}
 function clearSelection(){setDetail(null);setPublication(null);setMode('view');setFields(emptyFeedback());setReason('');setHistory([]);setHistoryOpen(false);setHistoryError('');setHistoryBusy(false);}
 function deny(code='denied'){generation.current++;controller.current?.abort();setDenied(true);setDetail(null);setPublication(null);setListing(null);setFields(emptyFeedback());setReason('');setHistory([]);setReceipt('');setMode('view');setConfirmed(false);setBusy(false);setRefreshing(false);setError(code);}
 async function confirmDiscard(){
  if(locked)return false;
  if(!dirty)return true;
  return confirm({
   title:t('Leave without saving these edits?','المغادرة دون حفظ هذه التعديلات؟'),
   description:t('Your unsaved feedback edits will be discarded.','ستُهمل تعديلات الملاحظات غير المحفوظة.'),
   confirmLabel:t('Discard edits','تجاهل التعديلات'),
   cancelLabel:t('Keep editing','متابعة التحرير'),
   tone:'destructive',
  });
 }
 function guardNavigation(e:MouseEvent<HTMLAnchorElement>){
  if (switchLanguage(e)) return;
  if(locked){e.preventDefault();return;}
  if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(e.currentTarget.target&&e.currentTarget.target!=='_self'))return;
  if(dirty){
   const href=e.currentTarget.getAttribute('href');
   e.preventDefault();
   if(!href)return;
   void confirmDiscard().then(ok=>{if(ok)router.push(href);});
  }
 }
 async function load(q:Query,newStack:Query[]=[],forceFresh=false){const gen=++generation.current;controller.current?.abort();const c=new AbortController();controller.current=c;clearSelection();const hadListing=listing!==null;if(hadListing)setRefreshing(true);else setBusy(true);setQuery(q);setStack(newStack);setError('');try{const data=await raw<Listing>(q,combineSignals([c.signal,timeoutSignal(15000)]),{forceFresh,onAccessLost:hideOnAccessLoss(gen),onRevalidated:fresh=>{if(alive.current&&gen===generation.current)setListing(fresh);}});if(!alive.current||gen!==generation.current)return;setListing(data);setDenied(false);return true;}catch(e){if(!alive.current||gen!==generation.current||(e instanceof DOMException&&e.name==='AbortError'))return;const code=e instanceof Failure?e.code:'unavailable';if(isAccessFailure(code))deny(code);else{setListing(null);setError(code);}}finally{if(alive.current&&gen===generation.current){setBusy(false);setRefreshing(false);}}}
 function showDetail(next:FeedbackDetail){
  setDetail(next);setRole(next.owner?'owner':'trainer');setDenied(false);
  setFields(next.fields??emptyFeedback());setLanguage(next.language??(ar?'ar':'en'));
 }
 async function initialLoad(){
  const gen=++generation.current;
  setBusy(true);setError('');
  try{
   if(family){
    setRole('guardian');
    if(initialLink){
     const loaded=await load({action:'family_list',link:initialLink});
     if(loaded&&initialAssessment){
      const currentGeneration=generation.current;
      try{
       const value=await raw<FeedbackPublication>({action:'family_detail',link:initialLink,assessment:initialAssessment});
       if(alive.current&&currentGeneration===generation.current)setPublication(value);
      }catch(e){
       if(!alive.current||currentGeneration!==generation.current)return;
       if(e instanceof Failure&&isAccessFailure(e.code))deny(e.code);else setError('unavailable');
      }
     }
    }else await load({action:'links'});
    return;
   }
   if(initialEvent&&initialPlayer){
    const next=await raw<FeedbackDetail>({action:'detail',event:initialEvent,player:initialPlayer});
    if(alive.current&&gen===generation.current)showDetail(next);
    return;
   }
   const ctx=await raw<{role:string}>({action:'context'},undefined,{cap:'owner'});
   if(!alive.current||gen!==generation.current)return;
   setRole(ctx.role);
   await load(ctx.role==='owner'?{action:'queue',scope:'all'}:{action:'sessions',from});
  }catch(e){
   if(!alive.current||gen!==generation.current)return;
   const code=e instanceof Failure?e.code:'unavailable';
   if(isAccessFailure(code))deny(code);else setError(code);
  }finally{
   if(alive.current&&gen===generation.current)setBusy(false);
  }
 }
 useEffect(()=>{
  alive.current=true;
  let mounted=true;
  queueMicrotask(()=>{
   if(!mounted)return;
   if(!family){
    try{
     const original=readOriginal(recoveryKey);
     if(original){setPending(original);setUnknown(true);setBusy(false);return;}
    }catch{/* Reads remain available. A save checks recovery storage before submission. */}
   }
   void initialLoad();
  });
  return()=>{mounted=false;alive.current=false;controller.current?.abort();};
 // Identity, academy and explicit route changes remount this journey.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 async function open(item:FeedbackSummary,event?:React.MouseEvent<HTMLButtonElement>){if(!(await confirmDiscard()))return;opener.current=event?.currentTarget??null;openerId.current=item.id;
  if(query?.action==='sessions'){await load({action:'roster',event:item.id});return;}
  if(query?.action==='links'){await load({action:'family_list',link:item.id});return;}
  const gen=++generation.current;controller.current?.abort();const c=new AbortController();controller.current=c;clearSelection();setRefreshing(true);setError('');
  try{if(family){const p=await raw<FeedbackPublication>({action:'family_detail',link:query?.link,assessment:item.id},combineSignals([c.signal,timeoutSignal(15000)]),{onAccessLost:hideOnAccessLoss(gen),onRevalidated:fresh=>{if(alive.current&&gen===generation.current)setPublication(fresh);}});if(!alive.current||gen!==generation.current)return;setPublication(p);}
   else{const d=await raw<FeedbackDetail>({action:'detail',event:item.event_id??query?.event,player:item.player_id??item.id},combineSignals([c.signal,timeoutSignal(15000)]),{onAccessLost:hideOnAccessLoss(gen),onRevalidated:fresh=>{if(alive.current&&gen===generation.current&&!dirtyRef.current)showDetail(fresh);}});if(!alive.current||gen!==generation.current)return;setDetail(d);setFields(d.fields??emptyFeedback());setLanguage(d.language??(ar?'ar':'en'));}}
  catch(e){if(alive.current&&gen===generation.current&&!(e instanceof DOMException&&e.name==='AbortError')){const code=e instanceof Failure?e.code:'unavailable';if(isAccessFailure(code))deny(code);else setError(code);}}finally{if(alive.current&&gen===generation.current)setRefreshing(false);}}
 async function refresh(keepText=false,background=false){
  if(pending||opRunning.current||refreshingRef.current)return;
  const target=resultTarget.current??detailRef.current;
  if(!query&&!target){
   if(!family){
    try{
     const original=readOriginal(recoveryKey);
     if(original){setPending(original);setUnknown(true);setBusy(false);return;}
    }catch{/* A read does not replace a saved recovery reference. */}
   }
   await initialLoad();return;
  }
  const gen=++generation.current;
  refreshingRef.current=true;
  if(background||listing!==null||detail!==null||publication!==null)setRefreshing(true);else setBusy(true);
  setError('');
  try{
   if(target){
    const fresh=await raw<FeedbackDetail>({action:'detail',event:target.event,player:target.player},undefined,{forceFresh:true});
    if(!alive.current||gen!==generation.current)return;
    if(keepText){setDetail(fresh);showToast(t('Current version loaded. Your text is retained; compare it before saving.','حُمّل الإصدار الحالي. احتُفظ بنصك؛ قارنه قبل الحفظ.'),'info');}
    else{showDetail(fresh);setMode('view');setReason('');}
   }
   if(publication&&family&&query){
    try{
     const next=await raw<FeedbackPublication>({action:'family_detail',link:query.link,assessment:publication.id},undefined,{forceFresh:true});
     if(!alive.current||gen!==generation.current)return;
     setPublication(next);
    }catch(e){
     if(!(e instanceof Failure)||e.code!=='denied')throw e;
     if(!alive.current||gen!==generation.current)return;
     // A withdrawn item and a revoked link both deny the detail. Recheck the list independently.
     setPublication(null);setListing(null);
    }
   }
   if(query){
    const next=await raw<Listing>(query,undefined,{forceFresh:true});
    if(!alive.current||gen!==generation.current)return;
    setListing(next);setDenied(false);
   }
   if(confirmed)showToast(t('Changes saved.','تم حفظ التغييرات.'),'success');
   setConfirmed(false);resultTarget.current=null;
  }catch(e){
   if(!alive.current||gen!==generation.current)return;
   const code=e instanceof Failure?e.code:'unavailable';
   if(isAccessFailure(code))deny(code);
   else{setError(code);setListing(null);}
  }finally{
   refreshingRef.current=false;
   if(alive.current&&gen===generation.current){setBusy(false);setRefreshing(false);}
  }
 }
 useEffect(()=>{refreshRef.current=()=>{if(opRunning.current||pending||busy||refreshingRef.current)return;void refresh(dirtyRef.current,true);};});
 useEffect(()=>listenForVisibleResume(()=>refreshRef.current()),[]);
 useEffect(()=>{
  const onLeave=(e:BeforeUnloadEvent)=>{if(dirty||pending){e.preventDefault();e.returnValue='';}};
  window.addEventListener('beforeunload',onLeave);
  return()=>window.removeEventListener('beforeunload',onLeave);
 },[dirty,pending]);
 function clearOriginal(original:Pending){
  try{
   if(readOriginal(recoveryKey)?.operation===original.operation)sessionStorage.removeItem(recoveryKey);
  }catch{/* Keep any unresolved stored reference available on reopen. */}
  setPending(null);setUnknown(false);
 }
 async function acknowledged(result:OperationResult,original:Pending){
  clearOriginal(original);
  readOwner.invalidatePath('/api/development');
  if(result.cancelled&&detailRef.current?.event===original.event&&detailRef.current.player===original.player){
   showToast(t('The original operation did not commit. Review your retained input before trying again.','لم تُحفظ العملية الأصلية. راجع مدخلاتك المحتفظ بها قبل المحاولة.'),'info');return;
  }
  if(!result.cancelled){
   setReceipt(original.operation);setConfirmed(true);
  }
  const gen=generation.current;
  resultTarget.current={event:original.event,player:original.player};
  setRefreshing(true);
  try{
   const next=await raw<FeedbackDetail>({action:'detail',event:original.event,player:original.player},undefined,{forceFresh:true});
   const list=queryRef.current?await raw<Listing>(queryRef.current,undefined,{forceFresh:true}):null;
   if(!alive.current||gen!==generation.current)return;
   showDetail(next);setReason('');setMode('view');setHistoryOpen(false);setHistory([]);
   if(list)setListing(list);
   showToast(result.cancelled?t('The original operation did not commit.','لم تُحفظ العملية الأصلية.'):t('Changes saved.','تم حفظ التغييرات.'),result.cancelled?'info':'success');
   setConfirmed(false);resultTarget.current=null;
  }catch(e){
   if(!alive.current||gen!==generation.current)return;
   const code=e instanceof Failure?e.code:'unavailable';
   if(isAccessFailure(code))deny(code);
   else{setListing(null);setError(code);}
  }finally{
   if(alive.current&&gen===generation.current)setRefreshing(false);
  }
 }
 async function command(act:string){
  if(!detail||locked||opRunning.current)return;
  setError('');
  const original={event:detail.event,player:detail.player,operation:crypto.randomUUID()};
  try{
   const existing=readOriginal(recoveryKey);
   if(existing){setPending(existing);setUnknown(true);return;}
   const stored=JSON.stringify(original);
   sessionStorage.setItem(recoveryKey,stored);
   if(sessionStorage.getItem(recoveryKey)!==stored)throw new Failure('storage_unavailable');
  }catch(e){setError(e instanceof Failure?e.code:'storage_unavailable');return;}
  setPending(original);setUnknown(false);opRunning.current=true;
  try{
   const result=await raw<OperationResult>({action:'command',...original,command:act,version:detail.version,
    fields:act==='save'||act==='submit'?{...fields}:{},language,reason:act==='return'||act==='withdraw'?reason.trim():''});
   if(!confirmedOriginal(result,original))throw new Failure('unavailable');
   if(alive.current)await acknowledged(result,original);
  }catch(e){
   if(!alive.current)return;
   const code=e instanceof Failure?e.code:'unavailable';
   if(code==='denied'){clearOriginal(original);deny(code);}
   else if(['stale','conflict','state_changed','invalid','limited','author_ineligible','not_ended'].includes(code)){
    clearOriginal(original);if(['stale','conflict','state_changed'].includes(code))readOwner.invalidatePath('/api/development');setError(code);
   }else{
    if(code==='sign_in_required')deny(code);
    setUnknown(true);
   }
  }finally{opRunning.current=false;}
 }
 async function reconcile(){
  if(!pending||opRunning.current)return;
  const original=pending;
  opRunning.current=true;setBusy(true);setError('');
  try{
   const result=await raw<OperationResult>({action:'operation',...original});
   if(result?.cancelled!==true&&!confirmedOriginal(result,original))throw new Failure('unavailable');
   if(alive.current)await acknowledged(result,original);
  }catch(e){
   if(!alive.current)return;
   const code=e instanceof Failure?e.code:'unavailable';
   if(isAccessFailure(code))deny(code);else setError(code);
   setUnknown(true);
  }finally{
   opRunning.current=false;
   if(alive.current)setBusy(false);
  }
 }
 async function loadHistory(before?:number){if(!detail||historyBusy||pending)return;setHistoryBusy(true);setHistoryError('');const gen=generation.current;try{const h=await raw<{items:FeedbackHistory[];more:boolean}>({action:'history',event:detail.event,player:detail.player,before});if(!alive.current||gen!==generation.current)return;setHistory(before?[...history,...h.items]:h.items);setHistoryMore(h.more);setHistoryOpen(true);}catch(e){if(alive.current&&gen===generation.current){if(e instanceof Failure&&isAccessFailure(e.code))deny(e.code);else setHistoryError('unavailable');}}finally{if(alive.current&&gen===generation.current)setHistoryBusy(false);}}
 async function next(){if(!listing?.more||!query||!(await confirmDiscard()))return;const last=listing.items.at(-1)!;void load({...query,after:last.id,...(query.action==='sessions'?{after_at:last.starts_at}:{})},[...stack,query]);}
 const status=(s:string|null|undefined)=>({draft:t('Draft','مسودة'),submitted:t('Awaiting Owner review','بانتظار مراجعة المالك'),returned:t('Changes requested','مطلوب تعديل'),published:t('Published','منشور'),withdrawn:t('Withdrawn','مسحوب')}[s??'']??t('Not started','لم يبدأ'));
 const publicFields=(f:Partial<FeedbackFields>)=><div className="development-public">{(['strengths','focus','next']as const).map((key,i)=><section key={key} className="apex-dev-field"><h3>{[t('Strengths','نقاط القوة'),t('Improvement focus','محور التحسين'),t('Next steps','الخطوات القادمة')][i]}</h3><p dir="auto">{f[key]||t('Not entered','لم تُكتب بعد')}</p></section>)}</div>;
 const historyTitle=(kind:string)=>({save:t('Draft saved','حُفظت المسودة'),submit:t('Submitted','أُرسلت للمراجعة'),return:t('Returned for changes','أُعيدت للتعديل'),publish:t('Published','نُشرت'),amend:t('Amendment started','بدأ التعديل'),withdraw:t('Withdrawn','سُحبت')}[kind]??kind);
 const inspector=publication?<div className="apex-dev-card apex-dev-detail"><header className="apex-dev-summary"><div className="apex-dev-summary-top"><h3>{publication.context.name}</h3><span className="apex-role-badge">{t('Published','منشور')}</span></div><p className="apex-dev-meta">{publication.context.title} · {publication.context.branch} · {publication.context.sport}</p><p className="apex-dev-meta">{new Date(publication.context.starts_at).toLocaleString(ar?'ar':'en',{timeZone:publication.context.timezone})} · {publication.context.timezone}</p><p className="apex-dev-meta">{t('Published','نُشر')} {new Date(publication.created_at).toLocaleString(ar?'ar':'en')} · {t('Revision','الإصدار')} {publication.revision}</p></header>{publicFields(publication.fields)}</div>:detail?<div className="apex-dev-card apex-dev-detail">
 <header className="apex-dev-summary"><div className="apex-dev-summary-top"><h3>{detail.name}</h3><p className="development-status apex-role-badge">{status(detail.state)} · {t('Revision','الإصدار')} {detail.revision}</p></div><p className="apex-dev-meta">{detail.title} · {detail.branch} · {detail.sport}</p><p className="apex-dev-meta">{new Date(detail.starts_at).toLocaleString(ar?'ar':'en',{timeZone:detail.timezone})} · {detail.timezone}</p></header>
 {detail.internal_reason&&<section className="development-private apex-dev-private"><strong>{t('Internal review reason','سبب المراجعة الداخلي')}</strong><p dir="auto">{detail.internal_reason}</p></section>}
 {detail.publication&&<p className="apex-dev-pub-note">{t(`Family currently sees published revision ${detail.publication.revision}.`,`ترى الأسرة حالياً الإصدار المنشور ${detail.publication.revision}.`)}</p>}
 {mode==='edit'?<div className="apex-focus-card apex-dev-form"><label>{t('Content language','لغة الملاحظات')}<Select disabled={locked} value={language} onChange={e=>setLanguage(e.target.value as 'en'|'ar')}><option value="en">English</option><option value="ar">العربية</option></Select></label>{(['strengths','focus','next','private']as const).map((key,i)=><label key={key}>{[t('Strengths','نقاط القوة'),t('Improvement focus','محور التحسين'),t('Next steps','الخطوات القادمة'),t('Private staff note — never shared with families','ملاحظة خاصة للطاقم — لا تُعرض للأسرة')][i]}<textarea dir="auto" rows={3} disabled={locked} value={fields[key]} onChange={e=>setFields({...fields,[key]:e.target.value})}/><small>{t('Maximum 2,000 characters per field.','الحد الأقصى ٢٠٠٠ حرف لكل حقل.')}</small></label>)}<div className="journey-actions"><Button disabled={locked} onClick={()=>void command('save')}>{t('Save draft','حفظ المسودة')}</Button><Button className="primary" disabled={locked} onClick={()=>{if(!fields.strengths.trim()||!fields.focus.trim()||!fields.next.trim()){setError('invalid');return;}setMode('submit');}}>{t('Review submission','مراجعة الإرسال')}</Button></div></div>:mode==='submit'?<section className="apex-focus-card apex-dev-review"><h3>{t('Review exact submission','مراجعة الإرسال بالتحديد')}</h3>{publicFields(fields)}<section className="development-private apex-dev-private"><strong>{t('Private staff note','ملاحظة الطاقم الخاصة')}</strong><p dir="auto">{fields.private||t('None','لا توجد')}</p></section><p>{t('Submitting freezes this version for Owner review. It does not publish it.','يثبت الإرسال هذا الإصدار لمراجعة المالك ولا ينشره.')}</p><div className="journey-actions"><Button className="primary" disabled={locked} onClick={()=>void command('submit')}>{t('Submit for Owner review','إرسال لمراجعة المالك')}</Button><Button disabled={locked} onClick={()=>setMode('edit')}>{t('Back to editing','العودة للتحرير')}</Button></div></section>:<>
 {publicFields(detail.fields??{})}{detail.fields?.private&&<section className="development-private apex-dev-private"><strong>{t('Private staff note','ملاحظة الطاقم الخاصة')}</strong><p dir="auto">{detail.fields.private}</p></section>}
 {!detail.owner&&detail.ended&&(!detail.id||['draft','returned'].includes(detail.state??''))&&<div className="journey-actions"><Button className="primary" disabled={locked} onClick={()=>setMode('edit')}>{detail.id?t('Continue draft','متابعة المسودة'):t('Write feedback','كتابة الملاحظات')}</Button></div>}
 {!detail.owner&&['published','withdrawn'].includes(detail.state??'')&&<div className="journey-actions"><Button disabled={locked} onClick={()=>void command('amend')}>{t('Propose an amendment','اقتراح تعديل')}</Button></div>}
 {detail.owner&&detail.state==='submitted'&&mode==='view'&&<div className="journey-actions"><Button className={exactTask?'primary':undefined} disabled={locked||detail.self||!detail.author_current} onClick={()=>setMode('publish')}>{t('Review publication','مراجعة النشر')}</Button><Button disabled={locked||detail.self} onClick={()=>setMode('return')}>{t('Request changes','طلب تعديلات')}</Button></div>}
 {detail.owner&&detail.state==='submitted'&&!detail.author_current&&<p role="status">{message('author_ineligible')}</p>}{detail.owner&&detail.self&&detail.state==='submitted'&&<p role="status">{t('A different-account Owner must review this submission.','يجب أن يراجع هذا الإرسال مالك من حساب مختلف.')}</p>}
 {detail.owner&&detail.publication&&mode==='view'&&<div className="journey-actions"><Button disabled={locked} onClick={()=>setMode('withdraw')}>{t('Withdraw publication','سحب المنشور')}</Button></div>}
 {mode==='publish'&&<section className="development-confirm apex-focus-card"><h3>{t('Publish this exact version?','نشر هذا الإصدار بالتحديد؟')}</h3><p>{t('Only the three public fields above become available to currently approved and enabled linked Guardians. Private notes stay internal.','تتاح الحقول العامة الثلاثة أعلاه فقط لأولياء الأمور المرتبطين المعتمدين والمفعّلين حالياً. تبقى الملاحظات الخاصة داخلية.')}</p><div className="journey-actions"><Button className={exactTask?'primary':undefined} disabled={locked} onClick={()=>void command('publish')}>{t('Confirm publication','تأكيد النشر')}</Button><Button disabled={locked} onClick={()=>setMode('view')}>{t('Back to review','العودة للمراجعة')}</Button></div></section>}
 {['return','withdraw'].includes(mode)&&<section className="development-confirm apex-focus-card"><h3>{mode==='return'?t('Return for changes','إعادة للتعديل'):t('Withdraw current publication','سحب المنشور الحالي')}</h3><label>{t('Internal reason','سبب داخلي')}<textarea rows={3} dir="auto" disabled={locked} value={reason} onChange={e=>setReason(e.target.value)}/></label><p>{mode==='return'?t('The Trainer can revise. Any existing publication stays visible.','يمكن للمدرب التعديل. يبقى أي منشور سابق مرئياً.'):t('Future family reads will hide this publication. History remains.','لن تعرض القراءات التالية للأسرة هذا المنشور. يبقى السجل.')}</p><div className="journey-actions"><Button className={exactTask&&mode==='return'?'primary':undefined} disabled={locked||!reason.trim()} onClick={()=>void command(mode)}>{mode==='return'?t('Confirm return','تأكيد الإعادة'):t('Confirm withdrawal','تأكيد السحب')}</Button><Button disabled={locked} onClick={()=>{setReason('');setMode('view');}}>{t('Back','رجوع')}</Button></div></section>}
 </>}
 {detail.id&&<section className="apex-dev-history-section"><div className="journey-actions"><Button disabled={locked||historyBusy} onClick={()=>historyOpen?setHistoryOpen(false):void loadHistory()}>{historyOpen?t('Hide internal history','إخفاء السجل الداخلي'):t('Internal revision history','سجل الإصدارات الداخلي')}</Button></div>{historyBusy&&<p role="status">{t('Loading history…','جارٍ تحميل السجل…')}</p>}{historyError&&<p role="alert">{t('Could not load history. Try again.','تعذر تحميل السجل. حاول مجدداً.')}</p>}{historyOpen&&<ol className="apex-dev-history">{history.map(h=><li key={h.version}><strong>{historyTitle(h.kind)} · {t('Revision','الإصدار')} {h.revision}</strong><p>{new Date(h.created_at).toLocaleString(ar?'ar':'en')}</p>{h.reason&&<p dir="auto">{h.reason}</p>}{(h.submitted_fields||h.published_fields)&&<details><summary>{t('Retained exact text','النص المحفوظ بالتحديد')}</summary>{publicFields(h.submitted_fields??h.published_fields??{})}{h.submitted_fields?.private&&<section className="development-private apex-dev-private"><strong>{t('Private staff note','ملاحظة الطاقم الخاصة')}</strong><p dir="auto">{h.submitted_fields.private}</p></section>}</details>}</li>)}</ol>}{historyOpen&&historyMore&&<Button disabled={locked||historyBusy} onClick={()=>void loadHistory(history.at(-1)?.version)}>{t('Earlier history','السجل الأقدم')}</Button>}</section>}
 </div>:<div className="inspector-empty"><p>{t('Choose a player or assessment to continue.','اختر لاعباً أو تقييماً للمتابعة.')}</p></div>;
 const todayReturn=detail?.owner&&detail.id&&detail.id===reviewSource
  &&detail.event===initialEvent&&detail.player===initialPlayer
  ?ownerTodayTaskReturn(locale,academy,'development',detail.id):null;
 const browseHref=`/${locale}/workspace/${academy}/development`;
 const familyBase=`/${locale}/workspace/${academy}/guardian`;
 const guardianLink=!denied&&query?.action==='family_list'&&typeof query.link==='string'?query.link:undefined;
 const roleBadgeLabel=family?t('Guardian progression','تطور اللاعب لولي الأمر'):role==='owner'?t('Owner review queue','قائمة مراجعة المالك'):t('Trainer assessment','تقييم المدرب');
 const initialLoading=busy&&!listing&&!detail&&!publication&&!error&&!denied&&!unknown&&!confirmed;
 const isRefreshing=(busy||refreshing)&&!initialLoading;
 return <div className="development-layout"><WorkspaceShell navigationPending={!role&&!denied} role={family?'guardian':role==='owner'?'owner':role==='trainer'?'trainer':'workspace'} module="development" locale={locale} context={family?t('Guardian workspace','مساحة ولي الأمر'):role==='owner'?t('Academy Owner workspace','مساحة مالك الأكاديمية'):t('Trainer workspace','مساحة المدرب')} title={t('Development feedback','ملاحظات التطور')} homeHref={`/${locale}/workspace`} languageHref={`/${ar?'en':'ar'}/workspace/${academy}/${family?'guardian/':''}development`} onNavigate={guardNavigation} guardianLink={guardianLink} navigation={[{href:`/${locale}/workspace`,label:t('Your workspaces','مساحاتك')},{href:family?`${familyBase}/training`:`/${locale}/workspace/${academy}/${role==='owner'?'programs':'trainer/schedule'}`,label:t('Training & attendance','التدريبات والحضور')},{href:family?`${familyBase}/development`:browseHref,label:t('Development','التطور'),current:true}]} account={<UserButton/>}>
 <header className="task-header apex-studio-head">
  <div className="apex-studio-title">
   <span className="apex-role-badge">{roleBadgeLabel}</span>
   <h1>{exactTask?t('Development feedback','ملاحظات التطور'):t('Player development','تطور اللاعبين')}</h1>
   {!exactTask&&<p>{family?t('Published feedback for your approved linked player.','الملاحظات المنشورة للاعب المرتبط بك والمعتمد.'):t('Write after a session, review the exact version, then share published feedback with the approved family.','اكتب بعد التدريب وراجع الإصدار بالتحديد ثم شارك المنشور مع الأسرة المعتمدة.')}</p>}
  </div>
  <div className="journey-actions">
   {isRefreshing&&<span className="apex-role-badge" aria-live="polite">{t('Refreshing…','جارٍ التحديث…')}</span>}
   {todayReturn&&<Link className="ui-button" href={todayReturn.href} prefetch={false} aria-disabled={locked} onClick={guardNavigation}>{todayReturn.label}</Link>}
   {exactTask&&<Link className="ui-button" href={browseHref} prefetch={false} aria-disabled={locked} onClick={guardNavigation}>{t('Browse development','تصفح التطور')}</Link>}
   <Button disabled={locked} onClick={()=>void refresh(dirty)}>{t('Refresh','تحديث')}</Button>
  </div>
 </header>
 <section className="development-workspace">
 {pending&&<section role="status" className="development-confirm apex-focus-card apex-recovery-panel"><strong>{unknown?t('Outcome unknown. Do not submit again.','النتيجة غير معروفة. لا ترسل مجدداً.'):t('Saving…','جارٍ الحفظ…')}</strong>{unknown&&<Button disabled={busy} onClick={()=>void reconcile()}>{t('Check original operation','التحقق من العملية الأصلية')}</Button>}</section>}
 {denied?<p role="alert" className="apex-recovery-panel">{message(error||'denied')}</p>:<>
 {error&&!(confirmed&&error==='unavailable')&&<div role="alert" className="apex-recovery-panel">{message(error)}{!pending&&<Button disabled={busy} onClick={()=>void refresh(dirty)}>{t('Try again; retain text','أعد المحاولة مع الاحتفاظ بالنص')}</Button>}</div>}{receipt&&<p className="development-receipt">{t('Confirmed operation','العملية المؤكدة')}: {receipt}</p>}
 {confirmed&&!pending&&refreshing&&<p role="status">{t('Operation confirmed. Reloading the current saved result.','تأكدت العملية. جارٍ تحميل النتيجة المحفوظة الحالية.')}</p>}
 {confirmed&&!pending&&!busy&&!refreshing&&<section role="status" className="apex-recovery-panel"><p>{t('Save confirmed; the current read failed. Reload before continuing.','تأكد الحفظ وفشلت القراءة الحالية. أعد التحميل قبل المتابعة.')}</p><Button disabled={busy} onClick={()=>void refresh()}>{t('Try again','حاول مجدداً')}</Button></section>}
 {initialLoading?<SkeletonPage variant={exactTask?'detail':'directory'} delayMs={150} label={t('Loading development…','جارٍ تحميل التطور…')}/>:!confirmed&&!unknown&&(exactTask
 ?<WorkspacePanes task arabic={ar} title={t('Feedback details','تفاصيل الملاحظات')} selected={!!detail} selectionKey={detail?.id??detail?.player}
   inspector={error==='unavailable'?<p>{t('Read unavailable. Try again; your unsaved text is retained.','القراءة غير متاحة. أعد المحاولة؛ نصك غير المحفوظ باقٍ.')}</p>:detail?inspector:null}>{null}</WorkspacePanes>
 :<WorkspacePanes arabic={ar} title={t('Feedback details','تفاصيل الملاحظات')} selected={!!detail||!!publication} selectionKey={detail?.player??publication?.id} blocked={locked} onBack={()=>{void confirmDiscard().then(ok=>{if(!ok)return;clearSelection();requestAnimationFrame(()=>{const target=opener.current?.isConnected?opener.current:document.querySelector<HTMLButtonElement>(`button[data-feedback-id="${openerId.current}"]`);target?.focus();});});}} inspector={error==='unavailable'?<p>{t('Read unavailable. Try again; your unsaved text is retained.','القراءة غير متاحة. أعد المحاولة؛ نصك غير المحفوظ باقٍ.')}</p>:inspector}>
 {(role==='owner'||query?.action==='sessions'||query?.action==='queue'||query?.action==='roster'||query?.action==='family_list')&&<div className="apex-planning-card apex-dev-controls">
  {role==='owner'&&<div className="journey-actions"><Button className={query?.action==='queue'?'primary':undefined} disabled={locked} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load({action:'queue',scope:filter});});}}>{t('Assessments','التقييمات')}</Button><Button className={query?.action==='sessions'||query?.action==='roster'?'primary':undefined} disabled={locked} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load({action:'sessions',from});});}}>{t('Session players','لاعبو التدريب')}</Button></div>}
  {query?.action==='sessions'&&<div className="apex-dev-filter-row"><label>{t('First day — 14-day view','أول يوم — عرض ١٤ يوماً')}<input type="date" disabled={locked} value={from} onChange={e=>setFrom(e.target.value)}/></label><Button disabled={locked||!from} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load({action:'sessions',from});});}}>{t('Show ended sessions','عرض التدريبات المنتهية')}</Button></div>}
  {query?.action==='queue'&&<label>{t('Review filter','تصفية المراجعة')}<Select disabled={locked} value={filter} onChange={e=>{const nextFilter=e.target.value;void confirmDiscard().then(ok=>{if(!ok)return;setFilter(nextFilter);void load({action:'queue',scope:nextFilter});});}}><option value="all">{t('All retained assessments','كل التقييمات المحفوظة')}</option><option value="submitted">{t('Awaiting my review','بانتظار مراجعتي')}</option></Select></label>}
  {query?.action==='roster'&&<Button disabled={locked} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load({action:'sessions',from});});}}>{t('Back to sessions','العودة للتدريبات')}</Button>}
  {query?.action==='family_list'&&<div className="journey-actions">
   {listing?.context?.name&&<p dir="auto">{listing.context.name}</p>}
   <Button disabled={locked} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load({action:'links'});});}}>{t('Choose linked player','اختيار اللاعب المرتبط')}</Button>
  </div>}
 </div>}
 {listing&&<div className="apex-planning-card apex-dev-list-card"><h2>{query?.action==='links'?t('Linked players','اللاعبون المرتبطون'):query?.action==='sessions'?t('Ended published sessions','التدريبات المنشورة المنتهية'):query?.action==='roster'?t('Session players','لاعبو التدريب'):query?.action==='family_list'?t('Published feedback','ملاحظات منشورة'):t('Assessments','التقييمات')}</h2>{listing.items.length===0?<section className="journey-card apex-dev-empty"><h3>{t('Nothing to show in this selection','لا توجد نتائج ضمن هذا الاختيار')}</h3><p>{family?t('Only currently approved development links and published feedback appear. Contact the academy if you expected access.','تظهر فقط ارتباطات التطور المعتمدة حالياً والملاحظات المنشورة. تواصل مع الأكاديمية إذا توقعت صلاحية.'):t('Choose another period or filter. Drafts are created by assigned Trainers after a published session ends.','اختر فترة أو تصفية أخرى. ينشئ المدرب المعيّن المسودة بعد انتهاء التدريب المنشور.')}</p></section>:<ul className="development-list">{listing.items.map(item=><li key={item.id}><Button className="apex-dev-card" data-feedback-id={item.id} disabled={locked||item.available===false} aria-pressed={detail?.player===item.id||detail?.id===item.id||publication?.id===item.id} onClick={e=>void open(item,e)}><strong>{item.name??item.title}</strong>{item.branch&&<span className="apex-dev-item-meta">{item.branch} · {item.sport}</span>}{item.starts_at&&<span className="apex-dev-item-meta">{new Date(item.starts_at).toLocaleString(ar?'ar':'en',item.timezone?{timeZone:item.timezone}:{})}</span>}{!family&&item.state!==undefined&&<span className="apex-role-badge">{status(item.state)}</span>}{item.available===false&&<span className="apex-dev-item-meta">{t('Authored by a different Trainer','كتبه مدرب مختلف')}</span>}</Button></li>)}</ul>}<div className="journey-actions"><Button disabled={locked||stack.length===0} onClick={()=>{void confirmDiscard().then(ok=>{if(ok)void load(stack.at(-1)!,stack.slice(0,-1));});}}>{t('Previous page','الصفحة السابقة')}</Button><Button disabled={locked||!listing.more} onClick={()=>void next()}>{t('Next page','الصفحة التالية')}</Button></div></div>}
 </WorkspacePanes>)}
 </>}
 </section></WorkspaceShell></div>;
}
