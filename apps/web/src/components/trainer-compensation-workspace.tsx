'use client';

import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sessionTime } from '@/lib/experience-format';
import WorkspaceShell from './workspace-shell';
import { useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { SkeletonPage } from './ui/skeleton';
import { Button, Input, Select } from './ui/controls';

type Staff = { id: string; name: string; branch: string };
type Coverage = { staff: string | null; status: 'present' | 'absent'; version: number; stale?: boolean };
type Event = { id: string; name: string; day: string; startsAt: string; endsAt: string; branch: string; assigned: string | null; assignedName: string | null; status: string; coverage: Coverage | null };
type Line = { id: string; event: string | null; day: string; name: string; amount: number; start: string; terms: string };
type Run = {
  id: string; status: string; review: string; stale?: boolean; total: number; approved: number; payable: number;
  lines: Line[]; payouts: { id: string; amount: number; method: string; date: string }[];
  adjustments: { id: string; line: string; amount: number }[];
  requests: { id: string; line: string; reason: string; status: string }[];
  periodStart?: string; periodEnd?: string;
  exceptions?: { id: string; name: string; day: string; status: string }[];
};
type Context = {
  role: 'owner' | 'trainer'; timezone: string; staff: Staff[]; events: Event[]; next: string | null;
  terms: { id: string; start: string; end?: string; rate: number | null; basis?: string; fixed?: number; fixedUnit?: string; frequency?: string }[];
  run: Run | null; periodStart?: string; periodEnd?: string; defaultFrequency?: string;
  statements?: { id: string; day: string }[];
};
type Original = { operation: string };
class Failure extends Error { constructor(public code: string) { super(code); } }
const money = (amount: number) => (amount / 100).toFixed(2);
const operationPattern = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
function minor(value: string, signed = false) {
  const normal = value.trim().replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) - (d <= '٩' ? 0x660 : 0x6f0))).replace('٫', '.');
  if (!(signed ? /^-?\d{1,8}(?:\.\d{1,2})?$/ : /^\d{1,8}(?:\.\d{1,2})?$/).test(normal)) return NaN;
  const negative = normal.startsWith('-');
  const [whole, fraction = ''] = (negative ? normal.slice(1) : normal).split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amount > 0 && amount <= 1_000_000_000 ? (negative ? -amount : amount) : NaN;
}
async function api<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/trainer-compensation', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    signal: AbortSignal.timeout(15000), body: JSON.stringify({ academy, ...body }),
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || !Object.hasOwn(json, 'data')) {
    const code = response.status === 401 ? 'sign_in_required' : response.status === 403 && typeof json.error !== 'string' ? 'denied' : typeof json.error === 'string' ? json.error : 'unavailable';
    throw new Failure(code);
  }
  return json.data as T;
}
function monthInTimezone(timezone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    return year && month ? `${year}-${month}` : null;
  } catch { return null; }
}
function readOriginal(key: string): Original | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Object.keys(value).join(',') !== 'operation' ||
      !('operation' in value) || typeof value.operation !== 'string' || !operationPattern.test(value.operation)) throw Error();
    return { operation: value.operation };
  } catch { throw new Failure('recovery'); }
}
export default function TrainerCompensationWorkspace(props: { locale: string; academy: string; trainer?: boolean }) {
  const serverSubject = useWorkspaceSubject();
  const { isLoaded, user } = useUser();
  const subject = serverSubject ?? user?.id ?? null;
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const view = props.trainer ? 'trainer/compensation' : 'trainer-compensation';
  const title = props.trainer ? t('My earnings', 'مستحقاتي') : t('Trainer earnings', 'مستحقات المدربين');
  if (!subject) {
    return (
      <WorkspaceShell
        role={props.trainer ? 'trainer' : 'owner'}
        module="operations"
        locale={props.locale}
        context={props.trainer ? t('Trainer workspace', 'مساحة المدرب') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={`/${ar ? 'en' : 'ar'}/workspace/${props.academy}/${view}`}
        navigation={[{ href: `/${props.locale}/workspace/${props.academy}/${view}`, label: title, current: true }]}
        account={<UserButton />}
      >
        {!isLoaded ? (
          <SkeletonPage variant="table" delayMs={150} label={t('Loading earnings…', 'جارٍ تحميل المستحقات…')} />
        ) : (
          <main className="journey-card apex-compensation-workspace">
            <div className="apex-recovery-panel">
              <p role="alert">{t('Please sign in to view trainer earnings.', 'يرجى تسجيل الدخول لعرض المستحقات.')}</p>
              <div className="journey-actions">
                <Link className="button primary" href={`/${props.locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link>
              </div>
            </div>
          </main>
        )}
      </WorkspaceShell>
    );
  }
  return <Compensation key={`${subject}:${props.academy}:${props.trainer ? 'trainer' : 'owner'}`} {...props} subject={subject} />;
}
function Compensation({ locale, academy, trainer = false, subject }: { locale: string; academy: string; trainer?: boolean; subject: string }) {
  const ar = locale === 'ar', t = (en: string, arabic: string) => ar ? arabic : en;
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const role = trainer ? 'trainer' : 'owner';
  const key = `academyos:trainer-compensation:${subject}:${academy}:${role}`;
  const baseHref = `/${locale}/workspace/${academy}/${trainer ? 'trainer/compensation' : 'trainer-compensation'}`;
  const requestedSection = searchParams.get('section');
  const section = trainer ? 'statement' : ['coverage', 'terms', 'run', 'statement'].includes(requestedSection ?? '') ? requestedSection! : 'terms';
  const requestedMonth = searchParams.get('month');
  const hasRequestedMonth = Boolean(requestedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth));
  const requestedPeriod = searchParams.get('period');
  const [month, setMonth] = useState(() => hasRequestedMonth ? requestedMonth! : new Date().toISOString().slice(0, 7));
  const [period, setPeriod] = useState(() => requestedPeriod && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(requestedPeriod) ? requestedPeriod : '');
  const [basis, setBasis] = useState('session');
  const [frequency, setFrequency] = useState('');
  const [fixedUnit, setFixedUnit] = useState('month');
  const [fixed, setFixed] = useState('');
  const [end, setEnd] = useState('');
  const [extra, setExtra] = useState('');
  const [extraReason, setExtraReason] = useState('');
  const [staff, setStaff] = useState(() => searchParams.get('staff') ?? '');
  const [context, setContext] = useState<Context | null>(null);
  const [busy, setBusy] = useState(true), [refreshing, setRefreshing] = useState(false), [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false), [downloadError, setDownloadError] = useState('');
  const [source, setSource] = useState<{ event: string; trigger: HTMLButtonElement } | null>(null);
  const returnToReview = useRef<HTMLButtonElement>(null);
  const [pending, setPending] = useState<Original | null>(null), [recoveryReady, setRecoveryReady] = useState(false), [recoveryBlocked, setRecoveryBlocked] = useState(false);
  const [coverage, setCoverage] = useState<Record<string, { staff: string; status: 'present' | 'absent' }>>({});
  const [start, setStart] = useState(''), [rate, setRate] = useState('');
  const [approvalReason, setApprovalReason] = useState('');
  const [line, setLine] = useState(''), [correction, setCorrection] = useState(''), [correctionReason, setCorrectionReason] = useState(''), [requestId, setRequestId] = useState('');
  const [payout, setPayout] = useState(''), [method, setMethod] = useState<'cash' | 'bank'>('cash'), [date, setDate] = useState(''), [reference, setReference] = useState(''), [payoutVerified, setPayoutVerified] = useState(false);
  const readVersion = useRef(0), mutation = useRef(false), monthEdited = useRef(hasRequestedMonth), coverageScope = useRef('');
  const taskHref = (target: string, patch: { month?: string; period?: string; staff?: string } = {}) => {
    const query = new URLSearchParams(searchParams.toString());
    query.set('section', target);
    const nextMonth = patch.month ?? month;
    const nextPeriod = Object.hasOwn(patch, 'period') ? patch.period : period;
    const nextStaff = Object.hasOwn(patch, 'staff') ? patch.staff : staff;
    if (nextMonth) query.set('month', nextMonth); else query.delete('month');
    if (nextPeriod) query.set('period', nextPeriod); else query.delete('period');
    if (nextStaff) query.set('staff', nextStaff); else query.delete('staff');
    return `${baseHref}?${query.toString()}`;
  };
  const replaceTaskContext = (patch: { month?: string; period?: string; staff?: string }) => {
    router.replace(taskHref(section, patch), { scroll: false });
  };
  const errorMessage = (code: string) => ({
    sign_in_required: t('Your session expired. Sign in again to continue.', 'انتهت جلستك. سجّل الدخول مجدداً للمتابعة.'),
    denied: t('Access is unavailable. Check your account and current permission.', 'الصلاحية غير متاحة. تحقق من الحساب والصلاحية الحالية.'),
    invalid: t('Check the entered values.', 'تحقق من البيانات المدخلة.'),
    conflict: t('The saved information changed. Review the current details.', 'تغيرت البيانات المحفوظة. راجع التفاصيل الحالية.'),
    review_required: t('The reviewed information changed. Prepare the earnings again.', 'تغيرت البيانات التي راجعتها. أعد تجهيز المستحقات.'),
    limited: t('Too many requests. Wait briefly and retry.', 'طلبات كثيرة. انتظر قليلاً وحاول مجدداً.'),
    unknown: t('The outcome is unknown. Check the original operation before submitting another.', 'النتيجة غير معروفة. تحقق من العملية الأصلية قبل إرسال عملية أخرى.'),
    recovery: t('The recovery reference cannot be read. Keep this tab open and contact support.', 'تعذرت قراءة مرجع الاستعادة. أبقِ الصفحة مفتوحة واتصل بالدعم.'),
    storage: t('The recovery reference could not be saved. Nothing was submitted.', 'تعذر حفظ مرجع الاستعادة. لم يُرسل شيء.'),
  })[code] ?? t('Could not load or confirm the operation. Try again.', 'تعذر تحميل العملية أو تأكيدها. حاول مجدداً.');
  const load = useCallback(async (append = false) => {
    const version = ++readVersion.current;
    const after = append ? context?.next : null;
    if (append && !after) return;
    if (context) setRefreshing(true); else setBusy(true);
    setError('');
    try {
      const result = await api<Context>(academy, { action: 'context', view: role, ...(period ? { period } : { month }), ...(staff && !trainer ? { staff } : {}), ...(after ? { after } : {}) });
      if (result.role !== role || !Array.isArray(result.staff) || !Array.isArray(result.events) || !Array.isArray(result.terms)) throw new Failure('unavailable');
      if (version !== readVersion.current) return;
      const academyMonth = !append && !period && !monthEdited.current ? monthInTimezone(result.timezone) : null;
      if (academyMonth && academyMonth !== month) {
        setMonth(academyMonth);
        return;
      }
      setContext(previous => append && previous ? { ...result, events: [...previous.events, ...result.events] } : result);
      // A revalidation (including the read after a save) must keep unsaved attendance
      // choices for the days the Owner is still editing. Only a different month,
      // period or Trainer selection starts a new set of drafts.
      const scope = `${month}:${period}:${staff}`;
      if (!append && coverageScope.current !== scope) {
        coverageScope.current = scope;
        setCoverage({});
      }
    } catch (cause) {
      if (version !== readVersion.current) return;
      const code = cause instanceof Failure ? cause.code : 'unavailable';
      if (code === 'denied' || code === 'sign_in_required' || !append) setContext(null);
      setError(code);
    } finally { if (version === readVersion.current) { setBusy(false); setRefreshing(false); } }
  }, [academy, role, month, period, staff, trainer, context]);
  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      try { setPending(readOriginal(key)); } catch { setRecoveryBlocked(true); }
      setRecoveryReady(true);
    });
    return () => { live = false; };
  }, [key]);
  useEffect(() => {
    let live = true;
    const versionRef = readVersion;
    Promise.resolve().then(() => { if (live) void load(); });
    return () => { live = false; versionRef.current++; };
  }, [academy, role, month, period, staff]); // eslint-disable-line react-hooks/exhaustive-deps
  async function command(action: string, fields: Record<string, unknown>) {
    if (busy || pending || !recoveryReady || recoveryBlocked || mutation.current) return;
    const original = { operation: crypto.randomUUID() };
    try {
      const value = JSON.stringify(original);
      sessionStorage.setItem(key, value);
      if (sessionStorage.getItem(key) !== value) throw Error();
    } catch { setError('storage'); return; }
    mutation.current = true; setPending(original); setBusy(true); setError('');
    try {
      await api(academy, { action, ...original, ...fields });
      sessionStorage.removeItem(key); setPending(null); showToast(t('Changes saved.', 'تم حفظ التغييرات.'), 'success');
      if (action === 'payout') { setPayout(''); setReference(''); setPayoutVerified(false); }
      setBusy(false); mutation.current = false;
      await load();
    } catch (cause) {
      const code = cause instanceof Failure ? cause.code : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'conflict', 'review_required', 'limited', 'setup_required'].includes(code)) {
        sessionStorage.removeItem(key); setPending(null);
        if (code === 'denied' || code === 'sign_in_required') setContext(null);
        setError(code);
      } else setError('unknown');
      setBusy(false); mutation.current = false;
    }
  }
  async function reconcile() {
    if (!pending || busy || mutation.current) return;
    mutation.current = true; setBusy(true); setError('');
    try {
      const result = await api<{ id?: string; action?: string; cancelled?: boolean }>(academy, { action: 'operation', ...pending });
      if (!result.cancelled && (!result.id || !result.action)) throw new Failure('unavailable');
      sessionStorage.removeItem(key); setPending(null);
      showToast(
        result.cancelled ? t('The original operation was cancelled. Review your entries before submitting again.', 'أُلغيت العملية الأصلية. راجع البيانات قبل إعادة الإرسال.') : t('Original operation confirmed.', 'تم تأكيد العملية الأصلية.'),
        result.cancelled ? 'info' : 'success',
      );
      setBusy(false); mutation.current = false;
      await load();
    } catch (cause) { const code = cause instanceof Failure ? cause.code : 'unavailable'; if (code === 'denied' || code === 'sign_in_required') setContext(null); setError(code); setBusy(false); mutation.current = false; }
  }
  const view = trainer ? 'trainer/compensation' : 'trainer-compensation';
  const title = trainer ? t('My earnings', 'مستحقاتي') : t('Trainer earnings', 'مستحقات المدربين');
  const pageHeading = trainer ? title : t('Compensation', 'تعويضات المدربين');
  const canAct = Boolean(context) && recoveryReady && !recoveryBlocked && !busy && !pending;
  const run = context?.run;
  useEffect(() => {
    if (section === 'coverage' && source) {
      requestAnimationFrame(() => {
        document.getElementById(`coverage-${source.event}`)?.scrollIntoView({
          block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
        returnToReview.current?.focus();
      });
    } else if (section === 'run' && source) {
      requestAnimationFrame(() => source.trigger.isConnected && source.trigger.focus());
    } else requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('.app-scene .main > main')?.scrollTo(0, 0);
      window.scrollTo(0, 0);
    });
  }, [section, source]);
  const openCoverage = (event: string, trigger: HTMLButtonElement) => {
    setSource({ event, trigger });
    router.push(taskHref('coverage'), { scroll: false });
  };
  const returnFromCoverage = () => {
    router.push(taskHref('run'), { scroll: false });
  };
  async function downloadPayslip(runId: string) {
    setDownloading(true);
    setDownloadError('');
    try {
      const response = await fetch('/api/trainer-compensation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        signal: AbortSignal.timeout(15000), body: JSON.stringify({ action: 'payslip', academy, view: role, locale, run: runId }),
      });
      if (!response.ok || response.headers.get('content-type') !== 'application/pdf') {
        const failure = await response.json().catch(() => ({}));
        throw new Failure(failure.error ?? 'unavailable');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `trainer-payslip-${runId}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setDownloadError(errorMessage(cause instanceof Failure ? cause.code : 'unavailable'));
    } finally { setDownloading(false); }
  }
  const cadence = (value: string | undefined) => value === 'week' ? t('Weekly', 'أسبوعي') : t('Monthly', 'شهري');
  const statusLabel = (status: string) => ({
    present: t('Present', 'حاضر'), absent: t('Absent', 'غائب'),
    completed: t('Completed', 'مكتملة'), scheduled: t('Scheduled', 'مجدولة'), cancelled: t('Cancelled', 'ملغاة'),
    draft: t('Ready for review', 'جاهزة للمراجعة'), approved: t('Approved', 'معتمدة'),
    pending: t('Pending', 'قيد المراجعة'), resolved: t('Resolved', 'تمت المعالجة'),
  })[status] ?? status;
  const initialLoading = busy && !context && !error && !pending;
  const isRefreshing = (busy || refreshing) && !initialLoading;
  return <WorkspaceShell navigationPending={initialLoading} role={context?.role ?? 'workspace'} module="operations" locale={locale}
    context={context ? (trainer ? t('Trainer workspace', 'مساحة المدرب') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')) : t('Academy workspace', 'مساحة الأكاديمية')}
    title={title} homeHref={`/${locale}/workspace`} languageHref={`/${ar ? 'en' : 'ar'}/workspace/${academy}/${view}`}
    navigation={[{ href: `/${locale}/workspace/${academy}/${view}`, label: title, current: true }]} account={<UserButton />}>
    <main className="journey-card apex-compensation-workspace">
      {!trainer && (
        <nav className="apex-tabs apex-compensation-sections" aria-label={t('Finance sections', 'أقسام المالية')}>
          <Link href={`/${locale}/workspace/${academy}/billing`} className="tab">
            {t('Academy billing', 'فواتير الأكاديمية')}
          </Link>
          <Link href={`/${locale}/workspace/${academy}/trainer-compensation`} className="tab active" aria-current="page">
            {t('Trainer earnings', 'مستحقات المدربين')}
          </Link>
          <Link href={`/${locale}/workspace/${academy}/platform-plan`} className="tab">
            {t('Platform plan', 'خطة المنصة')}
          </Link>
        </nav>
      )}
      <header className="apex-compensation-heading">
        <div className="apex-studio-title">
          <span className="apex-compensation-eyebrow">
            {trainer ? t('Own earnings statement', 'كشف مستحقاتي') : t('Separate trainer ledger', 'سجل مستقل للمدربين')}
          </span>
          <h1>{pageHeading}</h1>
          <p>{trainer ? t('Review your sessions, approved payslips, and payouts.', 'راجع جلساتك وقسائم المستحقات المعتمدة والدفعات.') : t('Scheduled assignment, arrival, verified coverage and approved pay are separate.', 'التكليف المجدول والحضور والتغطية المتحققة والأجر المعتمد أمور منفصلة.')}</p>
        </div>
        {isRefreshing && <span className="apex-role-badge" aria-live="polite">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
      </header>
      {!trainer && <nav className="apex-tabs apex-compensation-tabs" aria-label={t('Trainer tasks', 'مهام المدربين')}>
        {([
          ['coverage', t('Arrival & coverage', 'الوصول والتغطية')],
          ['terms', t('Terms', 'الشروط')],
          ['run', t('Pay run', 'دفعة المستحقات')],
          ['statement', t('Statements', 'الكشوفات')],
        ] as const).map(([id, label]) => <Link key={id} href={taskHref(id)} scroll={false}
          className={`tab${section === id ? ' active' : ''}`} aria-current={section === id ? 'page' : undefined}>
          {label}
        </Link>)}
      </nav>}
      {recoveryBlocked && <p role="alert" className="apex-recovery-panel">{errorMessage('recovery')}</p>}
      {error && <div role="alert" className="apex-recovery-panel">
        <p>{errorMessage(error)}</p>
        {error === 'sign_in_required' ? (
          <div className="journey-actions"><Link className="button primary" href={`/${locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div>
        ) : !pending ? (
          <div className="journey-actions"><Button disabled={busy} onClick={() => void load()}>{t('Try again', 'حاول مجدداً')}</Button></div>
        ) : null}
      </div>}
      {pending && <section role="status" className="apex-focus-card apex-recovery-panel">
        <p>{t('An original operation needs confirmation. Do not submit it again.', 'تحتاج العملية الأصلية إلى تأكيد. لا ترسلها مرة أخرى.')}</p>
        <div className="journey-actions">
          <Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button>
        </div>
      </section>}
      {initialLoading ? (
        <SkeletonPage variant="table" delayMs={150} label={t('Loading earnings…', 'جارٍ تحميل المستحقات…')} />
      ) : (
        <>
      <section className="apex-planning-card apex-compensation-filters" aria-label={t('Earnings filters', 'مرشحات المستحقات')}>
        <div className="apex-compare">
          {(trainer || section !== 'terms') && <div>
            <label className="apex-field-label"><span>{t('Month', 'الشهر')}</span> <Input type="month" value={month} disabled={busy || !!pending} onChange={e => { const value = e.target.value; monthEdited.current = true; setContext(null); setSource(null); setPeriod(''); setMonth(value); replaceTaskContext({ month: value, period: '', staff }); }} /></label>
          </div>}
          {(section === 'run' || section === 'statement') && <div>
            <label className="apex-field-label"><span>{t('Payslip date', 'تاريخ قسيمة المستحقات')}</span> <Input type="date" value={period} disabled={busy || !!pending}
              onChange={e => { const value = e.target.value; setContext(null); setSource(null); setPeriod(value); replaceTaskContext({ period: value }); }} /></label>
          </div>}
        </div>
        {context && <>
          {!trainer && <label className="apex-field-label"><span>{t('Trainer', 'المدرب')}</span> <Select value={staff} disabled={busy || !!pending} onChange={e => { const value = e.target.value; setContext(null); setSource(null); setStaff(value); replaceTaskContext({ staff: value }); }}><option value="">{t('Select a trainer', 'اختر مدرباً')}</option>{context.staff.map(item => <option key={item.id} value={item.id}>{item.name} · {item.branch}</option>)}</Select></label>}
          <p className="muted">{t('Academy time zone', 'المنطقة الزمنية للأكاديمية')}: {context.timezone}</p>
        </>}
      </section>
      {context && <>
        {!trainer && <div className="apex-finance-grid" hidden={section !== 'coverage' && section !== 'terms'}>
          <section className="apex-planning-card" hidden={section !== 'coverage'}>
            <h2>{t('Staff attendance', 'حضور المدربين')}</h2>
            {context.events.map(event => {
              const entry = coverage[event.id] ?? { staff: event.coverage?.staff ?? event.assigned ?? '', status: event.coverage?.status ?? 'present' };
              return <article className="apex-focus-card apex-coverage-card" id={`coverage-${event.id}`} key={event.id} aria-label={`${event.name} · ${event.day}`}>
                <h3>{event.name} · {event.day}</h3>
                {source?.event === event.id && <div className="journey-actions"><Button ref={returnToReview} onClick={returnFromCoverage}>{t('Back to earnings review', 'العودة إلى مراجعة المستحقات')}</Button></div>}
                <p>{t('Scheduled trainer', 'المدرب المجدول')}: {event.assignedName ?? t('Unassigned', 'غير معين')} · {t('Branch', 'الفرع')}: {event.branch} · {t('Session status', 'حالة الجلسة')}: {statusLabel(event.status)} · {sessionTime(locale, context.timezone, event.startsAt, event.endsAt).time}</p>
                <p>{t('Saved attendance', 'الحضور المحفوظ')}: {event.coverage ? `${statusLabel(event.coverage.status)} · ${event.coverage.version}` : t('Unverified', 'غير متحقق')}{event.coverage?.stale && ` · ${t('Session changed. Verify attendance again.', 'تغيرت الجلسة. تحقق من الحضور مجدداً.')}`}</p>
                {event.coverage?.staff && <p>{t('Saved actual trainer', 'المدرب الفعلي المحفوظ')}: {context.staff.find(person => person.id === event.coverage?.staff)?.name ?? t('Unavailable', 'غير متاح')}</p>}
                <label className="apex-field-label"><span>{t('Attendance status', 'حالة الحضور')}</span> <Select value={entry.status} disabled={!canAct} onChange={e => setCoverage(v => ({ ...v, [event.id]: { ...entry, status: e.target.value as 'present' | 'absent' } }))}><option value="present">{t('Present', 'حاضر')}</option><option value="absent">{t('Absent', 'غائب')}</option></Select></label>
                {entry.status === 'present' && <label className="apex-field-label"><span>{t('Actual trainer', 'المدرب الفعلي')}</span> <Select value={entry.staff} disabled={!canAct} onChange={e => setCoverage(v => ({ ...v, [event.id]: { ...entry, staff: e.target.value } }))}><option value="">{t('Select a trainer', 'اختر مدرباً')}</option>{context.staff.map(person => <option key={person.id} value={person.id}>{person.name} · {person.branch}</option>)}</Select></label>}
                <div className="journey-actions">
                  <Button variant="primary" disabled={!canAct || event.status !== 'completed' || (entry.status === 'present' && !entry.staff)} onClick={() => void command('coverage', { event: event.id, staff: entry.status === 'present' ? entry.staff : null, status: entry.status, version: event.coverage?.version ?? 0 })}>{t('Save attendance', 'حفظ الحضور')}</Button>
                </div>
              </article>;
            })}
            {context.next && <div className="journey-actions"><Button disabled={!canAct} onClick={() => void load(true)}>{t('More sessions', 'المزيد من الجلسات')}</Button></div>}
          </section>
          {staff && <section className="apex-planning-card" hidden={section !== 'terms'}>
            <h2>{t('Effective contract', 'العقد الساري')}</h2>
            {context.terms.length > 0 && <div className="apex-ledger-notes">
              {context.terms.map(term => <p key={term.id}><bdi>{term.start}{term.end && ` – ${term.end}`}</bdi>
                {term.fixed ? ` · ${money(term.fixed)} ${cadence(term.fixedUnit)}` : ''}
                {term.rate ? ` · ${money(term.rate)} ${t('per eligible session', 'لكل جلسة مؤهلة')}` : ''}
                {term.frequency && ` · ${cadence(term.frequency)} ${t('payslip', 'قسيمة')}`}</p>)}
            </div>}
            <label className="apex-field-label"><span>{t('Effective from', 'ساري من')}</span> <Input type="date" value={start} disabled={!canAct} onChange={e => setStart(e.target.value)} /></label>
            <label className="apex-field-label"><span>{t('Pay basis', 'أساس الأجر')}</span> <Select value={basis} disabled={!canAct} onChange={e => setBasis(e.target.value)}>
              <option value="session">{t('Per session', 'لكل جلسة')}</option><option value="fixed">{t('Fixed pay', 'أجر ثابت')}</option>
              <option value="hybrid">{t('Fixed plus extra sessions', 'ثابت مع جلسات إضافية')}</option>
            </Select></label>
            {basis !== 'fixed' && <label className="apex-field-label"><span>{t('Session rate', 'أجر الجلسة')}</span> <Input inputMode="decimal" value={rate} disabled={!canAct} onChange={e => setRate(e.target.value)} /></label>}
            {basis !== 'session' && <>
              <label className="apex-field-label"><span>{t('Fixed amount', 'المبلغ الثابت')}</span> <Input inputMode="decimal" value={fixed} disabled={!canAct} onChange={e => setFixed(e.target.value)} /></label>
              <label className="apex-field-label"><span>{t('Fixed rate period', 'فترة الأجر الثابت')}</span> <Select value={fixedUnit} disabled={!canAct} onChange={e => setFixedUnit(e.target.value)}>
                <option value="week">{cadence('week')}</option><option value="month">{cadence('month')}</option>
              </Select></label>
            </>}
            <label className="apex-field-label"><span>{t('Payslip schedule', 'دورية القسيمة')}</span> <Select value={frequency} disabled={!canAct} onChange={e => setFrequency(e.target.value)}>
              <option value="">{t('Academy default', 'الإعداد الافتراضي للأكاديمية')}{context.defaultFrequency && ` · ${cadence(context.defaultFrequency)}`}</option>
              <option value="week">{cadence('week')}</option><option value="month">{cadence('month')}</option>
            </Select></label>
            <label className="apex-field-label"><span>{t('Effective through (optional)', 'ساري حتى (اختياري)')}</span> <Input type="date" value={end} min={start || undefined} disabled={!canAct} onChange={e => setEnd(e.target.value)} /></label>
            <div className="journey-actions">
              <Button disabled={!canAct || !start || Boolean(end && end<start) || (basis!=='fixed' && !Number.isSafeInteger(minor(rate))) || (basis!=='session' && !Number.isSafeInteger(minor(fixed)))}
                onClick={() => void command('terms', { staff, start, ...(basis==='session' && !end && !frequency && !period
                  ? { rate: minor(rate) }
                  : { basis, rate: basis==='fixed' ? 0 : minor(rate), fixed: basis==='session' ? 0 : minor(fixed),
                    ...(basis!=='session' && {fixedUnit}), ...(end && {end}), ...(frequency && {frequency}) }) })}>{t('Save terms', 'حفظ شروط العقد')}</Button>
            </div>
          </section>}
        </div>}
        {!trainer && section === 'terms' && !staff && <p className="muted">{t('Select a trainer to review or update effective terms.', 'اختر مدرباً لمراجعة الشروط السارية أو تحديثها.')}</p>}

        {context.statements && context.statements.length > 0 && <section className="apex-planning-card" hidden={!trainer && section !== 'statement'}>
          <h2>{t('Approved payslips', 'القسائم المعتمدة')}</h2>
          <div className="journey-actions">
            {context.statements.map(item => <Link key={item.id} className="button" href={taskHref('statement', { period: item.day })}
              aria-current={period === item.day ? 'date' : undefined}><bdi>{item.day}</bdi></Link>)}
          </div>
        </section>}
        {run && <section className="apex-ledger-card" hidden={!trainer && section !== 'run'}>
          <div className="apex-money-hero">
            <div className="apex-money-hero-head">
              <div className="apex-studio-title">
                <span className="apex-role-badge">{statusLabel(run.status)}</span>
                <h2>{t('Earnings statement', 'كشف المستحقات')}</h2>
                {run.periodStart && <p><bdi>{run.periodStart} – {run.periodEnd}</bdi></p>}
              </div>
              {run.status === 'approved' && <Button variant="soft" disabled={!canAct || downloading} onClick={() => void downloadPayslip(run.id)}>{downloading ? t('Preparing PDF…', 'جارٍ تجهيز القسيمة…') : t('Download approved PDF', 'تنزيل القسيمة المعتمدة PDF')}</Button>}
            </div>
            <div className="apex-money-hero-metrics">
              <div>
                <span>{t('Status', 'الحالة')}</span>
                <strong>{statusLabel(run.status)}</strong>
              </div>
              <div>
                <span>{run.periodStart ? t('Earnings', 'المستحقات') : t('Session earnings', 'مستحقات الجلسات')}</span>
                <strong><bdi>{money(run.total)}</bdi></strong>
              </div>
            </div>
            {run.status === 'approved' && <p className="apex-money-hero-summary">
              {t('Approved after corrections', 'المعتمد بعد التصحيحات')}: <bdi>{money(run.approved)}</bdi> · {t('Paid', 'المدفوع')}: <bdi>{money(run.payouts.reduce((sum, item) => sum + item.amount, 0))}</bdi> · {t('Still owed', 'المتبقي للدفع')}: <bdi>{money(run.payable)}</bdi>
            </p>}
          </div>
          {downloadError && <p role="alert" className="apex-recovery-panel">{downloadError}</p>}
          {run.stale && <p role="status" className="apex-recovery-panel">{t('Attendance changed. Prepare earnings again before approval.', 'تغيّر الحضور. أعد تجهيز المستحقات قبل الاعتماد.')}</p>}
          {run.exceptions && run.exceptions.length > 0 && <div className="apex-ledger-notes">
            {run.exceptions.map(item => <p key={item.id}>{item.name} · <bdi>{item.day}</bdi> · {statusLabel(item.status)}
              {!trainer && context.events.some(event => event.id === item.id) && <> <Button disabled={!canAct} onClick={e => openCoverage(item.id, e.currentTarget)}>{t('Review coverage', 'مراجعة التغطية')}</Button></>}
            </p>)}
          </div>}
          <div className="apex-ledger-scroll" role="region" aria-label={t('Earning lines', 'تفاصيل المستحقات')} tabIndex={0}>
            <table className="apex-ledger-table">
              <thead><tr><th>{t('Session', 'الجلسة')}</th><th>{t('Date', 'التاريخ')}</th><th>{t('Effective from', 'ساري من')}</th><th>{t('Amount', 'المبلغ')}</th></tr></thead>
              <tbody>{run.lines.map(item => <tr key={item.id}>
                <td>{!trainer && item.event && context.events.some(event => event.id === item.event)
                  ? <Button disabled={!canAct} onClick={e => openCoverage(item.event!, e.currentTarget)}>{item.name}</Button>
                  : item.name}</td><td>{item.day}</td><td>{item.start}</td><td>{money(item.amount)}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <p className="muted apex-ledger-scroll-hint">{t('Swipe the table to see all columns.', 'مرّر الجدول أفقياً لعرض كل الأعمدة.')}</p>
          {(run.adjustments.length > 0 || run.payouts.length > 0 || run.requests.length > 0) && <div className="apex-ledger-notes">
            {run.adjustments.map(item => <p key={item.id}>{t('Adjustment', 'التسوية')}: {money(item.amount)}</p>)}
            {run.payouts.map(item => <p key={item.id}>{t('Payout', 'الدفعة')}: {money(item.amount)} · {item.date} · {item.method === 'bank' ? t('Bank transfer', 'تحويل بنكي') : t('Cash', 'نقداً')}</p>)}
            {run.requests.map(item => <p key={item.id}>{t('Correction request', 'طلب التصحيح')}: {statusLabel(item.status)} · {item.reason}</p>)}
          </div>}
          {!trainer && run.status !== 'approved' && <section className="apex-focus-card">
            <label className="apex-field-label"><span>{t('Approval reason', 'سبب الاعتماد')}</span> <Input value={approvalReason} disabled={!canAct || run.stale} onChange={e => setApprovalReason(e.target.value)} /></label>
            <div className="journey-actions">
              <Button variant="primary" disabled={!canAct || run.stale || !approvalReason.trim()} onClick={() => void command('approve', { run: run.id, review: run.review, reason: approvalReason.trim() })}>{t('Approve earnings', 'اعتماد المستحقات')}</Button>
            </div>
          </section>}
          {run.status === 'approved' && <div className="apex-finance-grid">
            <section className="apex-planning-card">
              <h3>{t('Corrections', 'التصحيحات')}</h3>
              <label className="apex-field-label"><span>{t('Earning line', 'بند المستحقات')}</span> <Select value={line} disabled={!canAct} onChange={e => { setLine(e.target.value); setRequestId(''); }}><option value="">{t('Select an earning', 'اختر بنداً')}</option>{run.lines.map(item => <option key={item.id} value={item.id}>{item.day} · {item.name} · {money(item.amount)}</option>)}</Select></label>
              {!trainer && <label className="apex-field-label"><span>{t('Correction amount', 'مبلغ التصحيح')}</span> <Input inputMode="decimal" value={correction} disabled={!canAct} onChange={e => setCorrection(e.target.value)} /></label>}
              <label className="apex-field-label"><span>{t('Correction reason', 'سبب التصحيح')}</span> <Input value={correctionReason} disabled={!canAct} onChange={e => setCorrectionReason(e.target.value)} /></label>
              {trainer ? <div className="journey-actions"><Button variant="primary" disabled={!canAct || !line || !correctionReason.trim()} onClick={() => void command('request', { line, reason: correctionReason.trim() })}>{t('Request correction', 'طلب تصحيح')}</Button></div> : <>
                {run.requests.length > 0 && <label className="apex-field-label"><span>{t('Correction request', 'طلب التصحيح')}</span> <Select value={requestId} disabled={!canAct} onChange={e => setRequestId(e.target.value)}><option value="">{t('None', 'بدون')}</option>{run.requests.filter(item => item.status === 'pending' && item.line === line).map(item => <option key={item.id} value={item.id}>{item.reason}</option>)}</Select></label>}
                <div className="journey-actions">
                  <Button disabled={!canAct || !line || !correctionReason.trim() || !Number.isSafeInteger(minor(correction, true))} onClick={() => void command('adjust', { line, amount: minor(correction, true), reason: correctionReason.trim(), ...(requestId ? { request: requestId } : {}) })}>{t('Post correction', 'ترحيل التصحيح')}</Button>
                </div>
              </>}
            </section>
            {!trainer && run.payable > 0 && <section className="apex-focus-card">
              <h3>{t('Record a verified payout', 'تسجيل دفعة متحقق منها')}</h3>
              <label className="apex-field-label"><span>{t('Payout amount', 'مبلغ الدفعة')}</span> <Input inputMode="decimal" value={payout} disabled={!canAct} onChange={e => setPayout(e.target.value)} /></label>
              <label className="apex-field-label"><span>{t('Payout method', 'طريقة الدفع')}</span> <Select value={method} disabled={!canAct} onChange={e => setMethod(e.target.value as 'cash' | 'bank')}><option value="cash">{t('Cash', 'نقداً')}</option><option value="bank">{t('Bank transfer', 'تحويل بنكي')}</option></Select></label>
              <label className="apex-field-label"><span>{t('Payout date', 'تاريخ الدفع')}</span> <Input type="date" value={date} disabled={!canAct} onChange={e => setDate(e.target.value)} /></label>
              <label className="apex-field-label"><span>{t('Payout reference', 'مرجع الدفعة')}</span> <Input value={reference} disabled={!canAct} onChange={e => setReference(e.target.value)} /></label>
              <label className="apex-field-label-check"><input type="checkbox" checked={payoutVerified} disabled={!canAct} onChange={e => setPayoutVerified(e.target.checked)} /> <span>{t('I verified this fictional payout', 'تحققت من هذه الدفعة الافتراضية')}</span></label>
              {minor(payout) > run.payable && <p role="status" className="apex-recovery-panel">{t('The payout exceeds the outstanding balance.', 'مبلغ الدفعة يتجاوز الرصيد المتبقي.')}</p>}
              <div className="journey-actions">
                <Button variant="primary" disabled={!canAct || !payoutVerified || !date || !Number.isSafeInteger(minor(payout)) || minor(payout) > run.payable || (method === 'bank' && !reference.trim())} onClick={() => void command('payout', { run: run.id, amount: minor(payout), method, date, reference: reference.trim() })}>{t('Record payout', 'تسجيل الدفعة')}</Button>
              </div>
            </section>}
          </div>}
        </section>}
        {!trainer && <section className="apex-planning-card" hidden={section !== 'run'}>
          <h2>{t('Prepare earnings', 'تجهيز المستحقات')}</h2>
          {staff ? <>
            {period && <div className="apex-focus-card">
              <label className="apex-field-label"><span>{t('Extra session', 'جلسة إضافية')}</span> <Select value={extra} onChange={e => setExtra(e.target.value)} disabled={!canAct}>
                <option value="">{t('Select a session', 'اختر جلسة')}</option>
                {context.events.filter(event => event.status !== 'cancelled').map(event => <option key={event.id} value={event.id}>{event.name} · {event.day}</option>)}
              </Select></label>
              <label className="apex-field-label"><span>{t('Extra session reason', 'سبب الجلسة الإضافية')}</span> <Input value={extraReason} onChange={e => setExtraReason(e.target.value)} disabled={!canAct} /></label>
              <div className="journey-actions">
                <Button disabled={!canAct || !extra || !extraReason.trim()} onClick={() => void command('extra', { staff, event: extra, reason: extraReason.trim() })}>{t('Save extra session', 'حفظ الجلسة الإضافية')}</Button>
              </div>
            </div>}
            {context.periodStart && <p><bdi>{context.periodStart} – {context.periodEnd}</bdi></p>}
            <div className="journey-actions">
              <Button variant="primary" disabled={!canAct || !(period || month)} onClick={() => void command('prepare', { staff, ...(period ? { period } : { month }) })}>{t('Prepare earnings', 'تجهيز المستحقات')}</Button>
            </div>
          </> : <p className="muted">{t('Select a trainer to review or prepare earnings.', 'اختر مدرباً لمراجعة المستحقات أو تجهيزها.')}</p>}
        </section>}
        {!trainer && <section className="apex-ledger-card" hidden={section !== 'statement'}>
          {run?.status === 'approved' ? <>
            <div className="apex-money-hero">
              <div className="apex-money-hero-head">
                <div className="apex-studio-title">
                  <span className="apex-role-badge">{statusLabel(run.status)}</span>
                  <h2>{t('Approved earnings statement', 'كشف المستحقات المعتمد')}</h2>
                  {run.periodStart && <p><bdi>{run.periodStart} – {run.periodEnd}</bdi></p>}
                </div>
                <Button variant="soft" disabled={!canAct || downloading} onClick={() => void downloadPayslip(run.id)}>
                  {downloading ? t('Preparing PDF…', 'جارٍ تجهيز القسيمة…') : t('Download approved PDF', 'تنزيل القسيمة المعتمدة PDF')}
                </Button>
              </div>
              <div className="apex-money-hero-metrics">
                <div><span>{t('Earnings', 'المستحقات')}</span><strong><bdi>{money(run.total)}</bdi></strong></div>
                <div><span>{t('Approved after corrections', 'المعتمد بعد التصحيحات')}</span><strong><bdi>{money(run.approved)}</bdi></strong></div>
                <div><span>{t('Paid', 'المدفوع')}</span><strong><bdi>{money(run.payouts.reduce((sum, item) => sum + item.amount, 0))}</bdi></strong></div>
                <div><span>{t('Still owed', 'المتبقي للدفع')}</span><strong><bdi>{money(run.payable)}</bdi></strong></div>
              </div>
            </div>
            <div className="apex-ledger-scroll" role="region" aria-label={t('Earning lines', 'تفاصيل المستحقات')} tabIndex={0}>
              <table className="apex-ledger-table">
                <thead><tr><th>{t('Session', 'الجلسة')}</th><th>{t('Date', 'التاريخ')}</th><th>{t('Effective from', 'ساري من')}</th><th>{t('Amount', 'المبلغ')}</th></tr></thead>
                <tbody>{run.lines.map(item => <tr key={item.id}><td>{item.name}</td><td>{item.day}</td><td>{item.start}</td><td>{money(item.amount)}</td></tr>)}</tbody>
              </table>
            </div>
            <p className="muted apex-ledger-scroll-hint">{t('Swipe the table to see all columns.', 'مرّر الجدول أفقياً لعرض كل الأعمدة.')}</p>
            {(run.adjustments.length > 0 || run.payouts.length > 0) && <div className="apex-ledger-notes">
              {run.adjustments.map(item => <p key={item.id}>{t('Adjustment', 'التسوية')}: {money(item.amount)}</p>)}
              {run.payouts.map(item => <p key={item.id}>{t('Payout', 'الدفعة')}: {money(item.amount)} · <bdi>{item.date}</bdi> · {item.method === 'bank' ? t('Bank transfer', 'تحويل بنكي') : t('Cash', 'نقداً')}</p>)}
            </div>}
          </> : <div role="status">
            <h2>{t('Approved statement', 'كشف المستحقات المعتمد')}</h2>
            <p className="muted">{context.statements?.length
              ? t('Choose an approved payslip above to view its statement.', 'اختر قسيمة معتمدة أعلاه لعرض كشفها.')
              : t('No approved payslips are available for this trainer.', 'لا توجد قسائم معتمدة لهذا المدرب.')}</p>
          </div>}
        </section>}
      </>}
        </>
      )}
    </main>
  </WorkspaceShell>;
}
