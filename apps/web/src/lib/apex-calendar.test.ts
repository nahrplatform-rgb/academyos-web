import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  apexCalendarMetrics, apexCalendarStart, apexResources, emptyApexFilters, filterApexCalendar, occurrenceKey,
  timedCalendarSlots, trainerConflicts,
} from './apex-calendar';
import type { CalendarSession } from './experience-projections';

test('Apex weeks and month-grid queries share the same Monday-first boundaries', () => {
  assert.equal(apexCalendarStart('2026-11-29', 'week'), '2026-11-23');
  assert.equal(apexCalendarStart('2026-11-23', 'week'), '2026-11-23');
  assert.equal(apexCalendarStart('2026-11-29', 'month'), '2026-10-26');
  assert.equal(apexCalendarStart('2027-01-01', 'month'), '2026-12-28');
});

function session(program: string, start: string, end: string, extra: Partial<CalendarSession> = {}): CalendarSession {
  const day = '2026-11-29';
  return {
    id: program, program, day, date: day, starts_at: `${day}T${start}:00Z`, ends_at: `${day}T${end}:00Z`,
    title: 'Training', branch: 'Cairo', sport: 'Football', sport_ar: 'كرة القدم', timezone: 'Africa/Cairo',
    state: 'published', published: true, capacity: 20, roster_count: 15,
    cursor: { id: program, day, from: day, to: '2026-12-05', at: `${day}T${start}:00Z` },
    ...extra,
  };
}

test('only real trainer assignments identify conflicts and unassigned exceptions', () => {
  const trainer = { id: 'trainer', name: 'Test trainer' };
  const first = session('first', '08:00', '09:30', { trainer });
  const second = session('second', '09:00', '10:00', { trainer });
  const cancelled = session('cancelled', '09:00', '10:00', { trainer, state: 'cancelled' });
  const unassigned = session('unassigned', '10:00', '11:00', { trainer: null });
  const unknown = session('unknown', '08:00', '10:00');
  const rows = [first, second, cancelled, unassigned, unknown];
  const conflicts = trainerConflicts(rows);
  assert.deepEqual([...conflicts], [occurrenceKey(first), occurrenceKey(second)]);
  assert.deepEqual(filterApexCalendar(rows, { ...emptyApexFilters, exceptions: true }, '', conflicts), [first, second, unassigned]);
  assert.deepEqual(filterApexCalendar(rows, { ...emptyApexFilters, trainer: 'unassigned' }, '', conflicts), [unassigned]);
  assert.deepEqual(apexResources(rows, 'trainers', false).map(lane => lane.key), ['trainer', 'unassigned', 'unknown']);
});

test('timeline uses branch-local time and releases overlapping tracks at the correct boundary', () => {
  const first = session('first', '08:00', '09:30');
  const second = session('second', '09:00', '10:00');
  const third = session('third', '10:00', '11:00');
  const slots = timedCalendarSlots([third, second, first]);
  assert.deepEqual(slots.map(({ start, end, lane, lanes }) => [start, end, lane, lanes]), [
    [600, 690, 0, 2], [660, 720, 1, 2], [720, 780, 0, 1],
  ]);
});

test('briefing excludes cancellations and separates known capacity and verified register counts', () => {
  const complete = session('complete', '08:00', '09:00', { register: { count: 15, marked: 15, needs_marks: false } });
  const partial = session('partial', '09:00', '10:00', { capacity: null, register: { count: 3, marked: 2, needs_marks: true } });
  const unavailable = session('unavailable', '10:00', '11:00', { roster_count: null });
  const cancelled = session('cancelled', '10:00', '12:00', { state: 'cancelled' });
  assert.deepEqual(apexCalendarMetrics([complete, partial, unavailable, cancelled]), {
    scheduledMinutes: 180, occupancy: 75, occupancySessions: 1, registerCount: 2, completeRegisters: 1,
  });
});
