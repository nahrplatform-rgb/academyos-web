'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react';
import { addCivilDays, formatCount, formatQuantity, isCivilDay, sessionTime, shiftMonth } from '@/lib/experience-format';
import {
  apexBriefings, apexCalendarMetrics, apexGroups, apexMonthModes, apexPeriods, apexResources, calendarDays,
  calendarException, calendarTimeBounds, emptyApexFilters, filterApexCalendar, occurrenceKey,
  timedCalendarSlots, trainerConflicts,
  type ApexBriefing, type ApexFilters, type ApexGroup, type ApexMonthMode, type ApexPeriod,
} from '@/lib/apex-calendar';
import { ownerSessionSourceSuffix } from '@/lib/owner-session-navigation';
import type { CalendarProjection, CalendarSession } from '@/lib/experience-projections';
import type { DatePlan } from '@/lib/planning';
import WorkspaceSeparator from './workspace-separator';
import CalendarRoster from './apex-calendar-roster';
import { ApexAppearanceStudio, type useApexAppearance } from './apex-calendar-appearance';
import { RegisterAccountControl } from './register-account-context';
import type { NavigationItem } from './workspace-shell';

const AttendanceWorkspace = dynamic(() => import('./attendance-workspace'));

type Panel = { kind: 'briefing' } | { kind: 'day'; day: string } |
  { kind: 'session' | 'attendance' | 'roster' | 'gallery' | 'history'; key: string } |
  { kind: 'trainer' | 'assignments'; key: string; day?: string } |
  { kind: 'exceptions' | 'workload'; day?: string };

type Options = { group: ApexGroup; month: ApexMonthMode; zoom: number; filters: ApexFilters };
type SavedView = { options: Options; period: ApexPeriod; day: string; query: string };
type SavedPanel = { trail: Panel[]; index: number; visible: boolean; sheet: boolean; pinned: boolean; expanded: boolean; width: number; brief: ApexBriefing };
type Props = {
  locale: string;
  base: string;
  scope: string;
  appearance: ReturnType<typeof useApexAppearance>;
  navigation: NavigationItem[];
  account: ReactNode;
  academy: string;
  registerDeviceSubject?: string;
  focusAllowed: boolean;
  period: ApexPeriod;
  day: string;
  data: CalendarProjection | null;
  selected: CalendarSession | null;
  query: string;
  busy: boolean;
  checking: boolean;
  offline: boolean;
  previous: boolean;
  paged: boolean;
  refreshDisabled: boolean;
  classMedia: boolean;
  notices: ReactNode;
  searchRef: Ref<HTMLInputElement>;
  refreshRef: Ref<HTMLButtonElement>;
  resultsRef: Ref<HTMLDivElement>;
  headerRef: Ref<HTMLElement>;
  changePeriod: (period: ApexPeriod, day?: string) => void;
  changeDate: (day: string) => void;
  changeQuery: (query: string) => void;
  select: (item: CalendarSession | null) => void;
  openDate: (item: CalendarSession) => string;
  readRoster: (item: CalendarSession, after: string | null, signal: AbortSignal) => Promise<DatePlan>;
  paginate: (next: boolean) => void;
  refresh: () => void;
};

const defaults: Options = { group: 'sessions', month: 'schedule', zoom: 1, filters: emptyApexFilters };
const initialPanel: Panel = { kind: 'briefing' };

function checkedOptions(value: Partial<Options> | undefined): Options {
  return {
    group: value?.group && apexGroups.includes(value.group) ? value.group : 'sessions',
    month: value?.month && apexMonthModes.includes(value.month) ? value.month : 'schedule',
    zoom: typeof value?.zoom === 'number' && value.zoom >= .75 && value.zoom <= 2 ? value.zoom : 1,
    filters: {
      branch: typeof value?.filters?.branch === 'string' ? value.filters.branch.slice(0, 200) : '',
      trainer: typeof value?.filters?.trainer === 'string' ? value.filters.trainer.slice(0, 40) : '',
      exceptions: value?.filters?.exceptions === true,
    },
  };
}

function readView(scope: string, suffix: 'active' | 'saved'): SavedView | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(`academyos:apex-calendar:${scope}:${suffix}`) ?? 'null');
    return data && isCivilDay(data.day) && apexPeriods.includes(data.period) && typeof data.query === 'string'
      ? { day: data.day, period: data.period, query: data.query.slice(0, 80), options: checkedOptions(data.options) } : null;
  } catch {
    return null;
  }
}

