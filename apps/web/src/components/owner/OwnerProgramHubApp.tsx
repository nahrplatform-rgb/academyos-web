'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { ProgramContext, ProgramRecord } from '@/lib/programs';
import type { ProgramProposal } from '@/lib/program-planning';
import type { PublicationDate, PublicationJob } from '@/lib/publication';
import OwnerDrawer from './OwnerDrawer';

type HubTab = 'dates' | 'plan' | 'publish';
type Candidate = { id: string; name: string };
type PlanJobSummary = { id: string; version: number; state: string };
type PubJobSummary = { id: string; kind: 'publish' | 'withdraw'; version: number; state: string };

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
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

export default function OwnerProgramHubApp({
  locale,
  academy,
  program: programId,
  initialTab,
}: {
  locale: string;
  academy: string;
  program: string;
  initialTab: HubTab;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;

  const [ctx, setCtx] = useState<ProgramContext | null>(null);
  const [record, setRecord] = useState<ProgramRecord | null>(null);
  const [sessions, setSessions] = useState<PublicationDate[]>([]);
  const [planJobs, setPlanJobs] = useState<PlanJobSummary[]>([]);
  const [pubJobs, setPubJobs] = useState<PubJobSummary[]>([]);
  const [filter, setFilter] = useState<'all' | 'needs_coach' | 'ready_draft' | 'published'>('all');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Drawer states
  const [drawer, setDrawer] = useState<'none' | 'assign' | 'plan-review' | 'pub-range' | 'pub-review'>(
    initialTab === 'plan' ? 'assign' : 'none',
  );
  const [activePlanJob, setActivePlanJob] = useState<ProgramProposal | null>(null);
  const [activePubJob, setActivePubJob] = useState<PublicationJob | null>(null);

  // Assign coach & roster form
  const [planFrom, setPlanFrom] = useState('');
  const [planTo, setPlanTo] = useState('');
  const [planCap, setPlanCap] = useState('18');
  const [trainerQuery, setTrainerQuery] = useState('');
  const [trainerChoices, setTrainerChoices] = useState<Candidate[]>([]);
  const [selectedTrainer, setSelectedTrainer] = useState<Candidate | null>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerChoices, setPlayerChoices] = useState<Candidate[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<Candidate[]>([]);

  // Publish / Withdraw range form
  const [pubKind, setPubKind] = useState<'publish' | 'withdraw'>('publish');
  const [pubFrom, setPubFrom] = useState('');
  const [pubTo, setPubTo] = useState('');

  // Pending operation recovery
  const planOpKey = `academyos:hub-plan-op:${subject}:${academy}:${programId}`;
  const pubOpKey = `academyos:hub-pub-op:${subject}:${academy}:${programId}`;
  const [pendingPlanOp, setPendingPlanOp] = useState<string | null>(null);
  const [pendingPubOp, setPendingPubOp] = useState<string | null>(null);

  const dayNames = ar
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const readRes = await postJson<{ context: ProgramContext; program: ProgramRecord }>(
        '/api/programs',
        { action: 'read', academy, program: programId, window: 0 },
      );
      setCtx(readRes.context);
      setRecord(readRes.program);
      if (readRes.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: readRes.context.academy_name }));
      }
      const defFrom = readRes.program?.definition?.from ?? '';
      const defTo = readRes.program?.definition?.to ?? '';
      setPlanFrom(prev => prev || defFrom);
      setPlanTo(prev => prev || defTo);
      setPubFrom(prev => prev || defFrom);
      setPubTo(prev => prev || defTo);

      // Load ALL paginated session dates (e.g. 40+ sessions) cleanly
      const allDates: PublicationDate[] = [];
      let afterDay: string | undefined;
      for (let page = 0; page < 15; page++) {
        const pageRes = await postJson<{ items?: PublicationDate[]; more?: boolean }>('/api/publication', {
          action: 'dates',
          academy,
          program: programId,
          ...(afterDay ? { after_day: afterDay } : {}),
        });
        const rows = pageRes.items ?? [];
        allDates.push(...rows);
        if (!pageRes.more || rows.length === 0) break;
        afterDay = rows.at(-1)?.day;
      }
      setSessions(allDates);

      const [pJobsRes, plJobsRes] = await Promise.allSettled([
        postJson<{ items?: PubJobSummary[] }>('/api/publication', { action: 'jobs', academy, program: programId }),
        postJson<{ items?: PlanJobSummary[] }>('/api/program-planning', { action: 'list', academy, program: programId }),
      ]);
      if (pJobsRes.status === 'fulfilled') setPubJobs(pJobsRes.value.items ?? []);
      if (plJobsRes.status === 'fulfilled') setPlanJobs(plJobsRes.value.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, programId]);

  useEffect(() => {
    void loadAll();
    try {
      const p1 = sessionStorage.getItem(planOpKey);
      if (p1) setPendingPlanOp(p1);
      const p2 = sessionStorage.getItem(pubOpKey);
      if (p2) setPendingPubOp(p2);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, programId]);

  const searchCandidates = async (kind: 'trainer' | 'player', q: string) => {
    try {
      const res = await postJson<{ items?: Candidate[] }>('/api/program-planning', {
        action: 'candidates',
        academy,
        program: programId,
        day: planFrom || record?.definition.from || '',
        kind,
        query: q.trim(),
      });
      if (kind === 'trainer') setTrainerChoices(res.items ?? []);
      else setPlayerChoices(res.items ?? []);
    } catch {
      if (kind === 'trainer') setTrainerChoices([]);
      else setPlayerChoices([]);
    }
  };

  // Auto-chain create -> prepare silently so Owner goes straight to Review -> Confirm
  const createAndPreparePlan = async () => {
    if (!record || !planFrom || !planTo || busy) return;
    const cap = Number(planCap);
    if (!Number.isSafeInteger(cap) || cap < 1) return;
    const op = crypto.randomUUID();
    const rules: Record<string, { capacity: number; trainer: string | null; players?: string[] }> = {};
    for (const r of record.definition.rules) {
      rules[String(r.day)] = {
        capacity: cap,
        trainer: selectedTrainer?.id ?? null,
        ...(selectedPlayers.length > 0 ? { players: selectedPlayers.map(p => p.id) } : {}),
      };
    }
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(planOpKey, op);
      setPendingPlanOp(op);
      let job = await postJson<ProgramProposal>('/api/program-planning', {
        action: 'create',
        academy,
        program: programId,
        op,
        from: planFrom,
        to: planTo,
        rules,
      });
      sessionStorage.removeItem(planOpKey);
      setPendingPlanOp(null);

      // Silently prepare all chunks until ready
      for (let i = 0; i < 20 && job.state === 'preparing'; i++) {
        job = await postJson<ProgramProposal>('/api/program-planning', {
          action: 'change',
          academy,
          job: job.job,
          op: crypto.randomUUID(),
          version: job.version,
          act: 'prepare',
        });
      }
      setActivePlanJob(job);
      setDrawer('plan-review');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const applyOrCancelPlan = async (act: 'activate' | 'cancel') => {
    if (!activePlanJob || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(planOpKey, op);
      setPendingPlanOp(op);
      await postJson<ProgramProposal>('/api/program-planning', {
        action: 'change',
        academy,
        job: activePlanJob.job,
        op,
        version: activePlanJob.version,
        act,
      });
      sessionStorage.removeItem(planOpKey);
      setPendingPlanOp(null);
      setActivePlanJob(null);
      setDrawer('none');
      showToast(
        act === 'activate'
          ? t('Coach & roster saved to program.', 'تم حفظ المدرب والقائمة للبرنامج.')
          : t('Draft discarded.', 'تم إلغاء المسودة.'),
        'success',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  // Auto-chain create -> prepare silently for Publish / Withdraw
  const createAndPreparePub = async (kind: 'publish' | 'withdraw', fromDate: string, toDate: string) => {
    if (!record || !fromDate || !toDate || busy) return;
    const weekdays = Array.from(new Set(record.definition.rules.map(r => r.day)));
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(pubOpKey, op);
      setPendingPubOp(op);
      let job = await postJson<PublicationJob>('/api/publication', {
        action: 'create',
        academy,
        program: programId,
        op,
        kind,
        from: fromDate,
        to: toDate,
        weekdays,
      });
      sessionStorage.removeItem(pubOpKey);
      setPendingPubOp(null);

      for (let i = 0; i < 20 && job.state === 'preparing'; i++) {
        job = await postJson<PublicationJob>('/api/publication', {
          action: 'change',
          academy,
          job: job.job,
          op: crypto.randomUUID(),
          version: job.version,
          act: 'prepare',
        });
      }
      setActivePubJob(job);
      setDrawer('pub-review');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const applyOrCancelPub = async (act: 'activate' | 'cancel') => {
    if (!activePubJob || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(pubOpKey, op);
      setPendingPubOp(op);
      await postJson<PublicationJob>('/api/publication', {
        action: 'change',
        academy,
        job: activePubJob.job,
        op,
        version: activePubJob.version,
        act,
      });
      sessionStorage.removeItem(pubOpKey);
      setPendingPubOp(null);
      const wasPublish = activePubJob.kind === 'publish';
      setActivePubJob(null);
      setDrawer('none');
      showToast(
        act === 'activate'
          ? (wasPublish ? t('Sessions published to coaches & families.', 'تم نشر الحصص للمدربين والأسر.') : t('Sessions returned to private draft.', 'تم سحب الحصص إلى مسودة خاصة.'))
          : t('Cancelled.', 'تم الإلغاء.'),
        'success',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const errText = (code: string) => ({
    denied: t('Program access is unavailable.', 'الوصول إلى البرنامج غير متاح.'),
    invalid: t('Check the selected dates, capacity, or trainer.', 'تحقق من التواريخ أو السعة أو المدرب.'),
    conflict: t('This program changed elsewhere or a published session is locked.', 'تغير البرنامج في مكان آخر أو أن الحصة المنشورة مقفلة.'),
    plan_restricted: t('Publishing is paused. Check Academy plan to restore access.', 'النشر متوقف مؤقتاً. راجع خطة الأكاديمية.'),
    trainer_unavailable: t('Assign an active coach before publishing.', 'عيّن مدرباً نشطاً قبل النشر.'),
    started: t('Included sessions have already started.', 'الحصص المحددة بدأت بالفعل.'),
    empty: t('No sessions in this range need changes.', 'لا توجد حصص تحتاج لتغيير في هذا النطاق.'),
  })[code] ?? t('Could not complete program action. Try again.', 'تعذر إتمام إجراء البرنامج. حاول مجدداً.');

  const activeSessions = sessions.filter(d => !d.canceled);
  const assignedCount = activeSessions.filter(d => Boolean(d.trainer)).length;
  const readyDraftCount = activeSessions.filter(d => Boolean(d.trainer) && !d.published).length;
  const publishedCount = activeSessions.filter(d => d.published).length;
  const needsCoachCount = activeSessions.filter(d => !d.trainer && !d.published).length;

  const visibleSessions = sessions.filter(d => {
    if (filter === 'needs_coach') return !d.canceled && !d.trainer && !d.published;
    if (filter === 'ready_draft') return !d.canceled && Boolean(d.trainer) && !d.published;
    if (filter === 'published') return !d.canceled && d.published;
    return true;
  });

  const openAssignFor = (fromDate?: string, toDate?: string) => {
    const targetFrom = fromDate || planFrom || record?.definition.from || '';
    if (fromDate) setPlanFrom(fromDate);
    if (toDate) setPlanTo(toDate);
    setDrawer('assign');
    // Auto-load initial coaches & players immediately so Owner can pick in 1 tap
    if (targetFrom) {
      void Promise.all([
        postJson<{ items?: Candidate[] }>('/api/program-planning', {
          action: 'candidates',
          academy,
          program: programId,
          day: targetFrom,
          kind: 'trainer',
          query: '',
        }).then(r => setTrainerChoices(r.items ?? [])).catch(() => {}),
        postJson<{ items?: Candidate[] }>('/api/program-planning', {
          action: 'candidates',
          academy,
          program: programId,
          day: targetFrom,
          kind: 'player',
          query: '',
        }).then(r => setPlayerChoices(r.items ?? [])).catch(() => {}),
      ]);
    }
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">
            {ctx ? `${ctx.branch_name} · ${ar ? (record?.sport_name_ar ?? ctx.sport_name_ar) : (record?.sport_name ?? ctx.sport_name)}` : t('Training program', 'برنامج التدريب')}
          </span>
          <h1 className="ao-title"><bdi>{record?.definition.name ?? t('Program', 'البرنامج')}</bdi></h1>
          <p className="ao-subtitle">
            {record ? (
              <><bdi>{record.definition.from} → {record.definition.to}</bdi> · {record.definition.rules.map(r => `${dayNames[r.day]} ${r.start}–${r.end}`).join(' · ')}</>
            ) : (
              t('Assign a coach & player roster, then publish sessions to make them live.', 'عيّن المدرب وقائمة اللاعبين ثم انشر الحصص لتصبح فعّالة.')
            )}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/programs`} className="ao-btn ao-btn--sm">
            {ar ? '→ كل البرامج' : '← All programs'}
          </Link>
          <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={!record} onClick={() => openAssignFor(record?.definition.from, record?.definition.to)}>
            {t('Assign coach & roster', 'تعيين المدرب والقائمة')}
          </button>
          {readyDraftCount > 0 && (
            <button type="button" className="ao-btn ao-btn--lime ao-btn--sm" disabled={busy || !record} onClick={() => { setPubKind('publish'); setDrawer('pub-range'); }}>
              {t(`Publish ready (${readyDraftCount})`, `نشر الجاهز (${readyDraftCount})`)}
            </button>
          )}
          {publishedCount > 0 && (
            <button type="button" className="ao-btn ao-btn--sm" disabled={busy || !record} onClick={() => { setPubKind('withdraw'); setDrawer('pub-range'); }}>
              {t('Withdraw', 'سحب النشر')}
            </button>
          )}
        </div>
      </header>

      {/* Simple 3-Step Readiness Bar */}
      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('STEP 1 · SCHEDULE', 'الخطوة ١ · الجدول')}</span>
          <div className="ao-kpi-val"><bdi>{activeSessions.length}</bdi> {t('sessions', 'حصة')}</div>
          <span className="ao-kpi-sub">{record?.state === 'ready' ? t('✓ Dates generated', '✓ تم إنشاء التواريخ') : (record?.state ?? '—')}</span>
        </div>

        <button
          type="button"
          className="ao-kpi ao-kpi--champagne"
          style={{ textAlign: 'start', cursor: 'pointer' }}
          onClick={() => openAssignFor(record?.definition.from, record?.definition.to)}
        >
          <span className="ao-kpi-lbl">{t('STEP 2 · COACH & ROSTER', 'الخطوة ٢ · المدرب والقائمة')}</span>
          <div className="ao-kpi-val"><bdi>{assignedCount} / {activeSessions.length}</bdi></div>
          <span className="ao-kpi-sub">
            {needsCoachCount > 0
              ? t(`Click to assign coach to ${needsCoachCount} sessions →`, `اضغط لتعيين مدرب لـ ${needsCoachCount} حصة ←`)
              : t('✓ All sessions have a coach', '✓ كل الحصص لها مدرب')}
          </span>
        </button>

        <button
          type="button"
          className="ao-kpi ao-kpi--mint"
          style={{ textAlign: 'start', cursor: readyDraftCount > 0 ? 'pointer' : 'default' }}
          onClick={() => { if (readyDraftCount > 0) { setPubKind('publish'); setDrawer('pub-range'); } }}
        >
          <span className="ao-kpi-lbl">{t('STEP 3 · LIVE / PUBLISHED', 'الخطوة ٣ · منشور للأسرة والمدرب')}</span>
          <div className="ao-kpi-val"><bdi>{publishedCount} / {activeSessions.length}</bdi></div>
          <span className="ao-kpi-sub">
            {readyDraftCount > 0
              ? t(`${readyDraftCount} ready to publish now →`, `${readyDraftCount} جاهزة للنشر الآن ←`)
              : publishedCount === activeSessions.length && activeSessions.length > 0
                ? t('✓ All sessions live', '✓ كل الحصص منشورة')
                : t('Assign a coach first to publish', 'عيّن مدرباً أولاً قبل النشر')}
          </span>
        </button>
      </div>

      {pendingPlanOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed coach/roster update needs verification.', 'توجد عملية تعيين مدرب غير مؤكدة.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await postJson('/api/program-planning', { action: 'reconcile', academy, op: pendingPlanOp });
                sessionStorage.removeItem(planOpKey);
                setPendingPlanOp(null);
                await loadAll();
              } finally { setBusy(false); }
            }}
          >
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {pendingPubOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed publish update needs verification.', 'توجد عملية نشر غير مؤكدة.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await postJson('/api/publication', { action: 'reconcile', academy, op: pendingPubOp });
                sessionStorage.removeItem(pubOpKey);
                setPendingPubOp(null);
                await loadAll();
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

      {/* ONE Unified Sessions Table */}
      {loading && !record ? (
        <SkeletonPage variant="table" delayMs={100} label={t('Loading program…', 'جارٍ تحميل البرنامج…')} />
      ) : (
        <section className="ao-panel">
          <div className="ao-toolbar">
            <div className="ao-filters" role="group" aria-label={t('Filter sessions', 'تصفية الحصص')}>
              <button type="button" className="ao-fpill" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                {t('All sessions', 'الكل')} ({sessions.length})
              </button>
              <button type="button" className="ao-fpill" aria-pressed={filter === 'needs_coach'} onClick={() => setFilter('needs_coach')}>
                {t('Needs coach', 'بحاجة لمدرب')} ({needsCoachCount})
              </button>
              <button type="button" className="ao-fpill" aria-pressed={filter === 'ready_draft'} onClick={() => setFilter('ready_draft')}>
                {t('Ready to publish', 'جاهز للنشر')} ({readyDraftCount})
              </button>
              <button type="button" className="ao-fpill" aria-pressed={filter === 'published'} onClick={() => setFilter('published')}>
                {t('Published', 'منشور')} ({publishedCount})
              </button>
            </div>
            <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void loadAll()}>
              {t('Refresh', 'تحديث')}
            </button>
          </div>

          {visibleSessions.length === 0 ? (
            <div className="ao-empty">{t('No sessions match this filter.', 'لا توجد حصص مطابقة للتصفية.')}</div>
          ) : (
            <div className="ao-table-wrap">
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Date & Time', 'التاريخ والوقت')}</th>
                    <th>{t('Coach & Roster', 'المدرب والقائمة')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Next Step', 'الخطوة التالية')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSessions.map(d => (
                    <tr key={d.day}>
                      <td>
                        <strong style={{ textDecoration: d.canceled ? 'line-through' : undefined }}><bdi>{d.day}</bdi></strong>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}><bdi>{d.start} – {d.finish}</bdi></div>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <div style={{ fontWeight: d.trainer ? 600 : 400, color: d.trainer ? 'var(--ao-ink)' : 'var(--ao-warn-ink)' }}>
                          {d.trainer ?? t('No coach assigned yet', 'لم يُعيّن مدرب بعد')}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                          <bdi>{d.roster_count ?? 0}/{d.capacity ?? '—'}</bdi> {t('players', 'لاعب')}
                        </div>
                      </td>
                      <td>
                        <span className={`ao-pill ${d.canceled ? 'ao-pill--bad' : d.published ? 'ao-pill--ok' : d.trainer ? 'ao-pill--info' : 'ao-pill--warn'}`}>
                          {d.canceled
                            ? t('Cancelled', 'ملغى')
                            : d.published
                              ? t('Published', 'منشور')
                              : d.trainer
                                ? t('Ready draft', 'جاهز للنشر')
                                : t('Needs coach', 'بحاجة لمدرب')}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {!d.canceled && !d.published && !d.trainer && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--primary ao-btn--sm"
                              onClick={() => openAssignFor(d.day, d.day)}
                            >
                              {t('Assign coach', 'تعيين مدرب')}
                            </button>
                          )}
                          {!d.canceled && !d.published && d.trainer && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--lime ao-btn--sm"
                              disabled={busy}
                              onClick={() => void createAndPreparePub('publish', d.day, d.day)}
                            >
                              {t('Publish', 'نشر')}
                            </button>
                          )}
                          {!d.canceled && d.published && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--sm"
                              disabled={busy}
                              onClick={() => void createAndPreparePub('withdraw', d.day, d.day)}
                            >
                              {t('Withdraw', 'سحب')}
                            </button>
                          )}
                          <Link href={`${base}/programs/${programId}/${d.day}`} className="ao-btn ao-btn--sm">
                            {t('Details', 'التفاصيل')}
                          </Link>
                          <Link href={`${base}/programs/${programId}/${d.day}/change`} className="ao-btn ao-btn--ghost ao-btn--sm">
                            {t('Move / Cancel', 'تعديل / إلغاء')}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Collapsible History & Saved Drafts (keeps main UI calm) */}
      {(planJobs.length > 0 || pubJobs.length > 0) && (
        <details style={{ border: '1px solid var(--ao-border)', borderRadius: 14, padding: '12px 16px', background: 'var(--ao-surface)' }}>
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--ao-muted)' }}>
            {t(`Activity history (${planJobs.length + pubJobs.length})`, `سجل التغييرات (${planJobs.length + pubJobs.length})`)}
          </summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {planJobs.map(j => (
              <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>{t('Coach & roster update', 'تحديث المدرب والقائمة')} · <bdi>{j.id.slice(0, 8)}</bdi></span>
                <span className="ao-pill ao-pill--neutral">{j.state}</span>
              </div>
            ))}
            {pubJobs.map(j => (
              <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>{j.kind === 'publish' ? t('Publish batch', 'نشر') : t('Withdraw batch', 'سحب')} · <bdi>{j.id.slice(0, 8)}</bdi></span>
                <span className="ao-pill ao-pill--neutral">{j.state}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Drawer: Assign Coach & Roster */}
      <OwnerDrawer
        open={drawer === 'assign'}
        onClose={() => setDrawer('none')}
        locale={locale}
        dirty={Boolean(selectedTrainer || selectedPlayers.length > 0)}
        eyebrow={t('Step 2 · Coach & Roster', 'الخطوة ٢ · المدرب والقائمة')}
        title={t('Assign coach & players', 'تعيين المدرب واللاعبين')}
        footer={
          <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy || !planFrom || !planTo} onClick={() => void createAndPreparePlan()}>
            {busy ? <><span className="ao-spin" /> {t('Checking schedule…', 'جارٍ التحقق…')}</> : t('Review & save assignment →', 'مراجعة وحفظ التعيين ←')}
          </button>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="ao-kv-grid">
            <label className="ao-field">
              <span>{t('From date', 'من تاريخ')}</span>
              <input type="date" className="ao-input" value={planFrom} onChange={e => setPlanFrom(e.target.value)} />
            </label>
            <label className="ao-field">
              <span>{t('To date', 'إلى تاريخ')}</span>
              <input type="date" className="ao-input" value={planTo} onChange={e => setPlanTo(e.target.value)} />
            </label>
          </div>
          <label className="ao-field">
            <span>{t('Max players per session', 'الحد الأقصى للاعبين')}</span>
            <input type="number" min={1} max={200} className="ao-input" value={planCap} onChange={e => setPlanCap(e.target.value)} />
          </label>

          <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
            <div className="ao-kv-k">{t('Coach (required to publish)', 'المدرب (مطلوب للنشر)')}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Type coach name…', 'اكتب اسم المدرب…')} value={trainerQuery} onChange={e => setTrainerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void searchCandidates('trainer', trainerQuery)}>{t('Find', 'بحث')}</button>
            </div>
            {selectedTrainer && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <strong>✓ {selectedTrainer.name}</strong>
                <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setSelectedTrainer(null)}>×</button>
              </div>
            )}
            {trainerChoices.map(c => (
              <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => { setSelectedTrainer(c); setTrainerChoices([]); }}>
                <span>{c.name}</span><span>{t('Select', 'اختيار')}</span>
              </button>
            ))}
          </div>

          <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
            <div className="ao-kv-k">{t('Players', 'اللاعبون')} ({selectedPlayers.length})</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Type player name…', 'اكتب اسم اللاعب…')} value={playerQuery} onChange={e => setPlayerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void searchCandidates('player', playerQuery)}>{t('Find', 'بحث')}</button>
            </div>
            {selectedPlayers.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {selectedPlayers.map(pl => (
                  <button key={pl.id} type="button" className="ao-fpill" onClick={() => setSelectedPlayers(prev => prev.filter(x => x.id !== pl.id))}>
                    {pl.name} ×
                  </button>
                ))}
              </div>
            )}
            {playerChoices.filter(c => !selectedPlayers.some(x => x.id === c.id)).map(c => (
              <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setSelectedPlayers(prev => prev.length < 25 ? [...prev, c] : prev)}>
                <span>{c.name}</span><span>+ {t('Add', 'إضافة')}</span>
              </button>
            ))}
          </div>
        </div>
      </OwnerDrawer>

      {/* Drawer: Confirm Coach & Roster Assignment */}
      <OwnerDrawer
        open={drawer === 'plan-review' && Boolean(activePlanJob)}
        onClose={() => setDrawer('none')}
        locale={locale}
        eyebrow={t('Confirm assignment', 'تأكيد التعيين')}
        title={t('Review sessions to update', 'مراجعة الحصص المراد تحديثها')}
        subtitle={activePlanJob ? `${activePlanJob.from} → ${activePlanJob.to}` : undefined}
        footer={activePlanJob ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy || activePlanJob.blocked > 0} onClick={() => void applyOrCancelPlan('activate')}>
              {busy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : t('Confirm & save', 'تأكيد وحفظ')}
            </button>
            <button type="button" className="ao-btn" disabled={busy} onClick={() => void applyOrCancelPlan('cancel')}>
              {t('Cancel', 'إلغاء')}
            </button>
          </div>
        ) : undefined}
      >
        {activePlanJob && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Sessions ready', 'حصص جاهزة')}</div><div className="ao-kv-v"><bdi>{activePlanJob.prepared}/{activePlanJob.total}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Conflicts', 'تعارضات')}</div><div className="ao-kv-v"><bdi>{activePlanJob.blocked}</bdi></div></div>
            </div>
            {activePlanJob.items.map(it => (
              <div key={it.day} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong><bdi>{it.day}</bdi></strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{it.trainer_name ?? t('Unassigned', 'غير معين')} · {t('Cap', 'السعة')} {it.rule.capacity}</div>
                </div>
                <span className={`ao-pill ${it.problem ? 'ao-pill--bad' : 'ao-pill--ok'}`}>{it.problem ?? t('Ready', 'جاهز')}</span>
              </div>
            ))}
          </div>
        )}
      </OwnerDrawer>

      {/* Drawer: Publish / Withdraw Range */}
      <OwnerDrawer
        open={drawer === 'pub-range'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={pubKind === 'publish' ? t('Publish ready sessions', 'نشر الحصص الجاهزة') : t('Withdraw published sessions', 'سحب الحصص المنشورة')}
        footer={
          <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy || !pubFrom || !pubTo} onClick={() => void createAndPreparePub(pubKind, pubFrom, pubTo)}>
            {busy ? <><span className="ao-spin" /> {t('Checking readiness…', 'جارٍ التحقق…')}</> : t('Review sessions →', 'مراجعة الحصص ←')}
          </button>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="ao-kv" style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
            {pubKind === 'publish'
              ? t('Publishing makes ready sessions (with an assigned coach) visible to coaches and families for attendance.', 'النشر يظهر الحصص الجاهزة (التي لها مدرب معيّن) للمدربين والأسر لتسجيل الحضور.')
              : t('Withdrawing returns published sessions in this range back to private draft. Sessions with recorded attendance stay protected.', 'السحب يعيد الحصص المنشورة في هذا النطاق إلى مسودة خاصة. الحصص التي بها حضور مسجل تبقى محمية.')}
          </div>
          <label className="ao-field">
            <span>{t('From date', 'من تاريخ')}</span>
            <input type="date" className="ao-input" value={pubFrom} onChange={e => setPubFrom(e.target.value)} />
          </label>
          <label className="ao-field">
            <span>{t('To date', 'إلى تاريخ')}</span>
            <input type="date" className="ao-input" value={pubTo} onChange={e => setPubTo(e.target.value)} />
          </label>
        </div>
      </OwnerDrawer>

      {/* Drawer: Confirm Publish / Withdraw */}
      <OwnerDrawer
        open={drawer === 'pub-review' && Boolean(activePubJob)}
        onClose={() => setDrawer('none')}
        locale={locale}
        eyebrow={t('Final confirmation', 'التأكيد النهائي')}
        title={activePubJob?.kind === 'publish' ? t('Publish to coaches & families', 'نشر للمدربين والأسر') : t('Withdraw to private draft', 'سحب إلى مسودة خاصة')}
        subtitle={activePubJob ? `${activePubJob.from} → ${activePubJob.to}` : undefined}
        footer={activePubJob ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy || activePubJob.blocked > 0} onClick={() => void applyOrCancelPub('activate')}>
              {busy ? <><span className="ao-spin" /> {t('Applying…', 'جارٍ التنفيذ…')}</> : (activePubJob.kind === 'publish' ? t('Confirm & publish', 'تأكيد ونشر') : t('Confirm & withdraw', 'تأكيد وسحب'))}
            </button>
            <button type="button" className="ao-btn" disabled={busy} onClick={() => void applyOrCancelPub('cancel')}>
              {t('Cancel', 'إلغاء')}
            </button>
          </div>
        ) : undefined}
      >
        {activePubJob && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Sessions to update', 'حصص للتحديث')}</div><div className="ao-kv-v"><bdi>{activePubJob.changes}/{activePubJob.total}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Blocked', 'محظور')}</div><div className="ao-kv-v"><bdi>{activePubJob.blocked}</bdi></div></div>
            </div>
            {activePubJob.items.map(it => (
              <div key={it.day} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong><bdi>{it.day}</bdi></strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{it.trainer ?? t('No coach', 'بدون مدرب')} · <bdi>{it.roster_count ?? 0}/{it.capacity ?? '—'}</bdi></div>
                </div>
                <span className={`ao-pill ${it.problem ? 'ao-pill--bad' : 'ao-pill--ok'}`}>{it.problem ?? t('Ready', 'جاهز')}</span>
              </div>
            ))}
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
