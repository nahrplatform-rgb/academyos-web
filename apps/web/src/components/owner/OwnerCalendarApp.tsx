'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useOwnerWorkspaceDevice } from '../owner-workspace-device';
import { useToast } from '../ui/toast';
import { scheduledLoad } from '../schedule-briefing';
import { SkeletonPage } from '../ui/skeleton';
import { addCivilDays, monthGridStart, shiftMonth, sessionTime, isCivilDay } from '@/lib/experience-format';
import type { CalendarCursor, CalendarProjection, CalendarSession, CurrentCalendarProjection } from '@/lib/experience-projections';
import type { DatePlan, PersonChoice } from '@/lib/planning';
import OwnerDrawer from './OwnerDrawer';
import OwnerCalendarOpsDrawers, { type OpsExtraSession } from './OwnerCalendarOpsDrawers';

type CalMode = 'month' | 'week' | 'day';
type ExceptionFilter = 'all' | 'published' | 'missing' | 'draft' | 'cancelled';

type Props = {
  locale: string;
  academy: string;
  anchor?: string;
  prepared?: boolean;
};

async function fetchExperience<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/experience', {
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

function subscribeCalendarReturn(update: () => void) {
  window.addEventListener('storage', update);
  return () => window.removeEventListener('storage', update);
}
type CalendarReturn = { id: string; anchor: string; mode: CalMode; filter: ExceptionFilter; query: string; scroll: number };
function parseCalendarReturn(raw: string | null, anchor?: string): CalendarReturn | null {
  try {
    const saved = JSON.parse(raw ?? 'null');
    if (!saved || saved.anchor !== anchor || typeof saved.id !== 'string' || typeof saved.query !== 'string' ||
        !['month','week','day'].includes(saved.mode) || !['all','published','missing','draft','cancelled'].includes(saved.filter) ||
        typeof saved.scroll !== 'number' || !Number.isFinite(saved.scroll)) return null;
    return saved;
  } catch { return null; }
}

