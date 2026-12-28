'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../ui/toast';
import type { ProgramRecord } from '@/lib/programs';
import type { PublicationDate, PublicationJob } from '@/lib/publication';
import type { DatePlan, PersonChoice } from '@/lib/planning';
import { postJson, squadMutation, UnknownSquadOutcome, type SquadOperation } from './squad-operations';

export type SquadProgram = ProgramRecord & {
  active?: boolean;
  archived_at?: string | null;
  branch_id?: string;
  branch_name?: string;
  age_min?: number | null;
  age_max?: number | null;
  gender_group?: 'mixed' | 'male' | 'female';
  skill_level?: 'all' | 'beginner' | 'intermediate' | 'advanced' | 'competitive';
  published_count?: number;
  upcoming_count?: number;
  next_session_day?: string | null;
  coach_name?: string | null;
  roster_count?: number;
  capacity?: number;
  waitlist_count?: number;
  can_delete?: boolean;
};

type WaitlistEntry = {
  id: string;
  player_id: string;
  player_name: string;
  status: string;
  note: string;
  created_at: string;
};

type WaitlistPayload = {
  program: {
    id: string;
    name: string;
    active: boolean;
    defaultCapacity: number | null;
    notes: string;
    ageMin?: number | null;
    ageMax?: number | null;
    genderGroup?: 'mixed' | 'male' | 'female';
    skillLevel?: 'all' | 'beginner' | 'intermediate' | 'advanced' | 'competitive';
    version: number;
  };
  entries: WaitlistEntry[];
  eligiblePlayers: Array<{ id: string; display_name: string }>;
};

type PublicationIntent = { kind: 'publish' | 'withdraw'; days: string[] };
type PendingGuardAction = { kind: 'close' } | { kind: 'switch-day'; day: string } |
  { kind: 'publication'; intent: PublicationIntent } | null;

type DayOutcome = { day: string; state: 'saved' | 'skipped' | 'failed' | 'unknown'; problem?: string };
type RosterBatch = {
  days: string[];
  selectedDay: string;
  capacity?: number;
  fallbackCapacity: number;
  trainer?: string | null;
  add: string[];
  remove: string[];
  outcomes: DayOutcome[];
  operations: Map<string, SquadOperation>;
};
type PublicationRun = {
  intent: PublicationIntent;
  job?: PublicationJob;
  operation: SquadOperation;
};

