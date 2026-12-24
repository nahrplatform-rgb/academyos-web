import {useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import type {CalendarSession} from '@/lib/experience-projections';
import {addCivilDays, formatCount, formatQuantity, isCivilDay, monthGridStart} from '@/lib/experience-format';
import {scheduledLoad} from './schedule-briefing';
import type {scheduleClock} from './schedule-clock';

export type ScheduleGroup = 'session' | 'branch' | 'program' | 'sport';
export function isScheduleGroup(value: unknown): value is ScheduleGroup {
  return value === 'session' || value === 'branch' || value === 'program' || value === 'sport';
}

// Use program IDs for grouping. Branch and sport are explicitly name-based
// within the authorized page, which contains no per-occurrence IDs for either.
export function groupKey(item: CalendarSession, group: ScheduleGroup, ar: boolean) {
  if (group === 'program') return item.program;
  if (group === 'branch') return item.branch;
  return ar ? item.sport_ar : item.sport;
}

type Scope = {
  locale: string;
  rows: CalendarSession[];
  first: string;
  today?: string;
  agenda: string | null;
  showAgenda: (date: string, opener: HTMLButtonElement) => void;
};

function dates(first: string, count: number, locale: string) {
  const format = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  });
  return Array.from({length: count}, (_, i) => {
    const date = addCivilDays(first, i);
    return {date, label: format.format(new Date(date + 'T12:00:00Z'))};
  });
}

function duration(hours: number | null, ar: boolean) {
  return hours === null ? '—' : new Intl.NumberFormat(ar ? 'ar-EG' : 'en-GB', {
    style: 'unit', unit: 'hour', unitDisplay: 'narrow', maximumFractionDigits: 2,
  }).format(hours);
}

export function MonthWorkload({locale, rows, first, today, agenda, showAgenda, month, partial}: Scope & {
  month: string; partial: boolean;
}) {
  const ar = locale === 'ar';
  const days = dates(first, 42, locale).map(day => {
    const matches = rows.filter(item => item.date === day.date);
    const hours = !matches.length && partial ? null : scheduledLoad(matches).hours;
    return {...day, count: matches.length, hours};
  });
  const peak = Math.max(1, ...days.map(day => day.hours ?? 0));
  const weekday = new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-GB', {weekday: 'short', timeZone: 'UTC'});
  return <div className="schedule-workload">
    {days.slice(0, 7).map(({date}) => <span key={date} aria-hidden="true">{weekday.format(new Date(date+'T12:00:00Z'))}</span>)}
    {days.map(({date, label, count, hours}) => {
      const sessions = !count && partial ? (ar ? 'لا نتائج في الصفحة' : 'None on this page') : formatQuantity(locale, count, 'session');
      const time = duration(hours, ar);
      return <button type="button" key={date} data-agenda-date={date} data-count={count} data-hours={hours ?? 'unknown'}
        className={date.startsWith(month) ? undefined : 'adjacent-month'}
        style={{'--load': `${hours ? 22 + 69 * hours / peak : 0}%`} as CSSProperties}
        aria-pressed={agenda === date} aria-current={today === date ? 'date' : undefined}
        aria-label={`${label} · ${sessions} · ${hours === null ? (ar ? 'الساعات غير متاحة' : 'Hours unavailable') : time}`}
        onClick={e => showAgenda(date, e.currentTarget)}>
        <strong><span>{formatCount(locale, Number(date.slice(-2)))}</span><span>{label}</span></strong><span>{sessions}</span><bdi>{time}</bdi>
      </button>;
    })}
  </div>;
}

type Resources = Scope & {
  group: Exclude<ScheduleGroup, 'session'>;
  day: boolean;
  clock: ReturnType<typeof scheduleClock>;
  viewport: RefObject<HTMLDivElement | null>;
  row: (item: CalendarSession) => ReactNode;
};

