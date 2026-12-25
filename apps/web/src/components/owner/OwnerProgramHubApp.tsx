'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { ProgramContext, ProgramDate, ProgramRecord } from '@/lib/programs';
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
  const [winIdx, setWinIdx] = useState(0);
  const [dates, setDates] = useState<ProgramDate[]>([]);
  const [pubDates, setPubDates] = useState<PublicationDate[]>([]);
  const [planJobs, setPlanJobs] = useState<PlanJobSummary[]>([]);
  const [pubJobs, setPubJobs] = useState<PubJobSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Drawer states for Plan & Publish
  const [drawer, setDrawer] = useState<'none' | 'create-plan' | 'plan-job' | 'create-pub' | 'pub-job'>('none');
  const [activePlanJob, setActivePlanJob] = useState<ProgramProposal | null>(null);
  const [activePubJob, setActivePubJob] = useState<PublicationJob | null>(null);

  // Plan creation form
  const [planFrom, setPlanFrom] = useState('');
  const [planTo, setPlanTo] = useState('');
  const [planCap, setPlanCap] = useState('18');
  const [trainerQuery, setTrainerQuery] = useState('');
  const [trainerChoices, setTrainerChoices] = useState<Candidate[]>([]);
  const [selectedTrainer, setSelectedTrainer] = useState<Candidate | null>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerChoices, setPlayerChoices] = useState<Candidate[]>([]);
  const [selectedPlayers, setSelectedPlayers] = useState<Candidate[]>([]);

  // Publish / Withdraw form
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

  const loadAll = useCallback(async (targetWin = winIdx) => {
    setLoading(true);
    setError('');
    try {
      const readRes = await postJson<{ context: ProgramContext; program: ProgramRecord; dates: ProgramDate[] }>(
        '/api/programs',
        { action: 'read', academy, program: programId, window: targetWin },
      );
      setCtx(readRes.context);
      setRecord(readRes.program);
      setDates(Array.isArray(readRes.dates) ? readRes.dates : []);
      if (readRes.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: readRes.context.academy_name }));
      }
      if (!planFrom && readRes.program?.definition?.from) setPlanFrom(readRes.program.definition.from);
      if (!planTo && readRes.program?.definition?.to) setPlanTo(readRes.program.definition.to);
      if (!pubFrom && readRes.program?.definition?.from) setPubFrom(readRes.program.definition.from);
      if (!pubTo && readRes.program?.definition?.to) setPubTo(readRes.program.definition.to);

      const [pDatesRes, pJobsRes, plJobsRes] = await Promise.allSettled([
        postJson<{ items?: PublicationDate[] }>('/api/publication', { action: 'dates', academy, program: programId }),
        postJson<{ items?: PubJobSummary[] }>('/api/publication', { action: 'jobs', academy, program: programId }),
        postJson<{ items?: PlanJobSummary[] }>('/api/program-planning', { action: 'list', academy, program: programId }),
      ]);
      if (pDatesRes.status === 'fulfilled') setPubDates(pDatesRes.value.items ?? []);
      if (pJobsRes.status === 'fulfilled') setPubJobs(pJobsRes.value.items ?? []);
      if (plJobsRes.status === 'fulfilled') setPlanJobs(plJobsRes.value.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, planFrom, planTo, programId, pubFrom, pubTo, winIdx]);

  useEffect(() => {
    void loadAll(winIdx);
    try {
      const p1 = sessionStorage.getItem(planOpKey);
      if (p1) setPendingPlanOp(p1);
      const p2 = sessionStorage.getItem(pubOpKey);
      if (p2) setPendingPubOp(p2);
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, programId, winIdx]);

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

  const openPlanJob = async (jobId: string) => {
    setBusy(true);
    try {
      const job = await postJson<ProgramProposal>('/api/program-planning', { action: 'read', academy, job: jobId });
      setActivePlanJob(job);
      setDrawer('plan-job');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const createPlanJob = async () => {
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
      const created = await postJson<ProgramProposal>('/api/program-planning', {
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
      setActivePlanJob(created);
      setDrawer('plan-job');
      showToast(t('Roster & trainer plan prepared.', 'تم تجهيز خطة القائمة والمدرب.'), 'success');
      await loadAll(winIdx);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const stepPlanJob = async (act: 'prepare' | 'activate' | 'cancel') => {
    if (!activePlanJob || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(planOpKey, op);
      setPendingPlanOp(op);
      const updated = await postJson<ProgramProposal>('/api/program-planning', {
        action: 'change',
        academy,
        job: activePlanJob.job,
        op,
        version: activePlanJob.version,
        act,
      });
      sessionStorage.removeItem(planOpKey);
      setPendingPlanOp(null);
      setActivePlanJob(updated);
      showToast(
        act === 'activate'
          ? t('Roster & trainer plan applied.', 'تم تطبيق خطة القائمة والمدرب.')
          : act === 'cancel'
            ? t('Draft plan discarded.', 'تم إلغاء المسودة.')
            : t('Plan check updated.', 'تم تحديث فحص الخطة.'),
        'success',
      );
      if (act === 'activate' || act === 'cancel') setDrawer('none');
      await loadAll(winIdx);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const openPubJob = async (jobId: string) => {
    setBusy(true);
    try {
      const job = await postJson<PublicationJob>('/api/publication', { action: 'read', academy, job: jobId });
      setActivePubJob(job);
      setDrawer('pub-job');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const createPubJob = async (kind: 'publish' | 'withdraw', fromDate: string, toDate: string) => {
    if (!record || !fromDate || !toDate || busy) return;
    const weekdays = Array.from(new Set(record.definition.rules.map(r => r.day)));
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(pubOpKey, op);
      setPendingPubOp(op);
      const created = await postJson<PublicationJob>('/api/publication', {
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
      setActivePubJob(created);
      setDrawer('pub-job');
      await loadAll(winIdx);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const stepPubJob = async (act: 'prepare' | 'activate' | 'cancel') => {
    if (!activePubJob || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(pubOpKey, op);
      setPendingPubOp(op);
      const updated = await postJson<PublicationJob>('/api/publication', {
        action: 'change',
        academy,
        job: activePubJob.job,
        op,
        version: activePubJob.version,
        act,
      });
      sessionStorage.removeItem(pubOpKey);
      setPendingPubOp(null);
      setActivePubJob(updated);
      showToast(
        act === 'activate'
          ? (activePubJob.kind === 'publish' ? t('Dates published to families & trainers.', 'تم نشر التواريخ للأسر والمدربين.') : t('Dates withdrawn to private draft.', 'تم سحب التواريخ إلى مسودة خاصة.'))
          : act === 'cancel'
            ? t('Review cancelled.', 'تم إلغاء المراجعة.')
            : t('Eligibility checked.', 'تم التحقق من الجاهزية.'),
        'success',
      );
      if (act === 'activate' || act === 'cancel') setDrawer('none');
      await loadAll(winIdx);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const errText = (code: string) => ({
    denied: t('Program access is unavailable.', 'الوصول إلى البرنامج غير متاح.'),
    invalid: t('Check the selected dates, capacity, or trainer.', 'تحقق من التواريخ أو السعة أو المدرب.'),
    conflict: t('This program changed elsewhere or a published date is locked.', 'تغير البرنامج في مكان آخر أو أن التاريخ المنشور مقفل.'),
    plan_restricted: t('Publishing is paused. Check Academy plan to restore access.', 'النشر متوقف مؤقتاً. راجع خطة الأكاديمية.'),
    trainer_unavailable: t('Assign an active trainer before publishing.', 'عيّن مدرباً نشطاً قبل النشر.'),
    started: t('Included dates have already started.', 'التواريخ المحددة بدأت بالفعل.'),
    empty: t('No dates in this range need changes.', 'لا توجد تواريخ تحتاج لتغيير في هذا النطاق.'),
  })[code] ?? t('Could not complete program action. Try again.', 'تعذر إتمام إجراء البرنامج. حاول مجدداً.');

  const publishedCount = pubDates.filter(d => d.published && !d.canceled).length;
  const draftCount = pubDates.filter(d => !d.published && !d.canceled).length;

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">
            {ctx ? `${ctx.branch_name} · ${ar ? (record?.sport_name_ar ?? ctx.sport_name_ar) : (record?.sport_name ?? ctx.sport_name)}` : t('Training program', 'برنامج التدريب')}
          </span>
          <h1 className="ao-title"><bdi>{record?.definition.name ?? t('Program workspace', 'مساحة البرنامج')}</bdi></h1>
          <p className="ao-subtitle">
            {record ? (
              <><bdi>{record.definition.from} → {record.definition.to}</bdi> · <bdi>{record.timezone}</bdi> · {record.prepared}/{record.total} {t('sessions', 'حصة')}</>
            ) : (
              t('Manage scheduled dates, assign trainers & rosters, and publish sessions to families.', 'إدارة التواريخ المجدولة وتعيين المدربين والقوائم ونشر الحصص للأسر.')
            )}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/programs`} className="ao-btn ao-btn--sm">
            {ar ? '→ كل البرامج' : '← All programs'}
          </Link>
          <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void loadAll(winIdx)}>
            {t('Refresh', 'تحديث')}
          </button>
          {initialTab === 'plan' && (
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={!record} onClick={() => setDrawer('create-plan')}>
              {t('+ Assign roster & trainer', '+ تعيين القائمة والمدرب')}
            </button>
          )}
          {initialTab === 'publish' && (
            <>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={!record} onClick={() => { setPubKind('publish'); setDrawer('create-pub'); }}>
                {t('Publish dates', 'نشر التواريخ')}
              </button>
              <button type="button" className="ao-btn ao-btn--sm" disabled={!record || publishedCount === 0} onClick={() => { setPubKind('withdraw'); setDrawer('create-pub'); }}>
                {t('Withdraw dates', 'سحب النشر')}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Unified 3-tab Program Hub bar */}
      <nav className="ao-pill-tabs" aria-label={t('Program sections', 'أقسام البرنامج')}>
        <Link href={`${base}/programs/${programId}`} className={`ao-pill-tab${initialTab === 'dates' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Dates & Schedule', 'التواريخ والجدول')} ({dates.length})
        </Link>
        <Link href={`${base}/programs/${programId}/plan`} className={`ao-pill-tab${initialTab === 'plan' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Roster & Trainer Plan', 'خطة القائمة والمدرب')} ({planJobs.length})
        </Link>
        <Link href={`${base}/programs/${programId}/publish`} className={`ao-pill-tab${initialTab === 'publish' ? ' active' : ''}`} style={{ textDecoration: 'none' }}>
          {t('Publish & Withdraw', 'النشر والسحب')} ({publishedCount}/{pubDates.length})
        </Link>
      </nav>

      {/* KPI Strip */}
      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
        <div className="ao-kpi ao-kpi--lilac">
          <span className="ao-kpi-lbl">{t('Program state', 'حالة البرنامج')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.2rem', textTransform: 'capitalize' }}>{record?.state ?? '—'}</div>
          <span className="ao-kpi-sub">{record ? `${record.prepared}/${record.total} ${t('prepared', 'جاهزة')}` : '—'}</span>
        </div>
        <div className="ao-kpi ao-kpi--mint">
          <span className="ao-kpi-lbl">{t('Published dates', 'تواريخ منشورة')}</span>
          <div className="ao-kpi-val"><bdi>{publishedCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Visible to trainers & families', 'مرئية للمدربين والأسر')}</span>
        </div>
        <div className="ao-kpi ao-kpi--champagne">
          <span className="ao-kpi-lbl">{t('Private drafts', 'مسودات خاصة')}</span>
          <div className="ao-kpi-val"><bdi>{draftCount}</bdi></div>
          <span className="ao-kpi-sub">{t('Owner only until published', 'للمالك فقط حتى النشر')}</span>
        </div>
        <div className="ao-kpi ao-kpi--glacier">
          <span className="ao-kpi-lbl">{t('Weekly rules', 'قواعد الأسبوع')}</span>
          <div className="ao-kpi-val" style={{ fontSize: '1.1rem' }}>
            {record ? record.definition.rules.map(r => dayNames[r.day]).join(' · ') : '—'}
          </div>
          <span className="ao-kpi-sub">{t('Recurring cadence', 'التكرار الأسبوعي')}</span>
        </div>
      </div>

      {pendingPlanOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed roster plan update is waiting for verification.', 'توجد عملية تخطيط غير مؤكدة بانتظار التحقق.')}</span>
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
                await loadAll(winIdx);
              } finally { setBusy(false); }
            }}
          >
            {t('Verify plan operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {pendingPubOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed publication update is waiting for verification.', 'توجد عملية نشر غير مؤكدة بانتظار التحقق.')}</span>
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
                await loadAll(winIdx);
              } finally { setBusy(false); }
            }}
          >
            {t('Verify publish operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading && !record ? (
        <SkeletonPage variant="table" delayMs={100} label={t('Loading program workspace…', 'جارٍ تحميل مساحة البرنامج…')} />
      ) : initialTab === 'dates' ? (
        <section className="ao-panel">
          <div className="ao-panel-head">
            <div>
              <h2>{t('Scheduled training dates', 'تواريخ التدريب المجدولة')}</h2>
              <p>{t('Inspect any date to adjust its individual roster, trainer, or reschedule.', 'افحص أي تاريخ لتعديل قائمته أو مدربه أو إعادة جدولته.')}</p>
            </div>
            {record && record.windows > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}>{t('Window', 'النافذة')} {winIdx + 1}/{record.windows}</span>
                <button type="button" className="ao-btn ao-btn--sm" disabled={winIdx <= 0} onClick={() => setWinIdx(w => w - 1)}>{ar ? '›' : '‹'}</button>
                <button type="button" className="ao-btn ao-btn--sm" disabled={winIdx + 1 >= record.windows} onClick={() => setWinIdx(w => w + 1)}>{ar ? '‹' : '›'}</button>
              </div>
            )}
          </div>
          {dates.length === 0 ? (
            <div className="ao-empty">{t('No dates generated in this window.', 'لا توجد تواريخ في هذه النافذة.')}</div>
          ) : (
            <div className="ao-table-wrap">
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Date', 'التاريخ')}</th>
                    <th>{t('Local time', 'الوقت المحلي')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Actions', 'الإجراءات')}</th>
                  </tr>
                </thead>
                <tbody>
                  {dates.map(d => (
                    <tr key={d.date}>
                      <td><strong style={{ textDecoration: d.canceled ? 'line-through' : undefined }}><bdi>{d.date}</bdi></strong></td>
                      <td><bdi>{d.start} – {d.end}</bdi></td>
                      <td>
                        <span className={`ao-pill ${d.canceled ? 'ao-pill--bad' : 'ao-pill--ok'}`}>
                          {d.canceled ? t('Cancelled', 'ملغى') : t('Scheduled', 'مجدول')}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Link href={`${base}/programs/${programId}/${d.date}`} className="ao-btn ao-btn--sm">{t('Plan date', 'تخطيط اليوم')}</Link>
                          <Link href={`${base}/programs/${programId}/${d.date}/change`} className="ao-btn ao-btn--sm">{t('Reschedule / Cancel', 'تعديل / إلغاء')}</Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : initialTab === 'plan' ? (
        <section className="ao-panel">
          <div className="ao-panel-head">
            <div>
              <h2>{t('Roster & trainer plans', 'خطط القوائم والمدربين')}</h2>
              <p>{t('Assign a coach, capacity, and player roster across your program dates before publishing.', 'عيّن المدرب والسعة وقائمة اللاعبين على تواريخ البرنامج قبل النشر.')}</p>
            </div>
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={() => setDrawer('create-plan')}>
              {t('+ Assign roster & trainer', '+ تعيين القائمة والمدرب')}
            </button>
          </div>
          {planJobs.length === 0 ? (
            <div className="ao-empty">
              {t('No roster plans created yet. Click "+ Assign roster & trainer" to set up coaches and players.', 'لا توجد خطط قوائم بعد. اضغط "+ تعيين القائمة والمدرب" لإعداد المدربين واللاعبين.')}
            </div>
          ) : (
            <div className="ao-list">
              {planJobs.map(j => (
                <button key={j.id} type="button" className="ao-row" onClick={() => void openPlanJob(j.id)}>
                  <div>
                    <div className="ao-row-title">{t('Roster plan', 'خطة القائمة')} · <bdi>{j.id.slice(0, 8)}</bdi></div>
                    <div className="ao-row-sub">{t('Version', 'الإصدار')} <bdi>{j.version}</bdi></div>
                  </div>
                  <span className={`ao-pill ${j.state === 'committed' ? 'ao-pill--ok' : j.state === 'cancelled' ? 'ao-pill--bad' : 'ao-pill--warn'}`}>
                    {j.state === 'committed' ? t('Applied', 'مطبّق') : j.state}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="ao-panel">
            <div className="ao-panel-head">
              <div>
                <h2>{t('Training dates visibility', 'حالة نشر التواريخ')}</h2>
                <p>{t('Draft dates stay private until published. Publishing makes sessions visible to assigned trainers and families.', 'تبقى المسودات خاصة حتى النشر. النشر يظهر الحصص للمدربين والأسر.')}</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={() => { setPubKind('publish'); setDrawer('create-pub'); }}>
                  {t('Publish range', 'نشر نطاق')}
                </button>
                <button type="button" className="ao-btn ao-btn--sm" disabled={publishedCount === 0} onClick={() => { setPubKind('withdraw'); setDrawer('create-pub'); }}>
                  {t('Withdraw range', 'سحب نطاق')}
                </button>
              </div>
            </div>
            {pubDates.length === 0 ? (
              <div className="ao-empty">{t('No dates ready for publication review yet.', 'لا توجد تواريخ جاهزة لمراجعة النشر بعد.')}</div>
            ) : (
              <div className="ao-table-wrap">
                <table className="ao-table">
                  <thead>
                    <tr>
                      <th>{t('Date & time', 'التاريخ والوقت')}</th>
                      <th>{t('Visibility', 'الحالة')}</th>
                      <th>{t('Trainer & roster', 'المدرب والقائمة')}</th>
                      <th>{t('Action', 'الإجراء')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pubDates.map(d => (
                      <tr key={d.day}>
                        <td>
                          <strong><bdi>{d.day}</bdi></strong>
                          <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}><bdi>{d.start} – {d.finish}</bdi></div>
                        </td>
                        <td>
                          <span className={`ao-pill ${d.canceled ? 'ao-pill--bad' : d.published ? 'ao-pill--info' : 'ao-pill--neutral'}`}>
                            {d.canceled ? t('Cancelled', 'ملغى') : d.published ? t('Published', 'منشور') : t('Private draft', 'مسودة خاصة')}
                          </span>
                        </td>
                        <td style={{ fontSize: 12.5 }}>
                          <div>{d.trainer ?? t('No trainer assigned', 'لم يُعيّن مدرب')}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                            <bdi>{d.roster_count ?? 0}/{d.capacity ?? '—'}</bdi> {t('players', 'لاعب')}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {!d.canceled && (
                              <button
                                type="button"
                                className={`ao-btn ao-btn--sm ${d.published ? '' : 'ao-btn--primary'}`}
                                disabled={busy}
                                onClick={() => void createPubJob(d.published ? 'withdraw' : 'publish', d.day, d.day)}
                              >
                                {d.published ? t('Withdraw', 'سحب') : t('Publish', 'نشر')}
                              </button>
                            )}
                            <Link href={`${base}/programs/${programId}/${d.day}`} className="ao-btn ao-btn--sm">
                              {t('Inspect', 'معاينة')}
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

          {pubJobs.length > 0 && (
            <section className="ao-panel">
              <div className="ao-panel-head">
                <h2>{t('Recent publication batches', 'دفعات النشر الأخيرة')}</h2>
              </div>
              <div className="ao-list">
                {pubJobs.map(j => (
                  <button key={j.id} type="button" className="ao-row" onClick={() => void openPubJob(j.id)}>
                    <div>
                      <div className="ao-row-title">{j.kind === 'publish' ? t('Publish batch', 'دفعة نشر') : t('Withdraw batch', 'دفعة سحب')} · <bdi>{j.id.slice(0, 8)}</bdi></div>
                      <div className="ao-row-sub">{t('Version', 'الإصدار')} <bdi>{j.version}</bdi></div>
                    </div>
                    <span className={`ao-pill ${j.state === 'committed' ? 'ao-pill--ok' : j.state === 'cancelled' ? 'ao-pill--bad' : 'ao-pill--warn'}`}>
                      {j.state === 'committed' ? t('Completed', 'مكتملة') : j.state}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Drawer: Create Roster & Trainer Plan */}
      <OwnerDrawer
        open={drawer === 'create-plan'}
        onClose={() => setDrawer('none')}
        locale={locale}
        dirty={Boolean(selectedTrainer || selectedPlayers.length > 0)}
        eyebrow={t('Roster & trainer planning', 'تخطيط القائمة والمدرب')}
        title={t('Assign roster & trainer', 'تعيين القائمة والمدرب')}
        footer={
          <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy || !planFrom || !planTo} onClick={() => void createPlanJob()}>
            {t('Prepare plan for review', 'تجهيز الخطة للمراجعة')}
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
            <span>{t('Session capacity', 'سعة الحصة')}</span>
            <input type="number" min={1} max={200} className="ao-input" value={planCap} onChange={e => setPlanCap(e.target.value)} />
          </label>

          <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
            <div className="ao-kv-k">{t('Assigned trainer', 'المدرب المعين')}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Search trainer…', 'ابحث عن مدرب…')} value={trainerQuery} onChange={e => setTrainerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void searchCandidates('trainer', trainerQuery)}>{t('Search', 'بحث')}</button>
            </div>
            {selectedTrainer && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <strong>{selectedTrainer.name}</strong>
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
            <div className="ao-kv-k">{t('Players on roster', 'اللاعبون في القائمة')} ({selectedPlayers.length})</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Search player…', 'ابحث عن لاعب…')} value={playerQuery} onChange={e => setPlayerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => void searchCandidates('player', playerQuery)}>{t('Search', 'بحث')}</button>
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

      {/* Drawer: Review & Apply Plan Job */}
      <OwnerDrawer
        open={drawer === 'plan-job' && Boolean(activePlanJob)}
        onClose={() => setDrawer('none')}
        locale={locale}
        eyebrow={t('Plan review', 'مراجعة الخطة')}
        title={t('Roster & trainer plan', 'خطة القائمة والمدرب')}
        subtitle={activePlanJob ? `${activePlanJob.from} → ${activePlanJob.to} · ${activePlanJob.state}` : undefined}
        footer={activePlanJob && activePlanJob.state !== 'committed' && activePlanJob.state !== 'cancelled' ? (
          <div style={{ display: 'flex', gap: 8 }}>
            {activePlanJob.state === 'preparing' ? (
              <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy} onClick={() => void stepPlanJob('prepare')}>
                {t('Prepare next dates', 'تجهيز التواريخ التالية')}
              </button>
            ) : (
              <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy || activePlanJob.blocked > 0} onClick={() => void stepPlanJob('activate')}>
                {t('Apply plan to program', 'تطبيق الخطة على البرنامج')}
              </button>
            )}
            <button type="button" className="ao-btn" disabled={busy} onClick={() => void stepPlanJob('cancel')}>
              {t('Discard', 'إلغاء')}
            </button>
          </div>
        ) : undefined}
      >
        {activePlanJob && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Prepared', 'جاهز')}</div><div className="ao-kv-v"><bdi>{activePlanJob.prepared}/{activePlanJob.total}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Blocked', 'محظور')}</div><div className="ao-kv-v"><bdi>{activePlanJob.blocked}</bdi></div></div>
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
        open={drawer === 'create-pub'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={pubKind === 'publish' ? t('Publish training dates', 'نشر تواريخ التدريب') : t('Withdraw published dates', 'سحب التواريخ المنشورة')}
        footer={
          <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy || !pubFrom || !pubTo} onClick={() => void createPubJob(pubKind, pubFrom, pubTo)}>
            {t('Review eligible dates', 'مراجعة التواريخ المؤهلة')}
          </button>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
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

      {/* Drawer: Review & Confirm Publication Job */}
      <OwnerDrawer
        open={drawer === 'pub-job' && Boolean(activePubJob)}
        onClose={() => setDrawer('none')}
        locale={locale}
        eyebrow={t('Publication review', 'مراجعة النشر')}
        title={activePubJob?.kind === 'publish' ? t('Publish dates', 'نشر التواريخ') : t('Withdraw dates', 'سحب التواريخ')}
        subtitle={activePubJob ? `${activePubJob.from} → ${activePubJob.to} · ${activePubJob.state}` : undefined}
        footer={activePubJob && activePubJob.state !== 'committed' && activePubJob.state !== 'cancelled' ? (
          <div style={{ display: 'flex', gap: 8 }}>
            {activePubJob.state === 'preparing' ? (
              <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy} onClick={() => void stepPubJob('prepare')}>
                {t('Check readiness', 'التحقق من الجاهزية')}
              </button>
            ) : (
              <button type="button" className="ao-btn ao-btn--primary" style={{ flex: 1 }} disabled={busy || activePubJob.blocked > 0} onClick={() => void stepPubJob('activate')}>
                {activePubJob.kind === 'publish' ? t('Confirm & publish', 'تأكيد ونشر') : t('Confirm & withdraw', 'تأكيد وسحب')}
              </button>
            )}
            <button type="button" className="ao-btn" disabled={busy} onClick={() => void stepPubJob('cancel')}>
              {t('Cancel', 'إلغاء')}
            </button>
          </div>
        ) : undefined}
      >
        {activePubJob && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Changes', 'التغييرات')}</div><div className="ao-kv-v"><bdi>{activePubJob.changes}/{activePubJob.total}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Blocked', 'محظور')}</div><div className="ao-kv-v"><bdi>{activePubJob.blocked}</bdi></div></div>
            </div>
            {activePubJob.items.map(it => (
              <div key={it.day} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong><bdi>{it.day}</bdi></strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{it.trainer ?? t('No trainer', 'بدون مدرب')} · <bdi>{it.roster_count ?? 0}/{it.capacity ?? '—'}</bdi></div>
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
