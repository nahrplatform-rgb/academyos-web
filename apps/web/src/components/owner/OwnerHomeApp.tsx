'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWorkspaceReadOwner, useWorkspaceSubject } from '../workspace-runtime';
import { SkeletonPage } from '../ui/skeleton';
import CalendarRosterDisclosure from '../calendar-roster-disclosure';
import { sessionTime } from '@/lib/experience-format';
import type { CalendarSession, ExperienceContext } from '@/lib/experience-projections';
import OwnerDrawer from './OwnerDrawer';

type HomeTask = {
  id: string;
  title?: string;
  kind: 'program' | 'publication' | 'correction' | 'feedback' | 'attendance';
  program?: string;
  event?: string;
  player?: string;
};

type HomePanel = {
  tasks?: HomeTask[];
  state: 'ready' | 'unavailable';
  count?: number;
  items?: CalendarSession[];
  more?: boolean;
};

type OwnerHomePayload = {
  context: ExperienceContext & { setup_required?: boolean };
  as_of?: string;
  setup_required?: boolean;
  panels?: Record<string, HomePanel>;
};

type Props = {
  locale: string;
  academy: string;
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

export default function OwnerHomeApp({ locale, academy }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? '';
  const reader = useWorkspaceReadOwner(subject, academy);
  const base = `/${locale}/workspace/${academy}`;

  const [data, setData] = useState<OwnerHomePayload | null>(null);
  const [readiness, setReadiness] = useState<{
    completed: number;
    total: number;
    all_done: boolean;
    steps: Array<{ key: string; done: boolean }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<CalendarSession | null>(null);

  const current = useRef(0);
  const load = useCallback((forceFresh = false) => {
    const request = ++current.current;
    const ac = new AbortController();
    const pending = subject
      ? reader.read<OwnerHomePayload>('owner', '/api/experience', { action: 'owner_home' }, ac.signal, { forceFresh })
      : fetchExperience<OwnerHomePayload>({ action: 'owner_home', academy });
    void pending.then(payload => {
      if (request !== current.current) return;
      setError('');
      setData(payload);
      if (payload.context?.academy_name) {
        window.dispatchEvent(new CustomEvent('academyos:ao-name', { detail: payload.context.academy_name }));
      }
    }).catch(err => {
      if (request === current.current) setError(err instanceof Error ? err.message : 'unavailable');
    }).finally(() => {
      if (request === current.current) setLoading(false);
    });
    return () => ac.abort();
  }, [academy, reader, subject]);

  useEffect(() => {
    const generation = current;
    const cancel = load(false);
    return () => { ++generation.current; cancel(); };
  }, [load]);

  useEffect(() => {
    let active = true;
    fetch('/api/ops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'readiness', academy }),
    })
      .then(r => r.json().catch(() => null))
      .then(json => {
        if (active && json?.data) setReadiness(json.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [academy]);

  const todayItems: CalendarSession[] = data?.panels?.today?.items ?? [];
  const publishedToday = todayItems.filter(s => s.state !== 'cancelled' && s.published);
  const draftToday = todayItems.filter(s => s.state !== 'cancelled' && !s.published);
  const missingRegister = todayItems.filter(s => s.state !== 'cancelled' && s.missing_register === true);

  const allTasks: HomeTask[] = Object.values(data?.panels ?? {}).flatMap(p => (Array.isArray(p.tasks) ? p.tasks : []));
  const nextSession = publishedToday[0] ?? todayItems[0] ?? null;

  const taskHref = (task: HomeTask) => {
    if (task.kind === 'attendance' && task.event) return `${base}/attendance/${task.event}`;
    if (task.kind === 'correction') return task.event
      ? `${base}/attendance/corrections?event=${task.event}&request=${task.id}`
      : `${base}/attendance/corrections`;
    if (task.kind === 'publication' && task.program) return `${base}/programs/${task.program}/publish`;
    if (task.kind === 'program' && task.program) return `${base}/programs/${task.program}`;
    if (task.kind === 'feedback') {
      if (task.event && task.player) return `${base}/development?event=${task.event}&player=${task.player}`;
      return `${base}/development`;
    }
    return `${base}/calendar`;
  };

  const sessionPill = (s: CalendarSession) => {
    if (s.state === 'cancelled') return <span className="ao-pill ao-pill--bad">{t('Cancelled', 'ملغى')}</span>;
    if (!s.published) return <span className="ao-pill ao-pill--neutral">{t('Unpublished', 'مسودة')}</span>;
    return <span className="ao-pill ao-pill--ok">{t('Published', 'منشور')}</span>;
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{data?.context?.today ? <bdi>{data.context.today}</bdi> : t('Working day', 'يوم العمل')}</span>
          <h1 className="ao-title">{t('Academy operations', 'عمليات الأكاديمية')}</h1>
          <p className="ao-subtitle">
            {t("Today's training sessions, attendance readiness and pending operational decisions.", 'حصص التدريب اليوم وجاهزية الحضور والقرارات التشغيلية المعلّقة.')}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/players`} className="ao-btn ao-btn--sm">{t('+ Player', '+ لاعب')}</Link>
          <Link href={`${base}/programs`} className="ao-btn ao-btn--sm">{t('+ Program', '+ برنامج')}</Link>
          <Link href={`${base}/billing?section=receipts`} className="ao-btn ao-btn--sm">{t('Record payment', 'تسجيل دفعة')}</Link>
          <Link href={`${base}/attendance/scan`} className="ao-btn ao-btn--sm">{t('QR Scan', 'مسح QR')}</Link>
          <button type="button" className="ao-btn ao-btn--sm" disabled={loading} onClick={() => { setLoading(true); void load(true); }}>
            {t('Refresh', 'تحديث')}
          </button>
          <Link href={`${base}/calendar${data?.context?.today ? `?anchor=${data.context.today}` : ''}`} className="ao-btn ao-btn--primary ao-btn--sm">
            {t('Open calendar →', 'فتح التقويم ←')}
          </Link>
        </div>
      </header>

      {error === 'denied' && (
        <div className="ao-panel"><div className="ao-panel-body"><p role="alert">{t('You do not have Academy Owner access to this workspace.', 'ليس لديك صلاحية مالك الأكاديمية لهذه المساحة.')}</p></div></div>
      )}

      {error && error !== 'denied' && (
        <div className="ao-alert" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{t('Could not load today’s operations right now.', 'تعذر تحميل عمليات اليوم الآن.')}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => { setLoading(true); void load(); }}>{t('Try again', 'حاول مجدداً')}</button>
        </div>
      )}

      {(data?.setup_required || data?.context?.setup_required) && (
        <div className="ao-alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{t('Initial academy setup is still incomplete.', 'الإعداد الأولي للأكاديمية لم يكتمل بعد.')}</span>
          <Link href={base} className="ao-btn ao-btn--primary ao-btn--sm">{t('Complete setup', 'إكمال الإعداد')}</Link>
        </div>
      )}

      {readiness && !readiness.all_done && (
        <section className="ao-panel" style={{ marginBottom: 16 }}>
          <div className="ao-panel-body" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong>
                {t(`Academy Setup Checklist (${readiness.completed}/${readiness.total})`, `قائمة جاهزية الأكاديمية (${readiness.completed}/${readiness.total})`)}
              </strong>
              <span style={{ fontSize: 12, color: 'var(--ao-muted)' }}>
                {t('Complete these steps to launch smoothly.', 'أكمل هذه الخطوات لتشغيل الأكاديمية بسلاسة.')}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {readiness.steps.map(step => {
                const meta: Record<string, { en: string; ar: string; href: string }> = {
                  branch: { en: 'Branch setup', ar: 'إعداد الفرع', href: `${base}/calendar` },
                  program: { en: 'Create program', ar: 'إنشاء برنامج', href: `${base}/programs` },
                  trainer: { en: 'Activate trainer', ar: 'تفعيل مدرب', href: `${base}/staff` },
                  player: { en: 'Add player', ar: 'إضافة لاعب', href: `${base}/players` },
                  billing_plan: { en: 'Create billing plan', ar: 'إنشاء باقة اشتراك', href: `${base}/billing` },
                  published_session: { en: 'Publish session', ar: 'نشر حصة', href: `${base}/calendar` },
                };
                const item = meta[step.key];
                if (!item) return null;
                return (
                  <Link
                    key={step.key}
                    href={item.href}
                    className="ao-btn ao-btn--sm"
                    style={{
                      opacity: step.done ? 0.65 : 1,
                      textDecoration: step.done ? 'line-through' : 'none',
                    }}
                  >
                    {step.done ? '✓ ' : '○ '}
                    {ar ? item.ar : item.en}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {loading && !data ? (
        <SkeletonPage variant="today" delayMs={100} label={t('Loading today’s operations…', 'جارٍ تحميل عمليات اليوم…')} />
      ) : data && (
        <>
          <div className="ao-hero-grid">
            <div className="ao-hero-card">
              <div className="ao-hero-top">
                <span>{t('Next session today', 'الحصة التالية اليوم')}</span>
                <span className="ao-hero-badge">{data.context.branch_name ?? data.context.timezone}</span>
              </div>
              {nextSession ? (
                <>
                  <div>
                    <div className="ao-hero-val"><bdi>{nextSession.title}</bdi></div>
                    <div className="ao-hero-meta">
                      <bdi>{sessionTime(locale, nextSession.timezone, nextSession.starts_at, nextSession.ends_at).time}</bdi> · {nextSession.branch}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button type="button" className="ao-btn ao-btn--lime ao-btn--sm" onClick={() => setSelected(nextSession)}>
                      {t('Inspect session', 'معاينة الحصة')}
                    </button>
                    {nextSession.published && (
                      <Link href={`${base}/attendance/${nextSession.id}`} className="ao-btn ao-btn--sm" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}>
                        {t('Attendance →', 'الحضور ←')}
                      </Link>
                    )}
                  </div>
                </>
              ) : (
                <div>
                  <div className="ao-hero-val">{t('No sessions today', 'لا توجد حصص اليوم')}</div>
                  <div className="ao-hero-meta">{t('Check the full calendar or programs to schedule.', 'راجع التقويم الكامل أو البرامج للجدولة.')}</div>
                </div>
              )}
            </div>

            <Link href={`${base}/calendar?view=day`} className="ao-kpi ao-kpi--lilac" style={{ textDecoration: 'none' }}>
              <span className="ao-kpi-lbl">{t("Today's sessions", 'حصص اليوم')}</span>
              <div className="ao-kpi-val"><bdi>{todayItems.length}</bdi></div>
              <span className="ao-kpi-sub">{publishedToday.length} {t('published', 'منشورة')}</span>
            </Link>

            <Link href={`${base}/calendar?filter=missing`} className="ao-kpi ao-kpi--champagne" style={{ textDecoration: 'none' }}>
              <span className="ao-kpi-lbl">{t('Missing register', 'سجل مفقود')}</span>
              <div className="ao-kpi-val"><bdi>{missingRegister.length}</bdi></div>
              <span className="ao-kpi-sub">{t('Started · unmarked', 'بدأت ولم تُسجّل')}</span>
            </Link>

            <Link href={`${base}/calendar?filter=draft`} className="ao-kpi ao-kpi--glacier" style={{ textDecoration: 'none' }}>
              <span className="ao-kpi-lbl">{t('Unpublished / draft', 'مسودات')}</span>
              <div className="ao-kpi-val"><bdi>{draftToday.length}</bdi></div>
              <span className="ao-kpi-sub">{t('Not visible to families', 'غير مرئية للأسر')}</span>
            </Link>

            <Link href={`${base}/development`} className="ao-kpi ao-kpi--mint" style={{ textDecoration: 'none' }}>
              <span className="ao-kpi-lbl">{t('Pending tasks', 'مهام معلّقة')}</span>
              <div className="ao-kpi-val"><bdi>{allTasks.length}</bdi></div>
              <span className="ao-kpi-sub">{t('Across operations', 'عبر العمليات')}</span>
            </Link>
          </div>

          <div className="ao-split">
            <section className="ao-panel">
              <div className="ao-panel-head">
                <div>
                  <h2>{t("Today's schedule", 'جدول اليوم')}</h2>
                  <p>{t('Click any session to inspect roster and open the authoritative attendance register.', 'انقر على أي حصة لمعاينة القائمة وفتح سجل الحضور المعتمد.')}</p>
                </div>
                <Link href={`${base}/calendar`} className="ao-btn ao-btn--sm">{t('Full calendar →', 'التقويم الكامل ←')}</Link>
              </div>
              {todayItems.length === 0 ? (
                <div className="ao-empty">{t('No training sessions scheduled for today.', 'لا توجد حصص تدريبية مجدولة لهذا اليوم.')}</div>
              ) : (
                <div className="ao-list">
                  {todayItems.map(item => (
                    <button key={`${item.program}:${item.day}`} type="button" className="ao-row" onClick={() => setSelected(item)}>
                      <div className="ao-row-left">
                        <div className="ao-time-box">
                          <div className="ao-time-main"><bdi>{sessionTime(locale, item.timezone, item.starts_at, item.ends_at).time}</bdi></div>
                          <div className="ao-time-sub">{ar ? item.sport_ar : item.sport}</div>
                        </div>
                        <div>
                          <div className="ao-row-title"><bdi>{item.title}</bdi></div>
                          <div className="ao-row-sub">
                            {item.branch}{item.roster_count != null ? ` · ${item.roster_count}${item.capacity ? `/${item.capacity}` : ''} ${t('players', 'لاعب')}` : ''}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {sessionPill(item)}
                        {item.missing_register && <span className="ao-pill ao-pill--warn">{t('Missing register', 'سجل مفقود')}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="ao-panel">
              <div className="ao-panel-head">
                <div>
                  <h2>{t('Needs attention', 'يتطلب الانتباه')}</h2>
                  <p>{t('Read-only S23 schedule exceptions and open follow-ups.', 'استثناءات الجدول للقراءة فقط والمتابعات المفتوحة.')}</p>
                </div>
              </div>
              {missingRegister.length === 0 && draftToday.length === 0 && allTasks.length === 0 ? (
                <div className="ao-empty">{t('All clear — no exceptions or pending tasks today.', 'كل شيء مستقر — لا توجد استثناءات أو مهام معلّقة اليوم.')}</div>
              ) : (
                <div className="ao-list">
                  {missingRegister.map(s => (
                    <button key={`miss:${s.id}`} type="button" className="ao-row" onClick={() => setSelected(s)}>
                      <div>
                        <div className="ao-row-title"><bdi>{s.title}</bdi></div>
                        <div className="ao-row-sub">{t('Started session missing attendance register', 'حصة بدأت وسجل حضورها غير مكتمل')}</div>
                      </div>
                      <span className="ao-pill ao-pill--warn">{t('Missing register', 'سجل مفقود')}</span>
                    </button>
                  ))}
                  {draftToday.map(s => (
                    <button key={`draft:${s.id}`} type="button" className="ao-row" onClick={() => setSelected(s)}>
                      <div>
                        <div className="ao-row-title"><bdi>{s.title}</bdi></div>
                        <div className="ao-row-sub">{t('Unpublished draft session', 'مسودة غير منشورة')}</div>
                      </div>
                      <span className="ao-pill ao-pill--neutral">{t('Unpublished', 'مسودة')}</span>
                    </button>
                  ))}
                  {allTasks.slice(0, 6).map(task => (
                    <Link key={task.id} href={taskHref(task)} className="ao-row" style={{ textDecoration: 'none' }}>
                      <div>
                        <div className="ao-row-title">{task.title ?? task.kind}</div>
                        <div className="ao-row-sub">{task.kind}</div>
                      </div>
                      <span className="ao-btn ao-btn--sm">{t('Open →', 'فتح ←')}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* RIGHT-SIDE SESSION INSPECTOR DRAWER */}
      <OwnerDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        eyebrow={t('Session inspector', 'معاينة الحصة')}
        title={selected?.title ?? ''}
        subtitle={selected ? `${selected.date} · ${sessionTime(locale, selected.timezone, selected.starts_at, selected.ends_at).time} · ${selected.branch}` : undefined}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close inspector', 'إغلاق المعاينة')}
        footer={selected ? (
          <>
            {selected.published && selected.state !== 'cancelled' && (
              <Link href={`${base}/attendance/${selected.id}#from=${selected.date}&return=home`} className="ao-btn ao-btn--primary" style={{ width: '100%' }}>
                {t('Open attendance register →', 'فتح سجل الحضور ←')}
              </Link>
            )}
            <Link href={`${base}/programs/${selected.program}`} className="ao-btn" style={{ width: '100%' }}>
              {t('Open program workflow', 'فتح مسار البرنامج')}
            </Link>
            {selected.state !== 'cancelled' && (
              <Link href={`${base}/programs/${selected.program}/${selected.day}/change`} className="ao-btn" style={{ width: '100%' }}>
                {t('Change or cancel session', 'تعديل أو إلغاء الحصة')}
              </Link>
            )}
          </>
        ) : undefined}
      >
        {selected && (
          <>
            <div className="ao-kv-grid">
              <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{selected.state === 'cancelled' ? t('Cancelled', 'ملغى') : selected.published ? t('Published', 'منشور') : t('Unpublished', 'مسودة')}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Sport', 'الرياضة')}</div><div className="ao-kv-v">{ar ? selected.sport_ar : selected.sport}</div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Roster', 'القائمة')}</div><div className="ao-kv-v"><bdi>{selected.roster_count ?? '—'}{selected.capacity ? ` / ${selected.capacity}` : ''}</bdi></div></div>
              <div className="ao-kv"><div className="ao-kv-k">{t('Branch', 'الفرع')}</div><div className="ao-kv-v">{selected.branch}</div></div>
            </div>

            {selected.missing_register && (
              <div className="ao-alert">
                <strong>{t('Missing register (read-only indicator)', 'سجل حضور مفقود (مؤشر للعرض فقط)')}</strong>
                <div style={{ marginTop: 4 }}>{t('Open the authoritative attendance register below to record player marks.', 'افتح سجل الحضور المعتمد أدناه لتسجيل حضور اللاعبين.')}</div>
              </div>
            )}

            {!selected.published && selected.state !== 'cancelled' && (
              <div className="ao-alert">
                <strong>{t('Unpublished draft', 'مسودة غير منشورة')}</strong>
                <div style={{ marginTop: 4 }}>{t('Publish this session in the program workflow so trainers and guardians can view it.', 'انشر هذه الحصة في مسار البرنامج لتظهر للمدربين وأولياء الأمور.')}</div>
              </div>
            )}

            <div className="ao-kv">
              <CalendarRosterDisclosure
                key={`${academy}:${selected.program}:${selected.day}`}
                locale={locale}
                program={selected.program}
                day={selected.day}
                reader={reader}
              />
            </div>
          </>
        )}
      </OwnerDrawer>
    </div>
  );
}
