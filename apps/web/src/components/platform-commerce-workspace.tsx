'use client';

import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useRef, useState } from 'react';
import WorkspaceShell from './workspace-shell';
import { useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { SkeletonPage } from './ui/skeleton';
import PlatformDemoPreview from './platform-demo-preview';
import PlatformDemoLifecycleActions from './platform-demo-lifecycle-actions';
import PlatformAcademyBillingSettings from './platform-academy-billing-settings';
import PlatformReceivables, { CapacityException } from './platform-receivables';
import PlatformPrepaidBilling from './platform-prepaid-billing';
import PlatformOwnerCommercialOverview, { type CommercialOverview } from './platform-owner-commercial-overview';
import PlatformCommercialCatalog, { type CatalogSnapshot } from './platform-commercial-catalog';
import DemoConversionFlow from './demo-conversion-flow';
import { Button, Input, Select } from './ui/controls';

type View = 'platform' | 'owner';
type Plan = { id: string; version: number; price: number; trialDays: number; programLimit: number; paymobPlanId?: number | null; whopPlanId?: string | null };
type Subscription = {
  id: string; plan: string; planVersion: number; trialStart: string; trialEnd: string; periodStart: string;
  periodEnd: string; due: string; graceEnd: string; status: string; programCount: number;
  programLimit: number; price: number; dunningState: string; dunningStarted: string | null; retryCount: number;
};
type Invoice = { id: string; amount: number; paid: number; balance: number; issuedOn: string; due: string; periodStart: string; periodEnd: string };
type Claim = { id: string; amount: number; reference: string; state: string; version: number; submittedOn: string; reason: string | null };
type Context = { role: View; academies: { id: string; name: string; setup: boolean }[]; plans: Plan[]; subscription: Subscription | null; invoice: Invoice | null; claims: Claim[]; prepaidAvailable?: boolean; prepaidCurrent?: boolean; launchSettingsAvailable?: boolean; platformOverviewAvailable?: boolean; platformCatalogAvailable?: boolean; capacityExceptionsAvailable?: boolean; commercialStatus?: CommercialStatus; capacity?: Capacity };
type Demo = { academyId: string; name: string; status: 'active' | 'held' | 'deleted'; lastActiveAt: string; heldAt: string | null; deletedAt: string | null; invitationId: string | null; deliveryStatus: string | null; deliveryAttempts: number | null; deliveryChannel: string | null; expiresAt: string | null; seedItems?: { type: string; quantity: number; labelEn: string; labelAr: string }[] };
type CapacityResource = { base: number | null; effective: number | null; used: number | null; exception: { limit: number; expiresOn: string; reason: string } | null };
type Capacity = { subscribed: boolean; enforced: boolean; resources: Record<'program' | 'player' | 'branch' | 'staff' | 'storage', CapacityResource>; storageMeasuredOn: string | null; freeReference: { player: number; branch: number; staff: number; storage: number } | null };
type CommercialStatus = { state: string; accountType: string; setupComplete: boolean; paidThrough: string | null; nextAction: string };
type PlanChange = { id: string; changeType: string; effectiveOn: string; fromVersion: number; toVersion: number; currentPrice: number; newPrice: number; currentProgramLimit: number; newProgramLimit: number; status: string; acceptedAt: string | null; acceptedBy: string | null };
type PlanChangeContext = { currentPlan: { version: number; price: number; programLimit: number } | null; requests: PlanChange[] };
type BenefitMigration = { id: string; fromVersion: number; toVersion: number; benefit: string; effectiveOn: string; approvedBy: string | null };
type Addon = { id?: string; code: string; name: string; quantity?: number; unitPrice: number; unit: string; effectiveOn?: string; removedOn?: string | null };
type PaymentMethod = { id: string; type: string; label: string; last4: string | null; provider: string; status: string };
type Completion = {
  academyId: string;
  subscription: { id: string; planVersion: number; price: number; periodStart: string; periodEnd: string; storageLimitBytes: number } | null;
  invoice: { id: string; amount: number; paid: number; balance: number; billingCycle: string; periodStart: string; periodEnd: string } | null;
  renewal: { nextPeriodStart: string; ready: boolean; acceptedChange: { id: string; toVersion: number; changeType: string; effectiveOn: string; appliedAt: string | null } | null };
  addons: Addon[];
  availableAddons: Addon[];
  paymentMethods: PaymentMethod[];
  storage: { bytes: number; limitBytes: number; measuredOn: string | null; source: string };
  demoSeed: { type: string; quantity: number; labelEn: string; labelAr: string }[];
};
type Original = { operation: string; academy?: string; demo?: true };
type Props = { locale: string; view: View; academy?: string; initialAcademy?: string; initialInvoice?: string; serverSubject?: string };
class Failure extends Error { constructor(public code: string) { super(code); } }

const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
const formatMoney = (amount: number) => (amount / 100).toFixed(2);

async function api<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/platform-commerce', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    signal: AbortSignal.timeout(15000), body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !Object.hasOwn(result, 'data')) {
    const code = response.status === 401 ? 'sign_in_required' : response.status === 403 && typeof result.error !== 'string' ? 'denied' : typeof result.error === 'string' ? result.error : 'unavailable';
    throw new Failure(code);
  }
  return result.data as T;
}

function originalFromStorage(key: string): Original | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    const item = value as Record<string, unknown>;
    if (Object.keys(item).some(field => !['operation', 'academy', 'demo'].includes(field)) ||
        typeof item.operation !== 'string' || !uuid.test(item.operation) ||
        (item.academy !== undefined && (typeof item.academy !== 'string' || !uuid.test(item.academy))) ||
        (item.demo !== undefined && (item.demo !== true || !item.academy))) throw Error();
    return { operation: item.operation, ...(typeof item.academy === 'string' ? { academy: item.academy } : {}),
      ...(item.demo === true ? { demo: true } : {}) };
  } catch { throw new Failure('recovery'); }
}

