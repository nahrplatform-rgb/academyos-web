'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { useOwnerWorkspaceDevice } from '../owner-workspace-device';
import CalendarRosterDisclosure from '../calendar-roster-disclosure';
import { scheduledLoad } from '../schedule-briefing';
import { SkeletonPage } from '../ui/skeleton';
import { addCivilDays, monthGridStart, shiftMonth, sessionTime, isCivilDay } from '@/lib/experience-format';
import type { CalendarCursor, CalendarProjection, CalendarSession, CurrentCalendarProjection } from '@/lib/experience-projections';
import OwnerDrawer from './OwnerDrawer';

type CalMode = 'month' | 'week' | 'day';
type ExceptionFilter = 'all' | 'missing' | 'draft' | 'cancelled';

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

export default function OwnerCalendarApp({ locale, academy, anchor, prepared = false }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const subject = useWorkspaceSubject() ?? '';
  const reader = useWorkspaceReadOwner(subject, academy);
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
  const [mode, setModeState] = useState<CalMode>(urlView === 'week' || urlView === 'day' ? urlView : 'month');
  const [periodAnchor, setPeriodAnchor] = useState<string>(isCivilDay(urlDate) ? urlDate : isCivilDay(anchor) ? anchor : '');
  const [selectedDay, setSelectedDay] = useState<string | null>(isCivilDay(urlDate) ? urlDate : isCivilDay(anchor) ? anchor : null);
  const [filter, setFilterState] = useState<ExceptionFilter>(
    urlFilter === 'missing' || urlFilter === 'draft' || urlFilter === 'cancelled' ? urlFilter : 'all',
  );
  const [query, setQuery] = useState('');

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
  const [cursor, setCursor] = useState<CalendarCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [fromDevice, setFromDevice] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSession, setSelectedSession] = useState<CalendarSession | null>(null);

  const apiView: 'month' | 'week' = mode === 'week' ? 'week' : 'month';

  const loadPeriod = useCallback(async (targetAnchor: string, appendCursor: CalendarCursor | null = null) => {
    setLoading(true);
    setError('');
    try {
      let result: CalendarProjection | null = null;
      let usedDevice = false;

      if (!appendCursor && targetAnchor && (device.active || device.offline)) {
        const first = apiView === 'month' ? monthGridStart(targetAnchor) : targetAnchor;
        const last = addCivilDays(first, apiView === 'week' ? 6 : 41);
        const cached = await device.calendar(targetAnchor, first, last, null).catch(() => null);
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
          const effectiveAnchor = targetAnchor || projection?.context.today || '';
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

      setFromDevice(usedDevice);
      setProjection(result);
      setItems(prev => (appendCursor ? [...prev, ...result!.items] : result!.items));
      setHasMore(result.more);
      setCursor(result.next);
      if (result.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: result.context.academy_name }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, apiView, device, projection?.context.today]);

  useEffect(() => {
    void loadPeriod(periodAnchor, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, apiView, periodAnchor]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(s => {
      if (q && !`${s.title} ${s.branch} ${s.sport} ${s.sport_ar}`.toLowerCase().includes(q)) return false;
      if (filter === 'missing') return s.state !== 'cancelled' && s.missing_register === true;
      if (filter === 'draft') return s.state !== 'cancelled' && !s.published;
      if (filter === 'cancelled') return s.state === 'cancelled';
      return true;
    });
  }, [items, query, filter]);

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
            {t('Month grid, 7-day week board, day timeline, schedule intelligence and S23 read-only exceptions.', 'شبكة الشهر، لوحة الأسبوع، جدول اليوم، تحليل الجدول ومؤشرات الاستثناءات للقراءة فقط.')}
          </p>
        </div>

        <div className="ao-actions">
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
                            onClick={e => { e.stopPropagation(); setSelectedSession(s); }}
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
                        <button key={`${s.program}:${s.day}`} type="button" className={weekCls(s)} onClick={() => setSelectedSession(s)}>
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
                    <button key={`${s.program}:${s.day}`} type="button" className="ao-row" onClick={() => setSelectedSession(s)}>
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
                        <button key={`ag:${s.program}:${s.day}`} type="button" className="ao-row" style={{ paddingInline: 0 }} onClick={() => setSelectedSession(s)}>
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
        onClose={() => setSelectedSession(null)}
        eyebrow={t('Session inspector', 'معاينة الحصة')}
        title={selectedSession?.title ?? ''}
        subtitle={selectedSession ? `${selectedSession.date} · ${sessionTime(locale, selectedSession.timezone, selectedSession.starts_at, selectedSession.ends_at).time} · ${selectedSession.branch}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close inspector', 'إغلاق المعاينة')}
        footer={selectedSession ? (
          <>
            {selectedSession.published && selectedSession.state !== 'cancelled' && (
              <Link href={`${base}/attendance/${selectedSession.id}`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
                {t('Open attendance register →', 'فتح سجل الحضور ←')}
              </Link>
            )}
            <Link href={`${base}/programs/${selectedSession.program}`} className="ao-btn" style={{ width: '100%' }}>
              {t('Open program workflow', 'فتح مسار البرنامج')}
            </Link>
            {selectedSession.state !== 'cancelled' && (
              <Link href={`${base}/programs/${selectedSession.program}/${selectedSession.day}/change`} className="ao-btn" style={{ width: '100%' }}>
                {t('Change or cancel session', 'تعديل أو إلغاء الحصة')}
              </Link>
            )}
          </>
        ) : undefined}
      >
        {selectedSession && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selectedSession.state === 'cancelled' ? t('Cancelled', 'ملغى') : selectedSession.published ? t('Published', 'منشور') : t('Unpublished', 'مسودة')}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sport', 'الرياضة')}</div><div className="ao-kv-v">{ar ? selectedSession.sport_ar : selectedSession.sport}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Roster / capacity', 'القائمة / السعة')}</div><div className="ao-kv-v"><bdi>{selectedSession.roster_count ?? '—'}{selectedSession.capacity ? ` / ${selectedSession.capacity}` : ''}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Branch', 'الفرع')}</div><div className="ao-kv-v">{selectedSession.branch}</div></div>
            </div>

            {selectedSession.missing_register && (
              <div className="ao-alert">
                <strong>{t('S23 Exception · Missing register', 'استثناء · سجل حضور مفقود')}</strong>
                <div style={{ marginTop: 4 }}>{t('Read-only indicator. Open the attendance register below to record player marks.', 'مؤشر للعرض فقط. افتح سجل الحضور أدناه لتسجيل حضور اللاعبين.')}</div>
              </div>
            )}

            {!selectedSession.published && selectedSession.state !== 'cancelled' && (
              <div className="ao-alert">
                <strong>{t('Unpublished draft', 'مسودة غير منشورة')}</strong>
                <div style={{ marginTop: 4 }}>{t('Publish this session in the program workflow so trainers and guardians can see it.', 'انشر هذه الحصة في مسار البرنامج لتظهر للمدربين وأولياء الأمور.')}</div>
              </div>
            )}

            <div className="ao-kv">
              <CalendarRosterDisclosure
                key={`${academy}:${selectedSession.program}:${selectedSession.day}`}
                locale={locale}
                program={selectedSession.program}
                day={selectedSession.day}
                reader={reader}
              />
            </div>
          </>
        )}
      </OwnerDrawer>
    </div>
  );
}
