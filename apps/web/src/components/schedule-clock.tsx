import type {CSSProperties} from 'react';
import type {CalendarSession} from '@/lib/experience-projections';
import {addCivilDays} from '@/lib/experience-format';

type Slot = {item: CalendarSession; start: number; end: number};
type ClockPosition = CSSProperties & {
  '--slot-top': string; '--slot-span': string; '--lane': number; '--lane-start': string; '--lane-width': string;
};

// Use one local wall clock only where it faithfully represents every interval.
// Multiple zones, ambiguous clock changes and overnight spans keep the dated list.
export function scheduleClock(items: CalendarSession[], scale: number, groupBy?: (item: CalendarSession) => string) {
  if (!items.length || items.some(item => item.timezone !== items[0].timezone)) return null;
  const timezone = items[0].timezone;
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  });
  function civil(instant: string) {
    const value = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
    return {date: `${value.year}-${value.month}-${value.day}`, minute: Number(value.hour)*60 + Number(value.minute)};
  }
  const groups = new Map<string, Slot[]>();
  const offsets = new Map<string, number>();
  let first = 8, last = 20;
  for (const item of items) {
    const start = civil(item.starts_at), finish = civil(item.ends_at);
    const end = finish.date === start.date ? finish.minute
      : finish.date === addCivilDays(start.date, 1) && !finish.minute ? 1440 : 0;
    const minutes = end - start.minute;
    if (start.date !== item.date || minutes <= 0 || minutes * 60000 !== Date.parse(item.ends_at) - Date.parse(item.starts_at)) return null;
    const midnight = Date.parse(item.starts_at) - start.minute * 60000;
    if (offsets.has(item.date) && offsets.get(item.date) !== midnight) return null;
    offsets.set(item.date, midnight);
    const key = groupBy ? groupBy(item) : item.date;
    const day = groups.get(key) ?? [];
    day.push({item, start: start.minute, end});
    groups.set(key, day);
    first = Math.min(first, Math.floor(start.minute / 60));
    last = Math.max(last, Math.ceil(end / 60));
  }
  // Short appointments retain a usable target. Very short slots have a separate
  // duration mark and share lanes only when their hit targets cannot collide.
  const positions = new Map<CalendarSession, ClockPosition>();
  let maxLanes = 1;
  const lanesByGroup = new Map<string, number>();
  for (const [key, day] of groups) {
    day.sort((a,b) => a.start - b.start || b.end - a.end);
    let group: (Slot & {lane: number})[] = [];
    const lanes: number[] = [];
    function place() {
      maxLanes = Math.max(maxLanes, lanes.length);
      lanesByGroup.set(key, Math.max(lanesByGroup.get(key) ?? 1, lanes.length));
      for (const {item, start, end, lane} of group) {
        positions.set(item, {
          '--slot-top': `${(start / 60 - first) * scale}px`,
          '--slot-span': `${(end - start) * scale / 60}px`,
          '--lane': lane,
          '--lane-start': `${100 * lane / lanes.length}%`,
          '--lane-width': `${100 / lanes.length}%`,
        });
      }
      group = [];
      lanes.length = 0;
    }
    for (const slot of day) {
      if (group.length && lanes.every(end => end <= slot.start)) place();
      const available = lanes.findIndex(end => end <= slot.start);
      const lane = available < 0 ? lanes.length : available;
      lanes[lane] = Math.max(slot.end, slot.start + (groupBy ? 88 : 48) * 60 / scale);
      group.push({...slot, lane});
    }
    place();
  }
  const hours = Array.from({length: last - first}, (_, i) => first + i);
  return {positions, timezone, hours, maxLanes, lanesByGroup, scale};
}

export function ScheduleAxis({clock, locale}: {clock: NonNullable<ReturnType<typeof scheduleClock>>; locale: string}) {
  const hour = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {minimumIntegerDigits: 2});
  return <div className="schedule-axis" aria-hidden="true">
    {clock.hours.map(value => <bdi key={value}>{hour.format(value)}:{hour.format(0)}</bdi>)}
  </div>;
}
