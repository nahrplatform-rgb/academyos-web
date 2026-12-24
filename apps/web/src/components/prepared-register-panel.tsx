'use client';

import {useEffect,useEffectEvent,useRef,useState,useSyncExternalStore,type MouseEvent,type ReactNode} from 'react';
import {listenForVisibleResume} from '@/lib/visible-resume';
import {Button,Input,Select} from './ui/controls';
import {useToast} from './ui/toast';
import {useConfirmDialog} from './ui/confirm-dialog';
import {SkeletonPage} from './ui/skeleton';
import {useWorkspaceReadOwner} from './workspace-runtime';
import {useRegisterAccount} from './register-account-context';
import {ownerNavigation} from './owner-navigation';
import WorkspaceShell from './workspace-shell';
import WorkspacePanes from './workspace-panes';
import {usePathname,useRouter} from 'next/navigation';
import {formatCount,formatQuantity} from '@/lib/experience-format';
import {ownerSessionReturn,ownerSessionSourceSuffix,useOwnerSessionSource} from '@/lib/owner-session-navigation';
import {prepareWorkspaceShell} from '@/lib/workspace-public-shell';
import {rememberWorkspaceLaunch} from '@/lib/workspace-launch';
import type {RegisterPacket} from '@/lib/local-register-codec';
import {ownerRegisterPilot} from '@/lib/owner-register-pilot';
import {armRegisterAccount,readRegisterAccount,rememberPreparedRegister,requireRegisterAccount,REGISTER_DRAFT_EXIT_EVENT,
  subscribeRegisterAccount} from '@/lib/register-device-account';
import {readRegisterSlot,subscribeRegisterSlot,type RegisterContext} from '@/lib/register-device-slots';
import {useRegisterSession} from '@/lib/register-session';
import {prepareRegisterShell,registerShellAvailable,PREPARED_REGISTER_PATH} from '@/lib/register-public-shell';

type Pilot=ReturnType<typeof ownerRegisterPilot>;
type Read=Awaited<ReturnType<Pilot['read']>>;
type Mark='present'|'absent';
export type PreparedRegisterView={query:string;filter:string;selected:string|null;loaded:number;locale:string;paneScroll:number;windowScroll:number};
type Props={locale:string;scope:RegisterContext;offline?:boolean;offlineGeneration?:string;onCancel?:(locale:string)=>void;normal?:boolean;account?:ReactNode;initialView?:PreparedRegisterView;onInspect?:(player:string,view:PreparedRegisterView)=>void};
async function readVisible(pilot:Pilot,count=0) {
  let read=await pilot.read();
  while(read.page?.more&&read.page.players.length<count){
    const next=await pilot.read(read.page.players.at(-1)?.id);
    if(!next.page||next.page.revision!==read.page.revision)throw new Error('register_unavailable');
    read={...next,page:{...next.page,players:[...read.page.players,...next.page.players]}};
  }
  return read;
}
function generation(subject:string) {
  try {
    const account=readRegisterAccount();
    return account?.subject===subject&&account.mode==='active'?account.generation:null;
  } catch {return null;}
}