export function ResourceSchedule({locale, rows, first, today, agenda, showAgenda, group, day, clock, viewport, row}: Resources) {
  const ar = locale === 'ar';
  const groups = new Map<string, CalendarSession[]>();
  for (const item of rows) {
    const key = groupKey(item, group, ar);
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  const mixedZones = rows.some(item => item.timezone !== rows[0].timezone);
  const days = dates(first, day ? 1 : 7, locale);
  const title = group === 'branch' ? (ar ? 'اسم الفرع' : 'Branch name')
    : group === 'sport' ? (ar ? 'اسم الرياضة' : 'Sport name') : (ar ? 'البرنامج' : 'Program');
  return <div ref={viewport} className={`resource-board${mixedZones ? ' mixed-zones' : ''}${day ? ' on-day' : ''}${clock ? ' timed' : ''}`}
    style={clock ? {'--track-width': `${clock.scale * clock.hours.length}px`, '--tick': `${clock.scale}px`} as CSSProperties : undefined}>
    <div className="resource-axis">
      <span>{title}</span>
      {clock ? <div aria-hidden="true">{clock.hours.map(hour => <bdi key={hour}>{formatCount(locale, hour)}:00</bdi>)}</div>
        : days.map(({date, label}) => day ? <span key={date}>{label}</span> :
          <button type="button" key={date} data-agenda-date={date} aria-pressed={agenda === date}
            aria-current={today === date ? 'date' : undefined} onClick={e => showAgenda(date, e.currentTarget)}>{label}</button>)}
    </div>
    {Array.from(groups, ([id, items]) => {
      const name = group === 'program' ? items[0].title : id;
      const {hours} = scheduledLoad(items);
      return <section key={id} className="schedule-resource">
        <header><h3>{name}</h3><span>{formatQuantity(locale, items.length, 'session')} · <bdi>{duration(hours, ar)}</bdi></span></header>
        {days.map(({date, label}) => {
          const slots = items.filter(item => item.date === date);
          return <div key={date} className="resource-cell">
            {!!slots.length && <><h4>{label}</h4><ul aria-label={`${name} · ${label}`}
              style={clock ? {'--lanes': clock.lanesByGroup.get(id)} as CSSProperties : undefined}>{slots.map(row)}</ul></>}
          </div>;
        })}
      </section>;
    })}
  </div>;
}

type CalendarView = {
  from: string;
  view: 'week' | 'month';
  canvas: 'board' | 'list' | 'day';
  dayAnchor: string;
  hourSize: number;
  group: ScheduleGroup;
  workload: boolean;
};

function isCalendarView(value: Partial<CalendarView> | null): value is CalendarView {
  if (!value || !isCivilDay(value.from) || (value.view !== 'week' && value.view !== 'month') ||
      !isScheduleGroup(value.group) || typeof value.workload !== 'boolean' ||
      ![52,78,104].includes(value.hourSize ?? 0)) return false;
  if (value.canvas !== 'day') return (value.canvas === 'list' || value.canvas === 'board') && value.dayAnchor === '';
  const first = value.view === 'week' ? value.from : monthGridStart(value.from);
  return isCivilDay(value.dayAnchor) && value.dayAnchor >= first &&
    value.dayAnchor <= addCivilDays(first, value.view === 'week' ? 6 : 41);
}

// Like the normal navigation hints, the bookmark belongs to one account and
// academy in this tab. Exclude search text, cursors, selections and all rows.
export function CalendarOptions({locale, storageKey, view, busy, restore}: {
  locale: string;
  storageKey: string;
  view: CalendarView;
  busy: boolean;
  restore: (view: CalendarView) => void;
}) {
  const t = (en: string, arabic: string) => locale === 'ar' ? arabic : en;
  const [message, setMessage] = useState('');
  const popover = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  function close() {
    if (popover.current) popover.current.open = false;
    trigger.current?.focus({preventScroll: true});
  }
  function save() {
    try {
      const serialized = JSON.stringify(view);
      sessionStorage.setItem(storageKey, serialized);
      if (sessionStorage.getItem(storageKey) !== serialized) throw new Error();
      setMessage(t('View saved in this tab.', 'حُفظ العرض في علامة التبويب هذه.'));
    } catch {
      setMessage(t('Could not save this view.', 'تعذّر حفظ هذا العرض.'));
    }
  }
  function load() {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw === null) {
        setMessage(t('No saved view in this tab.', 'لا يوجد عرض محفوظ في علامة التبويب هذه.'));
        return;
      }
      const saved = JSON.parse(raw);
      if (!isCalendarView(saved)) throw new Error();
      restore(saved);
      close();
    } catch {
      setMessage(t('Saved view unavailable.', 'العرض المحفوظ غير متاح.'));
    }
  }
  return <details className="calendar-options" ref={popover}
    onToggle={e => { if (!e.currentTarget.open) setMessage(''); }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
    onKeyDown={e => { if (e.key === 'Escape' && e.currentTarget.open) { e.stopPropagation(); close(); } }}>
    <summary ref={trigger}>{t('Options','خيارات')}</summary>
    <div>
      <strong>{t('Calendar view','عرض التقويم')}</strong>
      <p>{t('Save the date, layout, grouping and zoom in this tab. Search stays as it is.',
        'احفظ التاريخ والتخطيط والتجميع والتكبير في علامة التبويب هذه. يظل البحث الحالي كما هو.')}</p>
      <button type="button" className="btn" disabled={busy || !isCalendarView(view)} onClick={save}>{t('Save calendar view','حفظ عرض التقويم')}</button>
      <button type="button" className="btn" disabled={busy} onClick={load}>{t('Restore saved view','استعادة العرض المحفوظ')}</button>
      {message && <p role="status">{message}</p>}
    </div>
  </details>;
}
