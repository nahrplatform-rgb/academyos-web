'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { DatePlan, PersonChoice } from '@/lib/planning';
import { ownerSessionReturn, ownerSessionSourceSuffix } from '@/lib/owner-session-navigation';
import { useRecoveryState } from './use-recovery-state';
import OwnerDrawer from './OwnerDrawer';

async function planApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/planning', {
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

type DatePlanProps = {
  locale: string;
  academy: string;
  program: string;
  day: string;
  from?: string;
  returnTo?: 'home' | 'calendar';
};

export default function OwnerDatePlanApp(props: DatePlanProps) {
  const subject = useWorkspaceSubject() ?? 'owner';
  return <DatePlanWorkspace key={JSON.stringify([subject, props.academy, props.program, props.day])} {...props} subject={subject} />;
}

function DatePlanWorkspace({locale, academy, program, day, from, returnTo, subject}: DatePlanProps & {subject: string}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const readOwner = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const source = returnTo ? { from, returnTo } : undefined;
  const back = ownerSessionReturn(locale, academy, source);
  const opKey = `academyos:date-plan-op:${subject}:${academy}:${program}:${day}`;

  const [plan, setPlan] = useState<DatePlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useRecoveryState(opKey, raw => raw);

  // Edit drawer
  const [editOpen, setEditOpen] = useState(false);
  const [cap, setCap] = useState('18');
  const [trainer, setTrainer] = useState<PersonChoice | null>(null);
  const [trainerQuery, setTrainerQuery] = useState('');
  const [trainerChoices, setTrainerChoices] = useState<PersonChoice[]>([]);
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerChoices, setPlayerChoices] = useState<PersonChoice[]>([]);
  const [addIds, setAddIds] = useState<PersonChoice[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);

  const readPlan = useCallback(() =>
    planApi<DatePlan>({ action: 'read', academy, program, day, after: null }), [academy, program, day]);
  const applyPlan = (data: DatePlan) => {
      setError('');
      setPlan(data);
      setCap(String(data.capacity ?? 18));
      setTrainer(data.trainer ?? null);
      if (data.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: data.context.academy_name }));
      }
  };

  const load = async () => {
    setLoading(true);
    try { applyPlan(await readPlan()); }
    catch (err) { setError(err instanceof Error ? err.message : 'unavailable'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    let active = true;
    void readPlan().then(data => {
      if (active) applyPlan(data);
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : 'unavailable');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [readPlan]);

  const fetchCandidates = async (kind: 'trainer' | 'player', query: string) => {
    try {
      const res = await planApi<{ items?: PersonChoice[] }>({
        action: 'candidates',
        academy,
        program,
        day,
        kind,
        query: query.trim(),
        after: null,
      });
      if (kind === 'trainer') setTrainerChoices(res.items ?? []);
      else setPlayerChoices(res.items ?? []);
    } catch {
      if (kind === 'trainer') setTrainerChoices([]);
      else setPlayerChoices([]);
    }
  };

  const openEditor = () => {
    if (!plan) return;
    setCap(String(plan.capacity ?? 18));
    setTrainer(plan.trainer ?? null);
    setAddIds([]);
    setRemoveIds([]);
    setEditOpen(true);
    void fetchCandidates('trainer', '');
    void fetchCandidates('player', '');
  };

  const savePlan = async () => {
    if (!plan || busy || pendingOp) return;
    const capacity = Number(cap);
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      setError('invalid');
      return;
    }
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(opKey, op);
      setPendingOp(op);
      const sv = plan.schedule_version ?? 1;
      const res = await planApi<{ error?: string }>({
        action: 'save',
        academy,
        program,
        day,
        schedule_version: sv,
        version: plan.version,
        capacity,
        trainer: trainer?.id ?? null,
        add: addIds.map(p => p.id),
        remove: removeIds,
        op,
      });
      sessionStorage.removeItem(opKey);
      setPendingOp(null);
      if (res && typeof res.error === 'string') {
        setError(res.error);
        showToast(
          res.error === 'overlap'
            ? t('Coach or player has a time conflict with another session.', 'يوجد تعارض وقت للمدرب أو أحد اللاعبين مع حصة أخرى.')
            : res.error === 'published_locked'
              ? t('Session is published. Withdraw it to draft first.', 'الحصة منشورة. اسحبها لمسودة أولاً.')
              : res.error === 'full'
                ? t('Roster exceeds session capacity.', 'عدد اللاعبين يتجاوز السعة.')
                : t(`Could not save session plan (${res.error}).`, `تعذر حفظ خطة الحصة (${res.error}).`),
          'error',
        );
        return;
      }
      setEditOpen(false);
      showToast(t('Session plan updated.', 'تم تحديث خطة الحصة.'), 'success');
      readOwner.invalidatePath('/api/programs');
      readOwner.invalidatePath('/api/experience');
      await load();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'overlap', 'published_locked', 'full', 'trainer_unavailable', 'duplicate'].includes(code)) {
        sessionStorage.removeItem(opKey);
        setPendingOp(null);
      }
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const locked = Boolean(plan?.attendance_locked || plan?.published || plan?.canceled);

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{plan?.context.branch_name ?? t('Session plan', 'خطة الحصة')}</span>
          <h1 className="ao-title"><bdi>{plan?.name ?? t('Session details', 'تفاصيل الحصة')}</bdi></h1>
          <p className="ao-subtitle">
            {plan ? (
              <><bdi>{plan.scheduled_day ?? plan.day}</bdi> · <bdi>{plan.start}–{plan.end}</bdi> · <bdi>{plan.timezone}</bdi></>
            ) : (
              <bdi>{day}</bdi>
            )}
          </p>
        </div>
        <div className="ao-actions">
          {back && <Link href={back.href} className="ao-btn ao-btn--sm">{back.label}</Link>}
          <Link href={`${base}/programs/${program}`} className="ao-btn ao-btn--sm">
            {ar ? '→ العودة للبرنامج' : '← Back to program'}
          </Link>
          {plan?.attendance_event && (
            <Link href={`${base}/attendance/${plan.attendance_event}${ownerSessionSourceSuffix('#', source)}`} className="ao-btn ao-btn--lime ao-btn--sm">
              {t('Open attendance →', 'فتح الحضور ←')}
            </Link>
          )}
          <Link href={`${base}/programs/${program}/${day}/change`} className="ao-btn ao-btn--sm">
            {t('Move / Cancel', 'تعديل / إلغاء')}
          </Link>
          {!locked && (
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={openEditor}>
              {t('Edit coach & roster', 'تعديل المدرب والقائمة')}
            </button>
          )}
        </div>
      </header>

      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Status', 'الحالة')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.15rem' }}>
            {plan?.canceled ? t('Cancelled', 'ملغى') : plan?.published ? t('Published', 'منشور') : t('Private draft', 'مسودة خاصة')}
          </div>
          <span className="ao-kpi-sub">{plan?.attendance_locked ? t('Protected · attendance recorded', 'محمية · تم تسجيل حضور') : t('Editable', 'قابلة للتعديل')}</span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Assigned coach', 'المدرب المعين')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.1rem' }}>{plan?.trainer?.name ?? t('Unassigned', 'غير معين')}</div>
          <span className="ao-kpi-sub">{t('Session lead', 'قائد الحصة')}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Roster', 'القائمة')}</span>
          <div className="ao-kpi-val"><bdi>{plan?.count ?? 0} / {plan?.capacity ?? '—'}</bdi></div>
          <span className="ao-kpi-sub">{t('Enrolled vs capacity', 'المسجلون مقابل السعة')}</span>
        </div>
      </div>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed session update needs verification.', 'يوجد تحديث غير مؤكد للحصة.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const result = await planApi<{ cancelled?: boolean }>({ action: 'reconcile', academy, op: pendingOp });
                sessionStorage.removeItem(opKey);
                setPendingOp(null);
                if (result.cancelled) {
                  showToast(t('The update was not saved. You can retry.', 'لم يُحفظ التحديث. يمكنك إعادة المحاولة.'), 'info');
                } else {
                  setEditOpen(false);
                  readOwner.invalidatePath('/api/programs');
                  readOwner.invalidatePath('/api/experience');
                  await load();
                }
              } catch (err) {
                setError(err instanceof Error ? err.message : 'unavailable');
              } finally { setBusy(false); }
            }}
          >
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{error === 'denied' ? t('Access unavailable.', 'الوصول غير متاح.') : t('Could not update session plan. Check fields and try again.', 'تعذر تحديث خطة الحصة.')}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading && !plan ? (
        <SkeletonPage variant="detail" delayMs={100} label={t('Loading session plan…', 'جارٍ تحميل خطة الحصة…')} />
      ) : plan && (
        <section className="ao-panel">
          <div className="ao-panel-head">
            <div>
              <h2>{t('Enrolled players', 'اللاعبون المسجلون')} ({plan.players.length})</h2>
              <p>
                {plan.attendance_locked
                  ? t('Attendance has been recorded for this session, so schedule, coach, and roster are locked.', 'تم تسجيل حضور لهذه الحصة، لذا الجدول والمدرب والقائمة محمية من التغيير.')
                  : plan.published
                    ? t('Withdraw this session to private draft from the Program Hub before editing its roster.', 'اسحب هذه الحصة إلى مسودة خاصة من مساحة البرنامج قبل تعديل قائمتها.')
                    : t('Players assigned to this training date.', 'اللاعبون المعينون لهذا التاريخ.')}
              </p>
            </div>
            {!locked && (
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={openEditor}>
                {t('Edit coach & roster', 'تعديل المدرب والقائمة')}
              </button>
            )}
          </div>
          {plan.players.length === 0 ? (
            <div className="ao-empty">{t('No players assigned to this session yet.', 'لم يُعيّن لاعبون لهذه الحصة بعد.')}</div>
          ) : (
            <div className="ao-list">
              {plan.players.map((pl, idx) => {
                const initials = pl.name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL';
                const tones = ['sky', 'indigo', 'emerald', 'amber', 'violet'] as const;
                return (
                  <div key={pl.id} className="ao-row" style={{ cursor: 'default' }}>
                    <div className="ao-row-left">
                      <span className={`ao-avatar ao-avatar--${tones[idx % tones.length]}`} aria-hidden="true">{initials}</span>
                      <div className="ao-row-title"><bdi>{pl.name}</bdi></div>
                    </div>
                    <Link href={`${base}/players/${pl.id}`} className="ao-btn ao-btn--sm">{t('Profile', 'الملف')}</Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Edit Coach & Roster Drawer */}
      <OwnerDrawer
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          setCap(String(plan?.capacity ?? 18));
          setTrainer(plan?.trainer ?? null);
          setAddIds([]);
          setRemoveIds([]);
        }}
        locale={locale}
        dirty={editOpen && (cap !== String(plan?.capacity ?? 18) || (trainer?.id ?? null) !== (plan?.trainer?.id ?? null) || addIds.length > 0 || removeIds.length > 0)}
        eyebrow={t('Session planning', 'تخطيط الحصة')}
        title={t('Edit coach & roster', 'تعديل المدرب والقائمة')}
        subtitle={day}
        footer={
          <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy || Boolean(pendingOp)} onClick={() => void savePlan()}>
            {busy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : t('Save session plan', 'حفظ خطة الحصة')}
          </button>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Capacity', 'السعة')}</span>
            <input type="number" min={1} max={200} className="ao-input" value={cap} onChange={e => setCap(e.target.value)} />
          </label>

          <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
            <div className="ao-kv-k">{t('Coach', 'المدرب')}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Search coach…', 'ابحث عن مدرب…')} value={trainerQuery} onChange={e => setTrainerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void fetchCandidates('trainer', trainerQuery)}>{t('Find', 'بحث')}</button>
            </div>
            {trainer && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <strong>✓ {trainer.name}</strong>
                <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setTrainer(null)}>×</button>
              </div>
            )}
            {trainerChoices.map(c => (
              <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setTrainer(c)}>
                <span>{c.name}</span><span>{t('Select', 'اختيار')}</span>
              </button>
            ))}
          </div>

          <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
            <div className="ao-kv-k">{t('Add / remove players', 'إضافة / إزالة لاعبين')}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Search player…', 'ابحث عن لاعب…')} value={playerQuery} onChange={e => setPlayerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void fetchCandidates('player', playerQuery)}>{t('Find', 'بحث')}</button>
            </div>
            {(plan?.players ?? []).map(pl => {
              const markedRemove = removeIds.includes(pl.id);
              return (
                <div key={pl.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <span style={{ textDecoration: markedRemove ? 'line-through' : undefined }}>{pl.name}</span>
                  <button
                    type="button"
                    className="ao-btn ao-btn--sm"
                    onClick={() => setRemoveIds(prev => markedRemove ? prev.filter(x => x !== pl.id) : [...prev, pl.id])}
                  >
                    {markedRemove ? t('Undo', 'تراجع') : t('Remove', 'إزالة')}
                  </button>
                </div>
              );
            })}
            {addIds.map(pl => (
              <div key={pl.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--ao-ok-ink)' }}>
                <strong>+ {pl.name}</strong>
                <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setAddIds(prev => prev.filter(x => x.id !== pl.id))}>×</button>
              </div>
            ))}
            {playerChoices
              .filter(c => !(plan?.players ?? []).some(p => p.id === c.id) && !addIds.some(a => a.id === c.id))
              .slice(0, 8)
              .map(c => (
                <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setAddIds(prev => [...prev, c])}>
                  <span>{c.name}</span><span>+ {t('Add', 'إضافة')}</span>
                </button>
              ))}
          </div>
        </div>
      </OwnerDrawer>
    </div>
  );
}