export default function OwnerCalendarApp({ locale, academy, anchor, prepared = false }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const subject = useWorkspaceSubject() ?? '';
  const reader = useWorkspaceReadOwner(subject, academy);
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;

  const device = useOwnerWorkspaceDevice({
    subject,
    academy,
    priority: 'calendar',
    prepared,
    anchor,
  });

  const urlView = searchParams.get('view');
  const urlFilter = searchParams.get('filter');
  const urlDate = searchParams.get('date');
  const returnKey = `academyos:calendar-return:${subject}:${academy}`;
  const readReturn = useCallback(() => {
    if (!subject || !anchor || urlView || urlDate || urlFilter) return null;
    try { return sessionStorage.getItem(returnKey); } catch { return null; }
  }, [subject, anchor, urlView, urlDate, urlFilter, returnKey]);
  const rawReturn = useSyncExternalStore(subscribeCalendarReturn, readReturn, () => null);
  const [consumedReturn, setConsumedReturn] = useState<CalendarReturn | null>(null);
  const restored = consumedReturn ?? parseCalendarReturn(rawReturn, anchor);
  const [modeOverride, setModeState] = useState<CalMode | null>(null);
  const mode = modeOverride ?? restored?.mode ?? (urlView === 'week' || urlView === 'day' ? urlView : 'month');
  const [periodAnchor, setPeriodAnchor] = useState<string>(isCivilDay(urlDate) ? urlDate : isCivilDay(anchor) ? anchor : '');
  const [selectedDay, setSelectedDay] = useState<string | null>(isCivilDay(urlDate) ? urlDate : isCivilDay(anchor) ? anchor : null);
  const [filterOverride, setFilterState] = useState<ExceptionFilter | null>(null);
  const filter = filterOverride ?? restored?.filter ?? (urlFilter === 'published' || urlFilter === 'missing' || urlFilter === 'draft' || urlFilter === 'cancelled' ? urlFilter : 'all');
  const [queryOverride, setQuery] = useState<string | null>(null);
  const query = queryOverride ?? restored?.query ?? '';
  const returnHandled = useRef(false);

  const [opsDrawer, setOpsDrawer] = useState<'none' | 'branches' | 'extra'>('none');

  const syncUrl = useCallback((nextMode: CalMode, nextFilter: ExceptionFilter, nextDate?: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', nextMode);
    if (nextFilter !== 'all') params.set('filter', nextFilter); else params.delete('filter');
    if (nextDate && isCivilDay(nextDate)) params.set('date', nextDate); else params.delete('date');
    router.replace(`${base}/calendar?${params.toString()}`, { scroll: false });
  }, [base, router, searchParams]);

  const setMode = (next: CalMode) => { setModeState(next); syncUrl(next, filter, selectedDay); };
  const setFilter = (next: ExceptionFilter) => { setFilterState(next); syncUrl(mode, next, selectedDay); };

  const [projection, setProjection] = useState<CalendarProjection | null>(null);
  const [items, setItems] = useState<CalendarSession[]>([]);
  const [extraSessions, setExtraSessions] = useState<OpsExtraSession[]>([]);
  const [cursor, setCursor] = useState<CalendarCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [fromDevice, setFromDevice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSession, setSelectedSession] = useState<CalendarSession | null>(null);
  const [sessionPlan, setSessionPlan] = useState<DatePlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editCap, setEditCap] = useState('18');
  const [editTrainer, setEditTrainer] = useState<PersonChoice | null>(null);
  const [trainerQ, setTrainerQ] = useState('');
  const [trainerChoices, setTrainerChoices] = useState<PersonChoice[]>([]);
  const [trainerLoaded, setTrainerLoaded] = useState(false);
  const [playerQ, setPlayerQ] = useState('');
  const [playerChoices, setPlayerChoices] = useState<PersonChoice[]>([]);
  const [addPlayers, setAddPlayers] = useState<PersonChoice[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);

  const inlineDirty = Boolean(editMode && sessionPlan && (
    editCap !== String(sessionPlan.capacity ?? 18) ||
    (editTrainer?.id ?? null) !== (sessionPlan.trainer?.id ?? null) ||
    addPlayers.length > 0 || removeIds.length > 0
  ));
  const guardDeparture = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!inlineDirty) return;
    if (!window.confirm(t('Discard unsaved session changes?', 'تجاهل تعديلات الحصة غير المحفوظة؟'))) {
      event.preventDefault();
      return;
    }
    setEditMode(false);
    setEditCap(String(sessionPlan?.capacity ?? 18));
    setEditTrainer(sessionPlan?.trainer ?? null);
    setAddPlayers([]);
    setRemoveIds([]);
  };

  const planPost = useCallback(async <T,>(body: Record<string, unknown>): Promise<T> => {
    const res = await fetch('/api/planning', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ academy, ...body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
      throw new Error(typeof json?.error === 'string' ? json.error : 'unavailable');
    }
    return json.data as T;
  }, [academy]);

  // Selection changes originate in the session controls or the return journey.
  const selectionGeneration = useRef(0);
  const selectSession = (session: CalendarSession | null) => {
    ++selectionGeneration.current;
    setSelectedSession(session);
    setSessionPlan(null);
    setPlanLoading(Boolean(session));
    setEditMode(false);
    setAddPlayers([]);
    setRemoveIds([]);
    setTrainerChoices([]);
    setPlayerChoices([]);
    setTrainerLoaded(false);
    setTrainerQ('');
    setPlayerQ('');
  };
  useEffect(() => {
    if (!selectedSession) return;
    let live = true;
    void planPost<DatePlan>({
      action: 'read', program: selectedSession.program, day: selectedSession.day, after: null,
    }).then(data => {
      if (!live) return;
      setSessionPlan(data);
      setEditCap(String(data.capacity ?? 18));
      setEditTrainer(data.trainer ?? null);
    }).catch(() => {
      if (live) setSessionPlan(null);
    }).finally(() => {
      if (live) setPlanLoading(false);
    });
    return () => { live = false; };
  }, [planPost, selectedSession]);

  const searchPlanCandidates = async (kind: 'trainer' | 'player', q: string) => {
    if (!selectedSession) return;
    const selection = selectionGeneration.current;
    const trimmed = q.trim();
    if (trimmed.length === 1) return;
    try {
      const res = await planPost<{ items?: PersonChoice[] }>({
        action: 'candidates',
        program: selectedSession.program,
        day: selectedSession.day,
        kind,
        query: trimmed,
        after: null,
      });
      if (selection !== selectionGeneration.current) return;
      if (kind === 'trainer') { setTrainerChoices(res.items ?? []); setTrainerLoaded(true); }
      else setPlayerChoices(res.items ?? []);
    } catch {
      if (selection !== selectionGeneration.current) return;
      if (kind === 'trainer') { setTrainerChoices([]); setTrainerLoaded(true); }
      else setPlayerChoices([]);
    }
  };

  const openInlineEdit = () => {
    setEditMode(true);
    void searchPlanCandidates('trainer', '');
    void searchPlanCandidates('player', '');
  };

  const saveInlinePlan = async () => {
    if (!selectedSession || !sessionPlan || planBusy) return;
    const capacity = Number(editCap);
    if (!Number.isSafeInteger(capacity) || capacity < 1) return;
    const selection = selectionGeneration.current;
    setPlanBusy(true);
    try {
      const res = await planPost<{ error?: string }>({
        action: 'save',
        program: selectedSession.program,
        day: selectedSession.day,
        schedule_version: sessionPlan.schedule_version ?? 1,
        version: sessionPlan.version,
        capacity,
        trainer: editTrainer?.id ?? null,
        add: addPlayers.map(p => p.id),
        remove: removeIds,
        op: crypto.randomUUID(),
      });
      if (res && typeof res.error === 'string') {
        showToast(
          res.error === 'overlap'
            ? t('Coach or player has a time conflict with another session.', 'يوجد تعارض وقت للمدرب أو أحد اللاعبين مع حصة أخرى.')
            : res.error === 'published_locked'
              ? t('Session is published. Withdraw it to draft first.', 'الحصة منشورة. اسحبها لمسودة أولاً.')
              : res.error === 'full'
                ? t('Roster exceeds session capacity.', 'عدد اللاعبين يتجاوز السعة.')
                : t(`Could not save session roster (${res.error}).`, `تعذر حفظ القائمة (${res.error}).`),
          'error',
        );
        return;
      }
      showToast(t('Session coach & roster saved.', 'تم حفظ المدرب وقائمة اللاعبين.'), 'success');
      if (selection === selectionGeneration.current) {
        setEditMode(false);
        setAddPlayers([]);
        setRemoveIds([]);
      }
      reader.invalidatePath('/api/experience');
      const fresh = await planPost<DatePlan>({
        action: 'read',
        program: selectedSession.program,
        day: selectedSession.day,
        after: null,
      });
      if (selection === selectionGeneration.current) {
        setSessionPlan(fresh);
        setEditCap(String(fresh.capacity ?? 18));
        setEditTrainer(fresh.trainer ?? null);
      }
      if (periodAnchor) void loadPeriod(periodAnchor, null);
    } catch {
      showToast(t('Could not save session roster. Try again.', 'تعذر حفظ القائمة. حاول مجدداً.'), 'error');
    } finally {
      setPlanBusy(false);
    }
  };

  const apiView: 'month' | 'week' = mode === 'week' ? 'week' : 'month';

  const { active: deviceActive, offline: deviceOffline, calendar: readCalendar } = device;
  const periodRequest = useRef(0);
  const loadPeriod = useCallback(async (targetAnchor: string, appendCursor: CalendarCursor | null = null) => {
    const request = ++periodRequest.current;
    setLoading(true);
    setError('');
    try {
      let result: CalendarProjection | null = null;
      let usedDevice = false;

      if (!appendCursor && targetAnchor && (deviceActive || deviceOffline)) {
        const first = apiView === 'month' ? monthGridStart(targetAnchor) : targetAnchor;
        const last = addCivilDays(first, apiView === 'week' ? 6 : 41);
        const cached = await readCalendar(targetAnchor, first, last, null).catch(() => null);
        if (cached) {
          result = cached;
          usedDevice = true;
        }
      }

      if (!result) {
        const ac = new AbortController();
        if (!targetAnchor && !appendCursor) {
          const cur = subject
            ? await reader.read<CurrentCalendarProjection>('owner', '/api/experience', { action: 'owner_current_calendar', view: apiView }, ac.signal)
            : await fetchExperience<CurrentCalendarProjection>({ action: 'owner_current_calendar', academy, view: apiView });
          if (request !== periodRequest.current) return;
          if ('setup_required' in cur && cur.setup_required) {
            setError('setup_required');
            setLoading(false);
            return;
          }
          const okCur = cur as CalendarProjection & { anchor: string };
          result = okCur;
          setPeriodAnchor(okCur.anchor);
          setSelectedDay(prev => prev ?? okCur.context.today);
        } else {
          const effectiveAnchor = targetAnchor;
          const first = apiView === 'month' ? monthGridStart(effectiveAnchor) : effectiveAnchor;
          const last = addCivilDays(first, apiView === 'week' ? 6 : 41);
          result = subject && !appendCursor
            ? await reader.read<CalendarProjection>('owner', '/api/experience', { action: 'owner_calendar', from: first, to: last, cursor: null }, ac.signal)
            : await fetchExperience<CalendarProjection>({
                action: 'owner_calendar',
                academy,
                from: first,
                to: last,
                cursor: appendCursor,
              });
        }
      }

      if (request !== periodRequest.current) return;
      setFromDevice(usedDevice);
      setProjection(result);
      setItems(prev => (appendCursor ? [...prev, ...result!.items] : result!.items));
      setHasMore(result.more);
      setCursor(result.next);
      if (result.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: result.context.academy_name }));
      }
    } catch (err) {
      if (request === periodRequest.current) setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      if (request === periodRequest.current) setLoading(false);
    }
  }, [academy, apiView, deviceActive, deviceOffline, readCalendar, reader, subject]);

  useEffect(() => {
    const requests = periodRequest;
    void loadPeriod(periodAnchor, null);
    return () => { ++requests.current; };
  }, [loadPeriod, periodAnchor]);

  const mergedItems = useMemo<CalendarSession[]>(() => {
    const existingIds = new Set(items.map(s => s.id));
    const tz = projection?.context.timezone ?? 'Africa/Cairo';
    const extras: CalendarSession[] = extraSessions
      .filter(es => es.status === 'scheduled' && (!es.publication_event_id || !existingIds.has(es.publication_event_id)))
      .map(es => ({
        id: es.publication_event_id ?? es.id,
        program: es.program_id ?? es.id,
        day: es.day,
        date: es.day,
        title: `${es.title}${es.facility_name ? ` (${es.facility_name})` : ''}`,
        branch: es.branch_name,
        sport: es.kind === 'makeup' ? 'Makeup' : es.kind === 'friendly_match' ? 'Match' : es.kind === 'private' ? 'Private' : 'Trial',
        sport_ar: es.kind === 'makeup' ? 'تعويضية' : es.kind === 'friendly_match' ? 'مباراة' : es.kind === 'private' ? 'خاصة' : 'تجريبية',
        timezone: tz,
        starts_at: es.starts_at,
        ends_at: es.ends_at,
        published: true,
        state: 'published',
        capacity: null,
        roster_count: null,
        cursor: { at: es.starts_at, id: es.id, day: es.day, from: es.day, to: es.day },
        missing_register: false,
      }));
    return [...items, ...extras].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }, [extraSessions, items, projection?.context.timezone]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedItems.filter(s => {
      if (q && !`${s.title} ${s.branch} ${s.sport} ${s.sport_ar} ${s.date}`.toLowerCase().includes(q)) return false;
      if (filter === 'published') return s.state !== 'cancelled' && s.published === true;
      if (filter === 'missing') return s.state !== 'cancelled' && s.missing_register === true;
      if (filter === 'draft') return s.state !== 'cancelled' && !s.published;
      if (filter === 'cancelled') return s.state === 'cancelled';
      return true;
    });
  }, [mergedItems, query, filter]);

  useEffect(() => {
    if (!restored || returnHandled.current || !projection || loading) return;
    const session = filtered.find(item => item.id === restored.id);
    if (!session) return;
    // Restore selection only once the matching calendar rows have been painted.
    const frame = requestAnimationFrame(() => {
      returnHandled.current = true;
      setConsumedReturn(restored);
      try { if (sessionStorage.getItem(returnKey) === rawReturn) sessionStorage.removeItem(returnKey); } catch { /* storage unavailable */ }
      selectSession(session);
      window.scrollTo({ top: restored.scroll, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [restored, filtered, loading, projection, returnKey, rawReturn]);

  function rememberDeparture(session: CalendarSession) {
    if (!subject) return;
    sessionStorage.setItem(returnKey, JSON.stringify({
      id: session.id, anchor: session.date, mode, filter, query, scroll: window.scrollY,
    }));
  }

  const today = projection?.context.today ?? '';
  const activeMonth = (periodAnchor || today).slice(0, 7);
  const gridFirst = projection?.from ?? (periodAnchor ? monthGridStart(periodAnchor) : '');

  const monthDays = useMemo(() => {
    if (!gridFirst) return [];
    return Array.from({ length: 42 }, (_, i) => addCivilDays(gridFirst, i));
  }, [gridFirst]);

  const weekDays = useMemo(() => {
    const start = selectedDay || periodAnchor || today;
    if (!start) return [];
    return Array.from({ length: 7 }, (_, i) => addCivilDays(start, i));
  }, [selectedDay, periodAnchor, today]);

  const briefingScope = useMemo(() => {
    if (selectedDay) return filtered.filter(s => s.date === selectedDay);
    if (mode === 'month' && activeMonth) return filtered.filter(s => s.date.startsWith(activeMonth));
    return filtered;
  }, [filtered, selectedDay, mode, activeMonth]);

  const loadStats = useMemo(() => scheduledLoad(briefingScope), [briefingScope]);
  const unpublishedCount = briefingScope.filter(s => s.state !== 'cancelled' && !s.published).length;
  const missingCount = briefingScope.filter(s => s.state !== 'cancelled' && s.missing_register === true).length;

  const shiftPeriod = (dir: -1 | 1) => {
    const baseDay = periodAnchor || today;
    if (!baseDay) return;
    if (mode === 'month') {
      const next = shiftMonth(`${baseDay.slice(0, 7)}-01`, dir);
      setPeriodAnchor(next);
      setSelectedDay(null);
    } else if (mode === 'week') {
      const next = addCivilDays(baseDay, dir * 7);
      setPeriodAnchor(next);
      setSelectedDay(next);
    } else {
      const next = addCivilDays(selectedDay || baseDay, dir);
      setSelectedDay(next);
      if (projection && (next < projection.from || next > projection.to)) setPeriodAnchor(next);
    }
  };

  const weekdayLabels = ar
    ? ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const barBuckets = useMemo(() => {
    const sourceDays = mode === 'week' ? weekDays : monthDays.slice(0, 7);
    if (sourceDays.length === 0) return [];
    const counts = sourceDays.map(d => filtered.filter(s => s.date === d).length);
    const peak = Math.max(1, ...counts);
    return sourceDays.map((d, i) => ({ day: d.slice(-2), count: counts[i], pct: Math.max(8, Math.round((counts[i] / peak) * 100)) }));
  }, [mode, weekDays, monthDays, filtered]);

  const dayTimelineRows = selectedDay ? filtered.filter(s => s.date === selectedDay) : filtered;

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">
            {fromDevice ? t('Training schedule · Loaded from device', 'جدول التدريب · محمّل من الجهاز') : t('Training schedule', 'جدول التدريب')}
          </span>
          <h1 className="ao-title">{t('Training calendar', 'تقويم التدريب')}</h1>
          <p className="ao-subtitle">
            {t('Month grid, 7-day week board, day timeline, branches & pitches, and attendance alerts.', 'شبكة الشهر، لوحة الأسبوع، جدول اليوم، الفروع والملاعب وتنبيهات الحضور.')}
          </p>
        </div>

        <div className="ao-actions">
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setOpsDrawer('branches')}>
            {t('Branches & Pitches', 'الفروع والملاعب')}
          </button>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setOpsDrawer('extra')}>
            {t('+ Extra session', '+ حصة إضافية')}
          </button>
          <div className="ao-tabs" role="tablist" aria-label={t('Calendar view', 'عرض التقويم')}>
            {(['month', 'week', 'day'] as CalMode[]).map(m => (
              <button key={m} type="button" role="tab" className="ao-tab" aria-selected={mode === m} onClick={() => setMode(m)}>
                {m === 'month' ? t('Month', 'الشهر') : m === 'week' ? t('Week', 'الأسبوع') : t('Day', 'اليوم')}
              </button>
            ))}
          </div>
          <button type="button" className="ao-btn ao-btn--sm" aria-label={t('Previous period', 'الفترة السابقة')} onClick={() => shiftPeriod(-1)}>{ar ? '›' : '‹'}</button>
          <button
            type="button"
            className="ao-btn ao-btn--sm"
            onClick={() => {
              if (today) { setPeriodAnchor(today); setSelectedDay(today); }
            }}
          >
            {t('Today', 'اليوم')}
          </button>
          <button type="button" className="ao-btn ao-btn--sm" aria-label={t('Next period', 'الفترة التالية')} onClick={() => shiftPeriod(1)}>{ar ? '‹' : '›'}</button>
          <Link href={`${base}/programs`} className="ao-btn ao-btn--primary ao-btn--sm">
            {t('Programs →', 'البرامج ←')}
          </Link>
        </div>
      </header>

      {error === 'setup_required' && (
        <div className="ao-alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{t('Complete initial academy setup before opening the training calendar.', 'أكمل الإعداد الأولي للأكاديمية قبل فتح تقويم التدريب.')}</span>
          <Link href={base} className="ao-btn ao-btn--primary ao-btn--sm">{t('Complete setup', 'إكمال الإعداد')}</Link>
        </div>
      )}

      {error && error !== 'setup_required' && (
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error === 'denied' ? t('You do not have access to this calendar.', 'ليس لديك صلاحية لعرض هذا التقويم.') : t('Calendar could not be loaded right now.', 'تعذر تحميل التقويم الآن.')}</span>
          {error !== 'denied' && <button type="button" className="ao-btn ao-btn--sm" onClick={() => void loadPeriod(periodAnchor, null)}>{t('Try again', 'حاول مجدداً')}</button>}
        </div>
      )}

      <OwnerCalendarOpsDrawers
        locale={locale}
        academy={academy}
        openDrawer={opsDrawer}
        onClose={() => setOpsDrawer('none')}
        onExtrasLoaded={setExtraSessions}
        onCalendarChange={() => {
          reader.invalidatePath('/api/experience');
          if (periodAnchor) void loadPeriod(periodAnchor, null);
        }}
      />

      {loading && !projection ? (
        <SkeletonPage variant="calendar" delayMs={100} label={t('Loading training calendar…', 'جارٍ تحميل تقويم التدريب…')} />
      ) : projection && (
        <div className="ao-split">
          <section className="ao-panel">
            <div className="ao-toolbar">
              <div className="ao-filters" role="group" aria-label={t('Filter sessions', 'تصفية الحصص')}>
                <button type="button" className="ao-fpill" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  {t('All', 'الكل')} ({items.length})
                </button>
                <button type="button" className="ao-fpill" aria-pressed={filter === 'published'} onClick={() => setFilter('published')}>
                  {t('Published', 'منشور')} ({items.filter(s => s.state !== 'cancelled' && s.published).length})
                </button>
                <button type="button" className="ao-fpill" aria-pressed={filter === 'missing'} onClick={() => setFilter('missing')}>
                  {t('Missing register', 'سجل مفقود')} ({items.filter(s => s.state !== 'cancelled' && s.missing_register).length})
                </button>
                <button type="button" className="ao-fpill" aria-pressed={filter === 'draft'} onClick={() => setFilter('draft')}>
                  {t('Unpublished', 'مسودة')} ({items.filter(s => s.state !== 'cancelled' && !s.published).length})
                </button>
                <button type="button" className="ao-fpill" aria-pressed={filter === 'cancelled'} onClick={() => setFilter('cancelled')}>
                  {t('Cancelled', 'ملغى')} ({items.filter(s => s.state === 'cancelled').length})
                </button>
              </div>
              <input
                type="search"
                className="ao-input"
                style={{ width: 220 }}
                placeholder={t('Search program, branch…', 'بحث في البرامج والفروع…')}
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>

            <div className="ao-cal-legend" aria-label={t('Calendar legend', 'دليل الألوان')}>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#10b981' }} />{t('Football / Live', 'كرة قدم / منشور')}</span>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#0ea5e9' }} />{t('Swimming / Aquatics', 'سباحة')}</span>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#818cf8' }} />{t('Other sport', 'رياضة أخرى')}</span>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#f59e0b' }} />{t('Missing register', 'سجل مفقود')}</span>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#8b5cf6' }} />{t('Private draft', 'مسودة')}</span>
              <span className="ao-cal-legend-item"><span className="ao-cal-dot" style={{ background: '#f43f5e' }} />{t('Cancelled', 'ملغى')}</span>
            </div>

            {/* MONTH 7-COLUMN GRID */}
            {mode === 'month' && (
              <>
                <div className="ao-cal-weekdays">
                  {weekdayLabels.map(lbl => <div key={lbl}>{lbl}</div>)}
                </div>
                <div className="ao-cal-grid">
                  {monthDays.map((dayStr, idx) => {
                    const dayItems = filtered.filter(s => s.date === dayStr);
                    const inMonth = dayStr.startsWith(activeMonth);
                    const isToday = dayStr === today;
                    const isSel = dayStr === selectedDay;
                    const isWeekend = idx % 7 === 5 || idx % 7 === 6;
                    const chipCls = (s: CalendarSession) => {
                      if (s.state === 'cancelled') return 'ao-chip ao-chip--cancelled';
                      if (!s.published) return 'ao-chip ao-chip--draft';
                      if (s.missing_register) return 'ao-chip ao-chip--warn';
                      const sp = `${s.sport ?? ''} ${s.title ?? ''}`.toLowerCase();
                      if (sp.includes('swim') || sp.includes('aqua') || sp.includes('سباح')) return 'ao-chip ao-chip--sky';
                      if (sp.includes('foot') || sp.includes('soccer') || sp.includes('كرة')) return 'ao-chip';
                      return 'ao-chip ao-chip--indigo';
                    };
                    return (
                      <div
                        key={dayStr}
                        className={`ao-cal-cell${!inMonth ? ' ao-cal-cell--outside' : ''}${isWeekend ? ' ao-cal-cell--weekend' : ''}${isToday ? ' ao-cal-cell--today' : ''}${isSel ? ' ao-cal-cell--selected' : ''}`}
                        onClick={() => setSelectedDay(dayStr)}
                      >
                        <div className="ao-cal-day-num">
                          {isToday ? <span className="ao-today-pill"><bdi>{Number(dayStr.slice(-2))}</bdi></span> : <span><bdi>{Number(dayStr.slice(-2))}</bdi></span>}
                          {dayItems.length > 0 && <span style={{ fontSize: 10, color: 'var(--ao-muted)' }}><bdi>{dayItems.length}</bdi></span>}
                        </div>
                        {dayItems.slice(0, 3).map(s => (
                          <button
                            key={`${s.program}:${s.day}`}
                            type="button"
                            className={chipCls(s)}
                            data-occurrence={`${s.program}:${s.day}`} data-state={s.state} aria-pressed={selectedSession?.program === s.program && selectedSession.day === s.day}
                            onClick={e => { e.stopPropagation(); selectSession(s); }}
                          >
                            <bdi>{sessionTime(locale, s.timezone, s.starts_at, s.ends_at).time}</bdi> {s.title}
                          </button>
                        ))}
                        {dayItems.length > 3 && (
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--ao-muted)' }}>+{dayItems.length - 3} {t('more', 'أخرى')}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* WEEK 7-DAY BOARD */}
            {mode === 'week' && (
              <div className="ao-week-grid">
                {weekDays.map(dayStr => {
                  const dayItems = filtered.filter(s => s.date === dayStr);
                  const weekCls = (s: CalendarSession) => {
                    if (s.state === 'cancelled') return 'ao-week-card ao-week-card--cancelled';
                    if (!s.published) return 'ao-week-card ao-week-card--draft';
                    if (s.missing_register) return 'ao-week-card ao-week-card--warn';
                    const sp = `${s.sport ?? ''} ${s.title ?? ''}`.toLowerCase();
                    if (sp.includes('swim') || sp.includes('aqua') || sp.includes('سباح')) return 'ao-week-card ao-week-card--sky';
                    if (sp.includes('foot') || sp.includes('soccer') || sp.includes('كرة')) return 'ao-week-card';
                    return 'ao-week-card ao-week-card--indigo';
                  };
                  return (
                    <div key={dayStr} className="ao-week-col">
                      <div className="ao-week-head">
                        <span><bdi>{dayStr.slice(5)}</bdi></span>
                        {dayStr === today && <span className="ao-today-pill">{t('Today', 'اليوم')}</span>}
                      </div>
                      {dayItems.length === 0 ? (
                        <span style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{t('No sessions', 'لا توجد حصص')}</span>
                      ) : dayItems.map(s => (
                        <button key={`${s.program}:${s.day}`} type="button" className={weekCls(s)} onClick={() => selectSession(s)}>
                          <strong style={{ fontSize: 12 }}><bdi>{s.title}</bdi></strong>
                          <span style={{ fontSize: 11, color: 'var(--ao-muted)' }}><bdi>{sessionTime(locale, s.timezone, s.starts_at, s.ends_at).time}</bdi> · {s.branch}</span>
                          <span className={`ao-pill ao-pill--${s.state === 'cancelled' ? 'bad' : !s.published ? 'neutral' : s.missing_register ? 'warn' : 'ok'}`} style={{ marginTop: 2 }}>
                            {s.state === 'cancelled' ? t('Cancelled', 'ملغى') : !s.published ? t('Unpublished', 'مسودة') : s.missing_register ? t('Missing register', 'سجل مفقود') : t('Published', 'منشور')}
                          </span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            {/* DAY TIMELINE */}
            {mode === 'day' && (
              dayTimelineRows.length === 0 ? (
                <div className="ao-empty">{t('No sessions match this day or filter.', 'لا توجد حصص مطابقة لهذا اليوم أو التصفية.')}</div>
              ) : (
                <div className="ao-list">
                  {dayTimelineRows.map(s => (
                    <button key={`${s.program}:${s.day}`} type="button" className="ao-row" onClick={() => selectSession(s)}>
                      <div className="ao-row-left">
                        <div className="ao-time-box">
                          <div className="ao-time-main"><bdi>{sessionTime(locale, s.timezone, s.starts_at, s.ends_at).time}</bdi></div>
                          <div className="ao-time-sub"><bdi>{s.date.slice(5)}</bdi></div>
                        </div>
                        <div>
                          <div className="ao-row-title"><bdi>{s.title}</bdi></div>
                          <div className="ao-row-sub">{s.branch} · {ar ? s.sport_ar : s.sport}{s.roster_count != null ? ` · ${s.roster_count}${s.capacity ? `/${s.capacity}` : ''}` : ''}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`ao-pill ao-pill--${s.state === 'cancelled' ? 'bad' : !s.published ? 'neutral' : 'ok'}`}>
                          {s.state === 'cancelled' ? t('Cancelled', 'ملغى') : !s.published ? t('Unpublished', 'مسودة') : t('Published', 'منشور')}
                        </span>
                        {s.missing_register && <span className="ao-pill ao-pill--warn">{t('Missing register', 'سجل مفقود')}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )
            )}

            {hasMore && cursor && (
              <div style={{ padding: '12px 18px', borderTop: '1px solid var(--ao-border)', display: 'flex', justifyContent: 'center' }}>
                <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => void loadPeriod(periodAnchor, cursor)}>
                  {t('Load more sessions', 'تحميل المزيد من الحصص')}
                </button>
              </div>
            )}
          </section>

          {/* SCHEDULE INTELLIGENCE BRIEFING PANEL */}
          <aside className="ao-panel">
            <div className="ao-panel-head">
              <div>
                <h2>{selectedDay ? t('Selected date', 'التاريخ المحدد') : t('Schedule intelligence', 'تحليل الجدول')}</h2>
                <p><bdi>{selectedDay ?? `${projection.from} → ${projection.to}`}</bdi>{hasMore ? ` · ${t('Loaded page only', 'الصفحة المحمّلة فقط')}` : ''}</p>
              </div>
              {selectedDay && (
                <button type="button" className="ao-btn ao-btn--sm" onClick={() => setSelectedDay(null)}>
                  {t('All period', 'كل الفترة')}
                </button>
              )}
            </div>

            <div className="ao-panel-body">
              <div className="ao-brief-hero">
                <div className="ao-hero-top">
                  <span>{t('Sessions in scope', 'التدريبات ضمن النطاق')}</span>
                  <span className="ao-hero-badge"><bdi>{activeMonth}</bdi></span>
                </div>
                <div className="ao-hero-val"><bdi>{briefingScope.length}</bdi></div>
                {barBuckets.length > 0 && (
                  <div className="ao-brief-bars" aria-hidden="true">
                    {barBuckets.map(b => (
                      <div key={b.day} className="ao-brief-col">
                        <span>{b.count}</span>
                        <div className="ao-brief-bar" style={{ height: `${Math.round(b.pct * 0.34)}px`, opacity: b.count ? 1 : 0.22 }} />
                        <span>{b.day}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ao-kv-grid">
                <div className="ao-kv">
                  <div className="ao-kv-k">{t('Scheduled hours', 'الساعات المجدولة')}</div>
                  <div className="ao-kv-v"><bdi>{loadStats.hours == null ? '—' : `${loadStats.hours.toFixed(1)}h`}</bdi></div>
                </div>
                <div className="ao-kv">
                  <div className="ao-kv-k">{t('Roster / capacity', 'القائمة / السعة')}</div>
                  <div className="ao-kv-v"><bdi>{loadStats.places ?? '—'} / {loadStats.capacity ?? '—'}</bdi></div>
                </div>
                <div className="ao-kv">
                  <div className="ao-kv-k">{t('Unpublished / draft', 'مسودة / غير منشور')}</div>
                  <div className="ao-kv-v"><bdi>{unpublishedCount}</bdi></div>
                </div>
                <div className="ao-kv">
                  <div className="ao-kv-k">{t('Missing register', 'سجل حضور مفقود')}</div>
                  <div className="ao-kv-v"><bdi>{missingCount}</bdi></div>
                </div>
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>
                {t('Hours and places exclude cancellations. Exception indicators reflect the loaded period only and are read-only.', 'لا تشمل الساعات والمقاعد التدريبات الملغاة. مؤشرات الاستثناءات تعكس الفترة المحمّلة فقط وهي للعرض فقط.')}
              </div>

              {selectedDay && (
                <div style={{ borderTop: '1px solid var(--ao-border)', paddingTop: 12, display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 12.5 }}>{t('Sessions on', 'حصص يوم')} <bdi>{selectedDay}</bdi></strong>
                    <button type="button" className="ao-btn ao-btn--sm" onClick={() => setMode('day')}>{t('Open day', 'فتح اليوم')}</button>
                  </div>
                  {briefingScope.length === 0 ? (
                    <div className="ao-row-sub">{t('No sessions on this date.', 'لا توجد حصص في هذا التاريخ.')}</div>
                  ) : (
                    <div className="ao-list">
                      {briefingScope.map(s => (
                        <button key={`ag:${s.program}:${s.day}`} type="button" className="ao-row" style={{ paddingInline: 0 }} onClick={() => selectSession(s)}>
                          <div>
                            <div className="ao-row-title"><bdi>{s.title}</bdi></div>
                            <div className="ao-row-sub"><bdi>{sessionTime(locale, s.timezone, s.starts_at, s.ends_at).time}</bdi> · {s.branch}</div>
                          </div>
                          <span className={`ao-pill ao-pill--${s.missing_register ? 'warn' : !s.published ? 'neutral' : s.state === 'cancelled' ? 'bad' : 'ok'}`}>
                            {s.missing_register ? t('Missing', 'مفقود') : !s.published ? t('Draft', 'مسودة') : s.state === 'cancelled' ? t('Cancelled', 'ملغى') : t('OK', 'جاهز')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* RIGHT-SIDE SESSION INSPECTOR DRAWER */}
      <OwnerDrawer
        open={Boolean(selectedSession)}
        dirty={inlineDirty}
        onClose={() => selectSession(null)}
        eyebrow={t('Session inspector', 'معاينة الحصة')}
        title={selectedSession?.title ?? ''}
        subtitle={selectedSession ? `${selectedSession.date} · ${sessionTime(locale, selectedSession.timezone, selectedSession.starts_at, selectedSession.ends_at).time} · ${selectedSession.branch}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close inspector', 'إغلاق المعاينة')}
        footer={selectedSession ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {editMode && sessionPlan && !sessionPlan.published && !sessionPlan.canceled && !sessionPlan.attendance_locked && (
              <button type="button" className="ao-btn ao-btn--primary" style={{ width: '100%' }} disabled={planBusy} onClick={() => void saveInlinePlan()}>
                {planBusy ? <><span className="ao-spin" /> {t('Saving…', 'جارٍ الحفظ…')}</> : t('Save coach & roster', 'حفظ المدرب والقائمة')}
              </button>
            )}
            {selectedSession.published && selectedSession.state !== 'cancelled' && (
              <Link onClick={event => { guardDeparture(event); if (!event.defaultPrevented) rememberDeparture(selectedSession); }} href={`${base}/attendance/${selectedSession.id}#from=${selectedSession.date}&return=calendar`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
                {t('Open attendance register →', 'فتح سجل الحضور ←')}
              </Link>
            )}
            <Link onClick={event => { guardDeparture(event); if (!event.defaultPrevented) rememberDeparture(selectedSession); }} href={`${base}/programs/${selectedSession.program}/${selectedSession.day}?from=${selectedSession.date}&return=calendar`} className="ao-btn">
              {t('Open this date', 'فتح هذا التاريخ')}
            </Link>
            <Link onClick={guardDeparture} href={`${base}/programs/${selectedSession.program}`} className="ao-btn" style={{ width: '100%' }}>
              {t('Open program workflow', 'فتح مسار البرنامج')}
            </Link>
            {selectedSession.published && selectedSession.state !== 'cancelled' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <Link href={`${base}/development`} className="ao-btn" style={{ textAlign: 'center' }}>
                  {t('Review queue', 'قائمة المراجعة')}
                </Link>
                <Link href={`${base}/class-media/${selectedSession.id}`} className="ao-btn" style={{ textAlign: 'center' }}>
                  {t('Class media', 'صور الحصة')}
                </Link>
              </div>
            )}
            {selectedSession.state !== 'cancelled' && !selectedSession.published && !sessionPlan?.attendance_locked && (
              <Link href={`${base}/programs/${selectedSession.program}/${selectedSession.day}/change`} className="ao-btn" style={{ width: '100%' }}>
                {t('Change or cancel session', 'تعديل أو إلغاء الحصة')}
              </Link>
            )}
          </div>
        ) : undefined}
      >
        {selectedSession && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selectedSession.state === 'cancelled' ? t('Cancelled', 'ملغى') : selectedSession.published ? t('Published', 'منشور') : t('Draft', 'مسودة')}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Coach', 'المدرب')}</div><div className="ao-kv-v">{sessionPlan?.trainer?.name ?? (planLoading ? '…' : t('Unassigned', 'غير معين'))}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Roster / capacity', 'القائمة / السعة')}</div><div className="ao-kv-v"><bdi>{sessionPlan?.count ?? selectedSession.roster_count ?? '—'}{(sessionPlan?.capacity ?? selectedSession.capacity) ? ` / ${sessionPlan?.capacity ?? selectedSession.capacity}` : ''}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sport', 'الرياضة')}</div><div className="ao-kv-v">{ar ? selectedSession.sport_ar : selectedSession.sport}</div></div>
            </div>

            {selectedSession.missing_register && (
              <div className="ao-alert">
                <strong>{t('Attendance alert · Missing register', 'تنبيه حضور · سجل الحضور مفقود')}</strong>
                <div style={{ marginTop: 4 }}>{t('Open the attendance register below to record player marks.', 'افتح سجل الحضور أدناه لتسجيل حضور اللاعبين.')}</div>
              </div>
            )}

            {!selectedSession.published && selectedSession.state !== 'cancelled' && (
              <div className="ao-alert">
                <strong>{t('Unpublished draft', 'مسودة غير منشورة')}</strong>
                <div style={{ marginTop: 4 }}>{t('Assign coach & roster below, then publish in the Program Workflow so coaches and families can see it.', 'عيّن المدرب والقائمة أدناه ثم انشر الحصة من مسار البرنامج.')}</div>
              </div>
            )}

            {/* Auto-loaded Enrolled Players & Inline Draft Editor */}
            <div className="ao-kv" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="ao-kv-k">
                  {t('Who is in this session', 'المسجلون في هذه الحصة')} ({sessionPlan?.players.length ?? 0})
                </div>
                {sessionPlan && !sessionPlan.published && !sessionPlan.canceled && !sessionPlan.attendance_locked && !editMode && (
                  <button type="button" className="ao-btn ao-btn--primary ao-btn--sm" onClick={openInlineEdit}>
                    {t('Edit coach & roster', 'تعديل المدرب والقائمة')}
                  </button>
                )}
              </div>

              {planLoading ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  <div className="ao-skel" style={{ height: 32 }} />
                  <div className="ao-skel" style={{ height: 32 }} />
                </div>
              ) : !sessionPlan ? (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                  {t('Roster preview is unavailable offline or for this scope.', 'معاينة القائمة غير متاحة حالياً.')}
                </div>
              ) : (
                <>
                  {editMode && (
                    <div style={{ display: 'grid', gap: 8, paddingBottom: 10, borderBottom: '1px solid var(--ao-border)' }}>
                      <label className="ao-field">
                        <span>{t('Max players', 'الحد الأقصى')}</span>
                        <input type="number" min={1} max={200} className="ao-input" value={editCap} onChange={e => setEditCap(e.target.value)} />
                      </label>
                      <div className="ao-kv-k">{t('Change coach', 'تغيير المدرب')}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                        <strong>{editTrainer?.name ?? t('Unassigned', 'غير معين')}</strong>
                        {editTrainer && <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setEditTrainer(null)}>×</button>}
                      </div>
                      <input
                        className="ao-input"
                        placeholder={t('Instant search coach…', 'بحث فوري عن مدرب…')}
                        value={trainerQ}
                        onChange={e => setTrainerQ(e.target.value)}
                      />
                      {trainerLoaded && trainerChoices.length === 0 && (
                        <div style={{ display: 'grid', gap: 6, fontSize: 12, color: 'var(--ao-muted)' }}>
                          <span>{t('No eligible active coach in this branch yet.', 'لا يوجد مدرب نشط مؤهل في هذا الفرع بعد.')}</span>
                          <Link href={`${base}/staff`} className="ao-btn ao-btn--sm" style={{ width: 'fit-content' }}>
                            {t('+ Appoint a coach in Staff & Trainers →', '+ تعيين مدرب في قسم المدربين ←')}
                          </Link>
                        </div>
                      )}
                      {trainerChoices
                        .filter(c => !trainerQ.trim() || c.name.toLowerCase().includes(trainerQ.trim().toLowerCase()))
                        .slice(0, 6)
                        .map(c => (
                        <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setEditTrainer(c)}>
                          <span>{c.name}</span><span>{editTrainer?.id === c.id ? '✓' : t('Select', 'اختيار')}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {sessionPlan.players.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                      {t('No players enrolled in this session yet.', 'لا يوجد لاعبون مسجلون في هذه الحصة بعد.')}
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: 6 }}>
                      {sessionPlan.players.map(pl => {
                        const removing = removeIds.includes(pl.id);
                        const initials = pl.name.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'PL';
                        return (
                          <div key={pl.id} className="ao-enrolled-row">
                            <div className="ao-enrolled-left">
                              <span className="ao-mini-avatar" aria-hidden="true">{initials}</span>
                              <span style={{ fontWeight: 600, textDecoration: removing ? 'line-through' : undefined, opacity: removing ? 0.55 : 1 }}>
                                <bdi>{pl.name}</bdi>
                              </span>
                            </div>
                            {editMode && (
                              <button
                                type="button"
                                className="ao-btn ao-btn--ghost ao-btn--sm"
                                onClick={() => setRemoveIds(prev => prev.includes(pl.id) ? prev.filter(x => x !== pl.id) : [...prev, pl.id])}
                              >
                                {removing ? t('Undo', 'تراجع') : t('Remove', 'إزالة')}
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {sessionPlan.more && selectedSession && (
                        <button
                          type="button"
                          className="ao-btn ao-btn--sm"
                          disabled={planLoading}
                          onClick={async () => {
                            const lastId = sessionPlan.players.at(-1)?.id ?? null;
                            if (!lastId) return;
                            setPlanLoading(true);
                            try {
                              const next = await planPost<DatePlan>({
                                action: 'read',
                                program: selectedSession.program,
                                day: selectedSession.day,
                                after: lastId,
                              });
                              setSessionPlan(prev => prev ? { ...next, players: [...prev.players, ...next.players] } : next);
                            } finally {
                              setPlanLoading(false);
                            }
                          }}
                        >
                          {t('Load more enrolled players', 'تحميل المزيد من اللاعبين')}
                        </button>
                      )}
                    </div>
                  )}

                  {editMode && (
                    <div style={{ display: 'grid', gap: 8, paddingTop: 8, borderTop: '1px solid var(--ao-border)' }}>
                      <div className="ao-kv-k">{t('Add players', 'إضافة لاعبين')}</div>
                      <input
                        className="ao-input"
                        placeholder={t('Instant search player…', 'بحث فوري عن لاعب…')}
                        value={playerQ}
                        onChange={e => setPlayerQ(e.target.value)}
                      />
                      {addPlayers.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {addPlayers.map(pl => (
                            <button key={pl.id} type="button" className="ao-fpill" onClick={() => setAddPlayers(prev => prev.filter(x => x.id !== pl.id))}>
                              + {pl.name} ×
                            </button>
                          ))}
                        </div>
                      )}
                      {playerChoices
                        .filter(c => !sessionPlan.players.some(p => p.id === c.id) && !addPlayers.some(a => a.id === c.id))
                        .filter(c => !playerQ.trim() || c.name.toLowerCase().includes(playerQ.trim().toLowerCase()))
                        .slice(0, 6)
                        .map(c => (
                          <button key={c.id} type="button" className="ao-btn ao-btn--sm" style={{ justifyContent: 'space-between' }} onClick={() => setAddPlayers(prev => [...prev, c])}>
                            <span>{c.name}</span><span>+ {t('Add', 'إضافة')}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
