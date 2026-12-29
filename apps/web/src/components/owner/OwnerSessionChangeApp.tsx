'use client';

import { afterCommit } from '../../lib/after-commit';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { SessionChangeRead } from '@/lib/session-changes';
import OwnerDrawer from './OwnerDrawer';

async function changeApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/session-changes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    const code = res.status === 401 ? 'sign_in_required' : res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerSessionChangeApp({
  locale,
  academy,
  program,
  day,
}: {
  locale: string;
  academy: string;
  program: string;
  day: string;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const opKey = `academyos:session-change-op:${subject}:${academy}:${program}:${day}`;

  const [data, setData] = useState<SessionChangeRead | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<'none' | 'move' | 'cancel'>('none');
  const [newDate, setNewDate] = useState(day);
  const [newStart, setNewStart] = useState('18:00');
  const [newEnd, setNewEnd] = useState('19:00');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await changeApi<SessionChangeRead>({ action: 'read', academy, program, day, after: null });
      setData(res);
      setNewDate(res.plan.scheduled_day ?? res.plan.day);
      setNewStart(res.plan.start);
      setNewEnd(res.plan.end);
      if (res.plan.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: res.plan.context.academy_name }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, day, program]);

  useEffect(() => {
    return afterCommit(() => {
      void load();
      try {
        const saved = sessionStorage.getItem(opKey);
        if (saved) setPendingOp(saved);
      } catch { /* ignore */ }
    });
  }, [load, opKey]);

  const submitChange = async (kind: 'move' | 'cancel') => {
    if (!data || !reason.trim() || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(opKey, op);
      setPendingOp(op);
      const res = await changeApi<{ error?: string }>({
        action: 'save',
        academy,
        program,
        day,
        schedule_version: data.plan.schedule_version,
        version: data.plan.version,
        head: data.head,
        kind,
        date: kind === 'move' ? newDate : null,
        start: kind === 'move' ? newStart : null,
        end: kind === 'move' ? newEnd : null,
        reason: reason.trim(),
        op,
      });
      sessionStorage.removeItem(opKey);
      setPendingOp(null);
      if (res && typeof res.error === 'string') {
        setError(res.error);
        return;
      }
      setDrawer('none');
      setReason('');
      showToast(kind === 'move' ? t('Session rescheduled.', 'تمت إعادة جدولة الحصة.') : t('Session cancelled.', 'تم إلغاء الحصة.'), 'success');
      readOwner.invalidatePath('/api/programs');
      readOwner.invalidatePath('/api/experience');
      await load();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'started', 'published_locked', 'occupied', 'overlap', 'full', 'canceled', 'timezone'].includes(code)) {
        sessionStorage.removeItem(opKey);
        setPendingOp(null);
      }
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const errText = (code: string) => ({
    denied: t('Access unavailable.', 'الوصول غير متاح.'),
    published_locked: t('This session is published. Withdraw it to draft on the Program page first before moving or cancelling.', 'هذه الحصة منشورة. اسحبها إلى مسودة من صفحة البرنامج أولاً قبل التعديل أو الإلغاء.'),
    started: t('This session date/time has already passed and cannot be moved or cancelled.', 'تاريخ/وقت هذه الحصة مضى ولا يمكن تعديلها أو إلغاؤها.'),
    occupied: t('This program already has another session scheduled on that target date.', 'يوجد حصة أخرى لنفس البرنامج في هذا التاريخ.'),
    overlap: t('Coach or player has a time conflict with another session on the target date/time.', 'يوجد تعارض وقت للمدرب أو أحد اللاعبين مع حصة أخرى في الموعد الجديد.'),
    full: t('Roster exceeds session capacity.', 'عدد اللاعبين يتجاوز السعة.'),
    stale: t('Session changed elsewhere. Refresh and try again.', 'تغيرت الحصة في مكان آخر. حدّث الصفحة وحاول مجدداً.'),
    canceled: t('This session is already cancelled.', 'هذه الحصة ملغاة بالفعل.'),
    timezone: t('Invalid time for the academy timezone.', 'وقت غير صالح للمنطقة الزمنية للأكاديمية.'),
  })[code] ?? t('Could not save schedule change. Check date, time, and reason.', 'تعذر حفظ تغيير الموعد. تحقق من التاريخ والوقت والسبب.');

  const plan = data?.plan ?? null;
  const protectedSession = Boolean(plan?.attendance_locked || plan?.canceled || plan?.published);

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{plan?.context.branch_name ?? t('Schedule change', 'تغيير الجدول')}</span>
          <h1 className="ao-title"><bdi>{plan?.name ?? t('Reschedule or cancel session', 'تعديل أو إلغاء الحصة')}</bdi></h1>
          <p className="ao-subtitle">
            {plan ? (
              <><bdi>{plan.scheduled_day ?? plan.day}</bdi> · <bdi>{plan.start}–{plan.end}</bdi> · {t('Original', 'الأصلي')}: <bdi>{plan.day}</bdi></>
            ) : <bdi>{day}</bdi>}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/programs/${program}`} className="ao-btn ao-btn--sm">
            {ar ? '→ العودة للبرنامج' : '← Back to program'}
          </Link>
          <Link href={`${base}/programs/${program}/${day}`} className="ao-btn ao-btn--sm">
            {t('Session plan', 'خطة الحصة')}
          </Link>
          {!protectedSession && (
            <>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={() => { setReason(''); setDrawer('move'); }}>
                {t('Move date / time', 'تغيير الموعد')}
              </button>
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => { setReason(''); setDrawer('cancel'); }}>
                {t('Cancel session', 'إلغاء الحصة')}
              </button>
            </>
          )}
        </div>
      </header>

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Current status', 'الحالة الحالية')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.15rem' }}>
            {plan?.canceled
              ? t('Cancelled', 'ملغى')
              : plan?.attendance_locked
                ? t('Attendance protected', 'محمية بالحضور')
                : plan?.published
                  ? t('Published (locked)', 'منشورة (مقفلة)')
                  : t('Scheduled', 'مجدول')}
          </div>
          <span className="ao-kpi-sub">
            {plan?.attendance_locked
              ? t('Cannot move or cancel', 'لا يمكن التعديل أو الإلغاء')
              : plan?.published
                ? t('Withdraw to draft on Program page first', 'اسحب النشر من صفحة البرنامج أولاً')
                : t('Eligible for changes', 'قابلة للتعديل')}
          </span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Coach', 'المدرب')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.1rem' }}>{plan?.trainer?.name ?? t('Unassigned', 'غير معين')}</div>
          <span className="ao-kpi-sub"><bdi>{plan?.count ?? 0}/{plan?.capacity ?? '—'}</bdi> {t('players', 'لاعب')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Changes logged', 'التغييرات المسجلة')}</span>
          <div className="ao-kpi-val"><bdi>{data?.history.length ?? 0}</bdi></div>
          <span className="ao-kpi-sub">{t('Full audit trail', 'سجل تدقيق كامل')}</span>
        </div>
      </div>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed schedule change needs verification.', 'يوجد تغيير غير مؤكد في الموعد.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await changeApi({ action: 'reconcile', academy, op: pendingOp });
                sessionStorage.removeItem(opKey);
                setPendingOp(null);
                await load();
              } finally { setBusy(false); }
            }}
          >
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading && !data ? (
        <SkeletonPage variant="detail" delayMs={100} label={t('Loading change history…', 'جارٍ تحميل سجل التغييرات…')} />
      ) : data && (
        <section className="ao-panel">
          <div className="ao-panel-head">
            <div>
              <h2>{t('Change history', 'سجل التغييرات')}</h2>
              <p>{t('Every reschedule and cancellation is preserved with timestamp and reason.', 'يُحفظ كل تعديل أو إلغاء بالتاريخ والسبب.')}</p>
            </div>
          </div>
          {data.history.length === 0 ? (
            <div className="ao-empty">{t('No schedule changes recorded for this session yet.', 'لا توجد تغييرات مسجلة لهذه الحصة بعد.')}</div>
          ) : (
            <div className="ao-list">
              {data.history.map(h => (
                <div key={h.id} className="ao-row" style={{ cursor: 'default' }}>
                  <div>
                    <div className="ao-row-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`ao-pill ${h.kind === 'cancel' ? 'ao-pill--bad' : 'ao-pill--info'}`}>
                        {h.kind === 'cancel' ? t('Cancelled', 'إلغاء') : t('Moved', 'تعديل موعد')}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}><bdi>{h.created_at.slice(0, 16).replace('T', ' ')}</bdi></span>
                    </div>
                    <div className="ao-row-sub" style={{ marginTop: 6 }}>
                      <bdi>{h.before_state.date} {h.before_state.start}–{h.before_state.end}</bdi> → <strong><bdi>{h.after_state.date} {h.after_state.start}–{h.after_state.end}</bdi></strong>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 4 }}>{h.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Move / Cancel Drawer */}
      <OwnerDrawer
        open={drawer !== 'none'}
        onClose={() => setDrawer('none')}
        locale={locale}
        dirty={Boolean(reason.trim())}
        title={drawer === 'move' ? t('Move session date / time', 'تغيير موعد الحصة') : t('Cancel this session', 'إلغاء هذه الحصة')}
        footer={
          <button
            type="button"
            className="ao-btn ao-btn--primary"
            style={{ width: '100%' }}
            disabled={busy || !reason.trim() || (drawer === 'move' && newEnd <= newStart)}
            onClick={() => void submitChange(drawer === 'move' ? 'move' : 'cancel')}
          >
            {busy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : (drawer === 'move' ? t('Confirm reschedule', 'تأكيد تغيير الموعد') : t('Confirm cancellation', 'تأكيد الإلغاء'))}
          </button>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
          {drawer === 'move' && (
            <>
              <label className="ao-field">
                <span>{t('New date', 'التاريخ الجديد')}</span>
                <input type="date" className="ao-input" value={newDate} onChange={e => setNewDate(e.target.value)} />
              </label>
              <div className="ao-kv-grid">
                <label className="ao-field">
                  <span>{t('Start time', 'وقت البداية')}</span>
                  <input type="time" className="ao-input" value={newStart} onChange={e => setNewStart(e.target.value)} />
                </label>
                <label className="ao-field">
                  <span>{t('End time', 'وقت النهاية')}</span>
                  <input type="time" className="ao-input" value={newEnd} onChange={e => setNewEnd(e.target.value)} />
                </label>
              </div>
            </>
          )}
          <label className="ao-field">
            <span>{t('Reason (required)', 'السبب (مطلوب)')}</span>
            <textarea className="ao-input" rows={3} maxLength={240} value={reason} onChange={e => setReason(e.target.value)} />
          </label>
        </div>
      </OwnerDrawer>
    </div>
  );
}
