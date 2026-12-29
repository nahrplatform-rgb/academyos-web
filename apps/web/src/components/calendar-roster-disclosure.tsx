'use client';

import {useEffect, useRef, useState} from 'react';
import {WorkspaceReadFailure, type WorkspaceReadOwner} from '@/lib/workspace-read-owner';
import type {DatePlan} from '@/lib/planning';
import {Button} from './ui/controls';

// Mounted only for an online, currently checked Owner selection. The parent keys
// this component by principal, academy and date so old reads cannot cross scope.
export default function CalendarRosterDisclosure({locale,program,day,reader}: {
  locale:string; program:string; day:string; reader:WorkspaceReadOwner;
}) {
  const ar=locale==='ar', t=(en:string,a:string)=>ar?a:en;
  const [open,setOpen]=useState(false);
  const [plan,setPlan]=useState<DatePlan|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const controller=useRef<AbortController|null>(null);
  const live=useRef(true);
  useEffect(()=>{
    live.current=true;
    return()=>{live.current=false;controller.current?.abort();};
  },[]);
  async function load(append=false) {
    if(controller.current)return;
    const current=new AbortController();
    controller.current=current;
    setBusy(true);setError('');
    const previous=append?plan:null;
    try {
      const result=await reader.read<DatePlan>('owner','/api/planning',{
        action:'read',program,day,after:previous?.players.at(-1)?.id??null,
      },current.signal,{forceFresh:true});
      if(!live.current||current.signal.aborted)return;
      if(result.program!==program||result.day!==day||
        (previous&&(result.version!==previous.version||result.schedule_version!==previous.schedule_version))) {
        setPlan(null);setError('stale');return;
      }
      setPlan(previous?{...result,players:[...previous.players,...result.players]}:result);
    } catch(e) {
      if(!live.current||current.signal.aborted)return;
      setPlan(null);
      setError(e instanceof WorkspaceReadFailure && (e.status===401||e.status===403||e.code==='denied')?'denied':'unavailable');
    } finally {
      if(controller.current===current)controller.current=null;
      if(live.current&&!current.signal.aborted)setBusy(false);
    }
  }
  function toggle() {
    if(open){controller.current?.abort();controller.current=null;setBusy(false);setPlan(null);setError('');setOpen(false);}
    else {setOpen(true);void load();}
  }
  return <div className="calendar-roster-disclosure">
    <Button type="button" aria-expanded={open} onClick={toggle}>
      {open?t('Hide roster','إخفاء قائمة اللاعبين'):t('View roster','عرض قائمة اللاعبين')}
    </Button>
    {open&&<div aria-busy={busy}>
      {busy&&<p role="status">{t('Loading authorized roster…','جارٍ تحميل قائمة اللاعبين المصرح بها…')}</p>}
      {error&&<p role="alert">{error==='denied'?t('Roster access is no longer available.','لم تعد قائمة اللاعبين متاحة لهذه الصلاحية.'):error==='stale'?t('The roster changed. Reload it before continuing.','تغيرت القائمة. أعد تحميلها قبل المتابعة.'):t('Could not load the roster.','تعذر تحميل قائمة اللاعبين.')}</p>}
      {error&&<Button type="button" disabled={busy} onClick={()=>void load()}>{t('Reload roster','إعادة تحميل القائمة')}</Button>}
      {plan&&<>
        <p>{t('Roster count','عدد اللاعبين')}: <bdi>{plan.count}</bdi></p>
        {plan.players.length?<ul>{plan.players.map(player=><li key={player.id}><bdi>{player.name}</bdi></li>)}</ul>:<p>{t('No players on this roster page.','لا يوجد لاعبون في صفحة القائمة هذه.')}</p>}
        {plan.more&&<Button type="button" disabled={busy} onClick={()=>void load(true)}>{t('More roster members','لاعبون آخرون')}</Button>}
      </>}
    </div>}
  </div>;
}