export default function OwnerProgramSquadModal({
  locale,
  academy,
  program,
  branchFallback,
  onClose,
  onChanged,
}: {
  locale: string;
  academy: string;
  program: SquadProgram;
  branchFallback?: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  const dayNames = ar
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const [sessions, setSessions] = useState<PublicationDate[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>(
    (program.upcoming_count ?? 0) > 0 ? 'upcoming' : 'past',
  );
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [plan, setPlan] = useState<DatePlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);

  // Squad editor state (left column)
  const [coachChoices, setCoachChoices] = useState<PersonChoice[]>([]);
  const [playerChoices, setPlayerChoices] = useState<PersonChoice[]>([]);
  const [editCoachId, setEditCoachId] = useState<string>('');
  const [coachGenderFilter, setCoachGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [editCap, setEditCap] = useState<string>(String(program.capacity ?? 18));
  const [applyAllUpcoming, setApplyAllUpcoming] = useState(false);
  const [addPlayers, setAddPlayers] = useState<PersonChoice[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);

  // Player picker filters
  const [playerSearch, setPlayerSearch] = useState('');
  const [matchSquadOnly, setMatchSquadOnly] = useState(false);
  const [ageFilter, setAgeFilter] = useState(''); // exact age e.g. "7" or bracket "u8"|"u10"|"u12"|"u14"|"15+"
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');

  // Waitlist & Settings
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [eligibleWaitlist, setEligibleWaitlist] = useState<Array<{ id: string; display_name: string }>>([]);
  const [waitlistPlayerId, setWaitlistPlayerId] = useState('');
  const [waitlistNote, setWaitlistNote] = useState('');

  // Program details editor + saved snapshot for dirty check
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [savedDetails, setSavedDetails] = useState({
    name: program.definition.name,
    cap: program.capacity ? String(program.capacity) : '18',
    notes: '',
    active: program.active !== false,
    ageMin: program.age_min != null ? String(program.age_min) : '',
    ageMax: program.age_max != null ? String(program.age_max) : '',
    genderGroup: (program.gender_group ?? 'mixed') as 'mixed' | 'male' | 'female',
    skillLevel: (program.skill_level ?? 'all') as 'all' | 'beginner' | 'intermediate' | 'advanced' | 'competitive',
  });
  const [editName, setEditName] = useState(savedDetails.name);
  const [editDefaultCap, setEditDefaultCap] = useState(savedDetails.cap);
  const [editNotes, setEditNotes] = useState(savedDetails.notes);
  const [editActive, setEditActive] = useState(savedDetails.active);
  const [editAgeMin, setEditAgeMin] = useState(savedDetails.ageMin);
  const [editAgeMax, setEditAgeMax] = useState(savedDetails.ageMax);
  const [editGenderGroup, setEditGenderGroup] = useState<'mixed' | 'male' | 'female'>(savedDetails.genderGroup);
  const [editSkillLevel, setEditSkillLevel] = useState<'all' | 'beginner' | 'intermediate' | 'advanced' | 'competitive'>(savedDetails.skillLevel);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [busy, setBusy] = useState(false);
  const [conflictBanner, setConflictBanner] = useState<string>('');
  const [pendingGuard, setPendingGuard] = useState<PendingGuardAction>(null);
  const [rosterBatch, setRosterBatch] = useState<RosterBatch | null>(null);
  const [publicationRun, setPublicationRun] = useState<PublicationRun | null>(null);
  const planRead = useRef(0);
  const operationRunning = useRef(false);
  const hasUnknown = Boolean(publicationRun || rosterBatch?.outcomes.some(result => result.state === 'unknown'));
  const editorsLocked = busy || hasUnknown || Boolean(pendingGuard);

  const problemText = useCallback(
    (code: string) =>
      ({
        plan_restricted: t('Publishing is paused because this academy plan is currently restricted. Check Academy Plan to restore publishing.', 'النشر متوقف مؤقتاً لأن خطة الأكاديمية مقيّدة حالياً. راجع خطة الأكاديمية لاستعادة النشر.'),
        plan_limit: t('Your current academy plan limit has been reached. Upgrade or free up space in Academy Plan.', 'تم الوصول للحد الأقصى في خطة الأكاديمية الحالية. راجع خطة الأكاديمية.'),
        denied: t('You do not have permission to perform this action.', 'ليس لديك صلاحية لتنفيذ هذا الإجراء.'),
        conflict: t('This session or program changed elsewhere. Refresh and try again.', 'تغيرت هذه الحصة أو البرنامج في مكان آخر. أعد التحديث وحاول مجدداً.'),
        started: t('This session date has already passed and cannot be published.', 'تاريخ هذه الحصة قد مضى ولا يمكن نشرها.'),
        overlap: t('Time conflict: the selected coach or a player already has another session at this date & time.', 'تعارض وقت: المدرب أو أحد اللاعبين لديه حصة أخرى في نفس اليوم والوقت.'),
        trainer_unavailable: t('The assigned coach is inactive or not assigned to this branch.', 'المدرب المعيّن غير نشط أو غير مرتبط بهذا الفرع.'),
        not_ready: t('Assign a coach and seat capacity before publishing.', 'عيّن مدرباً وسعة مقاعد قبل النشر.'),
        full: t('Enrolled players exceed the seat capacity.', 'عدد اللاعبين المسجلين يتجاوز السعة.'),
        published_locked: t('This session is already Live. Withdraw it to draft first to edit its coach or roster.', 'هذه الحصة منشورة بالفعل. اسحبها إلى مسودة أولاً لتعديل المدرب أو القائمة.'),
        stale: t('This session changed elsewhere. Refresh and retry.', 'تغيرت هذه الحصة في مكان آخر. أعد المحاولة.'),
        empty: t('No sessions needed changes.', 'لا توجد حصص تحتاج لتغيير.'),
      })[code] ?? t(`Could not complete action (${code}). Check the details and try again.`, `تعذر إتمام الإجراء (${code}). تحقق من البيانات وحاول مجدداً.`),
    [t],
  );

  const loadPlanForDay = useCallback(
    async (day: string) => {
      const read = ++planRead.current;
      setSelectedDay(day);
      setPlanLoading(true);
      setAddPlayers([]);
      setRemoveIds([]);
      setPlayerSearch('');
      setConflictBanner('');
      try {
        const res = await postJson<DatePlan>('/api/planning', {
          action: 'read',
          academy,
          program: program.id,
          day,
          after: null,
        });
        if (read !== planRead.current) return;
        setPlan(res);
        setEditCoachId(res.trainer?.id ?? '');
        setEditCap(String(res.capacity ?? program.capacity ?? 18));
        if (!res.published && !res.canceled && !res.attendance_locked) {
          const [tr, pl] = await Promise.all([
            postJson<{ items?: PersonChoice[] }>('/api/planning', {
              action: 'candidates',
              academy,
              program: program.id,
              day,
              kind: 'trainer',
              query: '',
              after: null,
            }).catch(() => ({ items: [] })),
            postJson<{ items?: PersonChoice[] }>('/api/planning', {
              action: 'candidates',
              academy,
              program: program.id,
              day,
              kind: 'player',
              query: '',
              after: null,
            }).catch(() => ({ items: [] })),
          ]);
          if (read !== planRead.current) return;
          setCoachChoices(tr.items ?? []);
          setPlayerChoices(pl.items ?? []);
        }
      } catch {
        if (read === planRead.current) setPlan(null);
      } finally {
        if (read === planRead.current) setPlanLoading(false);
      }
    },
    [academy, program.capacity, program.id],
  );

  const readSessions = useCallback(async () => {
    const list: PublicationDate[] = [];
    let after: string | null = null;
    for (;;) {
      const page: { items: PublicationDate[]; more?: boolean } = await postJson('/api/publication', {
        action: 'dates', academy, program: program.id, after_day: after,
      });
      list.push(...page.items);
      if (!page.more) return list;
      const next = page.items.at(-1)?.day;
      if (!next || (after !== null && next <= after)) throw new Error('unavailable');
      after = next;
    }
  }, [academy, program.id]);

  const loadAll = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const [list, wlRes] = await Promise.all([
        readSessions().catch(() => []),
        postJson<WaitlistPayload>('/api/programs', {
          action: 'waitlist-list', academy, program: program.id,
        }).catch(() => null),
      ]);
      setSessions(list);

      const upcoming = list.filter(d => !d.canceled && d.day >= todayIso);
      setScope(upcoming.length > 0 ? 'upcoming' : 'past');

      const preferred = upcoming[0]?.day ?? list[list.length - 1]?.day ?? null;
      if (preferred) {
        void loadPlanForDay(preferred);
      }

      if (wlRes) {
        const snap = {
          name: wlRes.program.name ?? program.definition.name,
          cap: wlRes.program.defaultCapacity == null ? '18' : String(wlRes.program.defaultCapacity),
          notes: wlRes.program.notes ?? '',
          active: Boolean(wlRes.program.active),
          ageMin: wlRes.program.ageMin != null ? String(wlRes.program.ageMin) : '',
          ageMax: wlRes.program.ageMax != null ? String(wlRes.program.ageMax) : '',
          genderGroup: (wlRes.program.genderGroup ?? 'mixed') as 'mixed' | 'male' | 'female',
          skillLevel: (wlRes.program.skillLevel ?? 'all') as 'all' | 'beginner' | 'intermediate' | 'advanced' | 'competitive',
        };
        setSavedDetails(snap);
        setEditName(snap.name);
        setEditDefaultCap(snap.cap);
        setEditNotes(snap.notes);
        setEditActive(snap.active);
        setEditAgeMin(snap.ageMin);
        setEditAgeMax(snap.ageMax);
        setEditGenderGroup(snap.genderGroup);
        setEditSkillLevel(snap.skillLevel);
        setWaitlist(Array.isArray(wlRes.entries) ? wlRes.entries : []);
        const elig = Array.isArray(wlRes.eligiblePlayers) ? wlRes.eligiblePlayers : [];
        setEligibleWaitlist(elig);
      }
    } finally {
      setSessionsLoading(false);
    }
  }, [academy, loadPlanForDay, program.definition.name, program.id, readSessions, todayIso]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program.id]);

  // Derived dirty state (real unsaved changes tracking!)
  const sessionLocked = Boolean(plan?.published || plan?.canceled || plan?.attendance_locked);
  const initialCoachId = plan?.trainer?.id ?? '';
  const initialCap = String(plan?.capacity ?? program.capacity ?? 18);
  const rosterDirty =
    !sessionLocked &&
    Boolean(plan) &&
    (editCoachId !== initialCoachId ||
      editCap !== initialCap ||
      addPlayers.length > 0 ||
      removeIds.length > 0);

  const detailsDirty =
    (editName.trim() !== savedDetails.name.trim() ||
      editDefaultCap !== savedDetails.cap ||
      editNotes.trim() !== savedDetails.notes.trim() ||
      editActive !== savedDetails.active ||
      editAgeMin !== savedDetails.ageMin ||
      editAgeMax !== savedDetails.ageMax ||
      editGenderGroup !== savedDetails.genderGroup ||
      editSkillLevel !== savedDetails.skillLevel);

  const isDirty = rosterDirty || detailsDirty;

  // Guard every exit path (backdrop, Escape, X, Done, session switch, browser refresh)
  const requestClose = useCallback(() => {
    if (busy || hasUnknown || operationRunning.current) return;
    if (pendingGuard) {
      setPendingGuard(null);
      return;
    }
    if (isDirty) {
      setPendingGuard({ kind: 'close' });
      return;
    }
    onClose();
  }, [busy, hasUnknown, isDirty, onClose, pendingGuard]);

  const requestSwitchDay = useCallback(
    (day: string) => {
      if (day === selectedDay || editorsLocked || operationRunning.current) return;
      if (rosterDirty) {
        setPendingGuard({ kind: 'switch-day', day });
        return;
      }
      void loadPlanForDay(day);
    },
    [editorsLocked, loadPlanForDay, rosterDirty, selectedDay],
  );

  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  }, [requestClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!isDirty && !hasUnknown && !busy) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [busy, hasUnknown, isDirty]);

  // Enrolled player IDs (to filter out of Waitlist & Add list)
  const currentEnrolledIds = useMemo(() => {
    const s = new Set<string>();
    for (const p of plan?.players ?? []) {
      if (!removeIds.includes(p.id)) s.add(p.id);
    }
    for (const p of addPlayers) s.add(p.id);
    return s;
  }, [addPlayers, plan?.players, removeIds]);

  const filteredWaitlistEligible = useMemo(
    () => eligibleWaitlist.filter(p => !currentEnrolledIds.has(p.id)),
    [currentEnrolledIds, eligibleWaitlist],
  );

  const effectiveWaitlistPlayerId = useMemo(
    () =>
      waitlistPlayerId && filteredWaitlistEligible.some(p => p.id === waitlistPlayerId)
        ? waitlistPlayerId
        : (filteredWaitlistEligible[0]?.id ?? ''),
    [filteredWaitlistEligible, waitlistPlayerId],
  );

  // Live roster count
  const liveEnrolledCount = currentEnrolledIds.size;
  const parsedCapDisplay = Math.max(Number(editCap) || 0, 1);

  // Save coach & roster (single session OR all upcoming draft sessions)
  const upcomingDraftSessions = useMemo(
    () => sessions.filter(d => !d.canceled && !d.published && d.day >= todayIso),
    [sessions, todayIso],
  );

  const refreshSessions = async () => {
    const results = await Promise.allSettled([readSessions(), onChanged()]);
    if (results[0].status === 'fulfilled') {
      setSessions(results[0].value);
    } else {
      setConflictBanner(t('Could not refresh sessions. Check the listed results before trying again.', 'تعذر تحديث الحصص. تحقق من النتائج المعروضة قبل المحاولة مجدداً.'));
    }
  };

  const runRosterBatch = async (batch: RosterBatch, retry = false) => {
    if (operationRunning.current) return;
    operationRunning.current = true;
    setBusy(true);
    setConflictBanner('');
    const outcomes = new Map(batch.outcomes.map(result => [result.day, result]));
    try {
      for (const day of batch.days) {
        const previous = outcomes.get(day);
        if (previous?.state === 'saved' || previous?.state === 'skipped') continue;
        const operation = batch.operations.get(day) ?? {};
        batch.operations.set(day, operation);
        try {
          // Reconcile a pending original write before reading a new version or attempting a retry.
          if (operation.id) {
            const receipt = await postJson<{ cancelled?: boolean; error?: string; day?: string; version?: number }>('/api/planning', {
              action: 'reconcile', academy, op: operation.id,
            }).catch(() => { throw new UnknownSquadOutcome(); });
            if (!receipt.cancelled && (receipt.day !== day || !Number.isSafeInteger(receipt.version))) {
              throw new UnknownSquadOutcome();
            }
            operation.id = undefined;
            if (!receipt.cancelled) {
              outcomes.set(day, { day, state: 'saved' });
              continue;
            }
          }
          let dayPlan = !retry && day === batch.selectedDay ? plan : null;
          if (!dayPlan) {
            dayPlan = await postJson<DatePlan>('/api/planning', {
              action: 'read', academy, program: program.id, day, after: null,
            });
          }
          if (dayPlan.published || dayPlan.canceled || dayPlan.attendance_locked) {
            outcomes.set(day, { day, state: 'skipped', problem: 'published_locked' });
            continue;
          }
          const existingIds = new Set(dayPlan.players.map(player => player.id));
          let page = dayPlan;
          while (page.more && (batch.add.length > 0 || batch.remove.length > 0)) {
            const after = page.players.at(-1)?.id;
            if (!after) throw new Error('unavailable');
            page = await postJson<DatePlan>('/api/planning', {
              action: 'read', academy, program: program.id, day, after,
            });
            if (page.version !== dayPlan.version || page.schedule_version !== dayPlan.schedule_version) throw new Error('stale');
            page.players.forEach(player => existingIds.add(player.id));
          }
          const add = batch.add.filter(id => !existingIds.has(id));
          const remove = batch.remove.filter(id => existingIds.has(id));
          const trainer = batch.trainer === undefined ? dayPlan.trainer?.id ?? null : batch.trainer;
          const capacity = batch.capacity ?? dayPlan.capacity ?? batch.fallbackCapacity;
          if (!add.length && !remove.length && trainer === (dayPlan.trainer?.id ?? null) && capacity === dayPlan.capacity) {
            outcomes.set(day, { day, state: 'skipped' });
            continue;
          }
          const result = await squadMutation<{ error?: string; cancelled?: boolean; day?: string; version?: number }>('/api/planning', {
            action: 'save', academy, program: program.id, day, schedule_version: dayPlan.schedule_version ?? 1,
            version: dayPlan.version, capacity, trainer, add, remove,
          }, operation);
          if (result.error || result.cancelled) throw new Error(result.error ?? 'cancelled');
          if (result.day !== day || !Number.isSafeInteger(result.version)) throw new Error('unavailable');
          outcomes.set(day, { day, state: 'saved' });
        } catch (error) {
          outcomes.set(day, {
            day, state: error instanceof UnknownSquadOutcome ? 'unknown' : 'failed',
            problem: error instanceof UnknownSquadOutcome ? undefined : error instanceof Error ? error.message : 'unavailable',
          });
        }
      }
      const results = Array.from(outcomes.values());
      setRosterBatch({ ...batch, outcomes: results });
      if (results.some(result => result.state === 'saved')) {
        const selected = outcomes.get(batch.selectedDay);
        if (selectedDay === batch.selectedDay && (selected?.state === 'saved' || selected?.state === 'skipped')) {
          // Clear the original editor after it is saved even if other dates still need recovery.
          const original = batch.outcomes.find(result => result.day === batch.selectedDay);
          const sameDraft =
            Number(editCap) === batch.fallbackCapacity &&
            (editCoachId === initialCoachId ? undefined : editCoachId || null) === batch.trainer &&
            addPlayers.length === batch.add.length && addPlayers.every(player => batch.add.includes(player.id)) &&
            removeIds.length === batch.remove.length && removeIds.every(id => batch.remove.includes(id));
          if (!retry || (original?.state !== 'saved' && original?.state !== 'skipped' && sameDraft)) {
            await loadPlanForDay(batch.selectedDay);
          }
        }
        await refreshSessions();
      }
    } finally {
      operationRunning.current = false;
      setBusy(false);
    }
  };

  const saveRosterAndCoach = async () => {
    if (!plan || !selectedDay || busy || hasUnknown || !rosterDirty) return;
    const capacity = Number(editCap);
    if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 500) {
      showToast(t('Capacity must be between 1 and 500.', 'السعة يجب أن تكون بين 1 و 500.'), 'error');
      return;
    }
    setPendingGuard(null);
    const days = applyAllUpcoming
      ? [...new Set([selectedDay, ...upcomingDraftSessions.map(session => session.day)])].sort()
      : [selectedDay];
    await runRosterBatch({
      days, selectedDay, fallbackCapacity: capacity, capacity: editCap === initialCap ? undefined : capacity,
      trainer: editCoachId === initialCoachId ? undefined : editCoachId || null,
      add: addPlayers.map(player => player.id), remove: removeIds, outcomes: [], operations: new Map(),
    });
  };

  const runPublication = async (run: PublicationRun) => {
    if (operationRunning.current) return;
    operationRunning.current = true;
    setBusy(true);
    setConflictBanner('');
    const { intent, operation } = run;
    const { kind, days } = intent;
    try {
      if (!run.job) {
        const weekdays = [...new Set(days.map(day => new Date(day + 'T00:00:00Z').getUTCDay()))];
        const created = await squadMutation<PublicationJob & { error?: string; cancelled?: boolean }>('/api/publication', {
          action: 'create', academy, program: program.id, kind, from: days[0], to: days.at(-1), weekdays,
        }, operation);
        if (created.error || created.cancelled) throw new Error(created.error ?? 'cancelled');
        run.job = created;
      }
      while (run.job.state === 'preparing') {
        const prepared: PublicationJob & { error?: string; cancelled?: boolean } = await squadMutation('/api/publication', {
          action: 'change', academy, job: run.job.job, version: run.job.version, act: 'prepare',
        }, operation);
        if (prepared.error || prepared.cancelled) throw new Error(prepared.error ?? 'cancelled');
        if (prepared.version <= run.job.version) throw new Error('stale');
        run.job = prepared;
      }
      const targets: PublicationJob['items'] = [];
      let after: string | null = null;
      let fullJob: PublicationJob;
      for (;;) {
        fullJob = await postJson<PublicationJob>('/api/publication', {
          action: 'read', academy, job: run.job.job, after_day: after,
        });
        if (fullJob.version !== run.job.version && !operation.id) throw new Error('stale');
        targets.push(...fullJob.items);
        if (!fullJob.more) break;
        const next = fullJob.items.at(-1)?.day;
        if (!next || (after !== null && next <= after)) throw new Error('unavailable');
        after = next;
      }
      const blocked = targets.filter(item => item.problem);
      if (blocked.length) {
        setConflictBanner(blocked.map(item => `${item.day}: ${problemText(item.problem ?? 'not_ready')}`).join('\n'));
        return;
      }
      const changing = targets.filter(item => item.changing).map(item => item.day);
      if (days.length !== changing.length || days.some(day => !changing.includes(day))) {
        setConflictBanner(t('These dates cannot be published together. Review the schedule and publish the ready dates individually.', 'لا يمكن نشر هذه التواريخ معاً. راجع الجدول وانشر التواريخ الجاهزة كلّاً على حدة.'));
        return;
      }
      const activated = await squadMutation<PublicationJob & { error?: string; cancelled?: boolean; day?: string }>('/api/publication', {
        action: 'change', academy, job: run.job.job, version: run.job.version, act: 'activate',
      }, operation);
      if (activated.error || activated.cancelled) {
        const message = problemText(activated.error ?? 'cancelled');
        setConflictBanner(activated.day ? `${activated.day}: ${message}` : message);
        return;
      }
      if (activated.state !== 'committed') throw new Error('unavailable');
      showToast(kind === 'publish'
        ? t('Published to coaches & families.', 'تم النشر للمدربين والأسر.')
        : t('Withdrawn to private draft.', 'تم السحب إلى مسودة خاصة.'), 'success');
      if (selectedDay && days.includes(selectedDay)) await loadPlanForDay(selectedDay);
      await refreshSessions();
    } catch (error) {
      const uncertain = error instanceof UnknownSquadOutcome || Boolean(operation.id);
      if (uncertain) {
        setPublicationRun({ ...run });
        setConflictBanner(t('A publication result is unknown. Check the original operation before retrying.', 'نتيجة عملية النشر غير معروفة. تحقق من العملية الأصلية قبل إعادة المحاولة.'));
        return;
      }
      setConflictBanner(problemText(error instanceof Error ? error.message : 'unavailable'));
    } finally {
      if (!operation.id) setPublicationRun(null);
      operationRunning.current = false;
      setBusy(false);
    }
  };

  const requestPublication = (intent: PublicationIntent) => {
    if (busy || hasUnknown || operationRunning.current || !intent.days.length) return;
    if (isDirty) {
      setPendingGuard({ kind: 'publication', intent });
    } else {
      void runPublication({ intent, operation: {} });
    }
  };

  const discardAndProceed = () => {
    const action = pendingGuard;
    setPendingGuard(null);
    if (action?.kind === 'close') {
      onClose();
    } else if (action?.kind === 'switch-day') {
      void loadPlanForDay(action.day);
    } else if (action?.kind === 'publication') {
      setEditCoachId(initialCoachId);
      setEditCap(initialCap);
      setAddPlayers([]);
      setRemoveIds([]);
      setApplyAllUpcoming(false);
      setEditName(savedDetails.name);
      setEditDefaultCap(savedDetails.cap);
      setEditNotes(savedDetails.notes);
      setEditActive(savedDetails.active);
      setEditAgeMin(savedDetails.ageMin);
      setEditAgeMax(savedDetails.ageMax);
      setEditGenderGroup(savedDetails.genderGroup);
      setEditSkillLevel(savedDetails.skillLevel);
      void runPublication({ intent: action.intent, operation: {} });
    }
  };

  // Waitlist actions
  const manageWaitlist = async (act: 'add' | 'promote' | 'remove', entryId?: string) => {
    if (act === 'add' && !effectiveWaitlistPlayerId) return;
    setBusy(true);
    try {
      const data = await postJson<WaitlistPayload>('/api/programs', {
        action: 'waitlist-manage',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
        act,
        player: act === 'add' ? effectiveWaitlistPlayerId : null,
        entry: act === 'add' ? null : (entryId ?? null),
        note: act === 'add' ? waitlistNote.trim() : '',
      });
      setWaitlist(Array.isArray(data.entries) ? data.entries : []);
      const elig = Array.isArray(data.eligiblePlayers) ? data.eligiblePlayers : [];
      setEligibleWaitlist(elig);
      if (act === 'add') setWaitlistNote('');
      showToast(
        act === 'add'
          ? t('Added to waiting list.', 'تمت الإضافة لقائمة الانتظار.')
          : act === 'promote'
            ? t('Promoted from waiting list.', 'تمت الترقية من قائمة الانتظار.')
            : t('Removed from waiting list.', 'تمت الإزالة من قائمة الانتظار.'),
        'success',
      );
      await onChanged();
    } catch {
      showToast(t('Could not update waiting list.', 'تعذر تحديث قائمة الانتظار.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // Save program details + target group
  const saveDetails = async () => {
    if (busy || hasUnknown || !editName.trim()) return;
    setPendingGuard(null);
    const cap = editDefaultCap.trim() === '' ? null : Number(editDefaultCap.trim());
    if (cap !== null && (!Number.isSafeInteger(cap) || cap < 1 || cap > 500)) {
      showToast(t('Capacity must be between 1 and 500.', 'السعة يجب أن تكون بين 1 و 500.'), 'error');
      return;
    }
    const ageMin = editAgeMin.trim() === '' ? null : Number(editAgeMin.trim());
    const ageMax = editAgeMax.trim() === '' ? null : Number(editAgeMax.trim());
    if (
      (ageMin !== null && (!Number.isSafeInteger(ageMin) || ageMin < 2 || ageMin > 99)) ||
      (ageMax !== null && (!Number.isSafeInteger(ageMax) || ageMax < 2 || ageMax > 99)) ||
      (ageMin !== null && ageMax !== null && ageMin > ageMax)
    ) {
      showToast(t('Check target age range (2–99, min ≤ max).', 'تحقق من نطاق العمر (2–99).'), 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await postJson<{ error?: string }>('/api/programs', {
        action: 'update',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
        name: editName.trim(),
        active: editActive,
        default_capacity: cap,
        notes: editNotes.trim(),
        age_min: ageMin,
        age_max: ageMax,
        gender_group: editGenderGroup,
        skill_level: editSkillLevel,
      });
      if (result.error) throw new Error(result.error);
      setSavedDetails({
        name: editName.trim(),
        cap: editDefaultCap,
        notes: editNotes.trim(),
        active: editActive,
        ageMin: editAgeMin,
        ageMax: editAgeMax,
        genderGroup: editGenderGroup,
        skillLevel: editSkillLevel,
      });
      setShowEditDetails(false);
      showToast(t('Program details saved.', 'تم حفظ بيانات البرنامج.'), 'success');
      await onChanged();
    } catch {
      showToast(t('Could not save program details.', 'تعذر حفظ بيانات البرنامج.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleArchive = async (archived: boolean) => {
    setBusy(true);
    try {
      await postJson('/api/programs', {
        action: 'archive',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
        archived,
      });
      await onChanged();
      showToast(archived ? t('Program archived.', 'تمت أرشفة البرنامج.') : t('Program restored.', 'تمت استعادة البرنامج.'), 'success');
      onClose();
    } catch {
      showToast(t('Could not update archive status.', 'تعذر تحديث حالة الأرشفة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const deleteUnused = async () => {
    setBusy(true);
    try {
      const res = await postJson<{ deleted?: boolean; error?: string }>('/api/programs', {
        action: 'delete',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
      });
      if (res?.error === 'has_history') {
        showToast(t('Has published/attendance/payroll history — archive instead.', 'يحتوي على سجل حضور أو رواتب — أرشفه بدلاً من الحذف.'), 'error');
        setConfirmDelete(false);
        return;
      }
      await onChanged();
      showToast(t('Unused draft program deleted.', 'تم حذف البرنامج المسودة.'), 'success');
      onClose();
    } catch {
      showToast(t('Could not delete program.', 'تعذر حذف البرنامج.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  // Helpers for labels
  const genderLabel = (g?: string | null) =>
    g === 'male' ? t('Boys', 'بنين') : g === 'female' ? t('Girls', 'بنات') : t('Mixed', 'مختلط');
  const levelLabel = (lv?: string | null) =>
    ({
      beginner: t('Beginner', 'مبتدئ'),
      intermediate: t('Intermediate', 'متوسط'),
      advanced: t('Advanced', 'متقدم'),
      competitive: t('Competitive', 'تنافسي'),
      all: t('All levels', 'كل المستويات'),
    })[lv ?? 'all'] ?? lv ?? '';

  // Filtered coaches & candidate players
  const filteredCoaches = useMemo(
    () =>
      coachChoices.filter(c => {
        if (coachGenderFilter !== 'all' && c.gender !== coachGenderFilter) return false;
        return true;
      }),
    [coachChoices, coachGenderFilter],
  );

  const sqAgeMin = savedDetails.ageMin ? Number(savedDetails.ageMin) : null;
  const sqAgeMax = savedDetails.ageMax ? Number(savedDetails.ageMax) : null;
  const hasSquadTargeting = Boolean(sqAgeMin || sqAgeMax || savedDetails.genderGroup !== 'mixed' || savedDetails.skillLevel !== 'all' || program.sport_id);

  const filteredCandidates = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    const exactAge = /^\d+$/.test(ageFilter.trim()) ? Number(ageFilter.trim()) : null;
    return playerChoices.filter(c => {
      if (currentEnrolledIds.has(c.id)) return false;
      if (q && !`${c.name} ${c.sport_name ?? ''} ${c.sport_name_ar ?? ''}`.toLowerCase().includes(q)) return false;
      if (matchSquadOnly) {
        if (savedDetails.genderGroup !== 'mixed' && c.gender && c.gender !== savedDetails.genderGroup) return false;
        if (sqAgeMin !== null && c.age != null && c.age < sqAgeMin) return false;
        if (sqAgeMax !== null && c.age != null && c.age > sqAgeMax) return false;
        if (program.sport_id && c.sport_id && c.sport_id !== program.sport_id) return false;
        if (savedDetails.skillLevel !== 'all' && c.skill_level && c.skill_level !== savedDetails.skillLevel) return false;
      }
      if (genderFilter !== 'all' && c.gender !== genderFilter) return false;
      if (levelFilter !== 'all' && c.skill_level !== levelFilter) return false;
      if (exactAge !== null) {
        if (c.age !== exactAge) return false;
      } else if (ageFilter === 'u8') {
        if (c.age == null || c.age > 8) return false;
      } else if (ageFilter === 'u10') {
        if (c.age == null || c.age < 9 || c.age > 10) return false;
      } else if (ageFilter === 'u12') {
        if (c.age == null || c.age < 11 || c.age > 12) return false;
      } else if (ageFilter === 'u14') {
        if (c.age == null || c.age < 13 || c.age > 14) return false;
      } else if (ageFilter === '15+') {
        if (c.age == null || c.age < 15) return false;
      }
      return true;
    });
  }, [
    ageFilter,
    currentEnrolledIds,
    genderFilter,
    levelFilter,
    matchSquadOnly,
    playerChoices,
    playerSearch,
    program.sport_id,
    savedDetails.genderGroup,
    savedDetails.skillLevel,
    sqAgeMax,
    sqAgeMin,
  ]);

  const upcomingSessions = sessions.filter(d => !d.canceled && d.day >= todayIso);
  const pastSessions = sessions.filter(d => d.day < todayIso);
  const readyToPublish = upcomingSessions.filter(d => !d.published && Boolean(d.trainer));
  const missingCoachUpcoming = upcomingSessions.filter(d => !d.published && !d.trainer);
  const visibleSessions =
    scope === 'upcoming' ? upcomingSessions : scope === 'past' ? pastSessions : sessions;

  const isArchived = Boolean(program.archived_at || program.active === false);
  const isCompleted = !isArchived && program.definition.to < todayIso;
  const isLive = !isArchived && !isCompleted && (program.published_count ?? 0) > 0;
  const statusBadge = isArchived
    ? { tone: 'neutral', label: t('Archived', 'مؤرشف') }
    : isCompleted
      ? { tone: 'neutral', label: t('Completed', 'مكتمل') }
      : isLive
        ? { tone: 'ok', label: t('Live', 'مباشر') }
        : { tone: 'warn', label: t('Draft', 'مسودة') };

  // Dynamic Save button text showing exact delta
  const saveDeltaSummary = useMemo(() => {
    const parts: string[] = [];
    if (editCoachId !== initialCoachId) parts.push(t('coach', 'المدرب'));
    if (editCap !== initialCap) parts.push(t('capacity', 'السعة'));
    if (addPlayers.length > 0) parts.push(`+${addPlayers.length}`);
    if (removeIds.length > 0) parts.push(`−${removeIds.length}`);
    return parts.join(', ');
  }, [addPlayers.length, editCap, editCoachId, initialCap, initialCoachId, removeIds.length, t]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={program.definition.name}
      dir={ar ? 'rtl' : 'ltr'}
      onClick={requestClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(3px)',
        display: 'grid',
        placeItems: 'center',
        padding: 14,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'min(1240px, 95vw)',
          height: 'min(88vh, 860px)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 18,
          border: '1px solid var(--ao-border)',
          background: 'var(--ao-surface)',
          color: 'var(--ao-ink)',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.32)',
          overflow: 'hidden',
        }}
      >
        {/* TOP HEADER (PINNED) */}
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--ao-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
                <bdi>{savedDetails.name}</bdi>
              </h2>
              <span className={`ao-pill ao-pill--${statusBadge.tone}`}>{statusBadge.label}</span>
              {program.sport_name && (
                <span className="ao-pill ao-pill--neutral">
                  {ar ? (program.sport_name_ar ?? program.sport_name) : program.sport_name}
                </span>
              )}
              {savedDetails.genderGroup !== 'mixed' && (
                <span className="ao-pill ao-pill--info">{genderLabel(savedDetails.genderGroup)}</span>
              )}
              {(sqAgeMin || sqAgeMax) && (
                <span className="ao-pill ao-pill--neutral">
                  {t('Age', 'العمر')} <bdi>{sqAgeMin ?? '?'}–{sqAgeMax ?? '+'}</bdi>
                </span>
              )}
              {savedDetails.skillLevel !== 'all' && (
                <span className="ao-pill ao-pill--neutral">{levelLabel(savedDetails.skillLevel)}</span>
              )}
              {isDirty && (
                <span className="ao-pill ao-pill--warn">{t('Unsaved changes', 'تعديلات غير محفوظة')}</span>
              )}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
              {program.branch_name || branchFallback || '—'}
              {' · '}
              <bdi>{program.definition.from} → {program.definition.to}</bdi>
              {program.definition.rules.length > 0 && (
                <> · {program.definition.rules.map(r => `${dayNames[r.day]} ${r.start}–${r.end}`).join(' · ')}</>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {readyToPublish.length > 0 && (
              <button
                type="button"
                className="ao-btn ao-btn--lime ao-btn--sm"
                disabled={editorsLocked}
                onClick={() => requestPublication({ kind: 'publish', days: readyToPublish.map(session => session.day) })}
              >
                {t(`Publish ready (${readyToPublish.length})`, `نشر الجاهز (${readyToPublish.length})`)}
              </button>
            )}
            <button type="button" className="ao-btn ao-btn--sm" onClick={requestClose} aria-label={t('Close', 'إغلاق')}>
              ✕
            </button>
          </div>
        </div>

        {/* UNSAVED CHANGES SAFEGUARD BAR */}
        {pendingGuard && (
          <div
            role="alert"
            style={{
              padding: '12px 22px',
              background: 'rgba(217, 119, 6, 0.16)',
              borderBottom: '1px solid rgba(217, 119, 6, 0.45)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <div style={{ fontSize: 13 }}>
              <strong>{t('You have unsaved changes.', 'لديك تعديلات غير محفوظة.')}</strong>{' '}
              <span style={{ color: 'var(--ao-muted)' }}>
                {pendingGuard.kind === 'switch-day'
                  ? t(`Discard edits before switching to ${pendingGuard.day}?`, `تجاهل التعديلات قبل الانتقال إلى ${pendingGuard.day}؟`)
                  : pendingGuard.kind === 'publication'
                    ? t('Keep editing to save your changes, or discard them and continue.', 'تابع التعديل لحفظ تغييراتك، أو تجاهلها للمتابعة.')
                    : t('Save your changes or discard them before closing.', 'احفظ تعديلاتك أو تجاهلها قبل الإغلاق.')}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={() => setPendingGuard(null)}>
                {t('Keep editing', 'متابعة التعديل')}
              </button>
              <button
                type="button"
                className="ao-btn ao-btn--sm"
                style={{ borderColor: '#dc2626', color: '#dc2626' }}
                onClick={discardAndProceed}
              >
                {t('Discard changes', 'تجاهل التعديلات')}
              </button>
            </div>
          </div>
        )}

        {rosterBatch && (
          <details className="ao-kv" open={rosterBatch.outcomes.some(result => result.state === 'failed' || result.state === 'unknown')}
            style={{ margin: '8px 22px', maxHeight: 155, overflowY: 'auto', flexShrink: 0 }}>
            <summary>{t('Roster save results', 'نتائج حفظ القائمة')}</summary>
            <ul>
              {rosterBatch.outcomes.map(({ day, state, problem }) => (
                <li key={day}><bdi>{day}</bdi> · {{
                  saved: t('Saved', 'تم الحفظ'), skipped: t('Skipped', 'تم التخطي'),
                  failed: t('Failed', 'فشل'), unknown: t('Unknown', 'غير معروف'),
                }[state]}{problem && <> · {problemText(problem)}</>}</li>
              ))}
            </ul>
            {rosterBatch.outcomes.some(result => result.state === 'failed' || result.state === 'unknown') && (
              <button type="button" className="ao-btn ao-btn--sm" disabled={busy || Boolean(publicationRun) || Boolean(pendingGuard)}
                onClick={() => void runRosterBatch(rosterBatch, true)}>
                {t('Check and retry unfinished roster saves', 'تحقق وأعد محاولة حفظ القوائم غير المكتملة')}
              </button>
            )}
          </details>
        )}

        {publicationRun && (
          <div style={{ margin: '8px 22px' }}>
            <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void runPublication(publicationRun)}>
              {t('Check publication result', 'تحقق من نتيجة النشر')}
            </button>
          </div>
        )}

        {/* HEALTH & CONFLICT STRIP */}
        {(conflictBanner || missingCoachUpcoming.length > 0) && (
          <div
            style={{
              padding: '10px 22px',
              background: conflictBanner ? 'rgba(220, 38, 38, 0.08)' : 'rgba(217, 119, 6, 0.1)',
              borderBottom: '1px solid var(--ao-border)',
              fontSize: 12.5,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              flexShrink: 0,
            }}
          >
            <div>
              {conflictBanner ? (
                <strong style={{ color: '#b91c1c', whiteSpace: 'pre-line' }}>{conflictBanner}</strong>
              ) : (
                <span>
                  <strong>{t('Action needed:', 'مطلوب إجراء:')}</strong>{' '}
                  {t(
                    `${missingCoachUpcoming.length} upcoming session(s) need a coach before publishing.`,
                    `${missingCoachUpcoming.length} حصة قادمة تحتاج لمدرب قبل النشر.`,
                  )}
                </span>
              )}
            </div>
            {conflictBanner && (
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => setConflictBanner('')}>
                {t('Dismiss', 'إغلاق')}
              </button>
            )}
          </div>
        )}

        {/* INLINE EDIT DETAILS & TARGET GROUP DRAWER */}
        {showEditDetails && (
          <div
            style={{
              padding: '14px 22px',
              background: 'var(--ao-surface-2)',
              borderBottom: '1px solid var(--ao-border)',
              display: 'grid',
              gap: 10,
              flexShrink: 0,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>{t('Program Details & Target Group', 'بيانات البرنامج والفئة المستهدفة')}</strong>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                <input disabled={editorsLocked} type="checkbox" checked={editActive} onChange={e => setEditActive(e.target.checked)} />
                <span>{editActive ? t('Active', 'نشط') : t('Paused', 'متوقف مؤقتاً')}</span>
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Program name', 'اسم البرنامج')}</span>
                <input disabled={editorsLocked} className="ao-input" maxLength={160} value={editName} onChange={e => setEditName(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Default seats', 'السعة الافتراضية')}</span>
                <input disabled={editorsLocked} className="ao-input" type="number" min={1} max={500} value={editDefaultCap} onChange={e => setEditDefaultCap(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Min age', 'الحد الأدنى للعمر')}</span>
                <input disabled={editorsLocked} className="ao-input" type="number" min={2} max={99} placeholder="7" value={editAgeMin} onChange={e => setEditAgeMin(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Max age', 'الحد الأقصى للعمر')}</span>
                <input disabled={editorsLocked} className="ao-input" type="number" min={2} max={99} placeholder="9" value={editAgeMax} onChange={e => setEditAgeMax(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Gender group', 'الفئة (النوع)')}</span>
                <select disabled={editorsLocked} className="ao-select" value={editGenderGroup} onChange={e => setEditGenderGroup(e.target.value as 'mixed' | 'male' | 'female')}>
                  <option value="mixed">{t('Mixed', 'مختلط')}</option>
                  <option value="male">{t('Boys', 'بنين')}</option>
                  <option value="female">{t('Girls', 'بنات')}</option>
                </select>
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Skill level', 'المستوى')}</span>
                <select disabled={editorsLocked} className="ao-select" value={editSkillLevel} onChange={e => setEditSkillLevel(e.target.value as typeof editSkillLevel)}>
                  <option value="all">{t('All levels', 'كل المستويات')}</option>
                  <option value="beginner">{t('Beginner', 'مبتدئ')}</option>
                  <option value="intermediate">{t('Intermediate', 'متوسط')}</option>
                  <option value="advanced">{t('Advanced', 'متقدم')}</option>
                  <option value="competitive">{t('Competitive', 'تنافسي')}</option>
                </select>
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <label style={{ display: 'grid', gap: 4, fontSize: 12, flex: 1, minInlineSize: 220 }}>
                <span>{t('Notes', 'ملاحظات')}</span>
                <input disabled={editorsLocked} className="ao-input" maxLength={500} value={editNotes} onChange={e => setEditNotes(e.target.value)} />
              </label>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={editorsLocked || !editName.trim()} onClick={() => void saveDetails()}>
                {t('Save details', 'حفظ البيانات')}
              </button>
              <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked} onClick={() => setShowEditDetails(false)}>
                {t('Close editor', 'إغلاق المحرر')}
              </button>
            </div>
          </div>
        )}

        {/* MAIN 2-COLUMN BODY (INDEPENDENT SCROLL PER COLUMN) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
            overflow: 'hidden',
          }}
        >
          {/* LEFT COLUMN: SQUAD (COACH, CAPACITY, ENROLLED PLAYERS, FILTERABLE PICKER, WAITLIST) */}
          <div
            style={{
              overflowY: 'auto',
              padding: '18px 22px',
              borderInlineEnd: '1px solid var(--ao-border)',
              display: 'grid',
              gap: 14,
              alignContent: 'start',
            }}
          >
            <div className="ao-kv" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14.5 }}>
                  {t('Squad — Coach & Roster', 'الفريق — المدرب والقائمة')}
                  {selectedDay && <span style={{ fontWeight: 500, color: 'var(--ao-muted)' }}> ({selectedDay})</span>}
                </strong>
                <span className={`ao-pill ao-pill--${liveEnrolledCount >= parsedCapDisplay ? 'warn' : 'ok'}`}>
                  <bdi>{liveEnrolledCount}/{editCap || '—'}</bdi> {t('players', 'لاعب')}
                </span>
              </div>

              {planLoading ? (
                <div className="ao-skel" style={{ height: 140 }} />
              ) : !plan ? (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                  {t('Select a session on the right to view or edit its coach and players.', 'اختر حصة من اليمين لعرض أو تعديل المدرب واللاعبين.')}
                </div>
              ) : (
                <>
                  {/* Coach + Capacity row */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 96px', gap: 8 }}>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                        <span>{t('Coach', 'المدرب')}</span>
                        {!sessionLocked && coachChoices.length > 1 && (
                          <div style={{ display: 'flex', gap: 4 }}>
                            {(['all', 'male', 'female'] as const).map(g => (
                              <button
                                key={g}
                                type="button"
                                className="ao-fpill"
                                style={{ padding: '1px 7px', fontSize: 10.5 }}
                                aria-pressed={coachGenderFilter === g}
                                onClick={() => setCoachGenderFilter(g)}
                              >
                                {g === 'all' ? t('All', 'الكل') : g === 'male' ? t('M', 'ذ') : t('F', 'أ')}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {sessionLocked ? (
                        <div className="ao-input" style={{ background: 'var(--ao-surface-2)' }}>
                          {plan.trainer?.name ?? t('No coach assigned', 'بدون مدرب')}
                        </div>
                      ) : (
                        <select disabled={editorsLocked} className="ao-select" value={editCoachId} onChange={e => setEditCoachId(e.target.value)}>
                          <option value="">{t('— Unassigned —', '— غير معيّن —')}</option>
                          {filteredCoaches.map(c => {
                            const meta = [
                              ar ? (c.sport_name_ar ?? c.sport_name) : c.sport_name,
                              c.specialty,
                              c.gender ? (c.gender === 'male' ? t('M', 'ذكر') : t('F', 'أنثى')) : null,
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <option key={c.id} value={c.id}>
                                {c.name}{meta ? ` (${meta})` : ''}
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                    <label style={{ display: 'grid', gap: 4, fontSize: 12, alignContent: 'start' }}>
                      <span>{t('Capacity', 'السعة')}</span>
                      <input
                        className="ao-input"
                        type="number"
                        min={1}
                        max={500}
                        disabled={sessionLocked || editorsLocked}
                        value={editCap}
                        onChange={e => setEditCap(e.target.value)}
                      />
                    </label>
                  </div>

                  {sessionLocked && (
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)', background: 'var(--ao-surface-2)', padding: '8px 10px', borderRadius: 8 }}>
                      {t('Published session is locked. Withdraw a future session to draft if you need to change its coach or roster.', 'الحصة المنشورة مقفلة. اسحب حصة قادمة إلى مسودة إذا أردت تعديل المدرب أو اللاعبين.')}
                    </div>
                  )}

                  {/* ENROLLED PLAYERS LIST — LIVE WITH GREEN "NEW" & RED "REMOVING" STATES */}
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ao-muted)', textTransform: 'uppercase' }}>
                        {t(`Enrolled players (${liveEnrolledCount})`, `اللاعبون المسجلون (${liveEnrolledCount})`)}
                      </div>
                      {(addPlayers.length > 0 || removeIds.length > 0) && (
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#15803d' }}>
                          {addPlayers.length > 0 ? `+${addPlayers.length} ${t('new', 'جديد')}` : ''}
                          {addPlayers.length > 0 && removeIds.length > 0 ? ' · ' : ''}
                          {removeIds.length > 0 ? `−${removeIds.length} ${t('removing', 'للحذف')}` : ''}
                        </span>
                      )}
                    </div>

                    {liveEnrolledCount === 0 && removeIds.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ao-muted)', padding: '6px 0' }}>
                        {t('No players enrolled yet. Pick players below.', 'لا يوجد لاعبون مسجلون بعد. اختر لاعبين من الأسفل.')}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 5, maxHeight: 210, overflowY: 'auto' }}>
                        {/* Newly selected (pending save) — unmistakable green row! */}
                        {addPlayers.map(p => (
                          <div
                            key={`add-${p.id}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '7px 10px',
                              borderRadius: 9,
                              background: 'rgba(22, 163, 74, 0.12)',
                              border: '1px solid rgba(22, 163, 74, 0.45)',
                              fontSize: 12.5,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                              <span className="ao-pill ao-pill--ok" style={{ fontSize: 10.5, padding: '1px 6px' }}>
                                {t('New', 'جديد')}
                              </span>
                              <strong><bdi>{p.name}</bdi></strong>
                              {(p.age != null || p.gender) && (
                                <span style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                                  {[p.age != null ? `${p.age}${ar ? 'س' : 'y'}` : null, p.gender ? genderLabel(p.gender) : null].filter(Boolean).join(' · ')}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="ao-btn ao-btn--sm"
                              style={{ padding: '2px 8px', fontSize: 11.5 }}
                              disabled={editorsLocked}
                              onClick={() => setAddPlayers(prev => prev.filter(x => x.id !== p.id))}
                            >
                              {t('Undo', 'تراجع')}
                            </button>
                          </div>
                        ))}

                        {/* Existing enrolled players */}
                        {(plan.players ?? []).map(p => {
                          const removing = removeIds.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '6px 10px',
                                borderRadius: 9,
                                background: removing ? 'rgba(220, 38, 38, 0.08)' : undefined,
                                border: removing ? '1px solid rgba(220, 38, 38, 0.35)' : '1px solid var(--ao-border)',
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                {removing && (
                                  <span className="ao-pill ao-pill--bad" style={{ fontSize: 10.5, padding: '1px 6px' }}>
                                    {t('Removing', 'سيُزال')}
                                  </span>
                                )}
                                <span style={{ textDecoration: removing ? 'line-through' : undefined }}>
                                  <bdi>{p.name}</bdi>
                                </span>
                              </div>
                              {!sessionLocked && (
                                <button
                                  type="button"
                                  className="ao-btn ao-btn--sm"
                                  style={{ padding: '2px 8px', fontSize: 11.5 }}
                                  disabled={editorsLocked}
                                  onClick={() =>
                                    setRemoveIds(prev => (removing ? prev.filter(id => id !== p.id) : [...prev, p.id]))
                                  }
                                >
                                  {removing ? t('Undo', 'تراجع') : '×'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* FILTERABLE ADD PLAYERS PICKER */}
                  {!sessionLocked && (
                    <div style={{ display: 'grid', gap: 8, paddingTop: 6, borderTop: '1px solid var(--ao-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ao-muted)', textTransform: 'uppercase' }}>
                          {t('Add players to squad', 'إضافة لاعبين للفريق')}
                        </span>
                        {hasSquadTargeting && (
                          <button
                            type="button"
                            className="ao-fpill"
                            style={{ fontSize: 11, padding: '2px 9px' }}
                            aria-pressed={matchSquadOnly}
                            onClick={() => setMatchSquadOnly(v => !v)}
                          >
                            {matchSquadOnly ? t('✓ Matching squad', '✓ مطابق للفريق') : t('Match squad', 'مطابقة الفئة')}
                          </button>
                        )}
                      </div>

                      <input
                        disabled={editorsLocked}
                        type="search"
                        className="ao-input"
                        placeholder={t('Instant search player by name or sport…', 'بحث فوري بالاسم أو الرياضة…')}
                        value={playerSearch}
                        onChange={e => setPlayerSearch(e.target.value)}
                      />

                      {/* Age / Gender / Level compact filter row */}
                      <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr 1fr', gap: 6 }}>
                        <input
                        disabled={editorsLocked}
                          type="text"
                          className="ao-input"
                          style={{ fontSize: 12, padding: '5px 8px' }}
                          placeholder={t('Age (e.g. 7)', 'العمر (مثلاً 7)')}
                          value={/^\d+$/.test(ageFilter) ? ageFilter : ''}
                          onChange={e => setAgeFilter(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                        />
                        <select
                        disabled={editorsLocked}
                          className="ao-select"
                          style={{ fontSize: 12, padding: '5px 8px' }}
                          value={genderFilter}
                          onChange={e => setGenderFilter(e.target.value as 'all' | 'male' | 'female')}
                        >
                          <option value="all">{t('All genders', 'الكل (بنين/بنات)')}</option>
                          <option value="male">{t('Boys', 'بنين')}</option>
                          <option value="female">{t('Girls', 'بنات')}</option>
                        </select>
                        <select
                        disabled={editorsLocked}
                          className="ao-select"
                          style={{ fontSize: 12, padding: '5px 8px' }}
                          value={levelFilter}
                          onChange={e => setLevelFilter(e.target.value)}
                        >
                          <option value="all">{t('All levels', 'كل المستويات')}</option>
                          <option value="beginner">{t('Beginner', 'مبتدئ')}</option>
                          <option value="intermediate">{t('Intermediate', 'متوسط')}</option>
                          <option value="advanced">{t('Advanced', 'متقدم')}</option>
                          <option value="competitive">{t('Competitive', 'تنافسي')}</option>
                        </select>
                      </div>

                      {/* Quick age bracket pills */}
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {([
                          ['', t('Any age', 'أي عمر')],
                          ['u8', 'U8'],
                          ['u10', 'U10'],
                          ['u12', 'U12'],
                          ['u14', 'U14'],
                          ['15+', '15+'],
                        ] as const).map(([val, lbl]) => (
                          <button
                            key={val || 'any'}
                            type="button"
                            className="ao-fpill"
                            style={{ fontSize: 11, padding: '2px 8px' }}
                            aria-pressed={ageFilter === val}
                            onClick={() => setAgeFilter(val)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>

                      {/* Matching player candidates */}
                      {filteredCandidates.length === 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--ao-muted)', padding: '6px 0' }}>
                          {t('No matching players to add.', 'لا يوجد لاعبون مطابقون للإضافة.')}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                          {filteredCandidates.slice(0, 24).map(c => {
                            const tags = [
                              c.age != null ? `${c.age}${ar ? 'س' : 'y'}` : null,
                              c.gender ? genderLabel(c.gender) : null,
                              ar ? (c.sport_name_ar ?? c.sport_name) : c.sport_name,
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            return (
                              <button
                                key={c.id}
                                type="button"
                                className="ao-btn ao-btn--sm"
                                style={{ fontSize: 12, padding: '5px 10px' }}
                                disabled={editorsLocked}
                                onClick={() => setAddPlayers(prev => [...prev, c])}
                              >
                                + <bdi>{c.name}</bdi>
                                {tags && <span style={{ opacity: 0.7, fontSize: 11 }}> ({tags})</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Apply to all upcoming checkbox + Smart Save button */}
                      {upcomingDraftSessions.length > 1 && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer', paddingTop: 4 }}>
                          <input
                        disabled={editorsLocked}
                            type="checkbox"
                            checked={applyAllUpcoming}
                            onChange={e => setApplyAllUpcoming(e.target.checked)}
                          />
                          <span>
                            {t(
                              `Apply changes to all upcoming draft sessions (${upcomingDraftSessions.length})`,
                              `تطبيق التعديلات على كل الحصص القادمة غير المنشورة (${upcomingDraftSessions.length})`,
                            )}
                          </span>
                        </label>
                      )}

                      <button
                        type="button"
                        className={`ao-btn ${rosterDirty ? 'ao-btn--primary' : ''}`}
                        disabled={editorsLocked || !rosterDirty}
                        onClick={() => void saveRosterAndCoach()}
                      >
                        {busy
                          ? t('Saving…', 'جارٍ الحفظ…')
                          : rosterDirty
                            ? t(
                                `Save changes (${saveDeltaSummary})`,
                                `حفظ التعديلات (${saveDeltaSummary})`,
                              )
                            : t('No unsaved roster changes', 'لا توجد تعديلات غير محفوظة')}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* WAITING LIST */}
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13.5 }}>{t('Waiting List', 'قائمة الانتظار')}</strong>
                <span className="ao-pill ao-pill--neutral">{waitlist.length}</span>
              </div>
              {filteredWaitlistEligible.length > 0 && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <select disabled={editorsLocked} className="ao-select" style={{ flex: 1 }} value={effectiveWaitlistPlayerId} onChange={e => setWaitlistPlayerId(e.target.value)}>
                    {filteredWaitlistEligible.map(pl => (
                      <option key={pl.id} value={pl.id}>{pl.display_name}</option>
                    ))}
                  </select>
                  <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked || !effectiveWaitlistPlayerId} onClick={() => void manageWaitlist('add')}>
                    {t('+ Add', '+ إضافة')}
                  </button>
                </div>
              )}
              {waitlist.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>{t('No players waiting.', 'لا يوجد لاعبون في قائمة الانتظار.')}</div>
              ) : (
                <div style={{ display: 'grid', gap: 6 }}>
                  {waitlist.map(w => (
                    <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                      <span><bdi>{w.player_name}</bdi></span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked} onClick={() => void manageWaitlist('promote', w.id)}>
                          {t('Promote', 'ترقية')}
                        </button>
                        <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked} onClick={() => void manageWaitlist('remove', w.id)}>
                          {t('Remove', 'إزالة')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: SESSIONS & SCHEDULE */}
          <div style={{ overflowY: 'auto', padding: '18px 22px', display: 'grid', gap: 12, alignContent: 'start' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 14.5 }}>{t('Sessions & Schedule', 'الحصص والجدول')}</strong>
              <div style={{ display: 'flex', gap: 5 }}>
                {([
                  ['upcoming', `${t('Upcoming', 'القادمة')} (${upcomingSessions.length})`],
                  ['past', `${t('Past', 'السابقة')} (${pastSessions.length})`],
                  ['all', `${t('All', 'الكل')} (${sessions.length})`],
                ] as const).map(([k, lbl]) => (
                  <button key={k} type="button" className="ao-fpill" aria-pressed={scope === k} onClick={() => setScope(k)}>
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {sessionsLoading ? (
              <div className="ao-skel" style={{ height: 140 }} />
            ) : visibleSessions.length === 0 ? (
              <div className="ao-empty" style={{ padding: 20 }}>
                {t('No sessions in this view.', 'لا توجد حصص في هذا العرض.')}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {visibleSessions.map(d => {
                  const isPast = d.day < todayIso;
                  const isSelected = d.day === selectedDay;
                  return (
                    <div
                      key={d.day}
                      role="button"
                      tabIndex={0}
                      onClick={() => requestSwitchDay(d.day)}
                      onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); requestSwitchDay(d.day); } }}
                      style={{
                        padding: '11px 13px',
                        borderRadius: 11,
                        border: isSelected ? '1.5px solid var(--ao-accent)' : '1px solid var(--ao-border)',
                        background: isSelected ? 'var(--ao-surface-2)' : undefined,
                        cursor: 'pointer',
                        display: 'grid',
                        gap: 6,
                        fontSize: 12.5,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div>
                          <strong style={{ textDecoration: d.canceled ? 'line-through' : undefined }}>
                            <bdi>{d.day}</bdi>
                          </strong>{' '}
                          <span style={{ color: 'var(--ao-muted)' }}><bdi>{d.start}–{d.finish}</bdi></span>
                        </div>
                        <span className={`ao-pill ao-pill--${d.canceled ? 'bad' : d.published ? 'ok' : isPast ? 'neutral' : d.trainer ? 'info' : 'warn'}`}>
                          {d.canceled
                            ? t('Cancelled', 'ملغى')
                            : d.published
                              ? t('Live', 'منشور')
                              : isPast
                                ? t('Past draft', 'مسودة منتهية')
                                : d.trainer
                                  ? t('Ready', 'جاهز')
                                  : t('Needs coach', 'بحاجة لمدرب')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                          {d.trainer ?? t('No coach', 'بدون مدرب')} · <bdi>{d.roster_count ?? 0}/{d.capacity ?? '—'}</bdi> {t('players', 'لاعب')}
                        </span>
                        <div style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
                          {!d.canceled && !d.published && !isPast && d.trainer && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--lime ao-btn--sm"
                              style={{ padding: '3px 9px', fontSize: 11.5 }}
                              disabled={editorsLocked}
                              onClick={() => requestPublication({ kind: 'publish', days: [d.day] })}
                            >
                              {t('Publish', 'نشر')}
                            </button>
                          )}
                          {!d.canceled && d.published && (
                            <Link href={`${base}/calendar?view=day&date=${d.day}`} className="ao-btn ao-btn--sm" style={{ padding: '3px 9px', fontSize: 11.5 }}>
                              {t('Attendance →', 'الحضور ←')}
                            </Link>
                          )}
                          {!d.canceled && d.published && !isPast && (
                            <button
                              type="button"
                              className="ao-btn ao-btn--sm"
                              style={{ padding: '3px 9px', fontSize: 11.5 }}
                              disabled={editorsLocked}
                              onClick={() => requestPublication({ kind: 'withdraw', days: [d.day] })}
                            >
                              {t('Withdraw', 'سحب')}
                            </button>
                          )}
                          {!d.canceled && !d.published && !isPast && (
                            <Link href={`${base}/programs/${program.id}/${d.day}/change`} className="ao-btn ao-btn--sm" style={{ padding: '3px 9px', fontSize: 11.5 }}>
                              {t('Move / Cancel', 'نقل / إلغاء')}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* PINNED FOOTER */}
        <div
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--ao-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked} onClick={() => setShowEditDetails(v => !v)}>
              {showEditDetails ? t('Hide details editor', 'إخفاء محرر البيانات') : t('Edit details & target group', 'تعديل البيانات والفئة')}
            </button>
            {isArchived ? (
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={editorsLocked} onClick={() => void toggleArchive(false)}>
                {t('Restore program', 'استعادة البرنامج')}
              </button>
            ) : (
              <button type="button" className="ao-btn ao-btn--sm" disabled={editorsLocked} onClick={() => void toggleArchive(true)}>
                {t('Archive', 'أرشفة')}
              </button>
            )}
            {program.can_delete ? (
              confirmDelete ? (
                <button type="button" className="ao-btn ao-btn--sm" style={{ borderColor: '#dc2626', color: '#dc2626' }} disabled={editorsLocked} onClick={() => void deleteUnused()}>
                  {t('Confirm delete', 'تأكيد الحذف')}
                </button>
              ) : (
                <button type="button" className="ao-btn ao-btn--sm" style={{ color: '#dc2626' }} disabled={editorsLocked} onClick={() => setConfirmDelete(true)}>
                  {t('Delete draft', 'حذف المسودة')}
                </button>
              )
            ) : (
              <span style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                {t('Has history — archive to hide', 'له سجل — أرشفه للإخفاء')}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || hasUnknown} onClick={requestClose}>
              {t('Done', 'تم')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
