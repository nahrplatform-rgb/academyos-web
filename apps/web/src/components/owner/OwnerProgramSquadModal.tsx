'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../ui/toast';
import type { ProgramRecord } from '@/lib/programs';
import type { PublicationDate, PublicationJob } from '@/lib/publication';
import type { DatePlan, PersonChoice } from '@/lib/planning';

export type SquadProgram = ProgramRecord & {
  active?: boolean;
  archived_at?: string | null;
  branch_name?: string;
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
    version: number;
  };
  entries: WaitlistEntry[];
  eligiblePlayers: Array<{ id: string; display_name: string }>;
};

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
    throw new Error(res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable');
  }
  return json.data as T;
}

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
  const [editCap, setEditCap] = useState<string>(String(program.capacity ?? 18));
  const [playerSearch, setPlayerSearch] = useState('');
  const [addPlayers, setAddPlayers] = useState<PersonChoice[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);

  // Waitlist & Settings
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [eligibleWaitlist, setEligibleWaitlist] = useState<Array<{ id: string; display_name: string }>>([]);
  const [waitlistPlayerId, setWaitlistPlayerId] = useState('');
  const [waitlistNote, setWaitlistNote] = useState('');
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [editName, setEditName] = useState(program.definition.name);
  const [editDefaultCap, setEditDefaultCap] = useState(program.capacity ? String(program.capacity) : '18');
  const [editNotes, setEditNotes] = useState('');
  const [editActive, setEditActive] = useState(program.active !== false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [busy, setBusy] = useState(false);
  const [conflictBanner, setConflictBanner] = useState<string>('');

  const problemText = useCallback(
    (code: string) =>
      ({
        started: t('Session date already passed (cannot publish)', 'تاريخ الحصة مضى (لا يمكن النشر)'),
        overlap: t('Coach or player has a time conflict with another session', 'تعارض وقت للمدرب أو أحد اللاعبين مع حصة أخرى'),
        trainer_unavailable: t('Coach is inactive in this branch', 'المدرب غير نشط في هذا الفرع'),
        not_ready: t('Assign a coach & capacity first', 'عيّن مدرباً وسعة أولاً'),
        full: t('Enrolled players exceed capacity', 'اللاعبون يتجاوزون السعة'),
        published_locked: t('Published — withdraw to draft first to edit', 'منشورة — اسحبها لمسودة أولاً للتعديل'),
        stale: t('Session changed — refresh and retry', 'تغيرت الحصة — حدّث وحاول مجدداً'),
      })[code] ?? code,
    [t],
  );

  const loadDayPlan = useCallback(
    async (dayStr: string) => {
      setPlanLoading(true);
      setAddPlayers([]);
      setRemoveIds([]);
      try {
        const dp = await postJson<DatePlan>('/api/planning', {
          action: 'read',
          academy,
          program: program.id,
          day: dayStr,
          after: null,
        });
        setPlan(dp);
        setEditCoachId(dp.trainer?.id ?? '');
        setEditCap(String(dp.capacity ?? program.capacity ?? 18));
        if (!dp.published && !dp.canceled && !dp.attendance_locked) {
          const [trRes, plRes] = await Promise.allSettled([
            postJson<{ items?: PersonChoice[] }>('/api/planning', {
              action: 'candidates',
              academy,
              program: program.id,
              day: dayStr,
              kind: 'trainer',
              query: '',
              after: null,
            }),
            postJson<{ items?: PersonChoice[] }>('/api/planning', {
              action: 'candidates',
              academy,
              program: program.id,
              day: dayStr,
              kind: 'player',
              query: '',
              after: null,
            }),
          ]);
          if (trRes.status === 'fulfilled') setCoachChoices(trRes.value.items ?? []);
          if (plRes.status === 'fulfilled') setPlayerChoices(plRes.value.items ?? []);
        }
      } catch {
        setPlan(null);
      } finally {
        setPlanLoading(false);
      }
    },
    [academy, program.capacity, program.id],
  );

  const reloadAll = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const [datesRes, wlRes] = await Promise.allSettled([
        postJson<{ items?: PublicationDate[] }>('/api/publication', {
          action: 'dates',
          academy,
          program: program.id,
          after_day: null,
        }),
        postJson<WaitlistPayload>('/api/programs', {
          action: 'waitlist-list',
          academy,
          program: program.id,
        }),
      ]);
      if (datesRes.status === 'fulfilled') {
        const list = datesRes.value.items ?? [];
        setSessions(list);
        const upcoming = list.filter(d => !d.canceled && d.day >= todayIso);
        const target = selectedDay && list.some(d => d.day === selectedDay)
          ? selectedDay
          : upcoming[0]?.day ?? list[list.length - 1]?.day ?? null;
        if (upcoming.length === 0 && list.length > 0) setScope('past');
        if (target) {
          setSelectedDay(target);
          void loadDayPlan(target);
        }
      }
      if (wlRes.status === 'fulfilled' && wlRes.value) {
        setWaitlist(wlRes.value.entries ?? []);
        const elig = wlRes.value.eligiblePlayers ?? [];
        setEligibleWaitlist(elig);
        setWaitlistPlayerId(elig[0]?.id ?? '');
        setEditName(wlRes.value.program.name ?? program.definition.name);
        setEditActive(Boolean(wlRes.value.program.active));
        setEditDefaultCap(wlRes.value.program.defaultCapacity == null ? '' : String(wlRes.value.program.defaultCapacity));
        setEditNotes(wlRes.value.program.notes ?? '');
      }
    } finally {
      setSessionsLoading(false);
    }
  }, [academy, loadDayPlan, program.definition.name, program.id, selectedDay, todayIso]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      postJson<{ items?: PublicationDate[] }>('/api/publication', {
        action: 'dates',
        academy,
        program: program.id,
        after_day: null,
      }),
      postJson<WaitlistPayload>('/api/programs', {
        action: 'waitlist-list',
        academy,
        program: program.id,
      }),
    ]).then(([datesRes, wlRes]) => {
      if (!active) return;
      if (datesRes.status === 'fulfilled') {
        const list = datesRes.value.items ?? [];
        setSessions(list);
        const upcoming = list.filter(d => !d.canceled && d.day >= todayIso);
        if (upcoming.length === 0 && list.length > 0) setScope('past');
        const firstDay = upcoming[0]?.day ?? list[list.length - 1]?.day ?? null;
        if (firstDay) {
          setSelectedDay(firstDay);
          void loadDayPlan(firstDay);
        }
      }
      if (wlRes.status === 'fulfilled' && wlRes.value) {
        setWaitlist(wlRes.value.entries ?? []);
        const elig = wlRes.value.eligiblePlayers ?? [];
        setEligibleWaitlist(elig);
        setWaitlistPlayerId(elig[0]?.id ?? '');
        setEditName(wlRes.value.program.name ?? program.definition.name);
        setEditActive(Boolean(wlRes.value.program.active));
        setEditDefaultCap(wlRes.value.program.defaultCapacity == null ? '' : String(wlRes.value.program.defaultCapacity));
        setEditNotes(wlRes.value.program.notes ?? '');
      }
      setSessionsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [academy, loadDayPlan, program.definition.name, program.id, todayIso]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const saveDaySquad = async () => {
    if (!plan || !selectedDay || busy) return;
    const cap = Number(editCap);
    if (!Number.isSafeInteger(cap) || cap < 1) return;
    setBusy(true);
    setConflictBanner('');
    try {
      const res = await postJson<{ error?: string; day?: string }>('/api/planning', {
        action: 'save',
        academy,
        program: program.id,
        day: selectedDay,
        schedule_version: plan.schedule_version ?? 1,
        version: plan.version,
        capacity: cap,
        trainer: editCoachId || null,
        add: addPlayers.map(p => p.id),
        remove: removeIds,
        op: crypto.randomUUID(),
      });
      if (res && typeof res.error === 'string') {
        setConflictBanner(`${selectedDay}: ${problemText(res.error)}`);
        showToast(problemText(res.error), 'error');
        return;
      }
      showToast(t('Squad coach & roster saved.', 'تم حفظ المدرب وقائمة اللاعبين.'), 'success');
      await reloadAll();
      await onChanged();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      setConflictBanner(problemText(code));
      showToast(problemText(code), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runOneClickPub = async (kind: 'publish' | 'withdraw', fromDate: string, toDate: string) => {
    const defRules = program.definition.rules ?? [];
    if (defRules.length === 0 || busy) return;
    const weekdays = Array.from(new Set(defRules.map(r => r.day)));
    setBusy(true);
    setConflictBanner('');
    try {
      let job = await postJson<PublicationJob & { error?: string }>('/api/publication', {
        action: 'create',
        academy,
        program: program.id,
        op: crypto.randomUUID(),
        kind,
        from: fromDate,
        to: toDate,
        weekdays,
      });
      if (job && typeof job.error === 'string') {
        setConflictBanner(problemText(job.error));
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
          setConflictBanner(problemText(job.error));
          return;
        }
      }
      const fullJob = await postJson<PublicationJob>('/api/publication', {
        action: 'read',
        academy,
        job: job.job,
        after_day: null,
      });
      if (fullJob.blocked > 0) {
        const reasons = (fullJob.items ?? [])
          .filter(it => it.problem)
          .map(it => `${it.day}: ${problemText(it.problem!)}`)
          .join(' · ');
        setConflictBanner(reasons || t('Some sessions are blocked.', 'بعض الحصص غير جاهزة.'));
        return;
      }
      const actRes = await postJson<PublicationJob & { error?: string }>('/api/publication', {
        action: 'change',
        academy,
        job: fullJob.job,
        op: crypto.randomUUID(),
        version: fullJob.version,
        act: 'activate',
      });
      if (actRes && typeof actRes.error === 'string') {
        setConflictBanner(problemText(actRes.error));
        return;
      }
      showToast(
        kind === 'publish'
          ? t(`Published ${fullJob.changes} session(s) to Calendar & Families.`, `تم نشر ${fullJob.changes} حصة إلى التقويم والأسر.`)
          : t(`Withdrew ${fullJob.changes} session(s) to draft.`, `تم سحب ${fullJob.changes} حصة إلى مسودة.`),
        'success',
      );
      await reloadAll();
      await onChanged();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      setConflictBanner(problemText(code));
    } finally {
      setBusy(false);
    }
  };

  const manageWaitlist = async (act: 'add' | 'promote' | 'remove', entryId?: string) => {
    if (act === 'add' && !waitlistPlayerId) return;
    setBusy(true);
    try {
      const data = await postJson<WaitlistPayload>('/api/programs', {
        action: 'waitlist-manage',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
        act,
        player: act === 'add' ? waitlistPlayerId : null,
        entry: entryId ?? null,
        note: act === 'add' ? waitlistNote.trim() : '',
      });
      setWaitlist(data.entries ?? []);
      setEligibleWaitlist(data.eligiblePlayers ?? []);
      setWaitlistPlayerId(data.eligiblePlayers?.[0]?.id ?? '');
      setWaitlistNote('');
      await onChanged();
      showToast(
        act === 'add'
          ? t('Added to waiting list.', 'تمت الإضافة لقائمة الانتظار.')
          : act === 'promote'
            ? t('Player promoted from waitlist.', 'تمت ترقية اللاعب من قائمة الانتظار.')
            : t('Removed from waiting list.', 'تمت الإزالة من قائمة الانتظار.'),
        'success',
      );
    } catch {
      showToast(t('Could not update waiting list.', 'تعذر تحديث قائمة الانتظار.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveProgramDetails = async () => {
    if (!editName.trim()) return;
    const cap = editDefaultCap.trim() === '' ? null : Number(editDefaultCap.trim());
    setBusy(true);
    try {
      await postJson('/api/programs', {
        action: 'update',
        academy,
        op: crypto.randomUUID(),
        program: program.id,
        name: editName.trim(),
        active: editActive,
        default_capacity: cap,
        notes: editNotes.trim(),
      });
      setShowEditDetails(false);
      await onChanged();
      showToast(t('Program details saved.', 'تم حفظ بيانات البرنامج.'), 'success');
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

  const sessionLocked = Boolean(plan?.published || plan?.canceled || plan?.attendance_locked);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={program.definition.name}
      dir={ar ? 'rtl' : 'ltr'}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        overflowY: 'auto',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'min(940px, 100%)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 18,
          border: '1px solid var(--ao-border)',
          background: 'var(--ao-surface)',
          color: 'var(--ao-ink)',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
          overflow: 'hidden',
        }}
      >
        {/* TOP HEADER */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--ao-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'grid', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
                <bdi>{editName}</bdi>
              </h2>
              <span className={`ao-pill ao-pill--${statusBadge.tone}`}>{statusBadge.label}</span>
              {program.sport_name && (
                <span className="ao-pill ao-pill--neutral">
                  {ar ? (program.sport_name_ar ?? program.sport_name) : program.sport_name}
                </span>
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
                disabled={busy}
                onClick={() =>
                  void runOneClickPub(
                    'publish',
                    readyToPublish[0].day,
                    readyToPublish[readyToPublish.length - 1].day,
                  )
                }
              >
                {t(`Publish ready (${readyToPublish.length})`, `نشر الجاهز (${readyToPublish.length})`)}
              </button>
            )}
            <button type="button" className="ao-btn ao-btn--sm" onClick={onClose} aria-label={t('Close', 'إغلاق')}>
              ✕
            </button>
          </div>
        </div>

        {/* HEALTH & CONFLICT STRIP */}
        {(conflictBanner || missingCoachUpcoming.length > 0) && (
          <div
            style={{
              padding: '10px 20px',
              background: conflictBanner ? 'rgba(220, 38, 38, 0.08)' : 'rgba(217, 119, 6, 0.1)',
              borderBottom: '1px solid var(--ao-border)',
              fontSize: 12.5,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              {conflictBanner ? (
                <strong style={{ color: '#b91c1c' }}>{conflictBanner}</strong>
              ) : (
                <span>
                  <strong>{t('Action needed:', 'مطلوب إجراء:')}</strong>{' '}
                  {t(
                    `${missingCoachUpcoming.length} upcoming session(s) need a coach (${missingCoachUpcoming.slice(0, 3).map(s => s.day).join(', ')}).`,
                    `${missingCoachUpcoming.length} حصة قادمة بحاجة لمدرب (${missingCoachUpcoming.slice(0, 3).map(s => s.day).join('، ')}).`,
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

        {/* INLINE EDIT DETAILS PANEL (toggled from footer) */}
        {showEditDetails && (
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--ao-border)', background: 'var(--ao-bg-subtle, rgba(148,163,184,0.06))', display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Program name', 'اسم البرنامج')}</span>
                <input className="ao-input" maxLength={160} value={editName} onChange={e => setEditName(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Default capacity', 'السعة الافتراضية')}</span>
                <input className="ao-input" type="number" min={1} max={500} value={editDefaultCap} onChange={e => setEditDefaultCap(e.target.value)} />
              </label>
              <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                <span>{t('Notes', 'ملاحظات')}</span>
                <input className="ao-input" maxLength={500} value={editNotes} onChange={e => setEditNotes(e.target.value)} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy || !editName.trim()} onClick={() => void saveProgramDetails()}>
                {t('Save details', 'حفظ البيانات')}
              </button>
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => setShowEditDetails(false)}>
                {t('Cancel', 'إلغاء')}
              </button>
            </div>
          </div>
        )}

        {/* MAIN 2-COLUMN BODY */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 20,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {/* LEFT COLUMN: SQUAD (Coach, Enrolled Players, Waitlist) */}
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 13.5 }}>
                  {t('Squad — Coach & Roster', 'الفريق — المدرب واللاعبون')}
                  {selectedDay ? ` (${selectedDay})` : ''}
                </strong>
                {plan && (
                  <span className="ao-pill ao-pill--neutral">
                    {plan.count}/{plan.capacity ?? '—'}
                  </span>
                )}
              </div>

              {planLoading ? (
                <div className="ao-skel" style={{ height: 72 }} />
              ) : !plan ? (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                  {t('Select a session on the right to view or edit its coach and players.', 'اختر حصة من اليمين لعرض أو تعديل المدرب واللاعبين.')}
                </div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8 }}>
                    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <span>{t('Coach', 'المدرب')}</span>
                      {sessionLocked ? (
                        <div style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--ao-border)', fontSize: 13 }}>
                          {plan.trainer?.name ?? t('Unassigned', 'غير معين')}
                        </div>
                      ) : (
                        <select className="ao-input" value={editCoachId} onChange={e => setEditCoachId(e.target.value)}>
                          <option value="">{t('Unassigned', 'غير معين')}</option>
                          {coachChoices.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                          {plan.trainer && !coachChoices.some(c => c.id === plan.trainer?.id) && (
                            <option value={plan.trainer.id}>{plan.trainer.name}</option>
                          )}
                        </select>
                      )}
                    </label>
                    <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <span>{t('Capacity', 'السعة')}</span>
                      <input
                        className="ao-input"
                        type="number"
                        min={1}
                        max={200}
                        disabled={sessionLocked}
                        value={editCap}
                        onChange={e => setEditCap(e.target.value)}
                      />
                    </label>
                  </div>

                  {sessionLocked && (
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                      {plan.published
                        ? t('Published session is locked. Withdraw a future session to draft if you need to change its coach or roster.', 'الحصة المنشورة مقفلة. اسحب الحصة القادمة لمسودة لتعديل المدرب أو اللاعبين.')
                        : t('This session is locked and cannot be edited.', 'هذه الحصة مقفلة ولا يمكن تعديلها.')}
                    </div>
                  )}

                  {/* Enrolled Players */}
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ao-muted)' }}>
                      {t('ENROLLED PLAYERS', 'اللاعبون المسجلون')} ({plan.players.length})
                    </div>
                    {plan.players.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                        {t('No players enrolled on this date yet.', 'لا يوجد لاعبون مسجلون في هذا الموعد بعد.')}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 5, maxHeight: 170, overflowY: 'auto' }}>
                        {plan.players.map(pl => {
                          const removing = removeIds.includes(pl.id);
                          return (
                            <div
                              key={pl.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '6px 9px',
                                borderRadius: 8,
                                border: '1px solid var(--ao-border)',
                                fontSize: 12.5,
                              }}
                            >
                              <span style={{ textDecoration: removing ? 'line-through' : undefined, opacity: removing ? 0.5 : 1 }}>
                                {pl.name}
                              </span>
                              {!sessionLocked && (
                                <button
                                  type="button"
                                  className="ao-btn ao-btn--sm"
                                  style={{ padding: '2px 7px', fontSize: 11 }}
                                  onClick={() =>
                                    setRemoveIds(prev => (prev.includes(pl.id) ? prev.filter(x => x !== pl.id) : [...prev, pl.id]))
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

                  {/* Instant Add Players (for unlocked draft sessions) */}
                  {!sessionLocked && (
                    <div style={{ display: 'grid', gap: 6 }}>
                      <input
                        className="ao-input"
                        placeholder={t('Instant search players to add…', 'بحث فوري لإضافة لاعبين…')}
                        value={playerSearch}
                        onChange={e => setPlayerSearch(e.target.value)}
                      />
                      {addPlayers.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {addPlayers.map(pl => (
                            <button
                              key={pl.id}
                              type="button"
                              className="ao-fpill"
                              onClick={() => setAddPlayers(prev => prev.filter(x => x.id !== pl.id))}
                            >
                              + {pl.name} ×
                            </button>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {playerChoices
                          .filter(c => !plan.players.some(p => p.id === c.id) && !addPlayers.some(a => a.id === c.id))
                          .filter(c => !playerSearch.trim() || c.name.toLowerCase().includes(playerSearch.trim().toLowerCase()))
                          .slice(0, 6)
                          .map(c => (
                            <button
                              key={c.id}
                              type="button"
                              className="ao-btn ao-btn--sm"
                              style={{ padding: '3px 8px', fontSize: 11.5 }}
                              onClick={() => setAddPlayers(prev => [...prev, c])}
                            >
                              + {c.name}
                            </button>
                          ))}
                      </div>
                      <button
                        type="button"
                        className="ao-btn ao-btn--primary ao-btn--sm"
                        disabled={busy}
                        onClick={() => void saveDaySquad()}
                      >
                        {busy ? t('Saving…', 'جارٍ الحفظ…') : t('Save coach & roster', 'حفظ المدرب واللاعبين')}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* WAITLIST */}
            <div className="ao-kv" style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>{t('Waiting List', 'قائمة الانتظار')}</strong>
                <span className="ao-pill ao-pill--neutral">{waitlist.length}</span>
              </div>
              {eligibleWaitlist.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <select className="ao-input" style={{ flex: 1, minWidth: 140 }} value={waitlistPlayerId} onChange={e => setWaitlistPlayerId(e.target.value)}>
                    {eligibleWaitlist.map(pl => <option key={pl.id} value={pl.id}>{pl.display_name}</option>)}
                  </select>
                  <button type="button" className="ao-btn ao-btn--sm" disabled={busy || !waitlistPlayerId} onClick={() => void manageWaitlist('add')}>
                    {t('+ Add', '+ إضافة')}
                  </button>
                </div>
              )}
              {waitlist.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ao-muted)' }}>{t('No players waiting.', 'لا يوجد لاعبون بالانتظار.')}</div>
              ) : (
                <div style={{ display: 'grid', gap: 6 }}>
                  {waitlist.map(w => (
                    <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
                      <span><strong>{w.player_name}</strong>{w.note ? ` · ${w.note}` : ''}</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="ao-btn ao-btn--sm" style={{ padding: '2px 7px', fontSize: 11 }} disabled={busy} onClick={() => void manageWaitlist('promote', w.id)}>
                          {t('Promote', 'ترقية')}
                        </button>
                        <button type="button" className="ao-btn ao-btn--sm" style={{ padding: '2px 7px', fontSize: 11 }} disabled={busy} onClick={() => void manageWaitlist('remove', w.id)}>
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: SESSIONS (Dates, Times, 1-Click Publish / Attendance) */}
          <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13.5 }}>{t('Sessions & Schedule', 'الحصص والمواعيد')}</strong>
              <div style={{ display: 'flex', gap: 4 }}>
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
              <div style={{ display: 'grid', gap: 8 }}>
                <div className="ao-skel" style={{ height: 52 }} />
                <div className="ao-skel" style={{ height: 52 }} />
              </div>
            ) : visibleSessions.length === 0 ? (
              <div className="ao-empty" style={{ padding: 14 }}>
                {t('No sessions in this filter.', 'لا توجد حصص في هذه التصفية.')}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                {visibleSessions.map(d => {
                  const isPast = d.day < todayIso;
                  const isSelected = selectedDay === d.day;
                  return (
                    <div
                      key={d.day}
                      onClick={() => { setSelectedDay(d.day); void loadDayPlan(d.day); }}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: isSelected ? '1.5px solid var(--ao-accent)' : '1px solid var(--ao-border)',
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
                              disabled={busy}
                              onClick={() => void runOneClickPub('publish', d.day, d.day)}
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
                              disabled={busy}
                              onClick={() => void runOneClickPub('withdraw', d.day, d.day)}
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

        {/* FOOTER: EDIT DETAILS · ARCHIVE · SAFE DELETE · FULL VIEW */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--ao-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="ao-btn ao-btn--sm" onClick={() => setShowEditDetails(v => !v)}>
              {t('Edit details', 'تعديل البيانات')}
            </button>
            {isArchived ? (
              <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" disabled={busy} onClick={() => void toggleArchive(false)}>
                {t('Restore program', 'استعادة البرنامج')}
              </button>
            ) : (
              <button type="button" className="ao-btn ao-btn--sm" disabled={busy} onClick={() => void toggleArchive(true)}>
                {t('Archive', 'أرشفة')}
              </button>
            )}
            {program.can_delete ? (
              confirmDelete ? (
                <button type="button" className="ao-btn ao-btn--sm" style={{ borderColor: '#dc2626', color: '#dc2626' }} disabled={busy} onClick={() => void deleteUnused()}>
                  {t('Confirm delete', 'تأكيد الحذف')}
                </button>
              ) : (
                <button type="button" className="ao-btn ao-btn--sm" style={{ color: '#dc2626' }} disabled={busy} onClick={() => setConfirmDelete(true)}>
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
            <Link href={`${base}/programs/${program.id}`} className="ao-btn ao-btn--sm">
              {t('Full page →', 'صفحة كاملة ←')}
            </Link>
            <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={onClose}>
              {t('Done', 'تم')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
