import {addCivilDays, formatCount, sessionTime, shiftMonth} from '@/lib/experience-format';
import type {CalendarSession} from '@/lib/experience-projections';

/** Use the same non-cancelled occurrences for both sides of each capacity measure. */
export function scheduledLoad(rows: CalendarSession[]) {
  let roster = 0, capacity = 0, duration = 0;
  let knownRoster = true, knownCapacity = true, knownTime = true;
  for (const row of rows) {
    if (row.state === 'cancelled') continue;
    if (row.roster_count === null || !Number.isSafeInteger(row.roster_count) || row.roster_count < 0) knownRoster = false;
    else roster += row.roster_count;
    if (!row.capacity || !Number.isSafeInteger(row.capacity) || row.capacity < 0) knownCapacity = false;
    else capacity += row.capacity;
    const span = Date.parse(row.ends_at) - Date.parse(row.starts_at);
    if (!Number.isFinite(span) || span <= 0) knownTime = false;
    else duration += span;
  }
  return {
    places: knownRoster ? roster : null,
    capacity: knownCapacity && capacity > 0 ? capacity : null,
    hours: knownTime ? duration / 3600000 : null,
  };
}

type Props = {
  rows: CalendarSession[];
  locale: string;
  period: string;
  firstDate: string;
  month: string | null;
  partial: boolean;
  filtered: boolean;
  day: string | null;
  openDay?: (day: string) => void;
  onSelect: (row: CalendarSession, opener: HTMLButtonElement) => void;
  status: (row: CalendarSession) => string;
  showExceptions?: boolean;
};

export default function ScheduleBriefing({rows, locale, period, firstDate, month, partial, filtered, day, openDay, onSelect, status, showExceptions = false}: Props) {
  const ar = locale === 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
  const language = ar ? 'ar-EG' : 'en-GB';
  const scope = day ? rows.filter(row => row.date === day) : month ? rows.filter(row => row.date.startsWith(month)) : rows;
  const {places, capacity, hours} = scheduledLoad(scope);
  const unpublishedCount = scope.filter(item => item.state !== 'cancelled' && !item.published).length;
  const missingRegisterCount = scope.filter(item => item.state !== 'cancelled' && item.missing_register === true).length;
  const count = (n: number | null) => n === null ? '—' : formatCount(locale, n);
  const dates = new Intl.DateTimeFormat(language,{day:'numeric',month:'short',timeZone:'UTC'});
  const label = (date: string) => dates.format(new Date(date+'T12:00:00Z'));
  const monthEnd = month && addCivilDays(shiftMonth(`${month}-01`,1),-1);
  const groups = Array.from({length:month ? 6 : 7},(_,i)=>{
    const first = addCivilDays(firstDate,month ? i * 7 : i), last = month ? addCivilDays(first,6) : first;
    return {first:month && first < month ? `${month}-01` : first,
      last:monthEnd && last>monthEnd ? monthEnd : last, count:scope.filter(item=>item.date>=first && item.date<=last).length};
  }).filter(group=>group.first<=group.last);
  const peak = Math.max(1,...groups.map(group=>group.count));
  return <section className="schedule-briefing">
    <div className="schedule-scope">
      <span className="eyebrow">{day ? t('Selected date','التاريخ المحدد') : t('Schedule intelligence','تحليل الجدول')}</span>
      <h3>{day ? label(day) : month ? t('Monthly briefing','ملخص الشهر') : t('Weekly briefing','ملخص الأسبوع')}</h3>
      <p>{period}{partial && <> · {t('Loaded page only','الصفحة المحمّلة فقط')}</>}{filtered && <> · {t('Search results','نتائج البحث')}</>}</p>
    </div>
    <div className="apex-inspector-hero">
      <span className="apex-inspector-eyebrow">{t('Sessions in scope','التدريبات ضمن النطاق')}</span>
      <strong data-brief-count="">{count(scope.length)}</strong>
      {!day && scope.length>0 && <div className="schedule-bars">
        {groups.map(({first,last,count:n})=><div key={first}>
          <span>{count(n)}</span><i aria-hidden="true" style={{height:`${n/peak*45}px`}}/>
          <small>{first!==last ? `${count(Number(first.slice(-2)))}–${count(Number(last.slice(-2)))}` : count(Number(first.slice(-2)))}</small>
        </div>)}
      </div>}
    </div>
    <dl className="apex-inspector-dl">
      <div><dt>{t('Scheduled hours','الساعات المجدولة')}</dt><dd data-brief-hours="">{hours===null?'—':new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(hours)}</dd></div>
      <div><dt>{t('Roster / capacity','القائمة / السعة')}</dt><dd><bdi>{count(places)} / {count(capacity)}</bdi></dd></div>
      <div><dt>{t('Cancelled sessions','التدريبات الملغاة')}</dt><dd>{count(scope.filter(item=>item.state==='cancelled').length)}</dd></div>
      {showExceptions && <div><dt>{t('Unpublished / draft','مسودة / غير منشور')}</dt><dd data-brief-unpublished="">{count(unpublishedCount)}</dd></div>}
      {showExceptions && <div><dt>{t('Missing register','سجل حضور مفقود')}</dt><dd data-brief-missing-register="">{count(missingRegisterCount)}</dd></div>}
    </dl>
    <p className="schedule-caption">{showExceptions ? t('Hours and places exclude cancellations. Exception indicators reflect the loaded page only and are read-only.','لا تشمل الساعات والمقاعد التدريبات الملغاة. مؤشرات الاستثناءات تعكس الصفحة المحمّلة فقط وهي للعرض فقط.') : t('Hours and places exclude cancellations.','لا تشمل الساعات والمقاعد التدريبات الملغاة.')}</p>
    {day && openDay && <button type="button" className="btn" onClick={()=>openDay(day)}>{t('Open day','فتح اليوم')}</button>}
    {day && openDay && <div className="schedule-agenda">
      {!scope.length && <p>{t('No sessions in these results.','لا توجد تدريبات ضمن هذه النتائج.')}</p>}
      {scope.map(item=><button type="button" key={item.program+item.day} data-agenda-item={item.program+item.day}
        onClick={event=>onSelect(item,event.currentTarget)}>
        <span><strong>{item.title}</strong><bdi>{sessionTime(locale,item.timezone,item.starts_at,item.ends_at).time}</bdi></span>
        <small>{status(item)}</small>
      </button>)}
    </div>}
  </section>;
}