export default function PlatformCommerceWorkspace(props: Props) {
  const workspaceSubject = useWorkspaceSubject();
  const { isLoaded, user } = useUser();
  const subject = props.serverSubject ?? workspaceSubject ?? user?.id ?? null;
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const platform = props.view === 'platform';
  const title = platform ? t('Platform billing', 'فوترة المنصة') : t('Academy plan', 'خطة الأكاديمية');
  const base = platform ? `/${props.locale}/platform/commerce` : `/${props.locale}/workspace/${props.academy}/platform-plan`;
  const other = platform ? `/${ar ? 'en' : 'ar'}/platform/commerce` : `/${ar ? 'en' : 'ar'}/workspace/${props.academy}/platform-plan`;
  if (!subject) {
    return (
      <WorkspaceShell
        role={platform ? 'platform' : 'owner'}
        module="operations"
        locale={props.locale}
        context={platform ? t('Platform workspace', 'مساحة المنصة') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')}
        title={title}
        homeHref={platform ? `/${props.locale}/platform` : `/${props.locale}/workspace`}
        languageHref={other}
        navigation={platform ? [
          { href: `/${props.locale}/platform`, label: t('Academy admission', 'قبول الأكاديمية') },
          { href: base, label: title, current: true },
        ] : [{ href: base, label: title, current: true }]}
        account={<UserButton />}
      >
        {!isLoaded ? (
          <SkeletonPage variant="table" delayMs={150} label={t('Loading billing…', 'جارٍ تحميل الفوترة…')} />
        ) : (
          <main className="journey-card">
            <div className="apex-recovery-panel">
              <p role="alert">{t('Please sign in to view platform billing.', 'يرجى تسجيل الدخول لعرض فوترة المنصة.')}</p>
              <div className="journey-actions">
                <Link className="button primary" href={`/${props.locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link>
              </div>
            </div>
          </main>
        )}
      </WorkspaceShell>
    );
  }
  return <Commerce key={`${subject}:${props.view}:${props.academy ?? props.initialAcademy ?? 'platform'}:${props.initialInvoice ?? ''}`} {...props} subject={subject} />;
}

function Commerce({ locale, view, academy: ownerAcademy, initialAcademy, initialInvoice, subject }: Props & { subject: string }) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const { showToast } = useToast();
  const platform = view === 'platform';
  const title = platform ? t('Platform billing', 'فوترة المنصة') : t('Academy plan', 'خطة الأكاديمية');
  const key = `academyos:platform-commerce:${subject}:${view}:${ownerAcademy ?? 'platform'}`;
  const [academy, setAcademy] = useState(ownerAcademy ?? initialAcademy ?? '');
  const [context, setContext] = useState<Context | null>(null);
  const [overview, setOverview] = useState<CommercialOverview | null>(null);
  const [catalog, setCatalog] = useState<CatalogSnapshot | null>(null);
  const [demos, setDemos] = useState<Demo[]>([]);
  const [planChanges, setPlanChanges] = useState<PlanChangeContext | null>(null);
  const [benefitMigrations, setBenefitMigrations] = useState<BenefitMigration[]>([]);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Original | null>(null);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [recoveryBlocked, setRecoveryBlocked] = useState(false);
  const [plan, setPlan] = useState('');
  const [start, setStart] = useState('');
  const [reference, setReference] = useState('');
  const [claimId, setClaimId] = useState('');
  const [decision, setDecision] = useState<'accepted' | 'rejected'>('accepted');
  const [reviewReason, setReviewReason] = useState('');
  const [verified, setVerified] = useState(false);
  const [changePlan, setChangePlan] = useState('');
  const [changeEffectiveOn, setChangeEffectiveOn] = useState('');
  const [benefit, setBenefit] = useState('program_limit_increase');
  const [benefitEffectiveOn, setBenefitEffectiveOn] = useState('');
  const [demoName, setDemoName] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [addonCode, setAddonCode] = useState('');
  const [addonQuantity, setAddonQuantity] = useState(1);
  const [addonEffectiveOn, setAddonEffectiveOn] = useState('');
  const [methodType, setMethodType] = useState('bank_transfer');
  const [methodLabel, setMethodLabel] = useState('');
  const [methodLast4, setMethodLast4] = useState('');
  const [storageBytes, setStorageBytes] = useState(0);
  const [storageMeasuredOn, setStorageMeasuredOn] = useState('');
  const [convertingDemoId, setConvertingDemoId] = useState<string | null>(null);
  const version = useRef(0);
  const mutation = useRef(false);

  const errorMessage = (code: string) => ({
    sign_in_required: t('Your session expired. Sign in again to continue.', 'انتهت جلستك. سجّل الدخول مجدداً للمتابعة.'),
    denied: t('Access is unavailable. Check your account and current permission.', 'الصلاحية غير متاحة. تحقق من الحساب والصلاحية الحالية.'),
    invalid: t('Check the entered values.', 'تحقق من البيانات المدخلة.'),
    invalid_proof: t('The payment proof could not be read as a valid image.', 'تعذر قراءة إثبات الدفع كصورة صالحة.'),
    conflict: t('The saved information changed. Review the current details.', 'تغيرت البيانات المحفوظة. راجع التفاصيل الحالية.'),
    review_required: t('The reviewed information changed. Refresh and review it again.', 'تغيرت البيانات التي راجعتها. حدّث الصفحة وراجعها مجدداً.'),
    limited: t('Too many requests. Wait briefly and retry.', 'طلبات كثيرة. انتظر قليلاً وحاول مجدداً.'),
    setup_required: t('Complete the academy setup first.', 'أكمل إعداد الأكاديمية أولاً.'),
    unknown: t('The outcome is unknown. Check the original operation before submitting another.', 'النتيجة غير معروفة. تحقق من العملية الأصلية قبل إرسال عملية أخرى.'),
    recovery: t('The recovery reference cannot be read. Keep this tab open and contact support.', 'تعذرت قراءة مرجع الاستعادة. أبقِ الصفحة مفتوحة واتصل بالدعم.'),
    storage: t('The recovery reference could not be saved. Nothing was submitted.', 'تعذر حفظ مرجع الاستعادة. لم يُرسل شيء.'),
  })[code] ?? t('Could not load or confirm the operation. Try again.', 'تعذر تحميل العملية أو تأكيدها. حاول مجدداً.');

  const load = useCallback(async () => {
    const current = ++version.current;
    if (context) setRefreshing(true); else setBusy(true);
    setError('');
    try {
      const result = await api<Context>({ action: 'context', view, ...(academy ? { academy } : {}) });
      if (result.role !== view || !Array.isArray(result.academies) || !Array.isArray(result.plans) || !Array.isArray(result.claims)) throw new Failure('unavailable');
      const [demoResult, planChangeResult, benefitResult, overviewResult, completionResult, catalogResult] = await Promise.all([
        platform && !academy ? api<{ demos: Demo[] }>({ action: 'demo_context' }) : Promise.resolve(null),
        academy ? api<PlanChangeContext>({ action: 'plan_change_context', academy }) : Promise.resolve(null),
        platform && academy ? api<BenefitMigration[]>({ action: 'benefit_migration_list', academy, operation: crypto.randomUUID() }) : Promise.resolve(null),
        platform && !academy && result.platformOverviewAvailable
          ? api<CommercialOverview>({ action: 'platform_overview' })
          : Promise.resolve(null),
        academy ? api<Completion>({ action: 'commercial_completion_context', academy }) : Promise.resolve(null),
        platform && !academy && result.platformCatalogAvailable
          ? api<CatalogSnapshot>({ action: 'platform_catalog' })
          : Promise.resolve(null),
      ]);
      if (current === version.current) {
        setContext(result);
        setOverview(overviewResult);
        setCatalog(catalogResult);
        if (demoResult) setDemos(Array.isArray(demoResult.demos) ? demoResult.demos : []);
        if (planChangeResult) setPlanChanges(planChangeResult);
        if (benefitResult) setBenefitMigrations(Array.isArray(benefitResult) ? benefitResult : []);
        setCompletion(completionResult);
        setRefresh(value => value + 1);
      }
    } catch (cause) {
      if (current !== version.current) return;
      setContext(null);
      setOverview(null);
      setCatalog(null);
      setCompletion(null);
      setError(cause instanceof Failure ? cause.code : 'unavailable');
    } finally { if (current === version.current) { setBusy(false); setRefreshing(false); } }
    // context is checked only for quiet refresh vs initial loading skeleton.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academy, platform, view]);

  const readPrepaid = useCallback(<T,>(fields: Record<string, unknown>) => api<T>({ ...fields, academy }), [academy]);

  useEffect(() => {
    let live = true;
    Promise.resolve().then(() => {
      if (!live) return;
      try {
        const original = originalFromStorage(key);
        setPending(original);
        if (original?.academy && platform) setAcademy(original.demo ? '' : original.academy);
      } catch { setRecoveryBlocked(true); }
      setRecoveryReady(true);
    });
    return () => { live = false; };
  }, [key, platform]);

  useEffect(() => {
    let live = true;
    const readVersion = version;
    Promise.resolve().then(() => { if (live) void load(); });
    return () => { live = false; readVersion.current++; };
  }, [load]);

  async function command(action: string, fields: Record<string, unknown>, scope = academy, operation = crypto.randomUUID(), demo = false) {
    if (busy || pending || !recoveryReady || recoveryBlocked || mutation.current) return false;
    const target = { operation, ...(scope ? { academy: scope } : {}) };
    const original: Original = { ...target, ...(demo ? { demo: true } : {}) };
    try {
      const value = JSON.stringify(original);
      sessionStorage.setItem(key, value);
      if (sessionStorage.getItem(key) !== value) throw Error();
    } catch { setError('storage'); return false; }
    mutation.current = true; setPending(original); setBusy(true); setError('');
    try {
      await api({ action, ...target, ...fields });
      sessionStorage.removeItem(key); setPending(null);
      showToast(t('Changes saved.', 'تم حفظ التغييرات.'), 'success');
      if (action === 'claim') setReference('');
      if (action === 'review') { setReviewReason(''); setClaimId(''); setVerified(false); }
      if (action === 'addon_add') { setAddonCode(''); setAddonQuantity(1); }
      if (action === 'payment_method_add') { setMethodLabel(''); setMethodLast4(''); }
      setBusy(false); mutation.current = false;
      await load();
      return true;
    } catch (cause) {
      const code = cause instanceof Failure ? cause.code : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'invalid_proof', 'conflict', 'review_required', 'limited', 'setup_required'].includes(code)) {
        sessionStorage.removeItem(key); setPending(null);
        if (code === 'denied' || code === 'sign_in_required') { setContext(null); setOverview(null); setCatalog(null); setCompletion(null); }
        setError(code);
      } else setError('unknown');
      setBusy(false); mutation.current = false;
      return false;
    }
  }

  async function reconcile() {
    if (!pending || busy || mutation.current) return;
    mutation.current = true; setBusy(true); setError('');
    try {
      const result = await api<{ id?: string; action?: string; cancelled?: boolean }>({
        action: 'operation', operation: pending.operation, ...(pending.academy ? { academy: pending.academy } : {}),
      });
      if (!result.cancelled && (!result.id || !result.action)) throw new Failure('unavailable');
      sessionStorage.removeItem(key); setPending(null);
      showToast(
        result.cancelled
          ? t('The original operation was cancelled. Review your entries before submitting again.', 'أُلغيت العملية الأصلية. راجع البيانات قبل إعادة الإرسال.')
          : t('Original operation confirmed.', 'تم تأكيد العملية الأصلية.'),
        result.cancelled ? 'info' : 'success',
      );
      setBusy(false); mutation.current = false;
      await load();
    } catch (cause) {
      const code = cause instanceof Failure ? cause.code : 'unavailable';
      if (code === 'denied' || code === 'sign_in_required') { setContext(null); setOverview(null); setCatalog(null); setCompletion(null); }
      setError(code); setBusy(false); mutation.current = false;
    }
  }

  const allowed = Boolean(context) && recoveryReady && !recoveryBlocked && !busy && !pending;
  const nextVersion = !context?.plans.some(item => item.version === 1) ? 1
    : !context.plans.some(item => item.version === 2) ? 2 : null;
  const selectedClaim = context?.claims.find(claim => claim.id === claimId && claim.state === 'pending');
  const claimPending = context?.claims.some(claim => claim.state === 'pending');
  const labels: Record<string, string> = {
    scheduled: t('Scheduled', 'مجدولة'), trial: t('Trial', 'تجريبية'), due: t('Due', 'مستحقة'),
    grace: t('Grace period', 'فترة السماح'), restricted: t('Restricted', 'مقيدة'), active: t('Active', 'نشطة'),
    pending: t('Pending review', 'بانتظار المراجعة'), accepted: t('Accepted', 'مقبولة'), rejected: t('Rejected', 'مرفوضة'),
    none: t('Current', 'حالية'), read_only: t('Read-only', 'للقراءة فقط'),
    retention: t('Retention', 'احتفاظ'), archived: t('Archived', 'مؤرشفة'),
  };
  const statusLabels: Record<string, string> = {
    setup_incomplete: t('Setup incomplete', 'الإعداد غير مكتمل'), free: t('Free tier', 'الخطة المجانية'),
    cancelled_paid: t('Cancelled, access continues', 'ملغاة، الوصول مستمر'),
    scheduled: labels.scheduled, trial: labels.trial, due: labels.due, grace: labels.grace,
    restricted: labels.restricted, active: labels.active,
  };
  const nextActionLabels: Record<string, string> = {
    complete_setup: t('Complete the academy setup.', 'أكمل إعداد الأكاديمية.'),
    choose_plan: t('Choose a paid plan to unlock full capacity.', 'اختر خطة مدفوعة لفتح السعة الكاملة.'),
    await_start: t('The agreed term starts later.', 'تبدأ المدة المتفق عليها لاحقاً.'),
    review_plan: t('Review the plan before the trial ends.', 'راجع الخطة قبل انتهاء الفترة التجريبية.'),
    submit_payment: t('Submit the payment claim for review.', 'قدّم طلب الدفع للمراجعة.'),
    renew_plan: t('Settle the outstanding term to restore full access.', 'سوِّ المدة المستحقة لاستعادة الوصول الكامل.'),
    access_until_paid_through: t('Access continues until the paid-through date.', 'يستمر الوصول حتى تاريخ نهاية الدفع.'),
    none: t('No action needed.', 'لا توجد خطوة مطلوبة.'),
  };
  const capacityLabels: Record<'player' | 'branch' | 'staff' | 'program' | 'storage', string> = {
    player: t('Active players', 'اللاعبون النشطون'), branch: t('Branches', 'الفروع'),
    staff: t('Staff accounts', 'حسابات الموظفين'), program: t('Training programs', 'برامج التدريب'),
    storage: t('Storage', 'التخزين'),
  };
  const base = platform ? `/${locale}/platform/commerce` : `/${locale}/workspace/${ownerAcademy}/platform-plan`;
  const selectedInvoice = platform && initialAcademy === academy && !pending ? initialInvoice : undefined;
  const detail = academy ? `?academy=${academy}${selectedInvoice ? `&invoice=${selectedInvoice}` : ''}#academy-billing` : '';
  const other = platform ? `/${ar ? 'en' : 'ar'}/platform/commerce${detail}` : `/${ar ? 'en' : 'ar'}/workspace/${ownerAcademy}/platform-plan`;

  const initialLoading = busy && !context && !error && !pending;
  const isRefreshing = (busy || refreshing) && !initialLoading;

  return <WorkspaceShell navigationPending={!context && error !== 'denied' && error !== 'sign_in_required'} role={context ? view : 'workspace'} module="operations" locale={locale}
    context={context ? (platform ? t('Platform workspace', 'مساحة المنصة') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')) : t('Academy workspace', 'مساحة الأكاديمية')}
    title={title} homeHref={platform ? `/${locale}/platform` : `/${locale}/workspace`} languageHref={other}
    navigation={platform ? [
      { href: `/${locale}/platform`, label: t('Academy admission', 'قبول الأكاديمية') },
      { href: base, label: title, current: true },
    ] : [{ href: base, label: title, current: true }]} account={<UserButton />}>
    <main className="journey-card" style={{ maxWidth: '76rem', padding: '1.5rem', display: 'grid', gap: '1rem' }}>
      <header className="apex-commercial-hero apex-studio-head">
        <div className="apex-studio-title">
          <span className="apex-role-badge">{context ? (platform ? t('Platform workspace', 'مساحة المنصة') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')) : t('Academy workspace', 'مساحة الأكاديمية')}</span>
          <h1>{title}</h1>
          <p>{platform ? t('Manage platform plans, academy subscriptions, invoices, and demos.', 'إدارة خطط المنصة واشتراكات الأكاديميات والفواتير والعروض.') : t('Manage your academy subscription, invoices, and payment channels.', 'إدارة اشتراك الأكاديمية والفواتير وقنوات الدفع.')}</p>
        </div>
        {isRefreshing && <span className="apex-role-badge" aria-live="polite">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
      </header>
      {!platform && ownerAcademy && (
        <nav className="apex-tabs" aria-label={t('Finance sections', 'أقسام المالية')}>
          <Link href={`/${locale}/workspace/${ownerAcademy}/billing`} className="tab">
            {t('Academy billing', 'فواتير الأكاديمية')}
          </Link>
          <Link href={`/${locale}/workspace/${ownerAcademy}/trainer-compensation`} className="tab">
            {t('Trainer earnings', 'مستحقات المدربين')}
          </Link>
          <Link href={`/${locale}/workspace/${ownerAcademy}/platform-plan`} className="tab active" aria-current="page">
            {t('Platform plan', 'خطة المنصة')}
          </Link>
        </nav>
      )}
      {recoveryBlocked && <p role="alert" className="apex-recovery-panel">{errorMessage('recovery')}</p>}
      {error && <div role="alert" className="apex-recovery-panel">
        <p>{errorMessage(error)}</p>
        {error === 'sign_in_required' ? (
          <div className="journey-actions"><Link className="button primary" href={`/${locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div>
        ) : !pending ? (
          <div className="journey-actions"><Button disabled={busy} onClick={() => void load()}>{t('Try again', 'حاول مجدداً')}</Button></div>
        ) : null}
      </div>}
      {pending && <section role="status" className="apex-recovery-panel"><p style={{ margin: 0 }}>{t('An original operation needs confirmation. Do not submit it again.', 'تحتاج العملية الأصلية إلى تأكيد. لا ترسلها مرة أخرى.')}</p><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button></section>}
      {initialLoading && <SkeletonPage variant="table" delayMs={150} label={t('Loading billing…', 'جارٍ تحميل الفوترة…')} />}
      {context && <>
        {academy && context.commercialStatus && <section id="commercial-status" aria-labelledby="commercial-status-title" className="apex-plan-card">
          <h2 id="commercial-status-title">{t('Commercial status', 'الحالة التجارية')}</h2>
          <p><strong>{statusLabels[context.commercialStatus.state] ?? context.commercialStatus.state}</strong>
            {' · '}{t('Next step', 'الخطوة التالية')}: {nextActionLabels[context.commercialStatus.nextAction] ?? context.commercialStatus.nextAction}</p>
          {context.commercialStatus.paidThrough && <p>{t('Paid through', 'مدفوع حتى')}: <bdi>{context.commercialStatus.paidThrough}</bdi></p>}
          {!context.commercialStatus.setupComplete && <p>{t('Complete the academy setup before billing can activate.', 'أكمل إعداد الأكاديمية قبل تفعيل الفوترة.')}</p>}
        </section>}
        {academy && context.capacity && <section id="commercial-capacity" aria-labelledby="commercial-capacity-title" className="apex-planning-card">
          <h2 id="commercial-capacity-title">{t('Usage and limits', 'الاستخدام والحدود')}</h2>
          {context.capacity.freeReference && <p>{t('Free tier reference: 25 players, 1 branch, 2 staff and 100 MB storage. These caps are not enforced yet.',
            'مرجع الخطة المجانية: 25 لاعباً وفرع واحد وموظفان و100 ميغابايت. لا تُطبَّق هذه الحدود بعد.')}</p>}
          <div style={{ overflowX: 'auto' }}><table className="workspace-table">
            <caption>{t('Approved plan capacity and current usage', 'سعة الخطة المعتمدة والاستخدام الحالي')}</caption>
            <thead><tr><th scope="col">{t('Resource', 'المورد')}</th><th scope="col">{t('Used', 'المستخدم')}</th>
              <th scope="col">{t('Plan limit', 'حد الخطة')}</th><th scope="col">{t('Effective limit', 'الحد الفعلي')}</th></tr></thead>
            <tbody>{(['player', 'branch', 'staff', 'program', 'storage'] as const).map(key => {
              const row = context.capacity!.resources[key];
              const used = key === 'storage'
                ? (row.used === null ? t('Not measured', 'غير مقاس') : `${Math.round((row.used ?? 0) / 1000000)} MB`)
                : (row.used ?? 0);
              const base = key === 'storage'
                ? (row.base === null ? '—' : `${Math.round(row.base / 1000000)} MB`)
                : (row.base ?? '—');
              const effective = key === 'storage'
                ? (row.effective === null ? '—' : `${Math.round(row.effective / 1000000)} MB`)
                : (row.effective ?? '—');
              return <tr key={key}>
                <th scope="row">{capacityLabels[key]}</th>
                <td><bdi>{used}</bdi></td>
                <td><bdi>{base}</bdi></td>
                <td><bdi>{effective}</bdi>{row.exception && <> · {t('until', 'حتى')} <bdi>{row.exception.expiresOn}</bdi></>}</td>
              </tr>;
            })}</tbody>
          </table></div>
          {context.capacity.storageMeasuredOn && <p>{t('Storage measured on', 'قيس التخزين في')} <bdi>{context.capacity.storageMeasuredOn}</bdi></p>}
        </section>}
        {platform && <>
          {academy && <p><a href={base}>{t('Back to commercial overview', 'العودة إلى النظرة التجارية العامة')}</a></p>}
          {!academy && overview && <PlatformOwnerCommercialOverview data={overview} {...{ base, t, labels, read: api }} />}
          {!academy && catalog && <PlatformCommercialCatalog data={catalog} {...{ t, allowed }}
            run={(action, fields) => command(action, fields, '')} />}
          {!academy && !catalog && <section id="commercial-catalog" className="apex-planning-card"><h2>{t('Plan catalog', 'كتالوج الخطط')}</h2>
            {context.plans.map(item => <p key={item.id}>{t('Plan version', 'إصدار الخطة')} {item.version} · {formatMoney(item.price)} · {item.trialDays} {t('trial days', 'يوماً تجريبياً')} · {item.programLimit} {t('programs', 'برامج')}</p>)}
            {nextVersion === 1 && <Button disabled={!allowed} onClick={() => void command('publish_plan', {}, '')}>{t('Publish fictional plan', 'نشر الخطة الافتراضية')}</Button>}
            {nextVersion === 2 && <>
              <p>{t('Version 2: 1,000.00 monthly · 14 trial days · 3 programs. Existing agreements stay unchanged.', 'الإصدار 2: 1,000.00 شهرياً · 14 يوماً تجريبياً · 3 برامج. تبقى الاتفاقيات الحالية دون تغيير.')}</p>
              <Button disabled={!allowed} onClick={() => void command('publish_plan', { version: 2 }, '')}>{t('Publish version 2', 'نشر الإصدار 2')}</Button>
            </>}
          </section>}
          <section id="academy-billing" className="apex-planning-card">
          <label>{t('Academy', 'الأكاديمية')} <Select value={academy} disabled={!allowed} onChange={event => { setContext(null); setAcademy(event.target.value); setPlan(''); setClaimId(''); }}>
            <option value="">{t('Select an academy', 'اختر أكاديمية')}</option>
            {context.academies.map(item => <option key={item.id} value={item.id}>{item.name}{!item.setup ? t(' · setup incomplete', ' · الإعداد غير مكتمل') : ''}</option>)}
          </Select></label>
          </section>
          {!academy && <section id="commercial-demos" className="apex-planning-card">
            <h2>{t('Synthetic demo management', 'إدارة العروض التجريبية الافتراضية')}</h2>
            <p>{t('Delivery is synthetic. No real email is sent.', 'التسليم افتراضي. لا يتم إرسال بريد حقيقي.')}</p>
            <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem', width: '100%' }}>
              <label>{t('Prospect name', 'اسم المهتم')} <Input value={demoName} maxLength={120} disabled={!allowed} onChange={event => setDemoName(event.target.value)} /></label>
              <label>{t('Prospect email', 'بريد المهتم')} <Input type="email" value={demoEmail} maxLength={200} disabled={!allowed} onChange={event => setDemoEmail(event.target.value)} /></label>
              <label>{t('Prospect phone', 'هاتف المهتم')} <Input value={demoPhone} maxLength={40} disabled={!allowed} onChange={event => setDemoPhone(event.target.value)} /></label>
              <Button disabled={!allowed || !demoName.trim()} onClick={() => void command('create_demo', { name: demoName.trim(), email: demoEmail.trim() || undefined, phone: demoPhone.trim() || undefined }, '')}>
                {t('Create synthetic demo', 'إنشاء عرض تجريبي افتراضي')}
              </Button>
            </div>
            {demos.map(demo => <article key={demo.academyId} className="apex-settlement-card" style={{ marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
              <p style={{ margin: 0 }}><strong>{demo.name}</strong> · {t('Status', 'الحالة')}: {demo.status}</p>
              <p style={{ margin: 0 }}>{t('Delivery', 'التسليم')}: {demo.deliveryStatus ?? t('Queued', 'في الانتظار')} · {t('Attempts', 'المحاولات')}: {demo.deliveryAttempts ?? 0}</p>
              {demo.seedItems && demo.seedItems.length > 0 && <p style={{ margin: 0 }}>{t('Seeded data', 'البيانات المزروعة')}: {demo.seedItems.map(item => `${ar ? item.labelAr : item.labelEn} ${item.quantity}`).join(' · ')}</p>}
              {demo.status === 'active' && <PlatformDemoPreview academy={demo.academyId} t={t} read={api} />}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {demo.invitationId && !['sent', 'recovered'].includes(demo.deliveryStatus ?? '') && <Button disabled={!allowed} onClick={() => void command('set_demo_delivery', { invitation: demo.invitationId, status: 'sent', providerMessageId: `synthetic-${demo.invitationId}` }, '')}>{t('Mark synthetic delivery sent', 'تسجيل التسليم الافتراضي')}</Button>}
                <PlatformDemoLifecycleActions demo={demo} allowed={allowed} t={t} canReactivate={Boolean(context.launchSettingsAvailable)}
                  run={(action, operation, scope) => command(action, {}, scope, operation, true)} />
                {demo.status === 'active' && (
                  <Button
                    type="button"
                    disabled={!allowed}
                    aria-expanded={convertingDemoId === demo.academyId}
                    onClick={() => setConvertingDemoId(current => current === demo.academyId ? null : demo.academyId)}
                  >
                    {t('Convert demo to real academy', 'تحويل العرض إلى أكاديمية حقيقية')}
                  </Button>
                )}
              </div>
              {demo.status === 'active' && convertingDemoId === demo.academyId && (
                <DemoConversionFlow
                  locale={ar ? 'ar' : 'en'}
                  demoAcademyId={demo.academyId}
                  onConverted={newAcademyId => {
                    setConvertingDemoId(null);
                    showToast(t('Demo converted to a real academy.', 'تم تحويل العرض التجريبي إلى أكاديمية حقيقية.'), 'success');
                    setAcademy(newAcademyId);
                  }}
                />
              )}
            </article>)}
          </section>}
          {academy && !context.subscription && <section className="apex-plan-card" style={{ display: 'grid', gap: '0.5rem' }}><h2>{t('Assign a plan', 'تعيين خطة')}</h2>
            <label>{t('Plan version', 'إصدار الخطة')} <Select value={plan} disabled={!allowed} onChange={event => setPlan(event.target.value)}>
              <option value="">{t('Select a plan', 'اختر خطة')}</option>
              {context.plans.map(item => <option key={item.id} value={item.id}>{item.version} · {formatMoney(item.price)}</option>)}
            </Select></label>
            <label>{t('Trial start', 'بداية الفترة التجريبية')} <Input type="date" value={start} disabled={!allowed} onChange={event => setStart(event.target.value)} /></label>
            <Button disabled={!allowed || !plan || !start} onClick={() => void command('assign', { plan, start })}>{t('Assign plan', 'تعيين الخطة')}</Button>
          </section>}
        </>}
        {!platform && !context.subscription && <p className="apex-plan-card">{t('No plan has been assigned to this academy yet.', 'لم تُعيَّن خطة لهذه الأكاديمية بعد.')}</p>}
        {context.subscription && <section className="apex-plan-card" style={{ display: 'grid', gap: '0.65rem' }}><h2>{t('Current plan', 'الخطة الحالية')}</h2>
          <div className="apex-kpi-strip">
            <div><p style={{ margin: 0 }}>{t('Status', 'الحالة')}: {labels[context.subscription.status] ?? context.subscription.status}</p></div>
            <div><p style={{ margin: 0 }}>{t('Monthly price', 'السعر الشهري')}: {formatMoney(context.subscription.price)}</p></div>
            <div><p style={{ margin: 0 }}>{t('Agreed offer version', 'إصدار العرض المتفق عليه')}: {context.subscription.planVersion}</p></div>
            <div><p style={{ margin: 0 }}>{t('Training programs', 'برامج التدريب')}: {context.subscription.programCount} / {context.subscription.programLimit}</p></div>
          </div>
          {context.subscription.dunningState && context.subscription.dunningState !== 'none' && <p style={{ margin: 0 }}>{t('Dunning state', 'حالة المتابعة')}: {labels[context.subscription.dunningState] ?? context.subscription.dunningState}{context.subscription.dunningStarted && <> · {t('Started', 'بدأت')}: <bdi>{context.subscription.dunningStarted}</bdi></>}{context.subscription.retryCount > 0 && <> · {t('Retries', 'المحاولات')}: {context.subscription.retryCount}</>}</p>}
          <p style={{ margin: 0 }}>{t('Trial', 'الفترة التجريبية')}: <bdi>{context.subscription.trialStart} – {context.subscription.trialEnd}</bdi></p>
          <p style={{ margin: 0 }}>{t('Billing period', 'فترة الفوترة')}: <bdi>{context.subscription.periodStart} – {context.subscription.periodEnd}</bdi></p>
          <p style={{ margin: 0 }}>{t('Due date', 'تاريخ الاستحقاق')}: <bdi>{context.subscription.due}</bdi> · {t('Grace ends', 'نهاية السماح')}: <bdi>{context.subscription.graceEnd}</bdi></p>
          {context.subscription.status === 'restricted' && <p className="apex-recovery-panel" style={{ margin: 0 }}>{t('New registrations, programs and publications are paused. Existing attendance, billing and recovery remain available.', 'توقفت التسجيلات والبرامج والمنشورات الجديدة مؤقتاً. يظل الحضور الحالي والفوترة والاستعادة متاحين.')}</p>}
          {platform && !context.prepaidAvailable && !context.invoice && <Button disabled={!allowed} onClick={() => void command('issue', { subscription: context.subscription?.id })}>{t('Issue invoice', 'إصدار الفاتورة')}</Button>}
        </section>}
        {context.prepaidAvailable && <PlatformPrepaidBilling key={`prepaid:${academy}`} {...{ academy, view, t, allowed, refresh, command }}
          initialInvoice={selectedInvoice} locale={ar ? 'ar' : 'en'} read={readPrepaid} />}
        {!platform && academy && (
          <section id="commercial-online-providers" aria-labelledby="commercial-online-providers-title" className="apex-planning-card" style={{ display: 'grid', gap: '0.5rem' }}>
            <h2 id="commercial-online-providers-title">{t('Payment channels', 'قنوات الدفع')}</h2>
            <ul className="apex-checklist">
              <li className="apex-checklist-row is-ready"><span className="apex-checklist-label">{t('Manual Prepaid — Active (InstaPay, mobile wallet, or bank transfer with payment proof review).', 'الدفع اليدوي المسبق — نشط (إنستاباي، محفظة إلكترونية، أو تحويل بنكي مع مراجعة إثبات الدفع).')}</span></li>
              <li className="apex-checklist-row is-warning"><span className="apex-checklist-label">{t('Paymob Egypt — On hold.', 'بايموب مصر — قيد الإيقاف المؤقت.')}</span></li>
              <li className="apex-checklist-row is-warning"><span className="apex-checklist-label">{t('Whop International — On hold.', 'Whop الدولي — قيد الإيقاف المؤقت.')}</span></li>
            </ul>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Online payment providers (Paymob Egypt and Whop International) are currently on hold. Manual Prepaid (InstaPay / Wallet) is active.',
                'مزودا الدفع الإلكتروني (بايموب مصر وWhop الدولي) قيد الإيقاف المؤقت حالياً. الدفع اليدوي المسبق (إنستاباي / المحفظة) نشط.',
              )}
            </p>
          </section>
        )}
        {!platform && academy && context.launchSettingsAvailable && <PlatformAcademyBillingSettings key={`settings:${academy}`}
          {...{ academy, t, allowed, refresh, command }} read={readPrepaid} />}
        {platform && academy && context.launchSettingsAvailable && <PlatformReceivables key={`receivables:${academy}`} t={t} refresh={refresh} read={readPrepaid} command={command} allowed={allowed} />}
        {platform && academy && context.launchSettingsAvailable && context.subscription &&
          context.capacity && <CapacityException key={`exception:${academy}`} t={t}
            resources={context.capacity.resources} allowed={allowed} command={command} />}
        {completion?.subscription && <section className="apex-planning-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2>{t('Commercial operations', 'العمليات التجارية')}</h2>
          <p style={{ margin: 0 }}>{t('Storage usage', 'استخدام التخزين')}: {completion.storage.measuredOn
            ? <>{Math.round(completion.storage.bytes / 1000000)} MB / {Math.round(completion.storage.limitBytes / 1000000)} MB · <bdi>{completion.storage.measuredOn}</bdi></>
            : <>{t('Measurement unavailable', 'بيانات القياس غير متاحة')} / {Math.round(completion.storage.limitBytes / 1000000)} MB</>}</p>
          {platform && <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem', width: '100%' }}>
            <label>{t('Measured storage bytes', 'بايتات التخزين المقاسة')} <Input type="number" min="0" value={storageBytes} disabled={!allowed} onChange={event => setStorageBytes(Number(event.target.value))} /></label>
            <label>{t('Measured on', 'تاريخ القياس')} <Input type="date" value={storageMeasuredOn} disabled={!allowed} onChange={event => setStorageMeasuredOn(event.target.value)} /></label>
            <Button disabled={!allowed || !storageMeasuredOn || storageBytes < 0} onClick={() => void command('storage_usage_record', { storageBytes, measuredOn: storageMeasuredOn, source: 'synthetic_measurement' })}>{t('Record usage snapshot', 'تسجيل لقطة الاستخدام')}</Button>
          </div>}
          <p style={{ margin: 0 }}>{t('Renewal', 'التجديد')}: <bdi>{completion.renewal.nextPeriodStart}</bdi> · {completion.renewal.ready ? t('Ready for renewal', 'جاهز للتجديد') : t('Not due yet', 'لم يحل موعده')}</p>
          {completion.renewal.acceptedChange && <p style={{ margin: 0 }}>{t('Accepted change', 'التغيير المقبول')}: {completion.renewal.acceptedChange.changeType} → {t('version', 'الإصدار')} {completion.renewal.acceptedChange.toVersion}</p>}
          {platform && !context.prepaidAvailable && <Button disabled={!allowed || !completion.renewal.ready || Boolean(completion.invoice && completion.invoice.balance > 0)} onClick={() => void command('renew', {})}>{t('Apply renewal', 'تطبيق التجديد')}</Button>}
          <div className="apex-commercial-grid apex-compare">
          <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.5rem' }}>
          <h3>{t('Add-ons', 'الإضافات')}</h3>
          {completion.addons.filter(item => !item.removedOn).map(item => <p key={item.id ?? item.code} style={{ margin: 0 }}>{item.name} · {item.quantity} · {formatMoney(item.unitPrice)} · <bdi>{item.effectiveOn}</bdi>{item.removedOn && <> · {t('removed', 'أزيلت')}</>}</p>)}
          <div style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem' }}>
            <label>{t('Add-on', 'الإضافة')} <Select value={addonCode} disabled={!allowed} onChange={event => setAddonCode(event.target.value)}>
              <option value="">{t('Select an add-on', 'اختر إضافة')}</option>
              {completion.availableAddons.map(item => <option key={item.code} value={item.code}>{item.name} · {formatMoney(item.unitPrice)}</option>)}
            </Select></label>
            <label>{t('Quantity', 'الكمية')} <Input type="number" min="1" max="1000" value={addonQuantity} disabled={!allowed} onChange={event => setAddonQuantity(Number(event.target.value))} /></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={addonEffectiveOn} disabled={!allowed} onChange={event => setAddonEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !addonCode || addonQuantity < 1 || !addonEffectiveOn} onClick={() => void command('addon_add', { code: addonCode, quantity: addonQuantity, effectiveOn: addonEffectiveOn })}>{t('Add capacity', 'إضافة سعة')}</Button>
          </div>
          </div>
          <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.5rem' }}>
          <h3>{t('Manual payment methods', 'طرق الدفع اليدوية')}</h3>
          {completion.paymentMethods.filter(item => item.status === 'active').map(item => <p key={item.id} style={{ margin: 0 }}>{item.label}{item.last4 ? ` · •••• ${item.last4}` : ''} · {item.type} <Button disabled={!allowed} onClick={() => void command('payment_method_remove', { methodId: item.id })}>{t('Remove', 'إزالة')}</Button></p>)}
          <div style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem' }}>
            <label>{t('Type', 'النوع')} <Select value={methodType} disabled={!allowed} onChange={event => setMethodType(event.target.value)}><option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option><option value="manual_card">{t('Manual card', 'بطاقة يدوية')}</option><option value="cash">{t('Cash', 'نقدي')}</option></Select></label>
            <label>{t('Label', 'الوصف')} <Input value={methodLabel} maxLength={120} disabled={!allowed} onChange={event => setMethodLabel(event.target.value)} /></label>
            {methodType === 'manual_card' && <label>{t('Last four digits', 'آخر أربعة أرقام')} <Input value={methodLast4} maxLength={4} disabled={!allowed} onChange={event => setMethodLast4(event.target.value)} /></label>}
            <Button disabled={!allowed || !methodLabel.trim() || (methodType === 'manual_card' && !/^\d{4}$/.test(methodLast4))} onClick={() => void command('payment_method_add', { type: methodType, label: methodLabel.trim(), last4: methodType === 'manual_card' ? methodLast4 : undefined })}>{t('Save manual method', 'حفظ طريقة يدوية')}</Button>
          </div>
          </div>
          </div>
        </section>}
        {context.invoice && !context.prepaidCurrent && <section className="apex-settlement-card" style={{ display: 'grid', gap: '0.5rem' }}><h2>{t('Invoice', 'الفاتورة')}</h2>
          <p style={{ margin: 0 }}>{t('Billing period', 'فترة الفوترة')}: <bdi>{context.invoice.periodStart} – {context.invoice.periodEnd}</bdi></p>
          <p style={{ margin: 0 }}>{t('Issued', 'تاريخ الإصدار')}: <bdi>{context.invoice.issuedOn}</bdi> · {t('Due date', 'تاريخ الاستحقاق')}: <bdi>{context.invoice.due}</bdi></p>
          <p style={{ margin: 0 }}>{t('Amount', 'المبلغ')}: {formatMoney(context.invoice.amount)} · {t('Paid', 'المدفوع')}: {formatMoney(context.invoice.paid)} · {t('Balance', 'المتبقي')}: {formatMoney(context.invoice.balance)}</p>
          {!platform && context.invoice.balance > 0 && (claimPending
            ? <p role="status">{t('Your payment claim is awaiting review. The balance updates after the Platform Owner verifies the payment.', 'طلب الدفع قيد المراجعة. يتحدّث الرصيد بعد أن يتحقق مالك المنصة من الدفع.')}</p>
            : !context.prepaidAvailable && <section className="apex-focus-card" style={{ width: '100%' }}><h3>{t('Submit a bank payment claim', 'تقديم طلب دفع بنكي')}</h3>
            <p>{t('Claim amount', 'مبلغ الطلب')}: {formatMoney(context.invoice.balance)}</p>
            <label>{t('Bank reference', 'المرجع البنكي')} <Input value={reference} maxLength={120} disabled={!allowed} onChange={event => setReference(event.target.value)} /></label>
            <Button disabled={!allowed || !reference.trim()} onClick={() => void command('claim', { invoice: context.invoice?.id, amount: context.invoice?.balance, reference: reference.trim() })}>{t('Submit claim', 'تقديم الطلب')}</Button>
          </section>)}
        </section>}
        {academy && !context.prepaidCurrent && context.claims.length > 0 && <section className="apex-settlement-card" style={{ display: 'grid', gap: '0.75rem' }}><h2>{t('Payment claims', 'طلبات الدفع')}</h2>
          {context.claims.map(claim => <article key={claim.id} className="apex-plan-card">
            <p>{t('Amount', 'المبلغ')}: {formatMoney(claim.amount)} · {t('Bank reference', 'المرجع البنكي')}: <bdi>{claim.reference}</bdi></p>
            <p>{t('Submitted', 'تاريخ التقديم')}: <bdi>{claim.submittedOn}</bdi> · {labels[claim.state] ?? claim.state}{claim.reason && <> · {t('Review reason', 'سبب المراجعة')}: {claim.reason}</>}</p>
          </article>)}
          {platform && claimPending && <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
            <label>{t('Claim to review', 'الطلب المراد مراجعته')} <Select value={claimId} disabled={!allowed} onChange={event => { setClaimId(event.target.value); setVerified(false); }}>
              <option value="">{t('Select a claim', 'اختر طلباً')}</option>
              {context.claims.filter(claim => claim.state === 'pending').map(claim => <option key={claim.id} value={claim.id}>{formatMoney(claim.amount)} · {claim.reference}</option>)}
            </Select></label>
            <label>{t('Decision', 'القرار')} <Select value={decision} disabled={!allowed} onChange={event => { setDecision(event.target.value as 'accepted' | 'rejected'); setVerified(false); }}>
              <option value="accepted">{t('Accept', 'قبول')}</option><option value="rejected">{t('Reject', 'رفض')}</option>
            </Select></label>
            <label>{t('Review reason', 'سبب المراجعة')} <Input value={reviewReason} maxLength={300} disabled={!allowed} onChange={event => setReviewReason(event.target.value)} /></label>
            <label><input type="checkbox" checked={verified} disabled={!allowed} onChange={event => setVerified(event.target.checked)} /> {t('I reviewed this fictional claim', 'راجعت طلب الدفع الافتراضي')}</label>
            <Button disabled={!allowed || !selectedClaim || !reviewReason.trim() || !verified} onClick={() => {
              if (selectedClaim) void command('review', { claim: selectedClaim.id, version: selectedClaim.version, decision, reason: reviewReason.trim() });
            }}>{t('Confirm review', 'تأكيد المراجعة')}</Button>
          </div>}
        </section>}
        {academy && context.subscription && <section className="apex-planning-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2>{t('Plan changes', 'تغييرات الخطة')}</h2>
          {planChanges?.requests.map(change => <article key={change.id} className="apex-plan-card">
            <p>{t('Version', 'الإصدار')} {change.fromVersion} → {change.toVersion} · {change.changeType} · {t('Effective', 'السريان')}: <bdi>{change.effectiveOn}</bdi></p>
            <p>{t('Status', 'الحالة')}: {labels[change.status] ?? change.status}</p>
            {!platform && change.status === 'pending' && <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button disabled={!allowed} onClick={() => void command('plan_change_accept', { changeId: change.id })}>{t('Accept change', 'قبول التغيير')}</Button>
              <Button disabled={!allowed} onClick={() => void command('plan_change_decline', { changeId: change.id })}>{t('Decline change', 'رفض التغيير')}</Button>
            </div>}
          </article>)}
          {platform && <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem', width: '100%' }}>
            <label>{t('New plan', 'الخطة الجديدة')} <Select value={changePlan} disabled={!allowed} onChange={event => setChangePlan(event.target.value)}>
              <option value="">{t('Select a plan', 'اختر خطة')}</option>
              {context.plans.map(item => <option key={item.id} value={item.id}>{item.version} · {formatMoney(item.price)}</option>)}
            </Select></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={changeEffectiveOn} disabled={!allowed} onChange={event => setChangeEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !changePlan || !changeEffectiveOn} onClick={() => void command('plan_change_propose', { toPlan: changePlan, effectiveOn: changeEffectiveOn })}>{t('Propose plan change', 'اقتراح تغيير الخطة')}</Button>
          </div>}
        </section>}
        {platform && academy && <section className="apex-planning-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2>{t('Approved benefit migrations', 'ترقيات المزايا المعتمدة')}</h2>
          {benefitMigrations.map(item => <p key={item.id} style={{ margin: 0 }}>{item.benefit} · {item.fromVersion} → {item.toVersion} · <bdi>{item.effectiveOn}</bdi></p>)}
          <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', maxWidth: '32rem', width: '100%' }}>
            <label>{t('Benefit', 'الميزة')} <Input value={benefit} maxLength={200} disabled={!allowed} onChange={event => setBenefit(event.target.value)} /></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={benefitEffectiveOn} disabled={!allowed} onChange={event => setBenefitEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !benefit.trim() || !benefitEffectiveOn || !context.subscription} onClick={() => void command('benefit_migration_apply', { fromVersion: context.subscription?.planVersion, toVersion: Math.max(...context.plans.map(item => item.version)), benefit: benefit.trim(), effectiveOn: benefitEffectiveOn, approved: true })}>{t('Record approved benefit', 'تسجيل الميزة المعتمدة')}</Button>
          </div>
        </section>}
      </>}
    </main>
  </WorkspaceShell>;
}
