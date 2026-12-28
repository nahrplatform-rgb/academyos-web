"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Button } from './ui/controls';
import {inspectorDefault,inspectorMax,inspectorMin,useWorkspaceLayout} from './workspace-layout';
import WorkspaceSeparator from './workspace-separator';
import WorkspacePanelIcon from './workspace-panel-icon';
import { useIsInsideOwnerApexShell } from './owner/owner-apex-context';

const NARROW_VIEWPORT_QUERY = '(max-width: 1279px)';
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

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
  collapseEmptyInspector = false,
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
  /** Collapse a generic detail placeholder until a real item is selected. */
  collapseEmptyInspector?: boolean;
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
  const insideOwnerApex = useIsInsideOwnerApexShell();
  const {preferences,update}=useWorkspaceLayout();
  const frame=useRef<HTMLDivElement>(null),inspectorId=useId();
  const [maximum,setMaximum]=useState(inspectorMax);
  const [expanded,setExpanded]=useState(false);
  const [pinned,setPinned]=useState(false);
  const centerScroll=useRef(0);
  const centerElement=useRef<HTMLDivElement>(null);
  const centerRef=useCallback((node:HTMLDivElement|null)=>{centerElement.current=node;if(node)node.scrollTop=centerScroll.current;},[]);
  const selectionOpener=useRef<HTMLElement|null>(null),wasSelected=useRef(false);
  useBrowserLayoutEffect(()=>{
    if(task)return;
    if(selected&&!wasSelected.current){
      const active=document.activeElement;
      selectionOpener.current=active instanceof HTMLElement&&centerElement.current?.contains(active)?active:null;
    }else if(!selected&&wasSelected.current){
      const target=selectionOpener.current;
      selectionOpener.current=null;
      if(target)requestAnimationFrame(()=>{
        const active=document.activeElement;
        if(!wasSelected.current&&target.isConnected&&(active===document.body||active?.closest('.workspace-inspector, .workspace-detail-dialog')))target.focus({preventScroll:true});
      });
    }
    wasSelected.current=selected;
  },[selected,task]);

  const baseWidth=Math.min(preferences.inspectorWidth,maximum);
  const width=expanded?Math.min(Math.max(baseWidth,maximum),520):baseWidth;
  const [contextOpen, setContextOpen] = useState(false);
  const phoneDialog = useRef<HTMLDialogElement>(null);
  const matchedPhone = useSyncExternalStore(subscribePhoneViewport, getPhoneViewportSnapshot, () => false);
  const phone = modalOnPhone && matchedPhone;
  useEffect(()=>{if(task||plain||!frame.current)return;const node=frame.current;const measure=()=>setMaximum(Math.max(inspectorMin,Math.min(inspectorMax,node.clientWidth-572)));const observer=new ResizeObserver(measure);observer.observe(node);measure();return()=>observer.disconnect();},[task,plain,phone]);
  useEffect(()=>{const dialog=phoneDialog.current;if(!dialog)return;if(!task&&modalOnPhone&&phone&&!suspendPhoneDialog&&(selected||contextOpen)){if(!dialog.open&&typeof dialog.show==='function')dialog.show();}else if(dialog.open&&typeof dialog.close==='function'){dialog.close();}},[task,modalOnPhone,phone,selected,contextOpen,suspendPhoneDialog]);
  useEffect(()=>{
    const dialog=phoneDialog.current;
    if(!dialog?.open||dialog.matches(':modal'))return;
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||blocked)return;
      const modal=document.querySelector('dialog:modal');
      if(modal&&modal!==dialog)return;
      event.preventDefault();
      back();
    };
    document.addEventListener('keydown',onKeyDown,true);
    return()=>document.removeEventListener('keydown',onKeyDown,true);
  },[blocked,selected,contextOpen,task,modalOnPhone,phone]);
  const heading = useRef<HTMLHeadingElement>(null), opener = useRef<HTMLButtonElement>(null), reveal = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (selected && (insideOwnerApex || task || phoneDialog.current?.open || (!phone && !preferences.detailsHidden))) (focusTargetId?document.getElementById(focusTargetId):heading.current)?.focus({preventScroll:!task}); }, [insideOwnerApex, selected, selectionKey, phone, focusTargetId, task, preferences.detailsHidden]);
  useEffect(()=>{if(selected&&!task)update({detailsHidden:false});/* Selection reveals context; refresh alone never changes focus. */
  },[selected,selectionKey,task,update]);
  function back() {
    if (blocked) return;
    // A context action may have opened a record in the same sheet. Give its
    // owner the Back action (including any guard) instead of leaving it open.
    if (contextOpen) {
      setContextOpen(false);
      if (!selected || !onBack) {
        requestAnimationFrame(() => opener.current?.focus());
        return;
      }
    }
    onBack?.();
  }
  function toggleDetails() {
    const hidden=preferences.detailsHidden;
    update({detailsHidden:!hidden});
    requestAnimationFrame(()=>{
      if(hidden)heading.current?.focus({preventScroll:true});
      else reveal.current?.focus({preventScroll:true});
    });
  }
  if (plain) return <>{children}</>;
  if (insideOwnerApex) {
    if (task) {
      return (
        <div className="ao-subpage">
          {children}
          <section className="ao-panel" aria-label={title} dir={arabic ? 'rtl' : 'ltr'}>
            <header className="ao-drawer-head">
              <div style={{ minInlineSize: 0 }}>
                <h2 ref={heading} tabIndex={-1}>{title}</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {canForward && onForward && (
                  <button type="button" className="ao-btn ao-btn--sm" disabled={blocked} onClick={onForward}>→</button>
                )}
                {onBack && (
                  <button type="button" className="ao-btn ao-btn--sm" disabled={blocked} onClick={back}>
                    {backLabel ?? (arabic ? 'رجوع' : 'Back')}
                  </button>
                )}
              </div>
            </header>
            <div className="ao-panel-body">{inspector}</div>
          </section>
        </div>
      );
    }
    const showInspector = Boolean(selected);
    return (
      <div className={`ao-subpage-split${showInspector ? ' ao-subpage-split--open' : ''}`}>
        <div className="ao-subpage">
          {paneActions && <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>{paneActions}</div>}
          {children}
        </div>
        {showInspector && (
          <aside
            id={inspectorId}
            className="ao-subpage-inspector"
            aria-label={title}
            dir={arabic ? 'rtl' : 'ltr'}
          >
            <header className="ao-drawer-head">
              <div style={{ minInlineSize: 0 }}>
                <h2 ref={heading} tabIndex={-1}>{title}</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {canForward && onForward && (
                  <button type="button" className="ao-btn ao-btn--sm" disabled={blocked} onClick={onForward}>→</button>
                )}
                {onBack && (
                  <button
                    type="button"
                    className="ao-btn ao-btn--ghost ao-btn--sm"
                    disabled={blocked}
                    aria-label={backLabel ?? (arabic ? 'إغلاق' : 'Close')}
                    onClick={back}
                  >
                    ×
                  </button>
                )}
              </div>
            </header>
            <div className="ao-drawer-body">
              {history && history.length > 0 && (
                <nav style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12, color: 'var(--ao-muted)' }}>
                  {history.map((item, idx) => (
                    <span key={item.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {idx > 0 && <span aria-hidden="true">/</span>}
                      <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" disabled={blocked} onClick={item.onSelect}>
                        {item.label}
                      </button>
                    </span>
                  ))}
                </nav>
              )}
              {inspector}
            </div>
          </aside>
        )}
      </div>
    );
  }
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
    {(paneActions||(narrow&&!(collapseEmptyInspector&&!selected&&!contextOpen)))&&<div className="pane-controls">{paneActions}{narrow&&!(collapseEmptyInspector&&!selected&&!contextOpen)&&
      <Button type="button" ref={opener} className="context-toggle workspace-icon-button" disabled={blocked} aria-label={contextName} title={contextName} aria-haspopup="dialog" aria-controls={inspectorId} onClick={()=>setContextOpen(true)}>
        <WorkspacePanelIcon side="end" expanded={false} arabic={arabic}/>
      </Button>}</div>}
    <div className="workspace-content">{children}</div>
  </div>;
  if(narrow)return <div className="workspace-panes phone-dialog-panes">{center}<dialog ref={phoneDialog} id={inspectorId} className="workspace-detail-dialog" aria-label={title} onCancel={e=>{e.preventDefault();back();}}>
    <header className="inspector-heading">{titleHeading}<div className="inspector-actions">{backAction}{forwardAction}</div></header>{historyTrail}{inspector}
  </dialog></div>;
  return <div ref={frame} style={{'--inspector-width':`${width}px`} as CSSProperties} data-details={preferences.detailsHidden?'hidden':'visible'} data-pinned={pinned?'true':'false'} className={`workspace-panes${selected || contextOpen ? ' pane-selected' : ''}${collapseEmptyInspector&&!selected&&!contextOpen?' owner-today-empty-inspector':''}`} onKeyDown={e => { if (e.key === 'Escape' && (selected || contextOpen) && !blocked && !pinned) { e.preventDefault(); back(); } }}>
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
