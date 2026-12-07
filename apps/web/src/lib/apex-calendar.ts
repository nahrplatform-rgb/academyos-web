import { addCivilDays } from './experience-format';
import type { CalendarSession } from './experience-projections';

export const apexPeriods = ['day', 'week', 'month', 'agenda'] as const;
export const apexGroups = ['sessions', 'trainers', 'branches', 'programs', 'sports'] as const;
export const apexMonthModes = ['schedule', 'workload', 'exceptions'] as const;
export const apexBriefings = ['overview', 'trainers', 'attention', 'activity'] as const;

export type ApexPeriod = typeof apexPeriods[number];
export type ApexGroup = typeof apexGroups[number];
export type ApexMonthMode = typeof apexMonthModes[number];
export type ApexBriefing = typeof apexBriefings[number];

export type ApexFilters = { branch: string; trainer: string; exceptions: boolean };

export const emptyApexFilters: ApexFilters = { branch: '', trainer: '', exceptions: false };

const minutesInDay = 1440;

export function occurrenceKey(item: CalendarSession) {
  return `${item.program}:${item.day}`;
}

export function calendarDays(first: string, count: number) {
  return Array.from({ length: count }, (_, index) => addCivilDays(first, index));
}

export function apexCalendarStart(anchor: string, window: 'week' | 'month') {
  const day = window === 'month' ? anchor.slice(0, 7) + '-01' : anchor;
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addCivilDays(day, -((weekday + 6) % 7));
}

export function trainerConflicts(items: CalendarSession[]) {
  const assignments = new Map<string, CalendarSession[]>();
  for (const item of items) {
    if (item.state === 'cancelled' || !item.trainer) continue;
    const rows = assignments.get(item.trainer.id) ?? [];
    rows.push(item);
    assignments.set(item.trainer.id, rows);
  }
  const conflicts = new Set<string>();
  for (const assigned of assignments.values()) {
    const rows = assigned.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    for (const [index, item] of rows.entries()) {
      for (const candidate of rows.slice(index + 1)) {
        if (Date.parse(candidate.starts_at) >= Date.parse(item.ends_at)) break;
        conflicts.add(occurrenceKey(item));
        conflicts.add(occurrenceKey(candidate));
      }
    }
  }
  return conflicts;
}

export function calendarException(item: CalendarSession, conflicts: ReadonlySet<string>) {
  return item.state !== 'cancelled' &&
    (item.trainer === null || conflicts.has(occurrenceKey(item)) || item.register?.needs_marks === true);
}

export function filterApexCalendar(items: CalendarSession[], filters: ApexFilters, query: string, conflicts: ReadonlySet<string>) {
  const match = query.trim().toLocaleLowerCase();
  return items.filter(item => {
    if (filters.branch && item.branch !== filters.branch) return false;
    if (filters.trainer && (filters.trainer === 'unassigned' ? item.trainer !== null : item.trainer?.id !== filters.trainer)) return false;
    if (filters.exceptions && !calendarException(item, conflicts)) return false;
    return !match || [item.title, item.branch, item.sport, item.sport_ar, item.trainer?.name].some(text => text?.toLocaleLowerCase().includes(match));
  });
}

export function apexResource(item: CalendarSession, group: ApexGroup, arabic: boolean) {
  switch (group) {
    case 'trainers': return item.trainer
      ? { key: item.trainer.id, name: item.trainer.name }
      : item.trainer === null
        ? { key: 'unassigned', name: arabic ? 'بلا مدرب معيّن' : 'Unassigned' }
        : { key: 'unknown', name: arabic ? 'التعيين غير متاح' : 'Assignment unavailable' };
    case 'branches': return { key: item.branch, name: item.branch };
    case 'programs': return { key: item.program, name: item.title };
    case 'sports': return { key: item.sport, name: arabic ? item.sport_ar : item.sport };
    case 'sessions': return { key: occurrenceKey(item), name: item.title };
  }
}

export function apexResources(items: CalendarSession[], group: ApexGroup, arabic: boolean) {
  const rows = new Map<string, { key: string; name: string; items: CalendarSession[] }>();
  for (const item of items) {
    const resource = apexResource(item, group, arabic);
    const row = rows.get(resource.key) ?? { ...resource, items: [] };
    row.items.push(item);
    rows.set(resource.key, row);
  }
  return [...rows.values()];
}

export function scheduledMinutes(item: CalendarSession) {
  return Math.max(0, (Date.parse(item.ends_at) - Date.parse(item.starts_at)) / 60000);
}

export function localStartMinute(item: CalendarSession) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: item.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(item.starts_at));
  const hour = Number(parts.find(part => part.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find(part => part.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function calendarTimeBounds(items: CalendarSession[]) {
  const starts = items.map(localStartMinute);
  const ends = items.map((item, index) => Math.min(minutesInDay, starts[index] + scheduledMinutes(item)));
  const first = Math.min(8, Math.floor(Math.min(...starts, 480) / 60));
  const last = Math.max(20, Math.ceil(Math.max(...ends, 1200) / 60));
  return { first, last };
}

export function timedCalendarSlots(items: CalendarSession[]) {
  const rows = items.map(item => {
    const start = localStartMinute(item);
    return { item, start, end: Math.min(minutesInDay, start + scheduledMinutes(item)) };
  }).sort((a, b) => a.start - b.start);
  const groups: (typeof rows)[] = [];
  let until = -1;
  for (const row of rows) {
    if (row.start >= until) {
      groups.push([]);
      until = -1;
    }
    groups.at(-1)?.push(row);
    until = Math.max(until, row.end);
  }
  return groups.flatMap(group => {
    const lanes: number[] = [];
    const positioned = group.map(row => {
      const available = lanes.findIndex(end => end <= row.start);
      const lane = available < 0 ? lanes.length : available;
      lanes[lane] = row.end;
      return { ...row, lane };
    });
    return positioned.map(row => ({ ...row, lanes: lanes.length }));
  });
}

export function apexCalendarMetrics(items: CalendarSession[]) {
  const active = items.filter(item => item.state !== 'cancelled');
  const countable = active.filter(item => item.capacity != null && item.capacity > 0 && item.roster_count != null);
  const assignedPlaces = countable.reduce((sum, item) => sum + (item.roster_count ?? 0), 0);
  const capacity = countable.reduce((sum, item) => sum + (item.capacity ?? 0), 0);
  const registers = active.flatMap(item => item.register ? [item.register] : []);
  return {
    scheduledMinutes: active.reduce((sum, item) => sum + scheduledMinutes(item), 0),
    occupancy: capacity ? Math.round(assignedPlaces * 100 / capacity) : null,
    occupancySessions: countable.length,
    registerCount: registers.length,
    completeRegisters: registers.filter(register => register.count > 0 && register.marked === register.count).length,
  };
}