function writeView(scope: string, suffix: 'active' | 'saved', value: SavedView) {
  try {
    sessionStorage.setItem(`academyos:apex-calendar:${scope}:${suffix}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isPanel(value: unknown): value is Panel {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  const panel = value as Panel;
  if (panel.kind === 'briefing') return true;
  if (panel.kind === 'day') return isCivilDay(panel.day);
  if (panel.kind === 'exceptions' || panel.kind === 'workload') return panel.day == null || isCivilDay(panel.day);
  if (!('key' in panel) || typeof panel.key !== 'string') return false;
  const id = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
  if (panel.kind === 'trainer' || panel.kind === 'assignments') return id.test(panel.key) && (panel.day == null || isCivilDay(panel.day));
  if (!['session', 'attendance', 'roster', 'gallery', 'history'].includes(panel.kind)) return false;
  const [program, day, extra] = panel.key.split(':');
  return id.test(program) && isCivilDay(day) && extra === undefined;
}

function readPanel(scope: string): SavedPanel | null {
  try {
    const panel: Partial<SavedPanel> | null = JSON.parse(sessionStorage.getItem(`academyos:apex-calendar:${scope}:context`) ?? 'null');
    if (!panel || !Array.isArray(panel.trail) || !panel.trail.length || panel.trail.length > 12 || !panel.trail.every(isPanel)) return null;
    return {
      trail: panel.trail,
      index: typeof panel.index === 'number' && Number.isInteger(panel.index) && panel.index >= 0 && panel.index < panel.trail.length ? panel.index : 0,
      visible: panel.visible !== false, sheet: panel.sheet === true, pinned: panel.pinned === true, expanded: panel.expanded === true,
      width: typeof panel.width === 'number' && panel.width >= 280 && panel.width <= 520 ? panel.width : 340,
      brief: panel.brief && apexBriefings.includes(panel.brief) ? panel.brief : 'overview',
    };
  } catch {
    return null;
  }
}

const glyphs = {
  left: 'm15 18-6-6 6-6',
  down: 'm6 9 6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  moon: 'M20.9 13.4A9.5 9.5 0 0 1 10.6 3.1 9.4 9.4 0 1 0 20.9 13.4Z',
  sun: 'M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1m0-14.2L17 7M7 17l-2.1 2.1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  right: 'm9 18 6-6-6-6',
  search: 'M20 20l-4.5-4.5m2.5-4.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  panel: 'M4 5h16v14H4z M14 5v14',
  pin: 'M12 16v5m-4-9 2-3V5h4v4l2 3v2H8v-2Z',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  close: 'm6 6 12 12M18 6 6 18',
  calendar: 'M4 6h16v14H4z M4 10h16M8 3v5m8-5v5',
  adjust: 'M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4',
  group: 'M3 20v-2a5 5 0 0 1 10 0v2m4-6a4 4 0 0 1 4 4v2M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-3a4 4 0 0 1 0 7',
  chart: 'M4 4v16h16M8 15l4-4 3 2 5-5',
  refresh: 'M19 9a7 7 0 1 0 1 7m-1-7V4m0 5h-5',
} as const;

function Glyph({ name }: { name: keyof typeof glyphs }) {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]}/></svg>;
}

function Tool({ name, label, onClick, disabled, pressed }: {
  name: keyof typeof glyphs; label: string; onClick: () => void; disabled?: boolean; pressed?: boolean;
}) {
  return <button type="button" className="ax-icon" aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed}><Glyph name={name}/></button>;
}

export default function ApexCalendarStudio(props: Props) {
  const {
    locale, base, scope, appearance, navigation, account, academy, registerDeviceSubject, focusAllowed,
    period, day, data, selected, query, busy, checking, offline, previous, paged,
    refreshDisabled, classMedia, notices, searchRef, refreshRef, resultsRef, headerRef,
    changePeriod, changeDate, changeQuery, select, openDate, readRoster, paginate, refresh,
  } = props;
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const i18n = ar ? 'ar-EG' : 'en-GB';
  const n = (value: number) => formatCount(locale, value);
  const notation = new Intl.NumberFormat(i18n, { maximumFractionDigits: 1 });
  const hours = (minutes: number) => `${notation.format(minutes / 60)} ${t('h', 'س')}`;
  const dateLabel = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n, { ...options, timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
  const shortDate = (value: string) => dateLabel(value, { day: 'numeric', month: 'short' });
  const longDate = (value: string) => dateLabel(value, { weekday: 'long', day: 'numeric', month: 'long' });
  const periodLabels = { day: t('Day', 'يوم'), week: t('Week', 'أسبوع'), month: t('Month', 'شهر'), agenda: t('Agenda', 'الأجندة') };
  const groupLabels = {
    sessions: t('Sessions', 'التدريبات'), trainers: t('Trainers', 'المدربون'), branches: t('Branches', 'الفروع'),
    programs: t('Programs', 'البرامج'), sports: t('Sports', 'الرياضات'),
  };
  const monthLabels = { schedule: t('Schedule', 'الجدول'), workload: t('Workload', 'عبء العمل'), exceptions: t('Exceptions', 'الاستثناءات') };
  const briefLabels = { overview: t('Overview', 'نظرة عامة'), trainers: groupLabels.trainers, attention: t('Attention', 'يحتاج انتباهك'), activity: t('Activity', 'النشاط') };
  const [options, setOptions] = useState(defaults);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<SavedView | null>(null);
  const [message, setMessage] = useState('');
  const [brief, setBrief] = useState<ApexBriefing>('overview');
  const [trail, setTrail] = useState<Panel[]>([initialPanel]);
  const [trailIndex, setTrailIndex] = useState(0);
  const [panelVisible, setPanelVisible] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(340);
  const [narrow, setNarrow] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [panelOpener, setPanelOpener] = useState<HTMLElement | null>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const [returnSelection, setReturnSelection] = useState<string | null>(null);
  const [todayTab, setTodayTab] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [registerFocus, setRegisterFocus] = useState<{ id: string; from: string; href: string } | null>(null);
  const focusDialog = useRef<HTMLDialogElement>(null);
  const registerOpener = useRef<HTMLButtonElement | null>(null);
  const returnKey = `academyos:apex-calendar:${scope}:return-focus`;
  const panelId = useId();
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const drawer = useRef<HTMLDetailsElement>(null);
  const groupMenu = useRef<HTMLDetailsElement>(null);
  const workspaceMenu = useRef<HTMLDetailsElement>(null);
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const panelToggle = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    queueMicrotask(() => {
      if (!live) return;
      setOptions(readView(scope, 'active')?.options ?? defaults);
      setSaved(readView(scope, 'saved'));
      try {
        const key = sessionStorage.getItem(returnKey);
        setReturnSelection(isPanel({ kind: 'session', key }) ? key : null);
      } catch { /* Restoration remains optional when session storage is unavailable. */ }
      const context = readPanel(scope);
      if (context) {
        setTrail(context.trail);
        setTrailIndex(context.index);
        setPanelVisible(context.visible);
        setSheetOpen(context.sheet);
        setPinned(context.pinned);
        setExpanded(context.expanded);
        setWidth(context.width);
        setBrief(context.brief);
      }
      setReady(true);
    });
    return () => { live = false; };
  }, [scope, returnKey]);
  useEffect(() => {
    if (ready && isCivilDay(day)) writeView(scope, 'active', { day, period, query, options });
  }, [ready, scope, day, period, query, options]);
  useEffect(() => {
    if (!ready) return;
    try {
      const context: SavedPanel = { trail, index: trailIndex, visible: panelVisible, sheet: sheetOpen, pinned, expanded, width, brief };
      sessionStorage.setItem(`academyos:apex-calendar:${scope}:context`, JSON.stringify(context));
    } catch { /* Context remains usable with storage disabled. */ }
  }, [ready, scope, trail, trailIndex, panelVisible, sheetOpen, pinned, expanded, width, brief]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 850px)');
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const dialog = sheet.current;
    if (narrow && sheetOpen && data && dialog && !dialog.open) dialog.showModal();
    else if ((!narrow || !sheetOpen || !data) && dialog?.open) dialog.close();
  }, [narrow, sheetOpen, data]);
  useEffect(() => {
    const dialog = focusDialog.current;
    if (!dialog) return;
    if (registerFocus && focusAllowed && !dialog.open) dialog.showModal();
    if ((!registerFocus || !focusAllowed) && dialog.open) dialog.close();
    if (!focusAllowed && registerFocus) queueMicrotask(() => setRegisterFocus(null));
  }, [registerFocus, focusAllowed]);
  useEffect(() => {
    if (!focusRequest) return;
    const frame = requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);
  useEffect(() => {
    if (!returnSelection || !data) return;
    const frame = requestAnimationFrame(() => {
      try { sessionStorage.removeItem(returnKey); } catch { /* The current return can still restore focus. */ }
      setReturnSelection(null);
      const focused = document.activeElement;
      const defaultFocus = focused === document.body || focused?.id === 'main' || focused?.closest('.ax-context-sheet');
      if (selected && occurrenceKey(selected) === returnSelection && defaultFocus) {
        heading.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [data, selected, returnSelection, returnKey]);
  useEffect(() => {
    const find = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!document.querySelector('dialog[open]')) searchButton.current?.click();
      }
      if (event.key === 'Escape') {
        const open = [drawer.current, groupMenu.current, workspaceMenu.current].find(menu => menu?.open);
        if (open) {
          event.preventDefault();
          open.open = false;
          open.querySelector('summary')?.focus();
        }
      }
    };
    window.addEventListener('keydown', find);
    return () => window.removeEventListener('keydown', find);
  }, []);

  const checkedItems = useMemo(() => data?.items ?? [], [data]);
  const overlaps = useMemo(() => trainerConflicts(checkedItems), [checkedItems]);
  const projectedDays = data ? calendarDays(data.from, period === 'month' ? 42 : 7) : [];
  const days = period === 'day' && isCivilDay(day) ? [day] : projectedDays;
  const selectedDay = isCivilDay(day) ? day : data?.context.today ?? '';
  const periodItems = checkedItems.filter(item => days.includes(item.date));
  const rows = filterApexCalendar(periodItems, options.filters, query, overlaps);
  const monthRows = period === 'month' ? rows.filter(item => item.date.startsWith(selectedDay.slice(0, 7))) : rows;
  const rowByKey = new Map(checkedItems.map(item => [occurrenceKey(item), item]));
  const trainers = apexResources(checkedItems, 'trainers', ar).filter(row => row.key !== 'unknown');
  const branches = [...new Set(checkedItems.map(item => item.branch))];
  const activePanel = trail[trailIndex] ?? initialPanel;
  const entry: Panel = activePanel.kind === 'briefing' && selected ? { kind: 'session', key: occurrenceKey(selected) } : activePanel;
  const metricsPartial = data && (data.more || paged || checkedItems.length < data.total);
  const periodLabel = !isCivilDay(selectedDay) ? t('Training calendar', 'تقويم التدريب')
    : period === 'day' ? longDate(selectedDay)
      : period === 'month' ? dateLabel(selectedDay, { month: 'long', year: 'numeric' })
        : data ? `${shortDate(data.from)} – ${shortDate(data.to)}` : shortDate(selectedDay);
  const trainerMetadata = periodItems.some(item => item.trainer !== undefined);
  const filtering = Boolean(query || options.filters.branch || options.filters.trainer || options.filters.exceptions);
  const workspaces = navigation.filter(item => item.href.startsWith(base) && !item.current);
  const searchNeedle = searchText.trim().toLocaleLowerCase();
  const matchedLinks = workspaces.filter(item => item.label.toLocaleLowerCase().includes(searchNeedle)).slice(0, 6);
  const matchedSessions = searchNeedle ? filterApexCalendar(periodItems, emptyApexFilters, searchText, overlaps).slice(0, 6) : [];
  const todayLabel = t('Today', 'اليوم');

  function updateOptions(patch: Partial<Options>) {
    setOptions(current => ({ ...current, ...patch }));
  }

  function move(step: number) {
    if (!isCivilDay(selectedDay)) return;
    if (!pinned) resetBriefing();
    changeDate(period === 'month' ? shiftMonth(selectedDay, step) : addCivilDays(selectedDay, step * (period === 'day' ? 1 : 7)));
  }

  function resetBriefing() {
    setTrail([initialPanel]);
    setTrailIndex(0);
    setBrief('overview');
    select(null);
  }

  function choosePeriod(next: ApexPeriod) {
    if (next === period) return;
    const date = entry.kind === 'day' ? entry.day : selected?.date;
    if (!pinned) resetBriefing();
    changePeriod(next, date);
  }

  function openSearch() {
    setSearchText(query);
    searchDialog.current?.showModal();
    searchDialog.current?.querySelector('input')?.focus();
  }

  function applySearch() {
    changeQuery(searchText.trim());
    searchDialog.current?.close();
  }

  function syncSelection(panel: Panel) {
    if ('key' in panel && !['trainer', 'assignments'].includes(panel.kind)) select(rowByKey.get(panel.key) ?? null);
    else select(null);
  }

  function showPanel(panel: Panel, opener?: HTMLElement, root = false) {
    if (opener) setPanelOpener(current => root || !current ? opener : current);
    if (panel.kind === 'day') setBrief('overview');
    const history = root && !pinned ? [initialPanel, panel] : [...trail.slice(0, trailIndex + 1), panel];
    const next = history.slice(-12);
    setTrail(next);
    setTrailIndex(next.length - 1);
    setPanelVisible(true);
    setSheetOpen(true);
    syncSelection(panel);
    setFocusRequest(value => value + 1);
  }

  function selectHistory(index: number) {
    const next = trail[index];
    if (!next) return;
    setTrailIndex(index);
    syncSelection(next);
    setFocusRequest(value => value + 1);
  }

  function closePanel() {
    const key = selected ? occurrenceKey(selected) : '';
    setPanelVisible(false);
    setSheetOpen(false);
    setTrail([initialPanel]);
    setTrailIndex(0);
    select(null);
    requestAnimationFrame(() => {
      const current = panelOpener;
      const fallback = key ? stage.current?.querySelector<HTMLElement>(`[data-occurrence="${CSS.escape(key)}"]`) : null;
      (current?.isConnected && !current.closest('dialog') ? current : fallback ?? panelToggle.current)?.focus({ preventScroll: true });
    });
    setPanelOpener(null);
  }

  function togglePanel(target: HTMLElement | null) {
    if (narrow ? sheetOpen : panelVisible) closePanel();
    else {
      setPanelOpener(target);
      setPanelVisible(true);
      setSheetOpen(true);
      setFocusRequest(value => value + 1);
    }
  }

  function rememberView() {
    if (!isCivilDay(selectedDay)) return;
    const contents = { day: selectedDay, period, query, options };
    const stored = writeView(scope, 'saved', contents);
    if (stored) setSaved(contents);
    setMessage(stored ? t('Calendar view saved.', 'تم حفظ عرض التقويم.') : t('Could not save this view.', 'تعذّر حفظ هذا العرض.'));
  }

  function restoreView() {
    if (!saved || busy) return;
    setOptions(saved.options);
    changeQuery(saved.query);
    changePeriod(saved.period, saved.day);
    setMessage(t('Saved view restored.', 'تم استرجاع العرض المحفوظ.'));
  }

  function statusText(item: CalendarSession) {
    return { draft: t('Draft', 'مسودة'), published: t('Published', 'منشور'), moved: t('Moved', 'منقول'), cancelled: t('Cancelled', 'ملغى') }[item.state];
  }

  function status(item: CalendarSession) {
    return <span className="ax-pill" data-state={item.state}>{statusText(item)}</span>;
  }

  function eventTone(sport: string) {
    return /football|soccer/i.test(sport) ? 'glacier' : /athletic|fitness/i.test(sport) ? 'lilac' : 'signal';
  }

  function eventCard(item: CalendarSession, compact = false, style?: CSSProperties, month = false) {
    const key = occurrenceKey(item);
    const time = sessionTime(locale, item.timezone, item.starts_at, item.ends_at).time;
    const conflict = overlaps.has(key);
    const height = typeof style?.height === 'number' ? style.height : Infinity;
    const density = height < 37 ? 'short' : height < 59 ? 'tight' : 'full';
    const warning = conflict ? t('Overlap', 'تداخل') : item.state === 'cancelled' ? statusText(item) : '';
    const label = [item.title, time, statusText(item), conflict ? warning : ''].filter(Boolean).join(', ');
    return <button key={key} type="button" className={month ? 'ax-event ax-month-event' : compact ? 'ax-event compact' : 'ax-event'} style={style}
      data-occurrence={key} data-state={item.state} data-tone={eventTone(item.sport)} data-conflict={conflict || undefined}
      data-density={density} aria-label={label} aria-pressed={selected ? occurrenceKey(selected) === key : false}
      title={label} onClick={event => showPanel({ kind: 'session', key }, event.currentTarget, true)}>
      {month ? <span><bdi>{time.split(' – ')[0]}</bdi> · {item.title}{warning && <> · {warning}</>}</span> : <>
        {density !== 'short' && <small><bdi>{time}</bdi>{density === 'tight' && !warning && <> · {statusText(item)}</>}</small>}
        <strong>{density !== 'full' && warning ? `${warning} · ` : ''}{item.title}</strong>
        {density === 'full' && (!compact || warning) && <small>{item.trainer?.name || statusText(item)}
          {item.roster_count != null && item.capacity != null && <> · <bdi>{n(item.roster_count)}/{n(item.capacity)}</bdi></>}
          {warning && <> · {warning}</>}
        </small>}
      </>}
    </button>;
  }

  function dayButton(date: string, compact = false) {
    return <button type="button" className={compact ? 'ax-day-link compact' : 'ax-day-link'}
      aria-current={date === data?.context.today ? 'date' : undefined}
      aria-label={longDate(date)} onClick={event => showPanel({ kind: 'day', day: date }, event.currentTarget, true)}>
      {!compact && <small>{dateLabel(date, { weekday: 'short' })}</small>}
      <strong>{dateLabel(date, { day: 'numeric' })}</strong>
    </button>;
  }

  function agenda(items: CalendarSession[], withDate = true) {
    return <div className="ax-agenda-scroll"><table className="ax-agenda">
      <thead><tr>{[t('Time', 'الوقت'), t('Session', 'التدريب'), ...(withDate ? [t('Date', 'التاريخ')] : []), t('Trainer', 'المدرب'), t('Register', 'السجل')].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{items.map(item => <tr key={occurrenceKey(item)}>
        <td><bdi>{sessionTime(locale, item.timezone, item.starts_at, item.ends_at).time}</bdi></td>
        <td>{eventCard(item, true)}<small>{item.branch} · {ar ? item.sport_ar : item.sport}</small></td>
        {withDate && <td>{shortDate(item.date)}</td>}
        <td>{item.trainer?.name ?? (item.trainer === null ? t('Unassigned', 'بلا مدرب معيّن') : '—')}</td>
        <td>{item.register?.needs_marks ? <span className="ax-pill warn">{t('Needs marks', 'يحتاج تسجيل الحضور')}</span> : status(item)}</td>
      </tr>)}</tbody>
    </table></div>;
  }

  function timeGrid() {
    const bounds = calendarTimeBounds(rows);
    const step = 52 * options.zoom;
    const height = (bounds.last - bounds.first) * step;
    const ticks = Array.from({ length: bounds.last - bounds.first }, (_, index) => index + bounds.first);
    return <div className={days.length === 1 ? 'ax-time-grid single' : 'ax-time-grid'} style={{ '--ax-hour': `${step}px` } as CSSProperties}
      aria-label={period === 'day' ? t('Daily calendar', 'التقويم اليومي') : t('Weekly calendar', 'التقويم الأسبوعي')}>
      <div className="ax-time-label"><bdi>{data && selectedDay
        ? new Intl.DateTimeFormat(i18n, { timeZone: data.context.timezone, timeZoneName: 'shortOffset' }).formatToParts(new Date(`${selectedDay}T12:00:00Z`)).find(part => part.type === 'timeZoneName')?.value
        : t('Time', 'الوقت')}</bdi></div>
      {days.map(date => <div className="ax-time-head" key={date}>{dayButton(date)}</div>)}
      <div className="ax-time-axis" style={{ height }}>{ticks.map(tick => <span key={tick} style={{ insetBlockStart: (tick - bounds.first) * step }}><bdi>{`${String(tick).padStart(2, '0')}:00`}</bdi></span>)}</div>
      {days.map(date => <div key={date} className="ax-time-day" style={{ height }}>
        {timedCalendarSlots(rows.filter(item => item.date === date)).map(({ item, start, end, lane, lanes }) =>
          eventCard(item, false, {
            position: 'absolute', insetBlockStart: (start / 60 - bounds.first) * step + 2,
            height: Math.max(23, (end - start) / 60 * step - 4), insetInlineStart: `calc(${lane / lanes * 100}% + 2px)`,
            inlineSize: `calc(${100 / lanes}% - 4px)`,
          }))}
      </div>)}
    </div>;
  }

  function resources() {
    const lanes = apexResources(rows, options.group, ar);
    const daily = period === 'day';
    const bounds = calendarTimeBounds(rows);
    const span = (bounds.last - bounds.first) * 60;
    const ticks = Array.from({ length: Math.floor((bounds.last - bounds.first) / 2) + 1 }, (_, index) => index * 2 + bounds.first);
    return <div className="ax-resource" data-daily={daily} style={{
      '--ax-timeline-width': `${(bounds.last - bounds.first) * 61 * options.zoom}px`,
      '--ax-timeline-step': `${100 / (bounds.last - bounds.first)}%`,
    } as CSSProperties}>
      <div className="ax-resource-line ax-resource-heading">
        <strong className="ax-resource-name">{groupLabels[options.group]}</strong>
        {daily ? <div className="ax-resource-axis">{ticks.map(tick => <small key={tick} style={tick === bounds.last
          ? { insetInlineEnd: 3 } : { insetInlineStart: `calc(${(tick - bounds.first) * 60 / span * 100}% + 3px)` }}><bdi>{`${String(tick).padStart(2, '0')}:00`}</bdi></small>)}</div>
          : days.map(date => <div key={date} className="ax-resource-day">{dayButton(date)}</div>)}
      </div>
      {lanes.map(lane => {
        const positions = daily ? timedCalendarSlots(lane.items) : [];
        return <div className="ax-resource-line" key={lane.key}>
          <div className="ax-resource-name">
            <span className="ax-avatar" aria-hidden="true">{lane.name.split(' ').slice(0, 2).map(word => word[0]).join('')}</span>
            <span>{options.group === 'trainers' && !['unassigned', 'unknown'].includes(lane.key)
              ? <button className="ax-plain" type="button" onClick={event => showPanel({ kind: 'trainer', key: lane.key }, event.currentTarget, true)}>{lane.name}</button>
              : <strong>{lane.name}</strong>}
              <small>{formatQuantity(locale, lane.items.length, 'session')} · {hours(apexCalendarMetrics(lane.items).scheduledMinutes)}</small>
            </span>
          </div>
          {daily ? <div className="ax-resource-track" style={{ minHeight: positions.length ? Math.max(...positions.map(item => item.lanes)) * 72 + 10 : undefined }}>
            {positions.map(({ item, start, end, lane }) => eventCard(item, false, {
              position: 'absolute', insetInlineStart: `${(start - bounds.first * 60) / span * 100}%`,
              width: `${(end - start) / span * 100}%`, insetBlockStart: 8 + lane * 72, height: 62,
            }))}
          </div> : days.map(date => <div key={date} className="ax-resource-day">{lane.items.filter(item => item.date === date).map(item => eventCard(item, true))}</div>)}
        </div>;
      })}
    </div>;
  }

  function monthGrid() {
    const workloadMax = Math.max(1, ...days.map(date => apexCalendarMetrics(rows.filter(item => item.date === date)).scheduledMinutes));
    return <div className="ax-month" aria-label={t('Monthly calendar', 'التقويم الشهري')}>
      {days.slice(0, 7).map(date => <small className="ax-month-label" key={date}>{dateLabel(date, { weekday: 'short' })}</small>)}
      {days.map(date => {
        const items = rows.filter(item => item.date === date);
        const work = apexCalendarMetrics(items).scheduledMinutes;
        const exceptions = items.filter(item => calendarException(item, overlaps)).length;
        return <div className={date.startsWith(selectedDay.slice(0, 7)) ? 'ax-month-cell' : 'ax-month-cell adjacent-month'}
          data-selected={(entry.kind === 'day' ? entry.day : selectedDay) === date} key={date}
          style={options.month === 'workload' ? { background: `color-mix(in srgb,var(--ax-glacier) ${Math.round(55 * work / workloadMax)}%,var(--ax-paper))` } : undefined}>
          <div className="ax-month-head">{dayButton(date, true)}{items.length > 0 && <small>{formatQuantity(locale, items.length, 'session')}</small>}</div>
          {options.month === 'schedule' && <>{items.slice(0, 2).map(item => eventCard(item, true, undefined, true))}
            {items.length > 2 && <button className="ax-plain ax-month-more" type="button" onClick={event => showPanel({ kind: 'day', day: date }, event.currentTarget, true)}>+{n(items.length - 2)} {t('more', 'أخرى')}</button>}</>}
          {options.month === 'workload' && work > 0 && <button className="ax-plain ax-month-more" type="button" onClick={event => showPanel({ kind: 'day', day: date }, event.currentTarget, true)}>{hours(work)} {t('scheduled', 'مجدولة')}</button>}
          {options.month === 'exceptions' && exceptions > 0 && <button type="button" className="ax-pill warn" onClick={event => showPanel({ kind: 'exceptions', day: date }, event.currentTarget, true)}>{n(exceptions)} {t('exceptions', 'استثناءات')}</button>}
        </div>;
      })}
    </div>;
  }

  function related(title: string, subtitle: string, next: Panel, image: keyof typeof glyphs = 'calendar') {
    return <button type="button" className="ax-related" onClick={event => showPanel(next, event.currentTarget)}>
      <span className="ax-tile"><Glyph name={image}/></span><span><strong>{title}</strong><small>{subtitle}</small></span><Glyph name={ar ? 'left' : 'right'}/>
    </button>;
  }

  function sessionList(items: CalendarSession[]) {
    return items.length ? items.map(item => <div key={occurrenceKey(item)}>
      {related(item.title, `${shortDate(item.date)} · ${sessionTime(locale, item.timezone, item.starts_at, item.ends_at).time}`, { kind: 'session', key: occurrenceKey(item) })}
    </div>) : <p className="ax-muted">{t('No sessions in this view.', 'لا تدريبات في هذا العرض.')}</p>;
  }

  function trainerList(items: CalendarSession[], limit?: number, date?: string) {
    const list = apexResources(items.filter(item => item.trainer && item.state !== 'cancelled'), 'trainers', ar);
    return list.length ? list.slice(0, limit).map(lane => <div key={lane.key}>{related(lane.name,
      `${formatQuantity(locale, lane.items.length, 'session')} · ${hours(apexCalendarMetrics(lane.items).scheduledMinutes)} ${t('scheduled', 'مجدولة')}`,
      { kind: 'trainer', key: lane.key, day: date }, 'group')}</div>)
      : <p className="ax-muted">{trainerMetadata ? t('No assigned trainers in this view.', 'لا مدربين معيّنين في هذا العرض.') : t('Trainer assignments are unavailable in this view.', 'تعيينات المدربين غير متاحة في هذا العرض.')}</p>;
  }

  function panelTitle(panel: Panel) {
    if (panel.kind === 'day') return longDate(panel.day);
    if (panel.kind === 'briefing') return ({ day: t('Daily briefing', 'الملخص اليومي'), week: t('Weekly briefing', 'الملخص الأسبوعي'), month: t('Monthly briefing', 'الملخص الشهري'), agenda: t('Schedule briefing', 'ملخص الجدول') })[period];
    if (panel.kind === 'session') return rowByKey.get(panel.key)?.title ?? t('Session details', 'تفاصيل التدريب');
    return ({
      exceptions: t('Scheduling exceptions', 'استثناءات الجدولة'), workload: t('Trainer workload', 'عبء عمل المدربين'),
      trainer: t('Trainer', 'المدرب'), assignments: t('Assigned sessions', 'التدريبات المعيّنة'),
      attendance: t('Attendance', 'الحضور'), roster: t('Roster', 'قائمة اللاعبين'),
      gallery: t('Class photos', 'صور التدريب'), history: t('Session history', 'سجل التدريب'),
    })[panel.kind];
  }

  function briefing(panel: Extract<Panel, { kind: 'briefing' | 'day' }>) {
    const date = panel.kind === 'day' ? panel.day : undefined;
    const scoped = date ? rows.filter(item => item.date === date) : monthRows;
    const active = scoped.filter(item => item.state !== 'cancelled');
    const totals = apexCalendarMetrics(scoped);
    const exceptions = scoped.filter(item => calendarException(item, overlaps));
    const exceptionsIncomplete = active.some(item => item.trainer === undefined || (item.published && item.register === undefined));
    const counts = date || period === 'day'
      ? Array.from({ length: 6 }, (_, index) => ({
        label: `${String(8 + index * 2).padStart(2, '0')}`,
        value: active.filter(item => {
          const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: item.timezone }).format(new Date(item.starts_at)));
          return hour >= (index === 0 ? 0 : 8 + index * 2) && hour < (index === 5 ? 24 : 10 + index * 2);
        }).length,
      }))
      : period === 'month'
        ? Array.from({ length: 5 }, (_, index) => ({
          label: t(`W${index + 1}`, `أ${n(index + 1)}`),
          value: active.filter(item => Math.floor((Number(item.date.slice(-2)) - 1) / 7) === index).length,
        }))
        : days.map(value => ({ label: dateLabel(value, { weekday: 'short' }), day: value, value: active.filter(item => item.date === value).length }));
    const max = Math.max(1, ...counts.map(bar => bar.value));
    return <>
      <p className="ax-muted">{options.filters.branch || data?.context.branch_name || t('Current branch', 'الفرع الحالي')} · {metricsPartial ? t('Loaded page', 'الصفحة المحمّلة') : t('Current selection', 'الاختيار الحالي')}</p>
      <div className="ax-segment ax-brief-tabs" role="group" aria-label={t('Briefing views', 'عروض الملخص')}>
        {apexBriefings.map(tab => <button key={tab} type="button" aria-pressed={brief === tab} onClick={() => setBrief(tab)}>{briefLabels[tab]}</button>)}
      </div>
      {brief === 'overview' && <>
        <section className="ax-metric">
          <div className="ax-between"><span className="ax-eyebrow">{t('Scheduled activity', 'النشاط المجدول')}</span><Glyph name="chart"/></div>
          <strong className="ax-metric-number">{n(active.length)}</strong><small>{t('Sessions in scope', 'التدريبات ضمن النطاق')}</small>
          <div className="ax-bars" aria-label={t('Scheduled session counts', 'أعداد التدريبات المجدولة')}>{counts.map((bar, index) => {
            const label = `${bar.label} · ${formatQuantity(locale, bar.value, 'session')}`;
            const content = <><span style={{ height: `${Math.max(2, bar.value / max * 54)}px` }} data-highlight={index === counts.length - 2}/><small>{bar.label}</small></>;
            return 'day' in bar && bar.day
              ? <button type="button" key={bar.label} title={label} aria-label={label} onClick={event => showPanel({ kind: 'day', day: bar.day as string }, event.currentTarget)}>{content}</button>
              : <div key={bar.label} title={label} aria-label={label}>{content}</div>;
          })}</div>
        </section>
        <div className="ax-stats">
          <div><small>{t('Scheduled hours', 'الساعات المجدولة')}</small><strong>{hours(totals.scheduledMinutes)}</strong></div>
          <div><small>{t('Registers complete', 'السجلات المكتملة')}</small><strong>{totals.registerCount ? `${n(totals.completeRegisters)}/${n(totals.registerCount)}` : '—'}</strong></div>
        </div>
        <button type="button" className="ax-attention" onClick={event => showPanel({ kind: 'exceptions', day: date }, event.currentTarget)}>
          <strong>{exceptionsIncomplete && !exceptions.length
            ? t('Schedule review incomplete', 'مراجعة الجدول غير مكتملة')
            : `${n(exceptions.length)} ${t('sessions to review', 'تدريبات للمراجعة')}`}</strong>
          <small>{exceptionsIncomplete
            ? t('Some assignments or registers are unavailable.', 'بعض التعيينات أو السجلات غير متاحة.')
            : `${n(active.filter(item => item.trainer === null).length)} ${t('unassigned', 'بلا مدرب')} · ${n(active.filter(item => overlaps.has(occurrenceKey(item))).length)} ${t('overlapping', 'متداخلة')}`}</small>
          <Glyph name={ar ? 'left' : 'right'}/>
        </button>
        <div className="ax-between ax-panel-section"><h3>{t('Trainer workload', 'عبء عمل المدربين')}</h3>
          <button type="button" className="ax-plain ax-accent" onClick={event => showPanel({ kind: 'workload', day: date }, event.currentTarget)}>{t('See all', 'عرض الكل')}</button>
        </div>{trainerList(scoped, 3, date)}
        <h3 className="ax-panel-section">{date || period === 'day' ? t('Day agenda', 'أجندة اليوم') : t('Sessions in scope', 'التدريبات ضمن النطاق')}</h3>{sessionList(scoped.slice(0, 5))}
      </>}
      {brief === 'trainers' && trainerList(scoped, undefined, date)}
      {brief === 'attention' && sessionList(exceptions)}
      {brief === 'activity' && <>
        <p className="ax-muted">{t('Occupancy', 'نسبة الإشغال')} · {totals.occupancy == null ? '—' : `${notation.format(totals.occupancy)}%`}
          {totals.occupancy != null && totals.occupancySessions !== active.length && <> · {t('Known capacity only', 'السعة المعروفة فقط')}</>}
        </p>
        {sessionList(scoped.filter(item => item.state !== 'draft'))}
      </>}
      {date && <button type="button" className="ax-button ax-full" disabled={busy} onClick={() => { changePeriod('day', date); setSheetOpen(false); }}>{t('Open day view', 'فتح عرض اليوم')}</button>}
    </>;
  }

  function rememberContextReturn(event: MouseEvent<HTMLAnchorElement>, item: CalendarSession) {
    if (busy) {
      event.preventDefault();
      return;
    }
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    try { sessionStorage.setItem(returnKey, occurrenceKey(item)); } catch { /* The link remains usable without restoration. */ }
  }

  function registerLink(item: CalendarSession) {
    const href = `${base}/attendance/${item.id}${ownerSessionSourceSuffix('#', { returnTo: 'calendar', from: item.date })}`;
    return item.published && item.state !== 'cancelled' && !offline
      ? <>
        <button type="button" className="ax-button ax-primary ax-full" disabled={busy} onClick={event => {
          registerOpener.current = event.currentTarget;
          setRegisterFocus({ id: item.id, from: item.date, href });
        }}><Glyph name="expand"/>{t('Open register in Focus', 'فتح سجل الحضور في وضع التركيز')}</button>
        <Link prefetch={false} className="ax-button ax-full" href={href} aria-disabled={busy} onClick={event => rememberContextReturn(event, item)}>
          {t('Open full register', 'فتح سجل الحضور الكامل')}
        </Link>
      </>
      : <p className="ax-muted">{offline ? t('Connect to open the register.', 'اتصل بالإنترنت لفتح السجل.') : t('A current published session is required.', 'يلزم وجود تدريب منشور حاليًا.')}</p>;
  }

  function dateLink(item: CalendarSession) {
    return offline ? <p className="ax-muted">{t('Connect to open planning for this date.', 'اتصل بالإنترنت لفتح التخطيط لهذا التاريخ.')}</p>
      : <Link prefetch={false} className="ax-button ax-primary ax-full" href={openDate(item)} aria-disabled={busy} onClick={event => rememberContextReturn(event, item)}>{t('Open this date', 'فتح هذا التاريخ')}</Link>;
  }

  function panelContent(panel: Panel) {
    if (panel.kind === 'briefing' || panel.kind === 'day') return briefing(panel);
    if (panel.kind === 'exceptions') {
      const items = panel.day ? rows.filter(item => item.date === panel.day) : monthRows;
      return <>
        {items.some(item => item.state !== 'cancelled' && (item.trainer === undefined || (item.published && item.register === undefined))) &&
          <p className="ax-muted">{t('Only confirmed exceptions are shown. Some assignments or registers are unavailable.', 'تظهر الاستثناءات المؤكدة فقط. بعض التعيينات أو السجلات غير متاحة.')}</p>}
        {sessionList(items.filter(item => calendarException(item, overlaps)))}
      </>;
    }
    if (panel.kind === 'workload') return trainerList(panel.day ? rows.filter(item => item.date === panel.day) : monthRows, undefined, panel.day);
    if (panel.kind === 'trainer' || panel.kind === 'assignments') {
      const items = rows.filter(item => item.trainer?.id === panel.key && (!panel.day || item.date === panel.day) && item.state !== 'cancelled');
      if (panel.kind === 'assignments') return sessionList(items);
      return <><h3>{items[0]?.trainer?.name}</h3><div className="ax-stats"><div><small>{t('Scheduled sessions', 'التدريبات المجدولة')}</small><strong>{n(items.length)}</strong></div>
        <div><small>{t('Scheduled hours', 'الساعات المجدولة')}</small><strong>{hours(apexCalendarMetrics(items).scheduledMinutes)}</strong></div></div>
        {related(t('Schedule', 'الجدول'), t('Assigned sessions in this period', 'التدريبات المعيّنة في هذه الفترة'), { kind: 'assignments', key: panel.key, day: panel.day })}
        {!offline && <Link className="ax-button ax-full" prefetch={false} href={`${base}/trainer-compensation`}>{t('Arrival, coverage and compensation', 'الوصول والتغطية ومستحقات المدرب')}</Link>}
      </>;
    }
    const item = 'key' in panel ? rowByKey.get(panel.key) : undefined;
    if (!item) return <p role="status">{t('Session unavailable on this page.', 'التدريب غير متاح في هذه الصفحة.')}</p>;
    const time = sessionTime(locale, item.timezone, item.starts_at, item.ends_at);
    if (panel.kind === 'roster') return <CalendarRoster key={occurrenceKey(item)} item={item} locale={locale} base={base} offline={offline} read={readRoster}/>;
    if (panel.kind === 'attendance') return <>
      <div className="ax-stats">
        <div><small>{t('Roster', 'قائمة اللاعبين')}</small><strong>{item.register ? n(item.register.count) : '—'}</strong></div>
        <div><small>{t('Marked', 'تم التسجيل')}</small><strong>{item.register ? n(item.register.marked) : '—'}</strong></div>
      </div>{registerLink(item)}
    </>;
    if (panel.kind === 'gallery') return classMedia && item.published && item.state !== 'cancelled' && !offline
      ? <Link prefetch={false} className="ax-button ax-primary ax-full" href={`${base}/class-media/${item.id}`}>{t('Open class photos', 'فتح صور التدريب')}</Link>
      : <p className="ax-muted">{t('Class photos are unavailable for this session.', 'صور التدريب غير متاحة لهذا التدريب.')}</p>;
    if (panel.kind === 'history') return <>{status(item)}<p><bdi>{time.date} · {time.time}</bdi></p>
      <p className="ax-muted">{t('Current record state', 'حالة السجل الحالية')}</p>{dateLink(item)}</>;
    return <>
      <div className="ax-session-meta">{status(item)}<small><bdi>{time.date} · {time.time}</bdi></small></div>
      <dl className="ax-facts">
        <div><dt>{t('Time', 'الوقت')}</dt><dd><bdi>{time.time}</bdi><small>{item.timezone}</small></dd></div>
        <div><dt>{t('Location', 'الموقع')}</dt><dd>{item.branch}</dd></div>
        <div><dt>{t('Sport', 'الرياضة')}</dt><dd>{ar ? item.sport_ar : item.sport}</dd></div>
        <div><dt>{t('Assigned trainer', 'المدرب المعيّن')}</dt><dd>{item.trainer?.name ?? (item.trainer === null ? t('Unassigned', 'بلا مدرب معيّن') : t('Unavailable', 'غير متاح'))}</dd></div>
        <div><dt>{t('Class occupancy', 'إشغال التدريب')}</dt><dd><bdi>{item.roster_count == null ? '—' : n(item.roster_count)} / {item.capacity == null ? '—' : n(item.capacity)}</bdi></dd></div>
      </dl>
      {item.capacity != null && item.capacity > 0 && item.roster_count != null && <progress className="ax-progress" aria-label={t('Class occupancy', 'إشغال التدريب')} max={item.capacity} value={Math.min(item.capacity, item.roster_count)}/>}
      {item.trainer && related(item.trainer.name, t('Assigned trainer', 'المدرب المعيّن'), { kind: 'trainer', key: item.trainer.id }, 'group')}
      {related(t('Attendance', 'الحضور'), t('Register and current status', 'السجل والحالة الحالية'), { kind: 'attendance', key: occurrenceKey(item) })}
      {related(t('Roster', 'قائمة اللاعبين'), t('Players for this date', 'لاعبو هذا التاريخ'), { kind: 'roster', key: occurrenceKey(item) }, 'group')}
      {related(t('Class photos', 'صور التدريب'), t('Private session media', 'وسائط التدريب الخاصة'), { kind: 'gallery', key: occurrenceKey(item) })}
      {related(t('Session history', 'سجل التدريب'), t('Current record status', 'حالة السجل الحالية'), { kind: 'history', key: occurrenceKey(item) })}
      {item.state === 'cancelled' ? <p className="ax-muted">{t('Cancelled. Retained history stays available to the Owner.', 'ملغى. السجل المحفوظ متاح للمالك.')}</p> : dateLink(item)}
    </>;
  }

  function panelBody() {
    return <>
      <header className="ax-panel-top">
        <Tool name={ar ? 'right' : 'left'} label={t('Back in panel', 'رجوع في اللوحة')} onClick={() => selectHistory(trailIndex - 1)} disabled={!trailIndex}/>
        <Tool name={ar ? 'left' : 'right'} label={t('Forward in panel', 'تقدّم في اللوحة')} onClick={() => selectHistory(trailIndex + 1)} disabled={trailIndex >= trail.length - 1}/>
        <span className="ax-eyebrow ax-grow">{t('Context', 'السياق')}</span>
        {!narrow && <><Tool name="pin" label={t('Pin panel', 'تثبيت اللوحة')} onClick={() => setPinned(value => !value)} pressed={pinned}/>
          <Tool name="expand" label={t('Expand panel', 'توسيع اللوحة')} onClick={() => setExpanded(value => !value)} pressed={expanded}/></>}
        <Tool name="close" label={t('Close details', 'إغلاق التفاصيل')} onClick={closePanel}/>
      </header>
      <div className="ax-panel-body">
        <nav className="ax-crumb" aria-label={t('Context history', 'سجل السياق')}>{trail.slice(0, trailIndex + 1).map((part, index) =>
          <button type="button" key={index} onClick={() => selectHistory(index)} aria-current={index === trailIndex ? 'step' : undefined}>{part.kind === 'briefing' ? t('Briefing', 'الملخص') : panelTitle(part)}</button>)}</nav>
        <div className="ax-eyebrow">{entry.kind === 'session' ? t('Session details', 'تفاصيل التدريب') : entry.kind === 'day' ? t('Selected date', 'التاريخ المحدد') : t('Schedule intelligence', 'تحليل الجدول')}</div>
        <h2 ref={heading} id={panelId} tabIndex={-1}>{panelTitle(entry)}</h2>
        {panelContent(entry)}
      </div>
    </>;
  }

  return <div className="ax-stage" ref={stage} onKeyDown={event => {
    if (event.key === 'Escape' && !narrow && panelVisible && (trailIndex > 0 || selected) && !drawer.current?.open && !groupMenu.current?.open && !workspaceMenu.current?.open &&
      !(event.target instanceof HTMLElement && event.target.closest('dialog'))) closePanel();
  }}>
    <div className="ax-chrome">
      <nav aria-label={t('Workspace tabs', 'علامات تبويب مساحة العمل')}>
        {!offline && todayTab && <div className="ax-tab">
          <Link prefetch={false} href={`${base}/home`}><Glyph name="grid"/>{todayLabel}</Link>
          <button type="button" className="ax-tab-close" aria-label={t('Close Today tab', 'إغلاق علامة اليوم')} onClick={() => setTodayTab(false)}><Glyph name="close"/></button>
        </div>}
        <div className="ax-tab" aria-current="page">
          <span><Glyph name="calendar"/>{t('Scheduling', 'الجدولة')}</span>
          {!offline && <Link prefetch={false} className="ax-tab-close" href={`${base}/home`} aria-label={t('Close Scheduling tab', 'إغلاق علامة الجدولة')}><Glyph name="close"/></Link>}
        </div>
      </nav>
      {!offline && <details ref={workspaceMenu} className="ax-menu ax-workspace-menu">
        <summary className="ax-icon" aria-label={t('Open workspace', 'فتح مساحة عمل')} title={t('Open workspace', 'فتح مساحة عمل')}><Glyph name="plus"/></summary>
        <div className="ax-popover">
          <strong>{t('Open workspace', 'فتح مساحة عمل')}</strong>
          {!todayTab && <button type="button" className="ax-menu-option" onClick={() => { setTodayTab(true); if (workspaceMenu.current) workspaceMenu.current.open = false; }}>{todayLabel}</button>}
          {workspaces.filter(item => !item.href.endsWith('/home')).map(item =>
            <Link key={item.href} prefetch={false} className="ax-menu-option" href={item.href}>{item.label}</Link>)}
        </div>
      </details>}
      <div className="ax-grow"/>
      <button type="button" ref={searchButton} className="ax-search" onClick={openSearch} aria-label={t('Find anything', 'ابحث في مساحة العمل')} aria-haspopup="dialog">
        <Glyph name="search"/><span>{t('Find anything', 'ابحث في مساحة العمل')}</span><kbd aria-hidden="true">⌘ K</kbd>
      </button>
      <ApexAppearanceStudio locale={locale} appearance={appearance}/>
      <Tool name={appearance.theme === 'dark' ? 'sun' : 'moon'} label={appearance.theme === 'dark' ? t('Light mode', 'الوضع الفاتح') : t('Dark mode', 'الوضع الداكن')} onClick={appearance.toggleTheme} />
      <button type="button" ref={panelToggle} className="ax-icon" aria-label={t('Toggle context panel', 'تبديل لوحة السياق')} title={t('Toggle context panel', 'تبديل لوحة السياق')}
        aria-expanded={narrow ? sheetOpen : panelVisible} disabled={!data} onClick={event => togglePanel(event.currentTarget)}><Glyph name="panel"/></button>
      {account && <div className="ax-account"><RegisterAccountControl locale={locale}>{account}</RegisterAccountControl></div>}
    </div>
    <dialog ref={searchDialog} className="ax-search-dialog" aria-label={t('Find anything', 'ابحث في مساحة العمل')}
      onCancel={event => { event.preventDefault(); searchDialog.current?.close(); }}>
      <header className="ax-between"><h2>{t('Find anything', 'ابحث في مساحة العمل')}</h2><Tool name="close" label={t('Close search', 'إغلاق البحث')} onClick={() => searchDialog.current?.close()}/></header>
      <form onSubmit={event => { event.preventDefault(); applySearch(); }}>
        <input ref={searchRef} type="search" maxLength={80} value={searchText} onChange={event => setSearchText(event.target.value)}
          placeholder={t('Search workspaces or loaded sessions…', 'ابحث عن مساحة أو تدريب محمّل…')} aria-label={t('Search workspaces or sessions', 'البحث عن مساحة أو تدريب')}/>
        <button type="submit" className="ax-button">{t('Filter calendar', 'تصفية التقويم')}</button>
      </form>
      {matchedSessions.map(item => <button type="button" className="ax-menu-option" key={occurrenceKey(item)} onClick={() => {
        searchDialog.current?.close();
        showPanel({ kind: 'session', key: occurrenceKey(item) }, searchButton.current ?? undefined, true);
      }}><strong>{item.title}</strong><small>{shortDate(item.date)} · {item.branch}</small></button>)}
      {!offline && matchedLinks.map(item => <Link prefetch={false} key={item.href} className="ax-menu-option" href={item.href}>{item.label}</Link>)}
    </dialog>
    <div className="ax-panes" style={{ '--ax-panel-width': `${expanded ? 520 : width}px` } as CSSProperties}>
      <div className="workspace-center ax-canvas">
        <header ref={headerRef} className="ax-calendar-head">
          <div className="ax-between ax-title">
            <div><div className="ax-eyebrow">{t('Scheduling Studio', 'استوديو الجدولة')}</div><h1 id="owner-calendar-period">{periodLabel}</h1>
              <p>{data && <>{formatQuantity(locale, monthRows.length, 'session')} · </>}{options.group === 'sessions' ? t('Calendar canvas', 'مساحة التقويم') : t(`${groupLabels[options.group]} view`, `عرض ${groupLabels[options.group]}`)}{data && <> · <bdi>{data.context.timezone}</bdi></>}</p></div>
            <div className="ax-title-actions">
              <Tool name="panel" label={t('Show briefing', 'إظهار الملخص')} disabled={!data} onClick={() => togglePanel(document.activeElement as HTMLElement | null)}/>
              <button type="button" className="ax-button" disabled={!data || busy} onClick={() => { if (data) { if (!pinned) resetBriefing(); changeDate(data.context.today); } }}>{todayLabel}</button>
            </div>
          </div>
          <div className="ax-control-row" aria-busy={busy} aria-label={t('Calendar controls', 'أدوات التقويم')}>
            <Tool name={ar ? 'right' : 'left'} label={t('Previous period', 'الفترة السابقة')} onClick={() => move(-1)} disabled={!selectedDay || (busy && checking)}/>
            <Tool name={ar ? 'left' : 'right'} label={t('Next period', 'الفترة التالية')} onClick={() => move(1)} disabled={!selectedDay || (busy && checking)}/>
            <div className="ax-segment" role="group" aria-label={t('Calendar view', 'عرض التقويم')}>
              {apexPeriods.map(value => <button key={value} type="button" disabled={busy && checking} aria-pressed={value === period} onClick={() => choosePeriod(value)}>{periodLabels[value]}</button>)}
            </div>
            <div className="ax-grow"/>
            {period === 'month'
              ? <div className="ax-segment" role="group" aria-label={t('Month view', 'عرض الشهر')}>
                {apexMonthModes.map(value => <button key={value} type="button" aria-pressed={value === options.month} onClick={() => updateOptions({ month: value })}>{monthLabels[value]}</button>)}
              </div>
              : <details ref={groupMenu} className="ax-menu">
                <summary className="ax-button"><Glyph name="group"/>{groupLabels[options.group]}<Glyph name="down"/></summary>
                <div className="ax-popover"><strong>{t('Organize calendar by', 'تنظيم التقويم حسب')}</strong>
                  {apexGroups.map(group => <button className="ax-menu-option" type="button" key={group} aria-pressed={group === options.group} onClick={() => {
                    updateOptions({ group }); if (groupMenu.current) groupMenu.current.open = false; groupMenu.current?.querySelector('summary')?.focus();
                  }}>{groupLabels[group]}</button>)}</div>
              </details>}
            <details ref={drawer} className="ax-menu">
              <summary className="ax-button"><Glyph name="adjust"/>{t('Options', 'الخيارات')}</summary>
              <div className="ax-popover ax-options">
                <strong>{t('Calendar options', 'خيارات التقويم')}</strong>
                <label>{t('Go to date', 'انتقل إلى تاريخ')}<input type="date" value={selectedDay} disabled={busy && checking} onChange={event => { if (isCivilDay(event.target.value)) changeDate(event.target.value); }}/></label>
                <label>{t('Branch', 'الفرع')}<select value={options.filters.branch} onChange={event => updateOptions({ filters: { ...options.filters, branch: event.target.value } })}>
                  <option value="">{t('All branches', 'جميع الفروع')}</option>
                  {[...new Set([...branches, options.filters.branch].filter(Boolean))].map(branch => <option key={branch}>{branch}</option>)}
                </select></label>
                <label>{t('Trainer', 'المدرب')}<select value={options.filters.trainer} onChange={event => updateOptions({ filters: { ...options.filters, trainer: event.target.value } })}>
                  <option value="">{t('All trainers', 'جميع المدربين')}</option>
                  {trainers.map(trainer => <option key={trainer.key} value={trainer.key}>{trainer.name}</option>)}
                  {options.filters.trainer && !trainers.some(trainer => trainer.key === options.filters.trainer) &&
                    <option value={options.filters.trainer}>{t('Previously selected trainer', 'المدرب المختار سابقًا')}</option>}
                </select></label>
                <label className="ax-checkbox"><input type="checkbox" checked={options.filters.exceptions} onChange={event => updateOptions({ filters: { ...options.filters, exceptions: event.target.checked } })}/>{t('Exceptions only', 'الاستثناءات فقط')}</label>
                <label>{t('Timeline zoom', 'تكبير الخط الزمني')} · <bdi>{notation.format(options.zoom * 100)}%</bdi><input type="range" min=".75" max="2" step=".25" value={options.zoom} onChange={event => updateOptions({ zoom: Number(event.target.value) })}/></label>
                <button className="ax-button" type="button" onClick={rememberView} disabled={!selectedDay}>{t('Save calendar view', 'حفظ عرض التقويم')}</button>
                <button className="ax-button" type="button" onClick={restoreView} disabled={!saved || busy}>{t('Restore saved view', 'استرجاع العرض المحفوظ')}</button>
                {message && <small role="status">{message}</small>}
              </div>
            </details>
          </div>
          {filtering && <div className="ax-filters">
            {options.filters.branch && <span className="ax-pill">{options.filters.branch}</span>}
            {options.filters.trainer && <span className="ax-pill">{trainers.find(trainer => trainer.key === options.filters.trainer)?.name ?? t('Selected trainer', 'المدرب المحدد')}</span>}
            {options.filters.exceptions && <span className="ax-pill warn">{t('Exceptions', 'الاستثناءات')}</span>}
            <button type="button" className="ax-button" onClick={() => { updateOptions({ filters: emptyApexFilters }); changeQuery(''); }}>{query && !options.filters.branch && !options.filters.trainer && !options.filters.exceptions ? t('Clear search', 'مسح البحث') : t('Clear filters', 'مسح عوامل التصفية')}</button>
          </div>}
        </header>
        {busy && checking && data && <p className="ax-checking" role="status">{t('Checking for changes…', 'جارٍ التحقق من التغييرات…')}</p>}
        {notices}
        <div ref={resultsRef} aria-busy={busy} className="ax-results">
          {data && <>
            {metricsPartial && <p className="ax-note">{formatQuantity(locale, data.total, 'session')} {t('in this period', 'في هذه الفترة')} · {n(checkedItems.length)} {t('on this page', 'في هذه الصفحة')}</p>}
            {!trainerMetadata && periodItems.length > 0 && (options.group === 'trainers' || options.filters.exceptions) &&
              <p className="ax-note">{t('Trainer assignments and register progress are unavailable for this page.', 'تعيينات المدربين وتقدّم الحضور غير متاحين في هذه الصفحة.')}</p>}
            {!rows.length && <p className="ax-note">{filtering ? t('No match on this loaded page.', 'لا تطابق في الصفحة المحمّلة.') : t('No sessions in this selection.', 'لا تدريبات ضمن هذا الاختيار.')}</p>}
            {days.length > 0 && <div className="ax-calendar-scroll">
              {period === 'month' ? monthGrid()
                : period === 'agenda' && options.group !== 'sessions' ? apexResources(rows, options.group, ar).map(group =>
                  <section className="ax-agenda-group" key={group.key}><h2>{group.name}</h2>{agenda(group.items)}</section>)
                  : period === 'agenda' || (narrow && period === 'week' && options.group === 'sessions') ? agenda(rows)
                  : options.group === 'sessions' ? timeGrid() : resources()}
            </div>}
            {(data.more || previous) && <div className="ax-pagination"><button type="button" className="ax-button" disabled={!previous || busy} onClick={() => paginate(false)}>{t('Previous page', 'الصفحة السابقة')}</button>
              <button type="button" className="ax-button" disabled={!data.next || busy} onClick={() => paginate(true)}>{t('More sessions', 'تدريبات أخرى')}</button></div>}
          </>}
        </div>
        {data && <footer className="ax-calendar-foot"><div className="ax-legend" aria-label={t('Sport legend', 'مفتاح الرياضات')}>
          {apexResources(periodItems, 'sports', ar).map(sport => <span key={sport.key} style={{ '--ax-sport':`var(--ax-${eventTone(sport.key)})` } as CSSProperties}>{sport.name}</span>)}
          {!periodItems.length && t('Branch-local session times', 'توقيت التدريب حسب الفرع')}
        </div>
          <span className="ax-freshness">{formatQuantity(locale, monthRows.length, 'session')} · {t('Checked at', 'تم التحقق في')} <bdi>{new Intl.DateTimeFormat(i18n, { timeStyle: 'short', timeZone: data.context.timezone }).format(new Date(data.as_of))}</bdi>
            <button type="button" ref={refreshRef} className="ax-icon" aria-label={t('Refresh', 'تحديث')} title={t('Refresh', 'تحديث')} onClick={refresh} disabled={refreshDisabled}><Glyph name="refresh"/></button>
          </span></footer>}
      </div>
      {data && !narrow && panelVisible && <>
        <WorkspaceSeparator pane="inspector" controls={panelId} label={t('Resize details', 'تغيير عرض التفاصيل')} width={expanded ? 520 : width} minimum={280} maximum={520} initial={340} arabic={ar} onResize={next => { setExpanded(false); setWidth(next); }}/>
        <aside className="ax-context" aria-labelledby={panelId}>{panelBody()}</aside>
      </>}
      {narrow && <dialog ref={sheet} className="ax-context ax-context-sheet workspace-detail-dialog" onCancel={event => { event.preventDefault(); closePanel(); }} aria-labelledby={panelId}>
        {data && sheetOpen && panelBody()}
      </dialog>}
    </div>
    <dialog ref={focusDialog} className="ax-focus-dialog" aria-label={t('Attendance Focus', 'التركيز على الحضور')}
      onCancel={event => {
        event.preventDefault();
        focusDialog.current?.querySelector<HTMLButtonElement>('[data-ax-focus-exit]')?.click();
      }}>
      {registerFocus && focusAllowed && <AttendanceWorkspace locale={locale} academy={academy} event={registerFocus.id} deviceSubject={registerDeviceSubject}
        focus={{ from: registerFocus.from, href: registerFocus.href, onReturn: changed => {
          focusDialog.current?.close();
          setRegisterFocus(null);
          if (changed) refresh();
          requestAnimationFrame(() => (registerOpener.current?.isConnected ? registerOpener.current : heading.current)?.focus({ preventScroll: true }));
        } }}/>}
    </dialog>
  </div>;
}
