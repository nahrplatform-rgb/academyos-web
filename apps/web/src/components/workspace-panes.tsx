"use client";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Button } from './ui/controls';
import {inspectorDefault,inspectorMax,inspectorMin,useWorkspaceLayout} from './workspace-layout';
import WorkspaceSeparator from './workspace-separator';
import WorkspacePanelIcon from './workspace-panel-icon';

const NARROW_VIEWPORT_QUERY = '(max-width: 1279px)';

function subscribePhoneViewport(listener: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia(NARROW_VIEWPORT_QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function getPhoneViewportSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(NARROW_VIEWPORT_QUERY).matches;
}

/** Presentation only. Domain owns selection, data retrieval, dirty guards and recovery. */
export type InspectorHistoryItem = { id: string; label: string; onSelect: () => void };

export default function WorkspacePanes({
  children,
  inspector,
  title,
  arabic,
  selected = false,
  onBack,
  blocked = false,
  plain = false,
  selectionKey,
  backLabel,
  contextLabel,
  modalOnPhone = true,
  suspendPhoneDialog = false,
  task = false,
  focusTargetId,
  paneActions,
  history,
  canForward = false,
  onForward,
}: {
  children: ReactNode;
  inspector: ReactNode;
  title: string;
  arabic: boolean;
  selected?: boolean;
  onBack?: () => void;
  blocked?: boolean;
  plain?: boolean;
  selectionKey?: string;
  backLabel?: string;
  contextLabel?: string;
  modalOnPhone?: boolean;
  suspendPhoneDialog?: boolean;
  task?: boolean;
  focusTargetId?: string;
  paneActions?: ReactNode;
  history?: InspectorHistoryItem[];
  canForward?: boolean;
  onForward?: () => void;
}) {
  const {preferences,update}=useWorkspaceLayout();
  const frame=useRef<HTMLDivElement>(null),inspectorId=useId();
  const [maximum,setMaximum]=useState(inspectorMax);
  const [expanded,setExpanded]=useState(false);
  const [pinned,setPinned]=useState(false);
  const centerScroll=useRef(0);
  const centerRef=useCallback((node:HTMLDivElement|null)=>{if(node)node.scrollTop=centerScroll.current;},[]);

  const baseWidth=Math.min(preferences.inspectorWidth,maximum);
  const width=expanded?Math.min(Math.max(baseWidth,maximum),520):baseWidth;
  const [contextOpen, setContextOpen] = useState(false);
  const phoneDialog = useRef<HTMLDialogElement>(null);
  const matchedPhone = useSyncExternalStore(subscribePhoneViewport, getPhoneViewportSnapshot, () => false);
  const phone = modalOnPhone && matchedPhone;
  useEffect(()=>{if(task||plain||!frame.current)return;const node=frame.current;const measure=()=>setMaximum(Math.max(inspectorMin,Math.min(inspectorMax,node.clientWidth-572)));const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[task,plain,phone]);
  useEffect(()=>{const dialog=phoneDialog.current;if(!dialog)return;if(!task&&modalOnPhone&&phone&&!suspendPhoneDialog&&(selected||contextOpen)){if(!dialog.open&&typeof dialog.showModal==='function')dialog.showModal();}else if(dialog.open&&typeof dialog.close==='function'){dialog.close();}},[task,modalOnPhone,phone,selected,contextOpen,suspendPhoneDialog]);
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLButtonElement>(null), reveal = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (selected && (task || phoneDialog.current?.open || (!phone && !preferences.detailsHidden))) (focusTargetId?document.getElementById(focusTargetId):heading.current)?.focus({preventScroll:!task}); }, [selected, selectionKey, phone, focusTargetId, task, preferences.detailsHidden]);
  useEffect(()=>{if(selected&&!task)update({detailsHidden:false});/* Selection reveals context; refresh alone never changes focus. */
  },[selected,selectionKey,task,update]);
  function back() { if (blocked) return; if (contextOpen) { setContextOpen(false); requestAnimationFrame(() => opener.current?.focus()); } else onBack?.(); }
  function toggleDetails() {
    const hidden=preferences.detailsHidden;
    update({detailsHidden:!hidden});
    requestAnimationFrame(()=>{
      if(hidden)heading.current?.focus({preventScroll:true});
      else reveal.current?.focus({preventScroll:true});
    });
  }
  if (plain) return <>{children}</>;
  const narrow=modalOnPhone&&phone;
  const hideLabel=arabic?'إخفاء التفاصيل':'Hide details';
  const showLabel=arabic?'إظهار التفاصيل':'Show details';
  const contextName=contextLabel??(arabic?'التفاصيل والسياق':'Details & context');
  const backAction=(selected||contextOpen)&&(onBack||contextOpen)&&<Button disabled={blocked} onClick={back}>{backLabel??(arabic?'رجوع':'Back')}</Button>;
  const forwardAction=canForward&&onForward&&<Button type="button" disabled={blocked} onClick={onForward} aria-label={arabic?'التالي':'Forward'} title={arabic?'التالي':'Forward'}>→</Button>;
  const pinLabel=pinned?(arabic?'إلغاء تثبيت اللوحة':'Unpin panel'):(arabic?'تثبيت اللوحة':'Pin panel');
  const expandLabel=expanded?(arabic?'عرض قياسي':'Standard width'):(arabic?'توسيع اللوحة':'Expand panel');
  const historyTrail=history&&history.length>0?(
    <nav className="crumb" aria-label={arabic?'مسار التفاصيل':'Inspector history'}>
      {history.map((item,idx)=><span key={item.id} style={{display:'inline-flex',alignItems:'center',gap:4}}>{idx>0&&<span aria-hidden="true">/</span>}<button type="button" className="iconbtn" style={{width:'auto',height:'auto',minHeight:24,padding:'2px 6px',fontSize:11}} disabled={blocked} onClick={item.onSelect}>{item.label}</button></span>)}
    </nav>
  ):null;
  const titleHeading=<h2 ref={heading} tabIndex={-1}>{title}</h2>;
  if(task)return <div className="workspace-task">{children}<section className="workspace-task-body"><header className="inspector-heading">{titleHeading}<div className="inspector-actions">{backAction}{forwardAction}</div></header>{historyTrail}{inspector}</section></div>;
  const center=<div className="workspace-center" ref={centerRef} onScroll={e=>{centerScroll.current=e.currentTarget.scrollTop;}}>
    {(paneActions||narrow)&&<div className="pane-controls">{paneActions}{narrow&&
      <Button type="button" ref={opener} className="context-toggle workspace-icon-button" disabled={blocked} aria-label={contextName} title={contextName} aria-haspopup="dialog" aria-controls={inspectorId} onClick={()=>setContextOpen(true)}>
        <WorkspacePanelIcon side="end" expanded={false} arabic={arabic}/>
      </Button>}</div>}
    <div className="workspace-content">{children}</div>
  </div>;
  if(narrow)return <div className="workspace-panes phone-dialog-panes">{center}<dialog ref={phoneDialog} id={inspectorId} className="workspace-detail-dialog" aria-label={title} onCancel={e=>{e.preventDefault();back();}}>
    <header className="inspector-heading">{titleHeading}<div className="inspector-actions">{backAction}{forwardAction}</div></header>{historyTrail}{inspector}
  </dialog></div>;
  return <div ref={frame} style={{'--inspector-width':`${width}px`} as CSSProperties} data-details={preferences.detailsHidden?'hidden':'visible'} data-pinned={pinned?'true':'false'} className={`workspace-panes${selected || contextOpen ? ' pane-selected' : ''}`} onKeyDown={e => { if (e.key === 'Escape' && (selected || contextOpen) && !blocked && !pinned) { e.preventDefault(); back(); } }}>
    {center}
    <WorkspaceSeparator pane="inspector" label={arabic?'تغيير عرض التفاصيل':'Resize details'} controls={inspectorId} width={baseWidth} minimum={inspectorMin} initial={inspectorDefault} maximum={maximum} arabic={arabic} hidden={preferences.detailsHidden} onResize={inspectorWidth=>update({inspectorWidth})}/>
    {preferences.detailsHidden&&<div className="workspace-inspector-rail"><Button type="button" ref={reveal} className="workspace-icon-button" aria-expanded={false} aria-controls={inspectorId} aria-label={showLabel} title={showLabel} disabled={blocked} onClick={toggleDetails}>
      <WorkspacePanelIcon side="end" expanded={false} arabic={arabic}/>
    </Button></div>}
    <aside id={inspectorId} hidden={preferences.detailsHidden} className="workspace-inspector" aria-label={arabic ? 'التفاصيل والإجراءات السياقية' : 'Contextual details and actions'}>
      <header className="inspector-heading">{titleHeading}<div className="inspector-actions">{backAction}{forwardAction}<Button type="button" className="workspace-icon-button" aria-pressed={pinned} aria-label={pinLabel} title={pinLabel} disabled={blocked} onClick={()=>setPinned(v=>!v)}><span aria-hidden="true">{pinned?'📌':'📍'}</span></Button><Button type="button" className="workspace-icon-button" aria-pressed={expanded} aria-label={expandLabel} title={expandLabel} disabled={blocked} onClick={()=>setExpanded(v=>!v)}><span aria-hidden="true">{expanded?'⤡':'⤢'}</span></Button><Button type="button" className="workspace-icon-button" aria-expanded={true} aria-controls={inspectorId} aria-label={hideLabel} title={hideLabel} disabled={blocked} onClick={toggleDetails}>
        <WorkspacePanelIcon side="end" expanded arabic={arabic}/>
      </Button></div></header>{historyTrail}{inspector}
    </aside>
  </div>;
}