function subscribeConnection(listener:()=>void){window.addEventListener('online',listener);window.addEventListener('offline',listener);return()=>{window.removeEventListener('online',listener);window.removeEventListener('offline',listener);};}
export default function PreparedRegisterPanel({locale:initialLocale,scope,offline=false,offlineGeneration,onCancel,normal=false,account,initialView,onInspect}:Props) {
  const {subject,academy,event}=scope;
  const sessionSource=useOwnerSessionSource();
  const beforeOnline=useRegisterSession();
  const registerAccount=useRegisterAccount();
  const readOwner=useWorkspaceReadOwner(subject,academy);
  const {showToast}=useToast();
  const confirm=useConfirmDialog();
  const pathname=usePathname();
  const locale=normal?initialLocale:(initialView?.locale??initialLocale),ar=locale==='ar',nextLocale=ar?'en':'ar',t=(en:string,arabic:string)=>ar?arabic:en;
  const languageHref=pathname&&/^\/(en|ar)(?=\/|$)/.test(pathname)
    ?pathname.replace(/^\/(en|ar)(?=\/|$)/,`/${nextLocale}`)
    :`/${nextLocale}/workspace/${academy}/attendance/${event}`;
  const router=useRouter(),online=useSyncExternalStore(subscribeConnection,()=>navigator.onLine,()=>true);
  const [query,setQuery]=useState(initialView?.query??''),[filter,setFilter]=useState(initialView?.filter??'all'),[selected,setSelected]=useState<string|null>(initialView?.selected??null),[checking,setChecking]=useState(false);
  const region=useRef<HTMLElement>(null),filterControl=useRef<HTMLSelectElement>(null),restored=useRef(false);
  const automatic=useRef<string|null>(null),checked=useRef(false),lastWall=useRef<number|null>(null);
  const playerOpener=useRef<HTMLButtonElement|null>(null), historyOpener=useRef<HTMLButtonElement|null>(null);
  const [snapshot,setSnapshot]=useState<{read:Read;owner:string;slot:number}|null>(null), [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false), [notice,setNotice]=useState(''), [problem,setProblem]=useState('');
  const [shellReady,setShellReady]=useState(false), [personal,setPersonal]=useState(false);
  const [shellUnavailable,setShellUnavailable]=useState(false);
  const [known,setKnown]=useState<boolean|null>(null), [reviewing,setReviewing]=useState(false);
  const [draft,setDraft]=useState<Record<string,{name:string;status:Mark}>>({});
  const lifetime=useRef<AbortController|null>(null), locked=useRef(false);
  const runtime=useRef<{pilot:Pilot;generation:string}|null>(null);
  const dialog=useRef<HTMLDialogElement>(null), opener=useRef<HTMLButtonElement>(null);
  const restoreReviewFocus=useRef(false);
  const current=useSyncExternalStore(subscribeRegisterAccount,()=>generation(subject),()=>null);
  const onlineFallback=useSyncExternalStore(listener=>subscribeRegisterSlot(subject,academy,event,listener),()=>{
    try {
      const slot=readRegisterSlot(subject,academy,event);
      // Never hide a same-session protected original behind an online replacement.
      return !slot || slot.event!==event || !slot.namespace;
    } catch {return false;}
  },()=>false);
  const slotGeneration=useSyncExternalStore(listener=>subscribeRegisterSlot(subject,academy,event,listener),()=>{
    try {const slot=readRegisterSlot(subject,academy,event);return slot?.mode==='active'?slot.generation:null;}
    catch {return null;}
  },()=>null);
  const selections=Object.entries(draft);
  const hasAccess=Boolean(snapshot && current && snapshot.owner===current && snapshot.slot===slotGeneration);
  useEffect(()=>{
    if(normal&&hasAccess&&(offline||shellReady))rememberWorkspaceLaunch(subject);
  },[normal,hasAccess,offline,shellReady,subject]);
  const visible=hasAccess?snapshot?.read:null;
  function show(read:Read,id:string) {
    requireRegisterAccount(subject,id);
    const slot=readRegisterSlot(subject,academy,event);
    if (!slot || slot.event!==event || slot.mode!=='active' || slot.generation!==read.slotGeneration) throw new Error('scope_changed');
    if (!lifetime.current?.signal.aborted) setSnapshot({read,owner:id,slot:slot.generation});
  }

  function pilot(id:string) {
    const life=lifetime.current;
    if (!life || life.signal.aborted) throw new Error('scope_changed');
    if (runtime.current?.generation===id) return runtime.current.pilot;
    const instance=ownerRegisterPilot({subject,academy,event},life.signal,()=>requireRegisterAccount(subject,id),beforeOnline);
    runtime.current={pilot:instance,generation:id};
    return instance;
  }
  async function perform(work:()=>Promise<void>,background=false) {
    if (locked.current || !lifetime.current || lifetime.current.signal.aborted) return;
    const life=lifetime.current;
    locked.current=true;if(background)setChecking(true);else setBusy(true);setProblem('');setNotice('');
    try {await work();}
    catch(error) {
      if (!life.signal.aborted) {
        const code=error instanceof Error?error.message:'register_unavailable';
        if(code==='clock_verification_required'){
          // Hide the invalid snapshot while retaining unsaved choices for recovery.
          setSnapshot(null);setReviewing(false);
        }
        if (['scope_changed','account_verification_required','scope_lost','withdrawn','register_account_cleanup_required'].includes(code)) {
          setSnapshot(null);setDraft({});setReviewing(false);
        }
        setProblem(code);
      }
    } finally {locked.current=false;if(!life.signal.aborted){setBusy(false);setChecking(false);}}
  }
  useEffect(()=>{
    const life=new AbortController();lifetime.current=life;
    let slot:ReturnType<typeof readRegisterSlot>=null;
    try {slot=readRegisterSlot(subject,academy,event);}
    catch {queueMicrotask(()=>{if(!life.signal.aborted)setProblem('register_unavailable');});}
    const matching=slot?.event===event, id=offline?offlineGeneration:generation(subject);
    queueMicrotask(()=>{
      if(life.signal.aborted)return;
      setKnown(matching&&Boolean(slot?.namespace));
      if (!offline&&matching) void (normal?prepareWorkspaceShell().then(()=>true):registerShellAvailable()).then(ready=>{
        if(!life.signal.aborted){setShellReady(ready);setShellUnavailable(!ready);}
      },()=>{if(!life.signal.aborted){setShellReady(false);setShellUnavailable(true);}});
      if (id&&matching&&slot?.mode==='active') void perform(async()=>show(await readVisible(pilot(id),initialView?.loaded),id));
    });
    return ()=>{life.abort();runtime.current=null;};
    // This panel mounts per account, academy and event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[subject,academy,event,offline,offlineGeneration]);

  useEffect(()=>{
    if(!hasAccess||busy||checking||!initialView||restored.current)return;
    if(initialView.selected&&(!historyOpener.current||historyOpener.current.disabled))return;
    const frame=requestAnimationFrame(()=>{
      if(initialView.selected&&(!historyOpener.current||historyOpener.current.disabled))return;
      restored.current=true;
      const pane=region.current?.closest('.workspace-center');
      if(pane)pane.scrollTop=initialView.paneScroll;
      window.scrollTo(0,initialView.windowScroll);
      if(initialView.selected)historyOpener.current?.focus({preventScroll:true});
    });
    return()=>cancelAnimationFrame(frame);
  },[hasAccess,busy,checking,initialView]);

  useEffect(()=>{
    if (reviewing&&hasAccess&&!dialog.current?.open) dialog.current?.showModal();
    if (!reviewing||!hasAccess) {
      dialog.current?.close();
      if(restoreReviewFocus.current){
        restoreReviewFocus.current=false;
        if(hasAccess)opener.current?.focus();
      }
    }
  },[reviewing,hasAccess]);
  useEffect(()=>{
    if (!selections.length||!hasAccess) return;
    const before=(e:BeforeUnloadEvent)=>e.preventDefault();
    const exit=(e:Event)=>{
      e.preventDefault();
      void confirm({
        title:locale==='ar'?'تجاهل اختيارات الحضور غير المحفوظة؟':'Discard unsaved attendance choices?',
        description:locale==='ar'?'ستُفقد اختيارات الحضور غير المحفوظة على هذا الجهاز.':'Your unsaved attendance marks on this device will be lost.',
        confirmLabel:locale==='ar'?'تجاهل ومتابعة':'Discard & continue',
        cancelLabel:locale==='ar'?'البقاء':'Stay',
        tone:'destructive',
      }).then(ok=>{
        if(ok){
          setDraft({});
          registerAccount?.signOut(locale);
        }
      });
    };
    window.addEventListener('beforeunload',before);
    window.addEventListener(REGISTER_DRAFT_EXIT_EVENT,exit);
    return ()=>{
      window.removeEventListener('beforeunload',before);
      window.removeEventListener(REGISTER_DRAFT_EXIT_EVENT,exit);
    };
  },[selections.length,hasAccess,locale,confirm,registerAccount]);

  function prepare(recover=false) {
    void perform(async()=>{
      if(!recover)setShellReady(false);
      const id=await armRegisterAccount(subject), p=pilot(id);
      try {
        if (recover) await p.recover();
        else await p.prepare();
      } finally {
        const slot=readRegisterSlot(subject,academy,event);
        setKnown(slot?.event===event&&Boolean(slot.namespace));
      }
      if(normal)checked.current=true;
      show(await p.read(),id);
      if (!recover) {
        await rememberPreparedRegister({subject,academy,event},id);
        const life=lifetime.current;
        // Explicit online preparation checks the public build. The worker reuses
        // unchanged assets and swaps complete new builds atomically.
        void (normal?prepareWorkspaceShell():prepareRegisterShell()).then(()=>{
          if (!life?.signal.aborted){setShellReady(true);setShellUnavailable(false);}
        },()=>{if (!life?.signal.aborted){setShellReady(false);setShellUnavailable(true);}});
      }
    });
  }
  function sync() {
    void perform(async()=>{
      if (!hasAccess||!current) throw new Error('scope_changed');
      const p=pilot(current), result=await p.sync();
      setConfirmed(result.kind==='confirmed');
      setNotice(result.kind==='unknown'?'unknown':result.kind==='needs_review'?'needs_review':'');
      if(result.kind==='confirmed'){
        readOwner.invalidatePath('/api/experience');
        showToast(t('Synced · Server recorded the register.','تمت المزامنة · سجّل الخادم الحضور.'),'success');
      }
      show(await p.read(),current);
      if(normal&&result.kind==='confirmed'){
        checked.current=true;
        try{await p.prepare();show(await p.read(),current);}
        catch(error){setNotice('confirmed_read_failed');throw error;}
      }
    });
  }
  useEffect(()=>{
    if (normal||offline||visible?.original?.state!=='pending') return;
    window.addEventListener('online',sync);
    return ()=>window.removeEventListener('online',sync);
  });
  const resumeWork=useEffectEvent(()=>{
    if(!normal||!hasAccess||!current||busy||checking)return;
    if(!navigator.onLine||locked.current)return;
    const original=visible?.original;
    if(original&&original.state!=='needs_review'){
      if(automatic.current===original.wire)return;
      automatic.current=original.wire;
      sync();return;
    }
    if(original||!visible?.page||selections.length||problem||checked.current)return;
    checked.current=true;
    void perform(async()=>{
      const p=pilot(current);await p.prepare();
      // A background replacement must not collapse a previously loaded roster.
      show(await readVisible(p,visible.page!.players.length),current);
    },true);
  });
  const triggerReturn=useEffectEvent(()=>{
    if(document.hidden)return;
    automatic.current=null;checked.current=false;
    resumeWork();
  });
  useEffect(()=>{
    if(!normal||!hasAccess||!current||busy||checking)return;
    let disposed=false;
    queueMicrotask(()=>{if(!disposed)resumeWork();});
    return()=>{disposed=true;};
    // Current page and original drive the scoped auto attempt; no timer polling.
  },[normal,hasAccess,current,busy,checking,visible,selections.length,problem]);
  const checkClock=useEffectEvent(()=>{
    if(document.hidden)return;
    const now=Date.now(),previous=lastWall.current;
    lastWall.current=now;
    if(previous!==null&&now<previous&&hasAccess&&current){
      // A backwards clock invalidates the local access basis even within the
      // normal freshness lease, including while unsaved choices are present.
      void perform(async()=>show(await pilot(current).read(),current));
    }
  });
  useEffect(()=>{
    lastWall.current=Date.now();
    const stopResume=listenForVisibleResume(()=>triggerReturn());
    window.addEventListener('focus',checkClock);
    document.addEventListener('visibilitychange',checkClock);
    window.addEventListener('online',triggerReturn);
    return()=>{stopResume();window.removeEventListener('focus',checkClock);document.removeEventListener('visibilitychange',checkClock);window.removeEventListener('online',triggerReturn);};
  },[]);
  const nextWindowChange=visible?.page?.captureWindow.nextChangeAt;
  useEffect(()=>{
    if (!hasAccess||!current||nextWindowChange==null||visible?.original||busy||problem) return;
    // One local recheck at a window boundary, including a resumed/background tab.
    // No polling or network revalidation; dirty selections remain in this panel.
    const refresh=()=>void perform(async()=>show(await pilot(current).read(),current));
    const visibleAgain=()=>{if(!document.hidden)refresh();};
    const timer=setTimeout(refresh,Math.min(2147483647,Math.max(1,nextWindowChange-Date.now())));
    document.addEventListener('visibilitychange',visibleAgain);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visibleAgain);};
    // The prepared generation and its boundary own this local timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[hasAccess,current,nextWindowChange,visible?.original,busy,problem]);
  function save() {
    void perform(async()=>{
      if (!hasAccess||!current) throw new Error('scope_changed');
      const p=pilot(current);
      try {
        await p.capture(crypto.randomUUID(),new Date().toISOString(),selections.map(([player,value])=>({player,status:value.status,version:0})));
      } catch(error) {
        if (error instanceof Error &&
            (['AbortError','QuotaExceededError'].includes(error.name) ||
             ['transaction_aborted','strict_storage_durability_unavailable'].includes(error.message))) {
          throw new Error('register_capture_not_saved');
        }
        throw error;
      }
      setDraft({});setReviewing(false);setConfirmed(false);
      show(await p.read(),current);
    });
  }
  function nextPage() {
    void perform(async()=>{
      if (!current||!visible?.page) return;
      const data=await pilot(current).read(visible.page.players.at(-1)?.id);
      if (!data.page||data.page.revision!==visible.page.revision) throw new Error('register_unavailable');
      show({...data,page:{...data.page,players:[...visible.page.players,...data.page.players]}},current);
    });
  }
  function dismiss() {restoreReviewFocus.current=true;setReviewing(false);}
  const page=visible?.page,pending=visible?.original;
  const pendingPacket=pending?JSON.parse(pending.wire) as RegisterPacket:null;
  const pendingChoices=new Map(pendingPacket?.marks.map(mark=>[mark.player,mark.status])??[]);
  const counts={present:0,absent:0,unmarked:0};
  for(const player of page?.players??[]){const mark=player.status??draft[player.id]?.status??pendingChoices.get(player.id);counts[mark??'unmarked']++;}
  const picked=page?.players.find(player=>player.id===selected);
  const timeFormat=new Intl.DateTimeFormat(ar?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:page?.header.projection.timezone??'UTC'});
  const format=(value:string)=>timeFormat.format(new Date(value));
  const label=(mark:string|null)=>mark==='present'?t('Present','حاضر'):mark==='absent'?t('Absent','غائب'):t('Unmarked','لم يُسجّل');
  const messages:Record<string,string>={
    authentication_required:t('Sign in to sync. Your saved work stays on this device.','سجّل الدخول للمزامنة. يبقى عملك المحفوظ على هذا الجهاز.'),
    authentication_unavailable:t('Could not check sign-in. Your work stays on this device. Try again when connected.','تعذّر التحقق من تسجيل الدخول. يبقى عملك على هذا الجهاز. أعد المحاولة عند الاتصال.'),
    scope_lost:t('Access to this register changed. Check your current account and workspace. Saved work remains protected.','تغيّرت صلاحية هذا السجل. تحقّق من الحساب ومساحة العمل الحاليين. يبقى عملك المحفوظ محميًا.'),
    register_account_cleanup_required:t('The device account must be checked before this register can open. Saved work remains protected.','يجب التحقق من حساب الجهاز قبل فتح هذا السجل. يبقى عملك المحفوظ محميًا.'),
    clock_verification_required:t('The device clock changed. Verify access online.','تغيّرت ساعة الجهاز. تحقّق من الصلاحية عبر الإنترنت.'),
    account_verification_required:t('Verify access online to reopen protected work.','تحقّق من الصلاحية عبر الإنترنت لإعادة فتح العمل المحمي.'),
    withdrawn:t('This session was withdrawn. Pending work can be recovered separately.','سُحب هذا التدريب. يمكن استعادة العمل المعلّق بشكل منفصل.'),
    different_registered_event:t('Another register is already prepared for this academy.','يوجد سجل آخر محضّر لهذه الأكاديمية.'),
    register_binding_conflict:t('A register is already prepared on another device or for another session. Its saved work is unchanged. You can use this register online.','يوجد سجل محضّر على جهاز آخر أو لتدريب آخر. يبقى عمله المحفوظ دون تغيير. يمكنك استخدام هذا السجل عبر الإنترنت.'),
    register_capture_not_saved:t('Attendance could not be saved on this device. Your choices are still here.','تعذّر حفظ الحضور على هذا الجهاز. ما زالت اختياراتك موجودة.'),
    shell_unavailable:t('The register is prepared here. Offline reopening after browser restart is unavailable on this device.','السجل محضّر هنا. إعادة فتحه دون اتصال بعد تشغيل المتصفح غير متاحة على هذا الجهاز.'),
  };
  const reviewOpen=reviewing&&hasAccess;
  const problemAlert=problem&&<p role="alert" className="journey-error">{messages[problem]??t('The device register is unavailable. Saved work remains protected.','سجل الجهاز غير متاح. يبقى العمل المحفوظ محمياً.')}</p>;
  const showSetupCard=(!reviewOpen&&Boolean(problem))||((!offline||normal)&&(!normal||!page||Boolean(problem)));
  const content=<section ref={region} className={normal?'attendance-theme':'attendance-theme apex-offline-card'} aria-label={t('Personal-device register','سجل الجهاز الشخصي')}>
    {!normal&&<header className="apex-offline-hero"><span className="badge apex-role-badge">{t('Offline device register','سجل الجهاز دون اتصال')}</span><h2>{t('Personal-device register','سجل الجهاز الشخصي')}</h2></header>}
    {busy&&!normal&&<p role="status">{t('Checking saved work…','جارٍ التحقق من العمل المحفوظ…')}</p>}
    {shellUnavailable&&<p role="status">{messages.shell_unavailable}</p>}{normal&&shellReady&&hasAccess&&page&&<p className="register-device-ready" role="status">{t('Ready for offline reopening','جاهز لإعادة الفتح دون اتصال')}</p>}
    {confirmed&&hasAccess&&notice==='confirmed_read_failed'&&<p role="alert">{t('Save confirmed; latest register unavailable. Retry reading instead of saving.','تأكد الحفظ؛ تعذّرت قراءة القائمة الأحدث. أعد القراءة وليس الحفظ.')}</p>}
    {showSetupCard&&<div className="journey-card apex-recovery-panel">
      <span className="badge apex-role-badge">{problem?t('Recovery required','يتطلب استعادة'):page?t('Device check','التحقق من الجهاز'):t('Device setup','إعداد الجهاز')}</span>
      {!reviewOpen&&problemAlert}
      {problem==='authentication_required'&&<p><a href={`/${locale}/workspace/${academy}/attendance/${event}`}>
        {t('Sign in to continue','سجّل الدخول للمتابعة')}</a></p>}
      {(!offline||normal)&&(!normal||!page||problem)&&<div className="journey-actions">
        {known===false&&<label className="checkbox-row"><input type="checkbox" checked={personal} onChange={e=>setPersonal(e.target.checked)}/>
          {t('This is my personal device','هذا جهازي الشخصي')}</label>}
        {!pending&&problem!=='withdrawn'&&<Button disabled={busy||!online||known===null||(!known&&!personal)||selections.length>0} onClick={()=>prepare()}>
          {page?t('Retry current check','أعد التحقق'):t('Prepare register on this device','حضّر السجل على هذا الجهاز')}</Button>}
        {onlineFallback&&onCancel&&!['scope_lost','scope_changed','withdrawn','register_account_cleanup_required'].includes(problem)&&
          <Button disabled={busy||!online||selections.length>0||!!pending} onClick={()=>onCancel(locale)}>{t('Use the online register','استخدم السجل عبر الإنترنت')}</Button>}
        {known&&!page&&<Button disabled={busy||!online} onClick={()=>prepare(true)}>{t('Recover saved work','استعد العمل المحفوظ')}</Button>}
        {!normal&&shellReady&&hasAccess&&<a href={PREPARED_REGISTER_PATH+(ar?'#ar':'')}>{t('Offline reopening link','رابط إعادة الفتح دون اتصال')}</a>}
      </div>}
    </div>}
    {pending&&<div role="status" className="journey-card apex-recovery-panel">
      <span className="badge apex-role-badge">{t('Pending local original','عمل أصلي معلّق على الجهاز')}</span>
      <p>{pending.state==='pending'?t('Saved on this device · Awaiting sync','محفوظ على هذا الجهاز · بانتظار المزامنة'):
        pending.state==='unknown'?t('Outcome unknown · Check the original save','النتيجة غير معروفة · تحقّق من الحفظ الأصلي'):
        t('Needs review · Original work retained','تحتاج مراجعة · العمل الأصلي محفوظ')}</p>
      {(!offline||normal)&&pending.state!=='needs_review'&&<Button disabled={busy||!online} onClick={sync}>{normal?t('Retry original save','أعد محاولة الحفظ الأصلي'):t('Sync original','زامن الحفظ الأصلي')}</Button>}
    </div>}
    {page&&<>
      {normal?<p className="register-meta">
        <strong>{page.header.projection.name}</strong> · {page.header.projection.branch} · <bdi>{timeFormat.formatRange(new Date(page.header.starts_at),new Date(page.header.ends_at))}</bdi> · <bdi>{page.header.projection.timezone}</bdi>
      </p>:<><h3>{page.header.projection.name}</h3><p><bdi>{format(page.header.starts_at)} — {format(page.header.ends_at)}</bdi></p></>}
      {normal&&<>{page.needsCurrentRead?<p role="status">{t('Latest marks are unavailable until this register is checked.','التسجيلات الأحدث غير متاحة حتى التحقق من هذه القائمة.')}</p>:<><div className="register-summary" role="status">{(['present','absent','unmarked'] as const).map(mark=><div key={mark} className={mark}><strong>{formatCount(locale,counts[mark])}</strong>{label(mark)}</div>)}</div><p className="register-counts">{t(page.more?'Counts cover loaded players only.':'Counts include unsaved selections.',page.more?'الأعداد تخص اللاعبين المحمّلين فقط.':'الأعداد تشمل الاختيارات غير المحفوظة.')}</p></>}<div className="register-filters"><label>{t('Find a loaded player','البحث في اللاعبين المحمّلين')}<Input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>{t('Show','عرض')}<Select ref={filterControl} disabled={page.needsCurrentRead} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{t('All loaded','كل المحمّلين')}</option><option value="unmarked">{label(null)}</option><option value="selected">{t('Unsaved','غير محفوظ')}</option><option value="saved">{t('Saved','محفوظ')}</option></Select></label></div></>}
      {!normal&&<p>{page.header.projection.branch} · <bdi>{page.header.projection.timezone}</bdi></p>}
      <p className="register-loaded">{formatCount(locale,page.players.length)} / {formatCount(locale,page.header.count)} {t('loaded from this device','محمّلون من هذا الجهاز')}</p>
      {!page.captureWindow.open&&<p role="status">{page.captureWindow.state==='before'?
        t('This session has not started yet.','لم يبدأ هذا التدريب بعد.'):
        t('The recording window has closed. Unsaved choices are retained.','انتهت مهلة التسجيل. تبقى اختياراتك غير المحفوظة كما هي.')}</p>}
      <ul className="register-roster">{page.players.filter(player=>player.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())&&(filter==='all'||filter==='saved'&&player.version>0||filter==='selected'&&!!draft[player.id]||filter==='unmarked'&&!player.version&&!draft[player.id]&&!pendingChoices.has(player.id))).map(player=><li key={player.id}>
        {normal?<div className="register-person"><span className="register-avatar" aria-hidden="true">{player.name.slice(0,1)}</span><Button aria-pressed={selected===player.id} onClick={e=>{playerOpener.current=e.currentTarget;setSelected(player.id);}}>{player.name}</Button></div>:<span>{player.name}</span>}{page.needsCurrentRead?<span>{t('Current mark unavailable','التسجيل الحالي غير متاح')}</span>:pendingChoices.has(player.id)?<span className="attendance-status unsaved">{label(pendingChoices.get(player.id)!)} · {t('Saved on this device','محفوظ على هذا الجهاز')}</span>:player.version?<span className={`attendance-status ${player.status}`}>{label(player.status)}</span>:
          <div className="register-options" role="group" aria-label={player.name}>{(['present','absent',null] as const).map(status=>
            <Button key={String(status)} disabled={busy||!!pending||page.needsCurrentRead||!page.captureWindow.open}
              aria-pressed={(draft[player.id]?.status??null)===status} onClick={()=>{if(filter==='unmarked'&&status||filter==='selected'&&!status)requestAnimationFrame(()=>filterControl.current?.focus());setDraft(previous=>{
                const next={...previous};
                if(status)next[player.id]={name:player.name,status};else delete next[player.id];
                return next;
              });}}>{label(status)}</Button>)}</div>}
        {player.version>0&&draft[player.id]&&<Button onClick={()=>{if(filter==='selected')requestAnimationFrame(()=>filterControl.current?.focus());setDraft(previous=>{const next={...previous};delete next[player.id];return next;});}}>{t('Review newer saved mark; remove unsaved choice','مراجعة التسجيل الأحدث وإزالة الاختيار غير المحفوظ')}</Button>}
      </li>)}</ul>
      {page.more&&<Button disabled={busy||checking} onClick={nextPage}>{t('Load more players','حمّل المزيد من اللاعبين')}</Button>}
      <div className="register-savebar apex-register-bar"><p>{t('Selected','المحدد')}: {formatQuantity(locale,selections.length,'change')}. {t('Unmarked never means Absent.','عدم التسجيل لا يعني الغياب.')}</p><Button className="register-primary" ref={opener} disabled={busy||checking||!selections.length||!!pending||page.needsCurrentRead||!page.captureWindow.open||page.players.some(player=>!!draft[player.id]&&player.version>0)}
        onClick={()=>setReviewing(true)}>{t('Review register','راجع الحضور')}</Button></div>
    </>}
    <dialog ref={dialog} className="register-dialog" aria-labelledby="prepared-review" onCancel={e=>{e.preventDefault();dismiss();}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}}}>
      <h3 id="prepared-review">{t('Save selected marks on this device?','هل تريد حفظ العلامات المختارة على هذا الجهاز؟')}</h3>
      {reviewOpen&&problemAlert}
      {hasAccess&&<ul>{selections.map(([id,value])=><li key={id}>{value.name} · {label(value.status)}</li>)}</ul>}
      <Button disabled={busy} onClick={dismiss}>{t('Back to editing','العودة إلى التعديل')}</Button>
      <Button disabled={busy||checking||!hasAccess||!selections.length||!page?.captureWindow.open||page.players.some(player=>!!draft[player.id]&&player.version>0)} onClick={save}>{normal?t('Save selected marks','حفظ التسجيلات المختارة'):t('Save on this device','احفظ على هذا الجهاز')}</Button>
    </dialog>
  </section>;
  if(!normal)return content;
  function navigate(e:MouseEvent<HTMLAnchorElement>){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();const href=e.currentTarget.getAttribute('href');
    if(!href)return;
    const isLang=e.currentTarget.hasAttribute('hreflang');
    const dest=isLang&&typeof window!=='undefined'&&!href.includes('?')?href+window.location.search:href;
    void(async()=>{
      if(selections.length>0&&hasAccess){
        const ok=await confirm({
          title:t('Discard unsaved attendance choices?','تجاهل اختيارات الحضور غير المحفوظة؟'),
          description:t('Your unsaved attendance marks on this device will be lost.','ستُفقد اختيارات الحضور غير المحفوظة على هذا الجهاز.'),
          confirmLabel:t('Discard & leave','تجاهل ومغادرة'),
          cancelLabel:t('Stay','البقاء'),
          tone:'destructive',
        });
        if(!ok)return;
        setDraft({});
      }
      if(offline||!online)location.assign(dest);else router.push(dest);
    })();
  }
  const status=!online?t('Offline','غير متصل'):busy||checking?t('Online · Checking changes','متصل · التحقق من التغييرات'):t('Online','متصل');
  const sessionHref=online&&hasAccess&&page&&sessionSource&&!problem
    ?`/${locale}/workspace/${academy}/programs/${page.header.program}/${page.header.day}${ownerSessionSourceSuffix('?',sessionSource)}`
    :null;
  const sourceReturn=sessionHref?ownerSessionReturn(locale,academy,sessionSource):null;
  function returnToSession(e:MouseEvent<HTMLAnchorElement>){
    if(busy||checking)e.preventDefault();
    else navigate(e);
  }
  const details=<section className="journey-card apex-focus-card"><h2>{picked?.name??t('Keep the roster in view','احتفظ بالقائمة أمامك')}</h2>
    {picked?<><span className="badge apex-role-badge">{label(picked.status??pendingChoices.get(picked.id)??draft[picked.id]?.status??null)}</span>
      <p>{page?.header.projection.name} · {page?.header.projection.branch}</p>
      {picked.version>0&&onInspect&&<Button ref={historyOpener} disabled={!online||busy||checking||!!pending||selections.length>0}
        onClick={()=>onInspect(picked.id,{query,filter,selected,loaded:page!.players.length,locale,
          paneScroll:region.current?.closest('.workspace-center')?.scrollTop??0,windowScroll:window.scrollY})}>{t('History and corrections','السجل والتصحيحات')}</Button>}
      {picked.version>0&&!onInspect&&<p>{t('Open this same session when signed in online for history and corrections.','افتح التدريب نفسه بعد تسجيل الدخول عبر الإنترنت للسجل والتصحيحات.')}</p>}</>:
      <p>{t('Choose Present or Absent in the register. Saved marks use the existing history and correction workflow.','اختر حاضر أو غائب في القائمة. التسجيلات المحفوظة لها السجل ومسار التصحيح الحالي.')}</p>}
  </section>;
  const initialLoading=busy&&!page&&!problem&&!pending&&known!==false;
  const base=`/${locale}/workspace/${academy}`;
  return <div className="attendance-theme"><WorkspaceShell role="owner" module="attendance" locale={locale}
    context={t('Academy Owner workspace','مساحة مالك الأكاديمية')} title={t('Session attendance','حضور التدريب')}
    homeHref={`${base}/home`} languageHref={languageHref} onNavigate={navigate}
    prefetch={false} account={account} tools={<span role="status">{status}{pending?' · '+(pending.state==='needs_review'?t('Needs review','تحتاج مراجعة'):pending.state==='unknown'?t('Server result unknown','نتيجة الخادم غير معروفة'):t('1 save pending','حفظ واحد معلّق')):''}</span>}
    navigation={ownerNavigation(locale,academy,'scan')}>
    {initialLoading?<SkeletonPage variant="table" delayMs={150} label={t('Session attendance','حضور التدريب')}/>:<WorkspacePanes modalOnPhone title={t('Player attendance','حضور اللاعب')} arabic={ar} selected={!!picked}
      selectionKey={selected??''} contextLabel={t('Details','التفاصيل')} inspector={details}
      paneActions={sourceReturn&&sessionHref&&<div className="register-controls">
        <a href={sourceReturn.href} aria-disabled={busy||checking} onClick={returnToSession}>{sourceReturn.label}</a>
        <a href={sessionHref} aria-disabled={busy||checking} onClick={returnToSession}>{t('Open session','فتح التدريب')}</a>
      </div>}
      onBack={()=>{setSelected(null);requestAnimationFrame(()=>playerOpener.current?.focus());}}>
      <div className="register-heading"><h1>{t('Session attendance','حضور التدريب')}</h1><span className={`attendance-status apex-role-badge ${selections.length?'unsaved':pending?'':'register-idle'}`}>{selections.length?t('Unsaved choices','اختيارات غير محفوظة'):pending?pending.state==='needs_review'?t('Saved on this device · Needs review','محفوظ على هذا الجهاز · يحتاج مراجعة'):pending.state==='unknown'?t('Saved on this device · Server result unknown','محفوظ على هذا الجهاز · نتيجة الخادم غير معروفة'):t('Saved on this device','محفوظ على هذا الجهاز'):t('Current register','القائمة الحالية')}</span></div>
      {online&&!offline&&<nav className="apex-tabs" aria-label={t('Attendance views','أقسام الحضور')}>
        <a href={`${base}/attendance/${event}`} className="btn primary" aria-current="page" onClick={navigate}>{t('Register','السجل')}</a>
        <a href={`${base}/attendance/scan?event=${event}`} onClick={navigate}>{t('Scan','الماسح')}</a>
        <a href={`${base}/attendance/corrections?event=${event}`} onClick={navigate}>{t('Corrections','التصحيحات')}</a>
        <a href={`${base}/attendance/settings`} onClick={navigate}>{t('Settings','الإعدادات')}</a>
      </nav>}
      {content}
    </WorkspacePanes>}
  </WorkspaceShell></div>;
}
