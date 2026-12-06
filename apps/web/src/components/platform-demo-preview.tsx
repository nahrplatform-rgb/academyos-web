'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './ui/controls';

type Preview = {
  academyName: string; branch: { en: string; ar: string };
  players: { id: number; en: string; ar: string; age: number; group: number; status: 'active' | 'inactive'; gender: 'male' | 'female' }[];
  classes: { id: number; en: string; ar: string; startTime: string }[];
  sessions: { id: number; group: number; date: string; startTime: string }[];
  attendance: { player: number; session: number; status: 'present' | 'absent' | 'late' }[];
  staff: { id: number; en: string; ar: string; role: 'owner' | 'manager' | 'coach' }[];
  invoices: { id: number; date: string; amount: number; state: 'paid' | 'due' }[];
  reports: { roster: number; present: number; absent: number; late: number };
};
type Props = { t: (en: string, ar: string) => string; academy: string; read: <T>(fields: Record<string, unknown>) => Promise<T> };
type View = { academy: string; status: 'loading' | 'error' | 'ready'; data?: Preview };

export default function PlatformDemoPreview({ t, academy, read }: Props) {
  return <ScopedDemoPreview key={academy} t={t} academy={academy} read={read} />;
}

function ScopedDemoPreview({ t, academy, read }: Props) {
  const [view, setView] = useState<View | null>(null);
  const request = useRef(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const open = view?.academy === academy;
  useEffect(() => () => { request.current += 1; }, [academy]);

  async function load() {
    const current = ++request.current;
    const scope = academy;
    setView({ academy: scope, status: 'loading' });
    try {
      const data = await read<Preview>({ action: 'demo_preview', academy: scope });
      if (request.current === current) setView({ academy: scope, status: 'ready', data });
    } catch {
      if (request.current === current) setView({ academy: scope, status: 'error' });
    }
  }
  function close() {
    request.current += 1;
    setView(null);
    trigger.current?.focus();
  }
  const data = open && view?.status === 'ready' ? view.data : undefined;
  const statusLabel = (status: 'present' | 'absent' | 'late') => ({ present: t('Present', 'حاضر'), absent: t('Absent', 'غائب'), late: t('Late', 'متأخر') })[status];
  const sectionStyle = { borderTop: '1px solid var(--line)', padding: '0.75rem 0' };

  return <div style={{ marginBlockStart: '1rem', minWidth: 0 }}>
    <Button ref={trigger} type="button" aria-expanded={open} aria-controls={panelId} onClick={() => open ? close() : void load()}>{t('Preview fictional demo', 'معاينة العرض التجريبي الافتراضي')}</Button>
    {open && <section id={panelId} className="apex-planning-card" aria-label={t('Fictional demo preview', 'معاينة العرض الافتراضي')} aria-busy={view.status === 'loading'}
      style={{ marginBlockStart: '0.75rem', overflowWrap: 'anywhere' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <div className="apex-studio-title">
          <span className="apex-role-badge">{t('Synthetic sandbox', 'بيئة افتراضية')}</span>
          <h3 style={{ margin: 0 }}>{t('Fictional demo preview', 'معاينة العرض الافتراضي')}</h3>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <Button type="button" aria-disabled={view.status === 'loading'}
            style={view.status === 'loading' ? { opacity: 0.6, cursor: 'not-allowed' } : undefined} onClick={() => {
            if (view.status !== 'loading') void load();
          }}>{t('Refresh preview', 'تحديث المعاينة')}</Button>
          <Button type="button" onClick={close}>{t('Close preview', 'إغلاق المعاينة')}</Button>
        </div>
      </div>
      {view.status === 'loading' && <p role="status">{t('Loading preview…', 'جارٍ تحميل المعاينة…')}</p>}
      {view.status === 'error' && <div role="alert" className="apex-recovery-panel"><p style={{ margin: 0 }}>{t('Preview could not be loaded.', 'تعذر تحميل المعاينة.')}</p><Button type="button" onClick={() => void load()}>{t('Try again', 'إعادة المحاولة')}</Button></div>}
      {data && <>
        <h4 style={{ margin: 0 }}>{data.academyName} · {t(data.branch.en, data.branch.ar)}</h4>
        <div className="apex-kpi-strip" aria-label={t('Overview', 'نظرة عامة')}>
          <div><span>{t('Players', 'اللاعبون')}:</span> <strong>{data.reports.roster}</strong></div>
          <div><span>{t('Present', 'حاضر')}:</span> <strong>{data.reports.present}</strong></div>
          <div><span>{t('Absent', 'غائب')}:</span> <strong>{data.reports.absent}</strong></div>
          <div><span>{t('Late', 'متأخر')}:</span> <strong>{data.reports.late}</strong></div>
        </div>
        <details className="apex-settlement-card" style={sectionStyle}>
          <summary>{t('Players', 'اللاعبون')} ({data.players.length})</summary>
          <ul>{data.players.map(p => <li key={p.id}>{t(p.en, p.ar)} · {t('Age', 'العمر')} {p.age} ·{' '}
            {t('Group', 'المجموعة')} {p.group} · {p.gender === 'male' ? t('Male', 'ذكر') : t('Female', 'أنثى')} ·{' '}
            {p.status === 'active' ? t('Active', 'نشط') : t('Inactive', 'غير نشط')}</li>)}</ul>
        </details>
        <details className="apex-settlement-card" style={sectionStyle}>
          <summary>{t('Classes and sessions', 'الفصول والجلسات')} ({data.classes.length} / {data.sessions.length})</summary>
          <h4>{t('Classes', 'الفصول')}</h4>
          <ul>{data.classes.map(c => <li key={c.id}>{t(c.en, c.ar)} · <bdi>{c.startTime}</bdi></li>)}</ul>
          <h4>{t('Sessions', 'الجلسات')}</h4>
          <ul>{data.sessions.map(s => <li key={s.id}>{t('Group', 'المجموعة')} {s.group} · <bdi>{s.date} {s.startTime}</bdi></li>)}</ul>
        </details>
        <details className="apex-settlement-card" style={sectionStyle}>
          <summary>{t('Attendance', 'الحضور')} ({data.attendance.length})</summary>
          <ul>{data.attendance.map(a => {
            const player = data.players.find(item => item.id === a.player);
            const session = data.sessions.find(item => item.id === a.session);
            return <li key={`${a.player}:${a.session}`}>
              {player ? t(player.en, player.ar) : `${t('Player', 'اللاعب')} ${a.player}`} ·{' '}
              {session ? <bdi>{session.date} {session.startTime}</bdi> : `${t('Session', 'الجلسة')} ${a.session}`} · {statusLabel(a.status)}
            </li>;
          })}</ul>
        </details>
        <details className="apex-settlement-card" style={sectionStyle}>
          <summary>{t('Staff', 'الفريق')} ({data.staff.length})</summary>
          <ul>{data.staff.map(s => <li key={s.id}>{t(s.en, s.ar)} ·{' '}
            {s.role === 'owner' ? t('Owner', 'المالك') : s.role === 'manager' ? t('Manager', 'المدير') : t('Coach', 'المدرب')}</li>)}</ul>
        </details>
        <details className="apex-settlement-card" style={sectionStyle}>
          <summary>{t('Invoices', 'الفواتير')} ({data.invoices.length})</summary>
          <p>{t('Amounts are fictional units.', 'المبالغ بوحدات افتراضية.')}</p>
          <ul>{data.invoices.map(i => <li key={i.id}><bdi>{i.date}</bdi> · <bdi>{(i.amount / 100).toFixed(2)}</bdi> ·{' '}
            {i.state === 'paid' ? t('Paid', 'مدفوعة') : t('Due', 'مستحقة')}</li>)}</ul>
        </details>
      </>}
    </section>}
  </div>;
}
