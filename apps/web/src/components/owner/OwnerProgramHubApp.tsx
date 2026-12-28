'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRecoveryState } from './use-recovery-state';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { ProgramContext, ProgramRecord } from '@/lib/programs';
import type { ProgramProposal } from '@/lib/program-planning';
import type { PublicationDate, PublicationJob } from '@/lib/publication';
import type { DatePlan, PersonChoice } from '@/lib/planning';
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


type ProgramHubProps = { locale: string; academy: string; program: string; initialTab: HubTab };
export default function OwnerProgramHubApp(props: ProgramHubProps) {
  const subject = useWorkspaceSubject() ?? 'owner';
  return <ProgramWorkspace key={JSON.stringify([subject, props.academy, props.program])} {...props} subject={subject} />;
}
function ProgramWorkspace({ locale, academy, program: programId, initialTab, subject }: ProgramHubProps & { subject: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const readOwner = useWorkspaceReadOwner(subject, academy);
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
  const [drawer, setDrawer] = useState<'none' | 'session' | 'assign' | 'plan-review' | 'pub-range' | 'pub-review'>(
    initialTab === 'plan' ? 'assign' : 'none',
  );
  const [activePlanJob, setActivePlanJob] = useState<ProgramProposal | null>(null);
  const [activePubJob, setActivePubJob] = useState<PublicationJob | null>(null);

  // Inline Single-Session Roster & Coach Drawer state
  const [sessionDay, setSessionDay] = useState<string | null>(null);
  const [sessionPlan, setSessionPlan] = useState<DatePlan | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sCap, setSCap] = useState('18');
  const [sTrainer, setSTrainer] = useState<PersonChoice | null>(null);
  const [sTrainerQ, setSTrainerQ] = useState('');
  const [sTrainerChoices, setSTrainerChoices] = useState<PersonChoice[]>([]);
  const [sTrainerLoaded, setSTrainerLoaded] = useState(false);
  const [sPlayerQ, setSPlayerQ] = useState('');
  const [sPlayerChoices, setSPlayerChoices] = useState<PersonChoice[]>([]);
  const [sAdd, setSAdd] = useState<PersonChoice[]>([]);
  const [sRemove, setSRemove] = useState<string[]>([]);

  // Bulk Assign coach & roster form
  const [planFrom, setPlanFrom] = useState('');
  const [planTo, setPlanTo] = useState('');
  const [planCap, setPlanCap] = useState('18');
  const [trainerQuery, setTrainerQuery] = useState('');
  const [trainerChoices, setTrainerChoices] = useState<Candidate[]>([]);
  const [bulkTrainerLoaded, setBulkTrainerLoaded] = useState(false);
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
  const [pendingPlanOp, setPendingPlanOp] = useRecoveryState<string | null>(planOpKey, raw => raw);
  const [pendingPubOp, setPendingPubOp] = useRecoveryState<string | null>(pubOpKey, raw => raw);

  const dayNames = ar
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const fetchAll = useCallback(async () => {
    const readRes = await postJson<{ context: ProgramContext; program: ProgramRecord | null }>(
      '/api/programs', { action: 'read', academy, program: programId, window: 0 },
    );
    const prog = readRes.program ?? null;
    const dates: PublicationDate[] = [];
    let pub: PubJobSummary[] = [];
    let plans: PlanJobSummary[] = [];
    if (prog?.state === 'ready') {
      let afterDay: string | undefined;
      for (let page = 0; page < 15; page++) {
        const pageRes = await postJson<{ items?: PublicationDate[]; more?: boolean }>('/api/publication', {
          action: 'dates', academy, program: programId, ...(afterDay ? { after_day: afterDay } : {}),
        });
        const rows = Array.isArray(pageRes.items) ? pageRes.items : [];
        dates.push(...rows);
        if (!pageRes.more || rows.length === 0) break;
        afterDay = rows.at(-1)?.day;
      }
      const [p, pl] = await Promise.allSettled([
        postJson<{ items?: PubJobSummary[] }>('/api/publication', { action: 'jobs', academy, program: programId }),
        postJson<{ items?: PlanJobSummary[] }>('/api/program-planning', { action: 'list', academy, program: programId }),
      ]);
      if (p.status === 'fulfilled') pub = Array.isArray(p.value?.items) ? p.value.items : [];
      if (pl.status === 'fulfilled') plans = Array.isArray(pl.value?.items) ? pl.value.items : [];
    }
    return { readRes, prog, dates, pub, plans };
  }, [academy, programId]);
  const applyAll = useCallback(({ readRes, prog, dates, pub, plans }: Awaited<ReturnType<typeof fetchAll>>) => {
    setError('');
    setCtx(readRes.context ?? null);
    setRecord(prog);
    if (readRes.context?.academy_name) {
      window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: readRes.context.academy_name }));
    }
    setPlanFrom(prev => prev || prog?.definition?.from || '');
    setPlanTo(prev => prev || prog?.definition?.to || '');
    setPubFrom(prev => prev || prog?.definition?.from || '');
    setPubTo(prev => prev || prog?.definition?.to || '');
    setSessions(dates);
    setPubJobs(pub);
    setPlanJobs(plans);
    setLoading(false);
  }, []);
  const loadAll = useCallback(async () => {
    try { applyAll(await fetchAll()); }
    catch (err) { setError(err instanceof Error ? err.message : 'unavailable'); setLoading(false); }
  }, [applyAll, fetchAll]);
  useEffect(() => {
    let active = true;
    void fetchAll().then(result => {
      if (active) applyAll(result);
    }, err => {
      if (active) { setError(err instanceof Error ? err.message : 'unavailable'); setLoading(false); }
    });
    return () => { active = false; };
  }, [fetchAll, applyAll]);

  // Stage 1: Finish generating schedule dates if program is still preparing/paused
  const finishSchedule = async () => {
    if (!record || busy) return;
    setBusy(true);
    setError('');
    try {
      let current = record;
      if (current.state === 'paused') {
        const res = await postJson<{ program: ProgramRecord }>('/api/programs', {
          action: 'step',
          academy,
          program: programId,
          version: current.version,
          step: 'resume',
        });
        if (res.program) current = res.program;
      }
      for (let i = 0; i < 30 && current.state === 'preparing'; i++) {
        const nextStep = current.completed < current.windows ? 'prepare' : 'finalize';
        const res = await postJson<{ program: ProgramRecord }>('/api/programs', {
          action: 'step',
          academy,
          program: programId,
          version: current.version,
          step: nextStep,
        });
        if (res.program) current = res.program;
        else break;
      }
      showToast(t('Program schedule is ready.', 'جدول البرنامج جاهز الآن.'), 'success');
      readOwner.invalidatePath('/api/programs');
      setLoading(true); await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  // Inline Single-Session Inspector (check who is in this session & edit coach/players)
  const openSessionInspector = async (day: string) => {
    setSessionDay(day);
    setSessionPlan(null);
    setSAdd([]);
    setSRemove([]);
    setSTrainerQ('');
    setSPlayerQ('');
    setSTrainerChoices([]);
    setSTrainerLoaded(false);
    setSPlayerChoices([]);
    setDrawer('session');
    setSessionLoading(true);
    try {
      const data = await postJson<DatePlan>('/api/planning', {
        action: 'read',
        academy,
        program: programId,
        day,
        after: null,
      });
      setSessionPlan(data);
      setSCap(String(data.capacity ?? 18));
      setSTrainer(data.trainer ?? null);
      if (!data.published && !data.canceled && !data.attendance_locked) {
        void Promise.all([
          postJson<{ items?: PersonChoice[] }>('/api/planning', {
            action: 'candidates',
            academy,
            program: programId,
            day,
            kind: 'trainer',
            query: '',
            after: null,
          }).then(r => { setSTrainerChoices(r.items ?? []); setSTrainerLoaded(true); }).catch(() => { setSTrainerLoaded(true); }),
          postJson<{ items?: PersonChoice[] }>('/api/planning', {
            action: 'candidates',
            academy,
            program: programId,
            day,
            kind: 'player',
            query: '',
            after: null,
          }).then(r => setSPlayerChoices(r.items ?? [])).catch(() => {}),
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setSessionLoading(false);
    }
  };

  const searchSessionCandidates = async (kind: 'trainer' | 'player', q: string) => {
    if (!sessionDay) return;
    const trimmed = q.trim();
    if (trimmed.length === 1) return;
    try {
      const res = await postJson<{ items?: PersonChoice[] }>('/api/planning', {
        action: 'candidates',
        academy,
        program: programId,
        day: sessionDay,
        kind,
        query: trimmed,
        after: null,
      });
      if (kind === 'trainer') { setSTrainerChoices(res.items ?? []); setSTrainerLoaded(true); }
      else setSPlayerChoices(res.items ?? []);
    } catch {
      if (kind === 'trainer') { setSTrainerChoices([]); setSTrainerLoaded(true); }
      else setSPlayerChoices([]);
    }
  };

  const saveSessionPlan = async () => {
    if (!sessionPlan || !sessionDay || busy) return;
    const capacity = Number(sCap);
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      setError('invalid');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await postJson<{ error?: string }>('/api/planning', {
        action: 'save',
        academy,
        program: programId,
        day: sessionDay,
        schedule_version: sessionPlan.schedule_version ?? 1,
        version: sessionPlan.version,
        capacity,
        trainer: sTrainer?.id ?? null,
        add: sAdd.map(p => p.id),
        remove: sRemove,
        op: crypto.randomUUID(),
      });
      if (res && typeof res.error === 'string') {
        setError(res.error);
        showToast(errText(res.error), 'error');
        return;
      }
      showToast(t('Session coach & roster updated.', 'تم تحديث المدرب وقائمة اللاعبين للحصة.'), 'success');
      readOwner.invalidatePath('/api/programs');
      readOwner.invalidatePath('/api/experience');
      setLoading(true); await loadAll();
      await openSessionInspector(sessionDay);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  // Bulk assign candidate search
  const searchCandidates = async (kind: 'trainer' | 'player', q: string) => {
    const trimmed = q.trim();
    if (trimmed.length === 1) return;
    try {
      const res = await postJson<{ items?: Candidate[] }>('/api/program-planning', {
        action: 'candidates',
        academy,
        program: programId,
        day: planFrom || record?.definition?.from || '',
        kind,
        query: trimmed,
      });
      if (kind === 'trainer') { setTrainerChoices(res.items ?? []); setBulkTrainerLoaded(true); }
      else setPlayerChoices(res.items ?? []);
    } catch {
      if (kind === 'trainer') { setTrainerChoices([]); setBulkTrainerLoaded(true); }
      else setPlayerChoices([]);
    }
  };

  // Auto-chain create -> prepare silently so Owner goes straight to Review -> Confirm
  const createAndPreparePlan = async () => {
    const defRules = record?.definition?.rules ?? [];
    if (!record || defRules.length === 0 || !planFrom || !planTo || busy) return;
    const cap = Number(planCap);
    if (!Number.isSafeInteger(cap) || cap < 1) return;
    const op = crypto.randomUUID();
    const rules: Record<string, { capacity: number; trainer: string | null; players?: string[] }> = {};
    for (const r of defRules) {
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

      for (let i = 0; i < 20 && job.state === 'preparing'; i++) {
        job = await postJson<ProgramProposal & { error?: string }>('/api/program-planning', {
          action: 'change',
          academy,
          job: job.job,
          op: crypto.randomUUID(),
          version: job.version,
          act: 'prepare',
        });
        if (job && 'error' in job && typeof job.error === 'string') {
          setError(job.error);
          return;
        }
      }
      // Fetch full proposal details (from, to, prepared, total, blocked, items)
      const fullJob = await postJson<ProgramProposal>('/api/program-planning', {
        action: 'read',
        academy,
        job: job.job,
        after_day: null,
      });
      setActivePlanJob(fullJob);
      setDrawer('plan-review');
      setLoading(true); await loadAll();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'not_ready', 'overlap', 'full', 'trainer_unavailable', 'empty'].includes(code)) {
        sessionStorage.removeItem(planOpKey);
        setPendingPlanOp(null);
      }
      setError(code);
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
      const res = await postJson<ProgramProposal & { error?: string }>('/api/program-planning', {
        action: 'change',
        academy,
        job: activePlanJob.job,
        op,
        version: activePlanJob.version,
        act,
      });
      sessionStorage.removeItem(planOpKey);
      setPendingPlanOp(null);
      if (res && typeof res.error === 'string') {
        setError(res.error);
        return;
      }
      setActivePlanJob(null);
      setDrawer('none');
      showToast(
        act === 'activate'
          ? t('Coach & roster saved to program.', 'تم حفظ المدرب والقائمة للبرنامج.')
          : t('Draft discarded.', 'تم إلغاء المسودة.'),
        'success',
      );
      readOwner.invalidatePath('/api/programs');
      readOwner.invalidatePath('/api/experience');
      setLoading(true); await loadAll();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'not_ready', 'started', 'overlap', 'published_locked', 'full', 'trainer_unavailable', 'empty'].includes(code)) {
        sessionStorage.removeItem(planOpKey);
        setPendingPlanOp(null);
      }
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  // Auto-chain create -> prepare silently for Publish / Withdraw
  const createAndPreparePub = async (kind: 'publish' | 'withdraw', fromDate: string, toDate: string) => {
    const defRules = record?.definition?.rules ?? [];
    if (!record || defRules.length === 0 || !fromDate || !toDate || busy) return;
    const weekdays = Array.from(new Set(defRules.map(r => r.day)));
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(pubOpKey, op);
      setPendingPubOp(op);
      let job = await postJson<PublicationJob & { error?: string }>('/api/publication', {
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
      if (job && typeof job.error === 'string') {
        setError(job.error);
        return;
      }

      for (let i = 0; i < 20 && job.state === 'preparing'; i++) {
        job = await postJson<PublicationJob & { error?: string }>('/api/publication', {
          action: 'change',
          academy,
          job: job.job,
          op: crypto.randomUUID(),
          version: job.version,
          act: 'prepare',
        });
        if (job && typeof job.error === 'string') {
          setError(job.error);
          return;
        }
      }
      // Fetch full job details (from, to, total, changes, blocked, items with per-session problem codes)
      const fullJob = await postJson<PublicationJob>('/api/publication', {
        action: 'read',
        academy,
        job: job.job,
        after_day: null,
      });

      // Preparing a visibility change must never activate it before confirmation.
      setActivePubJob(fullJob);
      setDrawer('pub-review');
      setLoading(true); await loadAll();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'not_ready', 'started', 'overlap', 'published_locked', 'full', 'trainer_unavailable', 'empty'].includes(code)) {
        sessionStorage.removeItem(pubOpKey);
        setPendingPubOp(null);
      }
      setError(code);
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
      const res = await postJson<PublicationJob & { error?: string }>('/api/publication', {
        action: 'change',
        academy,
        job: activePubJob.job,
        op,
        version: activePubJob.version,
        act,
      });
      sessionStorage.removeItem(pubOpKey);
      setPendingPubOp(null);
      if (res && typeof res.error === 'string') {
        setError(res.error);
        return;
      }
      const wasPublish = activePubJob.kind === 'publish';
      setActivePubJob(null);
      setDrawer('none');
      showToast(
        act === 'activate'
          ? (wasPublish ? t('Sessions published to coaches & families.', 'تم نشر الحصص للمدربين والأسر.') : t('Sessions returned to private draft.', 'تم سحب الحصص إلى مسودة خاصة.'))
          : t('Cancelled.', 'تم الإلغاء.'),
        'success',
      );
      readOwner.invalidatePath('/api/programs');
      readOwner.invalidatePath('/api/experience');
      setLoading(true); await loadAll();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['invalid', 'denied', 'conflict', 'stale', 'not_ready', 'started', 'overlap', 'published_locked', 'full', 'trainer_unavailable', 'empty'].includes(code)) {
        sessionStorage.removeItem(pubOpKey);
        setPendingPubOp(null);
      }
      setError(code);
    } finally {
      setBusy(false);
    }
  };

  const problemLabel = (code: string) => ({
    started: t('Already in the past (cannot publish)', 'تاريخ الحصة مضى (لا يمكن النشر)'),
    overlap: t('Coach or player time conflict', 'تعارض وقت للمدرب أو لاعب'),
    trainer_unavailable: t('Coach inactive in this branch', 'المدرب غير نشط في هذا الفرع'),
    not_ready: t('Assign coach & capacity first', 'عيّن مدرباً وسعة أولاً'),
    full: t('Roster exceeds capacity', 'اللاعبون يتجاوزون السعة'),
    stale: t('Session changed — refresh', 'تغيرت الحصة — أعد التحميل'),
    published_locked: t('Published — withdraw first', 'منشورة — اسحب النشر أولاً'),
  })[code] ?? code;

  const errText = (code: string) => ({
    denied: t('Program access is unavailable.', 'الوصول إلى البرنامج غير متاح.'),
    invalid: t('Check the selected dates, capacity, or trainer (past dates cannot be published).', 'تحقق من التواريخ أو السعة أو المدرب (لا يمكن نشر حصص بتواريخ ماضية).'),
    conflict: t('This program changed elsewhere or a published session is locked.', 'تغير البرنامج في مكان آخر أو أن الحصة المنشورة مقفلة.'),
    plan_restricted: t('Publishing is paused. Check Academy plan to restore access.', 'النشر متوقف مؤقتاً. راجع خطة الأكاديمية.'),
    trainer_unavailable: t('Assign an active coach before publishing.', 'عيّن مدرباً نشطاً قبل النشر.'),
    started: t('This session date has already passed and cannot be published.', 'تاريخ هذه الحصة قد مضى ولا يمكن نشرها.'),
    overlap: t('Coach or player has an overlapping session at this date and time.', 'يوجد تعارض وقت للمدرب أو أحد اللاعبين مع حصة أخرى في نفس الموعد.'),
    published_locked: t('This session is already published. Withdraw it to draft first before editing or moving.', 'هذه الحصة منشورة بالفعل. اسحبها إلى مسودة أولاً قبل التعديل أو النقل.'),
    not_ready: t('One or more sessions are blocked (see the review list for exact reasons).', 'توجد حصة أو أكثر غير جاهزة للنشر (راجع الأسباب في القائمة).'),
    full: t('Enrolled players exceed the session capacity.', 'عدد اللاعبين المسجلين يتجاوز سعة الحصة.'),
    stale: t('Session changed elsewhere. Refresh and review before retrying.', 'تغيرت الحصة في مكان آخر. حدّث الصفحة قبل المحاولة مجدداً.'),
    empty: t('No sessions in this range need changes.', 'لا توجد حصص تحتاج لتغيير في هذا النطاق.'),
  })[code] ?? t('Could not complete program action. Try again.', 'تعذر إتمام إجراء البرنامج. حاول مجدداً.');

  const todayIso = new Date().toISOString().slice(0, 10);
  const isPastDraft = (d: PublicationDate) => !d.published && !d.canceled && d.day < todayIso;

  const scheduleReady = record?.state === 'ready';
  const defRules = record?.definition?.rules ?? [];
  const activeSessions = sessions.filter(d => !d.canceled);
  const assignedCount = activeSessions.filter(d => Boolean(d.trainer)).length;
  const readyDraftCount = activeSessions.filter(d => Boolean(d.trainer) && !d.published && !isPastDraft(d)).length;
  const publishedCount = activeSessions.filter(d => d.published).length;
  const needsCoachCount = activeSessions.filter(d => !d.trainer && !d.published && !isPastDraft(d)).length;

  const visibleSessions = sessions.filter(d => {
    if (filter === 'needs_coach') return !d.canceled && !d.trainer && !d.published && !isPastDraft(d);
    if (filter === 'ready_draft') return !d.canceled && Boolean(d.trainer) && !d.published && !isPastDraft(d);
    if (filter === 'published') return !d.canceled && d.published;
    return true;
  });

  // Determine current active workflow stage (1..4)
  const currentStage: 1 | 2 | 3 | 4 = !scheduleReady
    ? 1
    : needsCoachCount > 0
      ? 2
      : readyDraftCount > 0
        ? 3
        : 4;

  const openAssignFor = (fromDate?: string, toDate?: string) => {
    const targetFrom = fromDate || planFrom || record?.definition?.from || '';
    if (fromDate) setPlanFrom(fromDate);
    if (toDate) setPlanTo(toDate);
    setBulkTrainerLoaded(false);
    setDrawer('assign');
    if (targetFrom) {
      void Promise.all([
        postJson<{ items?: Candidate[] }>('/api/program-planning', {
          action: 'candidates',
          academy,
          program: programId,
          day: targetFrom,
          kind: 'trainer',
          query: '',
        }).then(r => { setTrainerChoices(r.items ?? []); setBulkTrainerLoaded(true); }).catch(() => { setBulkTrainerLoaded(true); }),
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

  const sessionDirty = Boolean(sessionPlan && (
    sCap !== String(sessionPlan.capacity ?? 18) ||
    (sTrainer?.id ?? null) !== (sessionPlan.trainer?.id ?? null) ||
    sAdd.length > 0 || sRemove.length > 0
  ));
  const assignDirty = Boolean(selectedTrainer || selectedPlayers.length ||
    planFrom !== (record?.definition?.from ?? '') || planTo !== (record?.definition?.to ?? '') || planCap !== '18');
  const rangeDirty = pubFrom !== (record?.definition?.from ?? '') || pubTo !== (record?.definition?.to ?? '');
  const closeAssign = () => {
    setSelectedTrainer(null);
    setSelectedPlayers([]);
    setTrainerQuery('');
    setPlayerQuery('');
    setPlanFrom(record?.definition?.from ?? '');
    setPlanTo(record?.definition?.to ?? '');
    setPlanCap('18');
    setDrawer('none');
  };
  const closeRange = () => {
    setPubFrom(record?.definition?.from ?? '');
    setPubTo(record?.definition?.to ?? '');
    setDrawer('none');
  };
  const guardSessionLink = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (sessionDirty && !window.confirm(t('Discard unsaved session changes?', 'تجاهل تعديلات الحصة غير المحفوظة؟'))) event.preventDefault();
  };

  const sessionLocked = Boolean(sessionPlan?.attendance_locked || sessionPlan?.published || sessionPlan?.canceled);

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">
            {ctx ? `${ctx.branch_name} · ${ar ? (record?.sport_name_ar ?? ctx.sport_name_ar) : (record?.sport_name ?? ctx.sport_name)}` : t('Training program workflow', 'مسار برنامج التدريب')}
          </span>
          <h1 className="ao-title"><bdi>{record?.definition?.name ?? t('Program', 'البرنامج')}</bdi></h1>
          <p className="ao-subtitle">
            {record?.definition ? (
              <>
                <bdi>{record.definition.from} → {record.definition.to}</bdi>
                {defRules.length > 0 && <> · {defRules.map(r => `${dayNames[r.day] ?? ''} ${r.start}–${r.end}`).join(' · ')}</>}
              </>
            ) : (
              t('Follow the 4-stage workflow: Schedule → Coach & Roster → Publish → Live.', 'اتبع مسار المراحل الأربع: الجدول ← المدرب والقائمة ← النشر ← مباشر.')
            )}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/programs`} className="ao-btn ao-btn--sm">
            {ar ? '→ كل البرامج' : '← All programs'}
          </Link>
          {scheduleReady && currentStage !== 2 && (
            <button type="button" className="ao-btn ao-btn--sm" onClick={() => openAssignFor(record?.definition?.from, record?.definition?.to)}>
              {t('Bulk assign', 'تعيين جماعي')}
            </button>
          )}
          {publishedCount > 0 && (
            <button type="button" className="ao-btn ao-btn--sm" disabled={busy || !record} onClick={() => { setPubKind('withdraw'); setDrawer('pub-range'); }}>
              {t('Withdraw', 'سحب النشر')}
            </button>
          )}
        </div>
      </header>

      {/* INTERACTIVE 4-STAGE WORKFLOW RAIL */}
      <div className="ao-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))' }}>
        <button
          type="button"
          className="ao-kpi ao-kpi--lilac"
          style={{
            textAlign: 'start',
            cursor: 'pointer',
            outline: currentStage === 1 ? '2px solid var(--ao-accent)' : undefined,
          }}
          onClick={() => setFilter('all')}
        >
          <span className="ao-kpi-lbl">{t('1 · SCHEDULE', '١ · الجدول')}</span>
          <div className="ao-kpi-val">
            <bdi>{scheduleReady ? activeSessions.length : `${record?.prepared ?? 0}/${record?.total ?? 0}`}</bdi>{' '}
            {scheduleReady && activeSessions.length === 1 ? t('session', 'حصة') : t('sessions', 'حصص')}
          </div>
          <span className="ao-kpi-sub">
            {scheduleReady ? t('✓ Schedule generated', '✓ تم إنشاء الجدول') : t('● Needs generation', '● بانتظار التوليد')}
          </span>
        </button>

        <button
          type="button"
          className="ao-kpi ao-kpi--champagne"
          style={{
            textAlign: 'start',
            cursor: scheduleReady ? 'pointer' : 'default',
            outline: currentStage === 2 ? '2px solid var(--ao-accent)' : undefined,
          }}
          onClick={() => { if (scheduleReady) setFilter(needsCoachCount > 0 ? 'needs_coach' : 'all'); }}
        >
          <span className="ao-kpi-lbl">{t('2 · COACH & ROSTER', '٢ · المدرب والقائمة')}</span>
          <div className="ao-kpi-val"><bdi>{assignedCount} / {activeSessions.length}</bdi></div>
          <span className="ao-kpi-sub">
            {!scheduleReady
              ? t('○ Waiting for schedule', '○ بانتظار الجدول')
              : assignedCount < activeSessions.length
                ? t(`● ${activeSessions.length - assignedCount} without coach`, `● ${activeSessions.length - assignedCount} بدون مدرب`)
                : t('✓ All sessions staffed', '✓ كل الحصص لها مدرب')}
          </span>
        </button>

        <button
          type="button"
          className="ao-kpi ao-kpi--glacier"
          style={{
            textAlign: 'start',
            cursor: scheduleReady ? 'pointer' : 'default',
            outline: currentStage === 3 ? '2px solid var(--ao-accent)' : undefined,
          }}
          onClick={() => { if (scheduleReady) setFilter(readyDraftCount > 0 ? 'ready_draft' : 'all'); }}
        >
          <span className="ao-kpi-lbl">{t('3 · PUBLISH', '٣ · النشر')}</span>
          <div className="ao-kpi-val"><bdi>{readyDraftCount}</bdi> {t('ready', 'جاهز')}</div>
          <span className="ao-kpi-sub">
            {readyDraftCount > 0
              ? t('● Ready to publish', '● جاهزة للنشر')
              : publishedCount > 0 && needsCoachCount === 0
                ? t('✓ All published', '✓ تم النشر بالكامل')
                : t('○ Assign coach first', '○ عيّن مدرباً أولاً')}
          </span>
        </button>

        <button
          type="button"
          className="ao-kpi ao-kpi--mint"
          style={{
            textAlign: 'start',
            cursor: scheduleReady ? 'pointer' : 'default',
            outline: currentStage === 4 ? '2px solid var(--ao-accent)' : undefined,
          }}
          onClick={() => { if (scheduleReady) setFilter(publishedCount > 0 ? 'published' : 'all'); }}
        >
          <span className="ao-kpi-lbl">{t('4 · LIVE & ATTENDANCE', '٤ · مباشر والحضور')}</span>
          <div className="ao-kpi-val"><bdi>{publishedCount} / {activeSessions.length}</bdi></div>
          <span className="ao-kpi-sub">
            {publishedCount > 0
              ? t('✓ Visible to coaches & families', '✓ ظاهر للمدربين والأسر')
              : t('○ None published yet', '○ لا توجد حصص منشورة بعد')}
          </span>
        </button>
      </div>

      {/* SMART "NEXT STEP" WORKFLOW ACTION BANNER */}
      {!loading && record && (
        <section
          className="ao-panel"
          style={{
            padding: '14px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            borderInlineStart: '4px solid var(--ao-accent)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ao-muted)' }}>
              {t(`Next step · Stage ${currentStage} of 4`, `الخطوة التالية · المرحلة ${currentStage} من ٤`)}
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
              {currentStage === 1
                ? t('Finish generating this program’s session dates before assigning coaches.', 'أكمل توليد تواريخ الحصص لهذا البرنامج قبل تعيين المدربين.')
                : currentStage === 2
                  ? t(`${needsCoachCount} session(s) need a coach & player roster before they can be published.`, `${needsCoachCount} حصة تحتاج لمدرب وقائمة لاعبين قبل النشر.`)
                  : currentStage === 3
                    ? t(`${readyDraftCount} session(s) have a coach assigned and are ready to publish to coaches & families.`, `${readyDraftCount} حصة جاهزة ولها مدرب معيّن ويمكن نشرها الآن.`)
                    : t('All active sessions are live. Click any session below to inspect its roster or open Attendance.', 'كل الحصص النشطة منشورة الآن. اضغط على أي حصة أدناه لمعاينة القائمة أو فتح الحضور.')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {currentStage === 1 && (
              <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void finishSchedule()}>
                {busy ? <><span className="ao-spin" /> {t('Generating…', 'جارٍ التوليد…')}</> : t('Finish generating schedule →', 'إكمال توليد الجدول ←')}
              </button>
            )}
            {currentStage === 2 && (
              <button type="button" className="ao-btn ao-btn--primary" onClick={() => openAssignFor(record.definition?.from, record.definition?.to)}>
                {t('Assign coach & players →', 'تعيين المدرب واللاعبين ←')}
              </button>
            )}
            {currentStage !== 1 && readyDraftCount > 0 && (
              <button type="button" className="ao-btn ao-btn--lime" disabled={busy} onClick={() => { setPubKind('publish'); setDrawer('pub-range'); }}>
                {t(`Publish ready (${readyDraftCount}) →`, `نشر الجاهز (${readyDraftCount}) ←`)}
              </button>
            )}
            {currentStage === 4 && (
              <>
                <Link href={`${base}/calendar`} className="ao-btn ao-btn--sm">{t('View on Calendar', 'عرض في التقويم')}</Link>
                <Link href={`${base}/attendance/scan`} className="ao-btn ao-btn--primary ao-btn--sm">{t('Open Attendance & QR →', 'فتح الحضور وQR ←')}</Link>
              </>
            )}
          </div>
        </section>
      )}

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
                setLoading(true); await loadAll();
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
                setLoading(true); await loadAll();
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

      {/* UNIFIED SESSIONS TABLE — Click any row to inspect Coach & Enrolled Players inline */}
      {loading && !record ? (
        <SkeletonPage variant="table" delayMs={100} label={t('Loading program workflow…', 'جارٍ تحميل مسار البرنامج…')} />
      ) : !scheduleReady ? (
        <section className="ao-panel">
          <div className="ao-empty">
            {t('Generate the schedule dates above to view and manage individual sessions.', 'أكمل توليد التواريخ أعلاه لعرض وإدارة الحصص الفردية.')}
          </div>
        </section>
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
                {t('Live / Published', 'منشور')} ({publishedCount})
              </button>
            </div>
            <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => { setLoading(true); void loadAll(); }}>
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
                    <th>{t('Actions', 'الإجراءات')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSessions.map(d => {
                    const past = isPastDraft(d);
                    return (
                    <tr
                      key={d.day}
                      style={{ cursor: 'pointer' }}
                      onClick={() => void openSessionInspector(d.day)}
                    >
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
                        <span className={`ao-pill ${d.canceled ? 'ao-pill--bad' : d.published ? 'ao-pill--ok' : past ? 'ao-pill--neutral' : d.trainer ? 'ao-pill--info' : 'ao-pill--warn'}`}>
                          {d.canceled
                            ? t('Cancelled', 'ملغى')
                            : d.published
                              ? t('Live', 'منشور')
                              : past
                                ? t('Past draft', 'مسودة منتهية')
                                : d.trainer
                                  ? t('Ready draft', 'جاهز للنشر')
                                  : t('Needs coach', 'بحاجة لمدرب')}
                        </span>
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="ao-btn ao-btn--sm"
                            onClick={() => void openSessionInspector(d.day)}
                          >
                            {t('Roster & coach', 'القائمة والمدرب')}
                          </button>
                          {!d.canceled && !d.published && !past && d.trainer && (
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
                            <Link href={`${base}/calendar?view=day&date=${d.day}`} className="ao-btn ao-btn--sm">
                              {t('Attendance', 'الحضور')}
                            </Link>
                          )}
                          {!d.canceled && d.published && d.day >= todayIso && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--sm"
                              disabled={busy}
                              onClick={() => void createAndPreparePub('withdraw', d.day, d.day)}
                            >
                              {t('Withdraw', 'سحب')}
                            </button>
                          )}
                          {!d.canceled && !d.published && !past && (
                            <Link href={`${base}/programs/${programId}/${d.day}/change`} className="ao-btn ao-btn--sm">
                              {t('Move / Cancel', 'تعديل / إلغاء')}
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Collapsible Activity History */}
      {(planJobs.length > 0 || pubJobs.length > 0) && (
        <details style={{ border: '1px solid var(--ao-border)', borderRadius: 14, padding: '12px 16px', background: 'var(--ao-surface)' }}>
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--ao-muted)' }}>
            {t(`Activity history (${planJobs.length + pubJobs.length})`, `سجل التغييرات (${planJobs.length + pubJobs.length})`)}
          </summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {planJobs.map(j => (
              <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>{t('Coach & roster update', 'تحديث المدرب والقائمة')} · <bdi>{(j.id ?? '').slice(0, 8)}</bdi></span>
                <span className="ao-pill ao-pill--neutral">{j.state}</span>
              </div>
            ))}
            {pubJobs.map(j => (
              <div key={j.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span>{j.kind === 'publish' ? t('Publish batch', 'نشر') : t('Withdraw batch', 'سحب')} · <bdi>{(j.id ?? '').slice(0, 8)}</bdi></span>
                <span className="ao-pill ao-pill--neutral">{j.state}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* DRAWER 1: INLINE SINGLE-SESSION ROSTER & COACH INSPECTOR */}
      <OwnerDrawer
        open={drawer === 'session'}
        dirty={sessionDirty}
        onClose={() => setDrawer('none')}
        locale={locale}
        eyebrow={t('Session roster & coach', 'قائمة ومدرب الحصة')}
        title={sessionPlan?.name ?? record?.definition?.name ?? t('Session', 'الحصة')}
        subtitle={sessionPlan ? `${sessionPlan.scheduled_day ?? sessionPlan.day} · ${sessionPlan.start}–${sessionPlan.end}` : sessionDay ?? undefined}
        footer={sessionPlan ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {!sessionLocked && (
              <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={busy} onClick={() => void saveSessionPlan()}>
                {busy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : t('Save coach & roster', 'حفظ المدرب والقائمة')}
              </button>
            )}
            {sessionPlan.attendance_event && (
              <Link onClick={guardSessionLink} href={`${base}/attendance/${sessionPlan.attendance_event}`} className="ao-btn ao-btn--lime" style={{ width: '100%' }}>
                {t('Open attendance register →', 'فتح سجل الحضور ←')}
              </Link>
            )}
            {sessionDay && !sessionPlan.attendance_locked && !sessionPlan.canceled && (
              <Link onClick={guardSessionLink} href={`${base}/programs/${programId}/${sessionDay}/change`} className="ao-btn" style={{ width: '100%' }}>
                {t('Move or cancel this session', 'تعديل أو إلغاء هذه الحصة')}
              </Link>
            )}
          </div>
        ) : undefined}
      >
        {sessionLoading && !sessionPlan ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <div className="ao-skel" style={{ height: 64 }} />
            <div className="ao-skel" style={{ height: 120 }} />
          </div>
        ) : sessionPlan && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv">
                <div className="ao-kv-k">{t('Status', 'الحالة')}</div>
                <div className="ao-kv-v">{sessionPlan.canceled ? t('Cancelled', 'ملغى') : sessionPlan.published ? t('Live / Published', 'منشور') : t('Draft', 'مسودة')}</div>
              </div>
              <div className="ao-kv">
                <div className="ao-kv-k">{t('Roster / capacity', 'القائمة / السعة')}</div>
                <div className="ao-kv-v"><bdi>{sessionPlan.count} / {sessionPlan.capacity ?? '—'}</bdi></div>
              </div>
            </div>

            {sessionLocked && (
              <div className="ao-kv" style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                {sessionPlan.attendance_locked
                  ? t('Attendance has been recorded for this session, so coach & roster are locked.', 'تم تسجيل حضور لهذه الحصة، لذا المدرب والقائمة مقفلان.')
                  : sessionPlan.published
                    ? t('This session is live. Withdraw it back to draft if you need to change its coach or roster.', 'هذه الحصة منشورة. اسحبها إلى مسودة إذا أردت تعديل المدرب أو القائمة.')
                    : t('This session is cancelled.', 'هذه الحصة ملغاة.')}
              </div>
            )}

            {/* Coach section */}
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div className="ao-kv-k">{t('Assigned coach', 'المدرب المعيّن')}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{sTrainer?.name ?? t('No coach assigned', 'لم يُعيّن مدرب')}</strong>
                {!sessionLocked && sTrainer && (
                  <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setSTrainer(null)}>×</button>
                )}
              </div>
              {!sessionLocked && (
                <>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="ao-input"
                      style={{ flex: 1 }}
                      placeholder={t('Search coach (2+ chars)…', 'ابحث عن مدرب (حرفان+)…')}
                      value={sTrainerQ}
                      onChange={e => setSTrainerQ(e.target.value)}
                    />
                    <button type="button" className="ao-btn ao-btn--sm" disabled={sTrainerQ.trim().length === 1} onClick={() => void searchSessionCandidates('trainer', sTrainerQ)}>{t('Find', 'بحث')}</button>
                  </div>
                  {sTrainerQ.trim().length === 1 && (
                    <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{t('Type at least 2 characters to search.', 'اكتب حرفين على الأقل للبحث.')}</div>
                  )}
                  {sTrainerLoaded && sTrainerChoices.length === 0 && (
                    <div style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--ao-muted)' }}>
                      <span>{t('No eligible active coach in this branch yet.', 'لا يوجد مدرب نشط مؤهل في هذا الفرع بعد.')}</span>
                      <Link href={`${base}/staff`} className="ao-btn ao-btn--sm" style={{ width: 'fit-content' }}>
                        {t('+ Appoint a coach in Staff & Trainers →', '+ تعيين مدرب في قسم المدربين ←')}
                      </Link>
                    </div>
                  )}
                  {sTrainerChoices.slice(0, 6).map(c => (
                    <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setSTrainer(c)}>
                      <span>{c.name}</span>
                      <span>{sTrainer?.id === c.id ? '✓' : t('Select', 'اختيار')}</span>
                    </button>
                  ))}
                </>
              )}
            </div>

            {!sessionLocked && (
              <label className="ao-field">
                <span>{t('Max players (capacity)', 'الحد الأقصى للاعبين')}</span>
                <input type="number" min={1} max={200} className="ao-input" value={sCap} onChange={e => setSCap(e.target.value)} />
              </label>
            )}

            {/* Enrolled players section */}
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div className="ao-kv-k">{t('Enrolled players', 'اللاعبون المسجلون')} ({sessionPlan.players.length})</div>
              {sessionPlan.players.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{t('No players enrolled in this session yet.', 'لا يوجد لاعبون مسجلون في هذه الحصة بعد.')}</div>
              ) : (
                <div style={{ display: 'grid', gap: 6 }}>
                  {sessionPlan.players.map(pl => {
                    const markedForRemoval = sRemove.includes(pl.id);
                    const initials = pl.name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL';
                    return (
                      <div key={pl.id} className="ao-enrolled-row">
                        <div className="ao-enrolled-left">
                          <span className="ao-mini-avatar" aria-hidden="true">{initials}</span>
                          <span style={{ fontWeight: 600, textDecoration: markedForRemoval ? 'line-through' : undefined, opacity: markedForRemoval ? 0.55 : 1 }}>
                            <bdi>{pl.name}</bdi>
                          </span>
                        </div>
                        {!sessionLocked && (
                          <button
                            type="button"
                            className="ao-btn ao-btn--ghost ao-btn--sm"
                            onClick={() => setSRemove(prev => prev.includes(pl.id) ? prev.filter(x => x !== pl.id) : [...prev, pl.id])}
                          >
                            {markedForRemoval ? t('Undo', 'تراجع') : t('Remove', 'إزالة')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {sessionPlan.more && sessionDay && (
                    <button
                      type="button"
                      className="ao-btn ao-btn--sm"
                      disabled={sessionLoading}
                      onClick={async () => {
                        const lastId = sessionPlan.players.at(-1)?.id ?? null;
                        if (!lastId) return;
                        setSessionLoading(true);
                        try {
                          const next = await postJson<DatePlan>('/api/planning', {
                            action: 'read',
                            academy,
                            program: programId,
                            day: sessionDay,
                            after: lastId,
                          });
                          setSessionPlan(prev => prev ? { ...next, players: [...prev.players, ...next.players] } : next);
                        } finally {
                          setSessionLoading(false);
                        }
                      }}
                    >
                      {t('Load more enrolled players', 'تحميل المزيد من اللاعبين')}
                    </button>
                  )}
                </div>
              )}

              {!sessionLocked && (
                <div style={{ display: 'grid', gap: 8, paddingTop: 8, borderTop: '1px solid var(--ao-border)' }}>
                  <div className="ao-kv-k">{t('Add players to this session', 'إضافة لاعبين لهذه الحصة')}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="ao-input"
                      style={{ flex: 1 }}
                      placeholder={t('Search player…', 'ابحث عن لاعب…')}
                      value={sPlayerQ}
                      onChange={e => setSPlayerQ(e.target.value)}
                    />
                    <button type="button" className="ao-btn ao-btn--sm" onClick={() => void searchSessionCandidates('player', sPlayerQ)}>{t('Find', 'بحث')}</button>
                  </div>
                  {sAdd.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {sAdd.map(pl => (
                        <button key={pl.id} type="button" className="ao-fpill" onClick={() => setSAdd(prev => prev.filter(x => x.id !== pl.id))}>
                          + {pl.name} ×
                        </button>
                      ))}
                    </div>
                  )}
                  {sPlayerChoices
                    .filter(c => !sessionPlan.players.some(p => p.id === c.id) && !sAdd.some(a => a.id === c.id))
                    .slice(0, 8)
                    .map(c => (
                      <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setSAdd(prev => [...prev, c])}>
                        <span>{c.name}</span>
                        <span>+ {t('Add', 'إضافة')}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </OwnerDrawer>

      {/* DRAWER 2: BULK ASSIGN COACH & ROSTER */}
      <OwnerDrawer
        open={drawer === 'assign'}
        onClose={closeAssign}
        locale={locale}
        dirty={assignDirty}
        eyebrow={t('Stage 2 · Bulk Coach & Roster', 'المرحلة ٢ · تعيين جماعي')}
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
              <input className="ao-input" style={{ flex: 1 }} placeholder={t('Type coach name (2+ chars)…', 'اكتب اسم المدرب (حرفان+)…')} value={trainerQuery} onChange={e => setTrainerQuery(e.target.value)} />
              <button type="button" className="ao-btn ao-btn--sm" disabled={trainerQuery.trim().length === 1} onClick={() => void searchCandidates('trainer', trainerQuery)}>{t('Find', 'بحث')}</button>
            </div>
            {trainerQuery.trim().length === 1 && (
              <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{t('Type at least 2 characters to search.', 'اكتب حرفين على الأقل للبحث.')}</div>
            )}
            {selectedTrainer && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <strong>✓ {selectedTrainer.name}</strong>
                <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setSelectedTrainer(null)}>×</button>
              </div>
            )}
            {bulkTrainerLoaded && trainerChoices.length === 0 && !selectedTrainer && (
              <div style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--ao-muted)' }}>
                <span>{t('No eligible active coach in this branch yet.', 'لا يوجد مدرب نشط مؤهل في هذا الفرع بعد.')}</span>
                <Link href={`${base}/staff`} className="ao-btn ao-btn--sm" style={{ width: 'fit-content' }}>
                  {t('+ Appoint a coach in Staff & Trainers →', '+ تعيين مدرب في قسم المدربين ←')}
                </Link>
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

      {/* DRAWER 3: CONFIRM BULK ASSIGNMENT */}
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
            {(activePlanJob.items ?? []).map(it => (
              <div key={it.day} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong><bdi>{it.day}</bdi></strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{it.trainer_name ?? t('Unassigned', 'غير معين')} · {t('Cap', 'السعة')} {it.rule?.capacity ?? '—'}</div>
                </div>
                <span className={`ao-pill ${it.problem ? 'ao-pill--bad' : 'ao-pill--ok'}`}>
                  {it.problem ? problemLabel(it.problem) : t('Ready', 'جاهز')}
                </span>
              </div>
            ))}
          </div>
        )}
      </OwnerDrawer>

      {/* DRAWER 4: PUBLISH / WITHDRAW RANGE */}
      <OwnerDrawer
        open={drawer === 'pub-range'}
        dirty={rangeDirty}
        onClose={closeRange}
        locale={locale}
        eyebrow={t('Stage 3 · Publish', 'المرحلة ٣ · النشر')}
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

      {/* DRAWER 5: CONFIRM PUBLISH / WITHDRAW */}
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
            {(activePubJob.items ?? []).map(it => (
              <div key={it.day} className="ao-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong><bdi>{it.day}</bdi></strong>
                  <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{it.trainer ?? t('No coach', 'بدون مدرب')} · <bdi>{it.roster_count ?? 0}/{it.capacity ?? '—'}</bdi></div>
                </div>
                <span className={`ao-pill ${it.problem ? 'ao-pill--bad' : 'ao-pill--ok'}`}>
                  {it.problem ? problemLabel(it.problem) : t('Ready', 'جاهز')}
                </span>
              </div>
            ))}
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
