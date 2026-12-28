'use client';

import { afterCommit } from '../lib/after-commit';
import Link from 'next/link';
import { UserButton, useUser } from '@clerk/nextjs';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import WorkspaceShell from './workspace-shell';
import { useWorkspaceSubject } from './workspace-runtime';
import { useToast } from './ui/toast';
import { SkeletonPage } from './ui/skeleton';
import PlatformDemoPreview from './platform-demo-preview';
import PlatformDemoLifecycleActions from './platform-demo-lifecycle-actions';
import PlatformAcademyBillingSettings from './platform-academy-billing-settings';
import PlatformReceivables, { CapacityException } from './platform-receivables';
import PlatformPrepaidBilling from './platform-prepaid-billing';
import PlatformOwnerCommercialOverview, { CommercialAuditDisclosure, commercialAuditLabels, commercialDestination, commercialHash, isLegacyCommercialAudit, paymentQueueFilterFromHash, paymentQueueHash, type CommercialDestination, type CommercialOverview, type PaymentQueueFilter } from './platform-owner-commercial-overview';
import PlatformCommercialCatalog, { type CatalogSnapshot } from './platform-commercial-catalog';
import DemoConversionFlow from './demo-conversion-flow';
import WorkspacePanes from './workspace-panes';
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
type Props = { locale: string; view: View; academy?: string; initialAcademy?: string; initialInvoice?: string; initialSelectedMode?: 'summary' | 'billing'; initialCatalogKind?: 'plan' | 'addon'; returnSection?: string; serverSubject?: string };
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
  // Platform academy changes are an in-page drill-in. Keep its local search and
  // return state mounted while the URL query changes. Academy Owner workspaces
  // still remount when their server-selected academy changes.
  const workspaceKey = props.view === 'platform'
    ? `${subject}:platform`
    : `${subject}:owner:${props.academy ?? props.initialAcademy ?? 'platform'}:${props.initialInvoice ?? ''}`;
  return <Commerce key={workspaceKey} {...props} subject={subject} />;
}

function Commerce({ locale, view, academy: ownerAcademy, initialAcademy, initialInvoice, initialSelectedMode, initialCatalogKind, returnSection, subject }: Props & { subject: string }) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const { showToast } = useToast();
  const platform = view === 'platform';
  const title = platform ? t('Platform billing', 'فوترة المنصة') : t('Academy plan', 'خطة الأكاديمية');
  const key = `academyos:platform-commerce:${subject}:${view}:${ownerAcademy ?? 'platform'}`;
  const [academy, setAcademy] = useState(ownerAcademy ?? initialAcademy ?? '');
  const academyRef = useRef(academy);
  const academyPickerRef = useRef<HTMLSelectElement>(null);
  const academySwitcherRef = useRef<HTMLSelectElement>(null);
  const restoreAcademyOriginFocus = useRef<{ selector: 'portfolio' | 'attention' | 'queue'; key: string } | null>(null);
  const restoreAcademyControlFocus = useRef<'list' | 'detail' | null>(null);
  const [context, setContext] = useState<Context | null>(null);
  const [overview, setOverview] = useState<CommercialOverview | null>(null);
  const [overviewResponseReceivedAt, setOverviewResponseReceivedAt] = useState<number | null>(null);
  const [academySearch, setAcademySearch] = useState('');
  const [academyStatusFilter, setAcademyStatusFilter] = useState<'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup'>('all');
  const [showSelectedBilling, setShowSelectedBilling] = useState(initialSelectedMode !== 'summary');
  const [academyDetailSection, setAcademyDetailSection] = useState<'plan' | 'billing' | 'usage' | 'finance'>(initialInvoice ? 'billing' : 'plan');
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState(false);
  const [directoryAttempt, setDirectoryAttempt] = useState(0);
  const [destination, setDestination] = useState<CommercialDestination>('overview');
  const [queueFilter, setQueueFilter] = useState<PaymentQueueFilter>('all');
  const [legacyAuditOpen, setLegacyAuditOpen] = useState(false);
  const [inPageReturn, setInPageReturn] = useState<CommercialDestination | null>(null);
  const [inPageReturnQueueFilter, setInPageReturnQueueFilter] = useState<PaymentQueueFilter>('all');
  const [inPageReturnAdmission, setInPageReturnAdmission] = useState(false);
  const [inPageInvoice, setInPageInvoice] = useState<string | undefined>(initialInvoice);
  const focusActiveNavigation = () => {
    const active = [...document.querySelectorAll<HTMLAnchorElement>('.workspace-navigation a[aria-current="page"]')]
      .find(link => link.getClientRects().length > 0);
    active?.focus();
  };
  useEffect(() => {
    if (!platform) return;
    const sync = () => {
      const hash = window.location.hash;
      setDestination(commercialDestination(hash));
      setQueueFilter(paymentQueueFilterFromHash(hash));
      setLegacyAuditOpen(isLegacyCommercialAudit(hash));
      const params = new URLSearchParams(window.location.search);
      const locationAcademy = params.get('academy') ?? '';
      const locationInvoice = params.get('invoice') ?? undefined;
      const locationSection = params.get('section');
      setAcademyDetailSection(
        locationSection === 'billing' || locationSection === 'usage' || locationSection === 'finance'
          ? locationSection
          : locationSection === 'plan' ? 'plan' : locationInvoice ? 'billing' : 'plan',
      );
      const selectionOrigin = params.get('from');
      setShowSelectedBilling(!locationAcademy || !['academies', 'overview'].includes(selectionOrigin ?? '') || params.get('view') === 'billing');
      if (locationAcademy !== academyRef.current || locationInvoice !== undefined) {
        if (!locationAcademy && academyRef.current && !restoreAcademyOriginFocus.current) restoreAcademyControlFocus.current = 'list';
        if (locationAcademy !== academyRef.current) setContext(null);
        academyRef.current = locationAcademy;
        setAcademy(locationAcademy);
        setInPageInvoice(locationInvoice);
        const from = params.get('from');
        setInPageReturnAdmission(from === 'admission');
        setInPageReturn(from && from !== 'admission' ? commercialDestination('#commercial-' + from) : null);
        setInPageReturnQueueFilter(from && from !== 'admission' ? paymentQueueFilterFromHash('#commercial-' + from) : 'all');
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [platform, initialAcademy, initialInvoice, initialSelectedMode, returnSection]);
  const returnDestination = returnSection && returnSection !== 'admission'
    ? commercialDestination('#commercial-' + returnSection)
    : inPageReturn ?? 'overview';
  const returnQueueFilter = returnSection && returnSection !== 'admission'
    ? paymentQueueFilterFromHash('#commercial-' + returnSection)
    : inPageReturnQueueFilter;
  const academyDirectoryInspector = platform && Boolean(academy) && ['academies', 'overview'].includes(returnDestination) && !showSelectedBilling;
  const visibleCommercialDestination = academyDirectoryInspector ? returnDestination : destination;
  const selectedAcademyName = overview?.customers.find(item => item.id === academy)?.name
    ?? context?.academies.find(item => item.id === academy)?.name
    ?? t('Academy details', 'تفاصيل الأكاديمية');
  useEffect(() => {
    return afterCommit(() => {
      if (!academyDirectoryInspector || overview || context?.platformOverviewAvailable !== true) return;
      let live = true;
      setDirectoryLoading(true);
      setDirectoryError(false);
      void api<CommercialOverview>({ action: 'platform_overview' }).then(result => {
        if (!live) return;
        if (!result || !Array.isArray(result.customers) || !Array.isArray(result.claims) || !Array.isArray(result.outstanding)) {
          setDirectoryError(true);
          return;
        }
        setOverview(result);
        setOverviewResponseReceivedAt(Date.now());
      }, () => { if (live) setDirectoryError(true); }).finally(() => { if (live) setDirectoryLoading(false); });
      return () => { live = false; };
    });
  }, [academyDirectoryInspector, context?.platformOverviewAvailable, directoryAttempt, overview]);
  useEffect(() => { academyRef.current = academy; }, [academy]);
  const destinationTitle: Record<CommercialDestination, string> = {
    overview: t('Business overview', 'نظرة عامة على الأعمال'),
    academies: t('Academies', 'الأكاديميات'),
    'payment-review': t('Payment review', 'مراجعة الدفع'),
    finance: t('Finance', 'المالية'),
    catalog: t('Product catalog', 'كتالوج المنتجات'),
    'demos-audit': t('Demos and audit', 'العروض والتدقيق'),
  };
  const destinationDescriptions: Record<CommercialDestination, string> = {
    overview: t('Subscriptions, balances and payment exceptions across every academy.', 'الاشتراكات والأرصدة واستثناءات الدفع لكل الأكاديميات.'),
    academies: t('Every academy, its commercial status and how to open its billing record.', 'كل أكاديمية وحالتها التجارية وطريقة فتح سجل فوترتها.'),
    'payment-review': t('Payment claims and outstanding invoices that need a decision.', 'طلبات الدفع والفواتير غير المسددة التي تحتاج إلى قرار.'),
    finance: t('Platform totals, kept separate between invoiced, cash and credit.', 'مجاميع المنصة، مفصولة بين المفوتر والنقد والرصيد.'),
    catalog: t('Versioned plans and add-ons you can publish without rewriting agreements.', 'خطط وإضافات بإصدارات يمكن نشرها دون تغيير الاتفاقيات.'),
    'demos-audit': t('Synthetic demo accounts and the commercial audit trail.', 'حسابات تجريبية افتراضية وسجل التدقيق التجاري.'),
  };
  const pageTitle = platform
    ? academyDirectoryInspector ? destinationTitle[returnDestination] : !academy ? destinationTitle[destination]
      : showSelectedBilling ? selectedAcademyName : title
    : title;
  const platformNavigation = platform && context?.role === 'platform'
    ? [
        { href: `/${locale}/platform`, label: t('Academy admission', 'قبول الأكاديمية'), group: t('Workspace', 'مساحة العمل') },
        ...(Object.entries(destinationTitle) as [CommercialDestination, string][]).map(([key, label]) => ({
          href: `/${locale}/platform/commerce${commercialHash(key)}`,
          label,
          group: t('Business', 'الأعمال'),
          current: (academy ? returnDestination : destination) === key,
        })),
      ]
    : null;
  useEffect(() => {
    if (!context) return;
    if (!academy && restoreAcademyOriginFocus.current) {
      const origin = restoreAcademyOriginFocus.current;
      const originLink = origin.selector === 'attention'
        ? document.querySelector<HTMLAnchorElement>(`[data-attention-key="${origin.key}"]`)
        : origin.selector === 'queue'
          ? document.querySelector<HTMLAnchorElement>(`[data-queue-key="${origin.key}"]`)
          : document.querySelector<HTMLAnchorElement>(`[data-portfolio-academy="${origin.key}"]`);
      if (originLink && !originLink.closest('[hidden]')) {
        originLink.focus();
        restoreAcademyOriginFocus.current = null;
        restoreAcademyControlFocus.current = null;
      } else if (overview) {
        focusActiveNavigation();
        restoreAcademyOriginFocus.current = null;
        restoreAcademyControlFocus.current = null;
      }
    } else if (!academy && restoreAcademyControlFocus.current === 'list') {
      const picker = academyPickerRef.current;
      if (picker && !picker.closest('[hidden]')) picker.focus();
      else focusActiveNavigation();
    }
    if (academy && restoreAcademyControlFocus.current === 'detail') academySwitcherRef.current?.focus();
    restoreAcademyControlFocus.current = null;
  }, [academy, context, destination, overview]);
  const [catalog, setCatalog] = useState<CatalogSnapshot | null>(null);
  const [demos, setDemos] = useState<Demo[]>([]);
  const [planChanges, setPlanChanges] = useState<PlanChangeContext | null>(null);
  const [benefitMigrations, setBenefitMigrations] = useState<BenefitMigration[]>([]);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmedAwaitingRead, setConfirmedAwaitingRead] = useState(false);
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
        setConfirmedAwaitingRead(false);
        setContext(result);
        if (overviewResult) {
          setOverview(overviewResult);
          setOverviewResponseReceivedAt(Date.now());
        } else if (!platform || (!academy && !result.platformOverviewAvailable)) {
          setOverview(null);
          setOverviewResponseReceivedAt(null);
        }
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
      setOverviewResponseReceivedAt(null);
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
    if (busy || refreshing || pending || !recoveryReady || recoveryBlocked || mutation.current) return false;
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
      setConfirmedAwaitingRead(true);
      sessionStorage.removeItem(key); setPending(null);
      showToast(t('Changes saved.', 'تم حفظ التغييرات.'), 'success', { replaceGroup: 'platform-commerce-saved' });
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
        if (code === 'denied' || code === 'sign_in_required') {
          setContext(null); setOverview(null); setOverviewResponseReceivedAt(null); setCatalog(null); setCompletion(null);
        }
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
      setConfirmedAwaitingRead(!result.cancelled);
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
      if (code === 'denied' || code === 'sign_in_required') {
        setContext(null); setOverview(null); setOverviewResponseReceivedAt(null); setCatalog(null); setCompletion(null);
      }
      setError(code); setBusy(false); mutation.current = false;
    }
  }

  const allowed = Boolean(context) && recoveryReady && !recoveryBlocked && !busy && !refreshing && !pending;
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
  const selectedInvoice = platform && !pending ? (inPageInvoice ?? (initialAcademy === academy ? initialInvoice : undefined)) : undefined;
  const otherLocale = ar ? 'en' : 'ar';
  const otherParams = new URLSearchParams();
  if (academy) {
    otherParams.set('academy', academy);
    if (selectedInvoice) otherParams.set('invoice', selectedInvoice);
    const otherFrom = returnSection === 'admission' || inPageReturnAdmission
      ? 'admission'
      : returnDestination === 'payment-review' && returnQueueFilter !== 'all'
        ? returnQueueFilter : returnDestination;
    otherParams.set('from', otherFrom);
    if (!academyDirectoryInspector && returnDestination === 'academies') otherParams.set('view', 'billing');
    if (!academyDirectoryInspector && showSelectedBilling) otherParams.set('section', academyDetailSection);
  }
  const other = platform
    ? `/${otherLocale}/platform/commerce${academy ? `?${otherParams.toString()}#academy-billing` : ''}`
    : `/${otherLocale}/workspace/${ownerAcademy}/platform-plan`;

  const agreement = context?.subscription;
  const status = context?.commercialStatus;
  const programs = context?.capacity?.resources.program;
  const used = programs ? programs.used : agreement?.programCount;
  const limit = programs ? programs.effective : agreement?.programLimit;
  const atLimit = used != null && limit != null && used >= limit;
  const hasInvoice = context?.prepaidAvailable || context?.invoice;
  const initialLoading = busy && !context && !error && !pending;
  const isRefreshing = (busy || refreshing) && !initialLoading;
  const returnToAdmission = returnSection === 'admission' || inPageReturnAdmission;
  const returnHash = returnDestination === 'payment-review'
    ? paymentQueueHash(returnQueueFilter)
    : commercialHash(returnDestination);
  const returnLabels: Record<CommercialDestination, string> = {
    overview: t('Back to business overview', 'العودة إلى نظرة الأعمال'),
    academies: t('Back to academies', 'العودة إلى الأكاديميات'),
    'payment-review': t('Back to payment review', 'العودة إلى مراجعة الدفع'),
    finance: t('Back to finance', 'العودة إلى المالية'),
    catalog: t('Back to product catalog', 'العودة إلى كتالوج المنتجات'),
    'demos-audit': t('Back to demos and audit', 'العودة إلى العروض والتدقيق'),
  };
  const handlePlatformNavigation = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (!platform) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = new URL(event.currentTarget.href);
    if (target.pathname !== window.location.pathname || target.search || !target.hash.startsWith('#commercial-')) return;
    if (academyRef.current) {
      event.preventDefault();
      window.history.pushState(null, '', `${target.pathname}${target.hash}`);
      setContext(null);
      academyRef.current = '';
      setAcademy('');
      if (!restoreAcademyOriginFocus.current) restoreAcademyControlFocus.current = 'list';
      setInPageReturn(null);
      setInPageReturnAdmission(false);
      setInPageReturnQueueFilter('all');
      setInPageInvoice(undefined);
      setShowSelectedBilling(false);
    }
    setDestination(commercialDestination(target.hash));
    setQueueFilter(paymentQueueFilterFromHash(target.hash));
    setLegacyAuditOpen(isLegacyCommercialAudit(target.hash));
  }, [platform]);
  const changeAcademy = (selectedAcademy: string, originFrom?: string, invoiceId?: string) => {
    if (!selectedAcademy || selectedAcademy === academy) return;
    const nextReturnDestination = originFrom
      ? commercialDestination('#commercial-' + originFrom)
      : academy ? returnDestination : destination;
    const nextReturnQueueFilter = originFrom
      ? paymentQueueFilterFromHash('#commercial-' + originFrom)
      : academy ? returnQueueFilter : destination === 'payment-review' ? queueFilter : 'all';
    const nextFrom = originFrom ?? (nextReturnDestination === 'payment-review' && nextReturnQueueFilter !== 'all'
      ? nextReturnQueueFilter : nextReturnDestination);
    if (academy) restoreAcademyControlFocus.current = 'detail';
    const invoiceParam = invoiceId ? `&invoice=${encodeURIComponent(invoiceId)}` : '';
    const compactSelection = (nextReturnDestination === 'academies' && (
      (!academy && (destination === 'academies' || originFrom === 'academies')) || academyDirectoryInspector
    )) || (nextReturnDestination === 'overview' && !academy && originFrom === 'overview');
    const viewParam = !compactSelection && nextReturnDestination === 'academies' ? '&view=billing' : '';
    const nextSection = invoiceId ? 'billing' : compactSelection ? 'plan' : academyDetailSection;
    const sectionParam = compactSelection ? '' : `&section=${nextSection}`;
    window.history.pushState(null, '', `${base}?academy=${encodeURIComponent(selectedAcademy)}${invoiceParam}&from=${nextFrom}${viewParam}${sectionParam}#academy-billing`);
    setInPageReturn(nextReturnDestination);
    setInPageReturnQueueFilter(nextReturnQueueFilter);
    setInPageInvoice(invoiceId);
    setShowSelectedBilling(!compactSelection);
    setAcademyDetailSection(nextSection);
    setContext(null);
    academyRef.current = selectedAcademy;
    setAcademy(selectedAcademy);
    setPlan(''); setStart(''); setClaimId(''); setDecision('accepted'); setVerified(false); setReviewReason('');
    setChangePlan(''); setChangeEffectiveOn(''); setBenefit('program_limit_increase'); setBenefitEffectiveOn('');
    setMethodType('bank_transfer'); setMethodLabel(''); setMethodLast4('');
    setAddonCode(''); setAddonQuantity(1); setAddonEffectiveOn('');
    setStorageBytes(0); setStorageMeasuredOn('');
  };
  const academyPicker = platform && !academy && destination === 'academies' && context ? (
    <label className="commercial-academy-picker">
      <span>{t('Open academy billing', 'فتح فواتير الأكاديمية')}</span>
      <Select ref={academyPickerRef} value={academy} disabled={!allowed} onChange={event => changeAcademy(event.target.value)}>
        <option value="">{t('Select an academy', 'اختر أكاديمية')}</option>
        {context.academies.map(item => <option key={item.id} value={item.id}>{item.name}{!item.setup ? t(' · setup incomplete', ' · الإعداد غير مكتمل') : ''}</option>)}
      </Select>
    </label>
  ) : null;
  const academySwitcher = platform && academy && context ? (
    <label className="commercial-academy-picker">
      <span>{t('Switch academy', 'تغيير الأكاديمية')}</span>
      <Select ref={academySwitcherRef} value={academy} disabled={!allowed} onChange={event => changeAcademy(event.target.value)}>
        {context.academies.map(item => <option key={item.id} value={item.id}>{item.name}{!item.setup ? t(' · setup incomplete', ' · الإعداد غير مكتمل') : ''}</option>)}
      </Select>
    </label>
  ) : null;

  const closeAcademyDirectorySelection = () => {
    if (!academyDirectoryInspector) return;
    window.history.pushState(null, '', base + commercialHash(returnDestination));
    setContext(null);
    academyRef.current = '';
    if (!restoreAcademyOriginFocus.current) restoreAcademyControlFocus.current = 'list';
    setAcademy('');
    setInPageReturn(null);
    setInPageReturnAdmission(false);
    setInPageReturnQueueFilter('all');
    setInPageInvoice(undefined);
    setShowSelectedBilling(false);
    setAcademyDetailSection('plan');
    setDestination(returnDestination);
    setQueueFilter(returnDestination === 'payment-review' ? returnQueueFilter : 'all');
  };

  const selectAcademyDetailSection = (section: 'plan' | 'billing' | 'usage' | 'finance', targetId?: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    if (targetId) url.hash = targetId;
    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setAcademyDetailSection(section);
    if (targetId) requestAnimationFrame(() => document.getElementById(targetId)?.focus());
  };

  const overviewPanel = overview && <PlatformOwnerCommercialOverview hidden={Boolean(academy) && !academyDirectoryInspector} data={overview}
    locale={locale}
    query={academySearch} onQueryChange={setAcademySearch}
    statusFilter={academyStatusFilter} onStatusFilterChange={setAcademyStatusFilter}
    selectedAcademyId={academyDirectoryInspector ? academy : undefined}
    queueFilter={queueFilter} onQueueFilterChange={setQueueFilter}
    canOpenAcademy={allowed}
    onAcademyOpen={(academyId, event, originFrom, invoiceId) => {
      event.preventDefault();
      restoreAcademyOriginFocus.current = event.currentTarget.dataset.attentionKey
        ? { selector: 'attention', key: event.currentTarget.dataset.attentionKey }
        : event.currentTarget.dataset.queueKey
          ? { selector: 'queue', key: event.currentTarget.dataset.queueKey }
          : { selector: 'portfolio', key: academyId };
      changeAcademy(academyId, originFrom, invoiceId);
    }}
    {...{ base, t, labels, destination: academyDirectoryInspector ? returnDestination : destination, read: api, academyPicker, legacyAuditOpen }} />;
  const academyDirectoryWorkspace = platform && ((destination === 'academies' && !academy) || academyDirectoryInspector);
  const academyInspector = <>
    {context ? <dl className="platform-academy-inspector">
      <div><dt>{t('Commercial status', 'الحالة التجارية')}</dt><dd><strong>{context.commercialStatus
        ? statusLabels[context.commercialStatus.state] ?? context.commercialStatus.state
        : agreement ? statusLabels[agreement.status] ?? labels[agreement.status] ?? agreement.status
          : t('No plan assigned', 'لم تُعيَّن خطة')}</strong></dd></div>
      {context.commercialStatus && <div><dt>{t('Next step', 'الخطوة التالية')}</dt><dd>{nextActionLabels[context.commercialStatus.nextAction] ?? context.commercialStatus.nextAction}</dd></div>}
      {agreement && <div><dt>{t('Agreed offer version', 'إصدار العرض المتفق عليه')}</dt><dd><bdi>{agreement.planVersion}</bdi></dd></div>}
      {agreement && <div><dt>{t('Monthly price', 'السعر الشهري')}</dt><dd><bdi>{formatMoney(agreement.price)}</bdi> {t('fictional units', 'وحدة افتراضية')}</dd></div>}
      {context.invoice && <div><dt>{t('Invoice balance', 'رصيد الفاتورة')}</dt><dd><bdi>{formatMoney(context.invoice.balance)}</bdi> {t('fictional units', 'وحدة افتراضية')}
        {context.invoice.balance > 0 && <> · {t('Due', 'الاستحقاق')} <bdi>{context.invoice.due}</bdi></>}</dd></div>}
      {context.commercialStatus?.paidThrough && <div><dt>{t('Paid through', 'مدفوع حتى')}</dt><dd><bdi>{context.commercialStatus.paidThrough}</bdi></dd></div>}
    </dl> : <p role="status">{t('Loading permitted academy details…', 'جارٍ تحميل تفاصيل الأكاديمية المسموح بها…')}</p>}
    <div className="journey-actions">
      <Button type="button" variant="primary" disabled={!context || busy || refreshing} onClick={() => {
        const params = new URLSearchParams(window.location.search);
        params.set('view', 'billing');
        params.set('section', 'plan');
        window.history.pushState(null, '', `${base}?${params.toString()}#academy-billing`);
        setShowSelectedBilling(true);
        setAcademyDetailSection('plan');
        requestAnimationFrame(() => {
          const title = document.getElementById('academy-billing-title');
          title?.focus({ preventScroll: true });
          title?.scrollIntoView({ block: 'start' });
        });
      }}>{t('Open full billing details', 'فتح تفاصيل الفوترة كاملة')}</Button>
    </div>
    {context && <CommercialAuditDisclosure
      key={academy}
      legacyOpen={false}
      contextual
      academyId={academy}
      base={base}
      labels={commercialAuditLabels(t)}
      t={t}
      read={api}
    />}
  </>;

  const selectedStatusValue = status?.state ?? agreement?.status ?? '';
  const selectedStatusLabel = status
    ? statusLabels[status.state] ?? status.state
    : agreement ? statusLabels[agreement.status] ?? labels[agreement.status] ?? agreement.status : '';
  const selectedStatusTone = ['active', 'cancelled_paid', 'free'].includes(selectedStatusValue) ? 'success'
    : ['due', 'grace', 'trial', 'scheduled'].includes(selectedStatusValue) ? 'warning'
      : selectedStatusValue === 'restricted' ? 'error' : 'neutral';

  return <WorkspaceShell navigationPending={initialLoading} role={context ? view : 'workspace'} module="operations" locale={locale}
    context={context ? (platform ? t('Platform workspace', 'مساحة المنصة') : t('Academy Owner workspace', 'مساحة مالك الأكاديمية')) : t('Academy workspace', 'مساحة الأكاديمية')}
    title={title} homeHref={platform ? `/${locale}/platform` : `/${locale}/workspace`} languageHref={other}
    onNavigate={handlePlatformNavigation}
    navigation={platformNavigation ?? (platform ? [
      { href: `/${locale}/platform`, label: t('Academy admission', 'قبول الأكاديمية') },
      { href: base, label: title, current: true },
    ] : [{ href: base, label: title, current: true }])} account={<UserButton />}>
    <main id={academy ? 'academy-billing' : undefined} className={`journey-card commercial-canvas${platform && !academy && destination === 'demos-audit' ? ' commercial-demos-audit' : ''}${platform && academy ? ` commercial-academy-detail${showSelectedBilling ? ' commercial-academy-full' : ''}` : ''}`}>
      <header className="commercial-heading">
        <div className="commercial-heading-copy">
          <span className="eyebrow">{platform && academy && showSelectedBilling
            ? t('Selected academy', 'الأكاديمية المحددة')
            : platform ? t('Platform workspace', 'مساحة المنصة') : t('Academy workspace', 'مساحة الأكاديمية')}</span>
          <h1 id={academy ? 'academy-billing-title' : undefined} tabIndex={academy && showSelectedBilling ? -1 : undefined}>{pageTitle}</h1>
          {platform && academy && showSelectedBilling && context
            ? <p className="commercial-heading-sub">{t('Plan, invoices, usage and finance records for this academy.', 'الخطة والفواتير والاستخدام والسجلات المالية لهذه الأكاديمية.')}</p>
            : platform && (!academy || academyDirectoryInspector)
              ? <p className="commercial-heading-sub">{destinationDescriptions[visibleCommercialDestination]}</p>
              : null}
          {platform && (!academy || academyDirectoryInspector) && visibleCommercialDestination === 'overview' && overviewResponseReceivedAt !== null && (
            <p className="commercial-heading-meta" role="status">
              <span>{t('Current snapshot', 'البيانات الحالية')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Response received at', 'استُلم الرد الساعة')}</span>
              <time dateTime={new Date(overviewResponseReceivedAt).toISOString()}>
                {new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en', { hour: 'numeric', minute: '2-digit' })
                  .format(new Date(overviewResponseReceivedAt))}
              </time>
              <span>{t('local time', 'بالتوقيت المحلي')}</span>
            </p>
          )}
        </div>
        <div className="commercial-heading-aside">
          {platform && academy && showSelectedBilling && context && selectedStatusLabel && (
            <span className="portfolio-status-pill commercial-heading-status" data-tone={selectedStatusTone}>{selectedStatusLabel}</span>
          )}
          {isRefreshing && <span role="status">{t('Refreshing…', 'جارٍ التحديث…')}</span>}
          {!platform && context?.launchSettingsAvailable && <a className="btn primary" href="#academy-billing-settings-title">
            {t('Manage subscription', 'إدارة الاشتراك')}</a>}
        </div>
      </header>
      {platform && academy && !academyDirectoryInspector && <div className="commercial-detail-controls"><p>{returnToAdmission
        ? <a href={`/${locale}/platform`}>{t('Back to academy admission', 'العودة إلى قبول الأكاديمية')}</a>
        : <a href={base + returnHash} onClick={inPageReturn ? event => {
          event.preventDefault();
          window.history.pushState(null, '', base + returnHash);
          setContext(null);
          academyRef.current = '';
          if (!restoreAcademyOriginFocus.current) restoreAcademyControlFocus.current = 'list';
          setAcademy('');
          setInPageReturn(null);
          setInPageReturnQueueFilter('all');
          setInPageInvoice(undefined);
          setDestination(returnDestination);
          setQueueFilter(returnQueueFilter);
        } : undefined}>{returnLabels[returnDestination]}</a>}</p>
        {academySwitcher}
      </div>}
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
      {academyDirectoryWorkspace ? <WorkspacePanes
        arabic={ar}
        title={selectedAcademyName}
        selected={academyDirectoryInspector}
        collapseEmptyInspector={!academyDirectoryInspector}
        selectionKey={academy}
        onBack={closeAcademyDirectorySelection}
        backLabel={returnDestination === 'overview'
          ? t('Back to business overview', 'العودة إلى نظرة الأعمال')
          : t('Back to academies', 'العودة إلى الأكاديميات')}
        contextLabel={t('Academy details', 'تفاصيل الأكاديمية')}
        blocked={Boolean(pending)}
        inspector={academyInspector}
      >
        {recoveryBlocked && <p role="alert" className="apex-recovery-panel">{errorMessage('recovery')}</p>}
        {error && <div role="alert" className="apex-recovery-panel">
          {confirmedAwaitingRead && <p>{t('Changes saved. The latest details could not be loaded. Do not submit again.', 'تم حفظ التغييرات. تعذّر تحميل أحدث التفاصيل. لا تُعِد الإرسال.')}</p>}
          {(!confirmedAwaitingRead || error === 'sign_in_required' || error === 'denied') && <p>{errorMessage(error)}</p>}
          {error === 'sign_in_required'
            ? <Link className="button primary" href={`/${locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link>
            : !pending && <Button disabled={busy} onClick={() => void load()}>{confirmedAwaitingRead ? t('Reload details', 'إعادة تحميل التفاصيل') : t('Try again', 'حاول مجدداً')}</Button>}
        </div>}
        {pending && <section role="status" className="apex-recovery-panel"><p style={{ margin: 0 }}>{t('An original operation needs confirmation. Do not submit it again.', 'تحتاج العملية الأصلية إلى تأكيد. لا ترسلها مرة أخرى.')}</p><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button></section>}
        {initialLoading && <SkeletonPage variant="directory" delayMs={150} label={t('Loading academies…', 'جارٍ تحميل الأكاديميات…')} />}
        {overviewPanel}
        {!overview && !academy && context && <section id="commercial-academies" className="apex-planning-card">
          <h2>{t('Academies', 'الأكاديميات')}</h2>{academyPicker}
        </section>}
        {academyDirectoryInspector && !overview && !initialLoading && !error && <div className="apex-recovery-panel" role={directoryError ? 'alert' : 'status'}>
          <p>{directoryError
            ? t('The academy directory could not be loaded. Your selected academy details remain available.', 'تعذر تحميل دليل الأكاديميات. ما زالت تفاصيل الأكاديمية المحددة متاحة.')
            : context?.platformOverviewAvailable === true
              ? t('Loading the academy directory…', 'جارٍ تحميل دليل الأكاديميات…')
              : t('The academy directory is unavailable for this account. Open the selected billing details to continue.', 'دليل الأكاديميات غير متاح لهذا الحساب. افتح تفاصيل الفوترة المحددة للمتابعة.')}</p>
          {directoryError && <Button type="button" onClick={() => setDirectoryAttempt(value => value + 1)}>{t('Retry academy directory', 'إعادة محاولة تحميل دليل الأكاديميات')}</Button>}
        </div>}
      </WorkspacePanes> : <>
      {platform && academy && showSelectedBilling && context && (
        <div className="apex-tabs commercial-academy-sections" role="group" aria-label={t('Academy billing sections', 'أقسام فوترة الأكاديمية')}>
          {([
            ['plan', t('Plan and subscription', 'الخطة والاشتراك')],
            ['billing', t('Invoices and payments', 'الفواتير والمدفوعات')],
            ['usage', t('Usage and limits', 'الاستخدام والحدود')],
            ['finance', t('Finance and records', 'المالية والسجلات')],
          ] as const).map(([section, label]) => (
            <button
              key={section}
              type="button"
              className={academyDetailSection === section ? 'tab active' : 'tab'}
              aria-pressed={academyDetailSection === section}
              onClick={() => selectAcademyDetailSection(section)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {recoveryBlocked && <p role="alert" className="apex-recovery-panel">{errorMessage('recovery')}</p>}
      {error && <div role="alert" className="apex-recovery-panel">
        {confirmedAwaitingRead && <p>{t(
          'Changes saved. The latest details could not be loaded. Do not submit again.',
          'تم حفظ التغييرات. تعذّر تحميل أحدث التفاصيل. لا تُعِد الإرسال.',
        )}</p>}
        {(!confirmedAwaitingRead || error === 'sign_in_required' || error === 'denied') && <p>{errorMessage(error)}</p>}
        {error === 'sign_in_required' ? (
          <div className="journey-actions"><Link className="button primary" href={`/${locale}/sign-in`}>{t('Sign in', 'تسجيل الدخول')}</Link></div>
        ) : !pending ? (
          <div className="journey-actions"><Button disabled={busy} onClick={() => void load()}>
            {confirmedAwaitingRead ? t('Reload details', 'إعادة تحميل التفاصيل') : t('Try again', 'حاول مجدداً')}
          </Button></div>
        ) : null}
      </div>}
      {pending && <section role="status" className="apex-recovery-panel"><p style={{ margin: 0 }}>{t('An original operation needs confirmation. Do not submit it again.', 'تحتاج العملية الأصلية إلى تأكيد. لا ترسلها مرة أخرى.')}</p><Button disabled={busy} onClick={() => void reconcile()}>{t('Check original operation', 'تحقق من العملية الأصلية')}</Button></section>}
      {initialLoading && <SkeletonPage variant="table" delayMs={150} label={t('Loading billing…', 'جارٍ تحميل الفوترة…')} />}
      {context && <>
        {academy && (platform || !agreement) && context.commercialStatus && !(platform && context.subscription) && (!platform || academyDetailSection === 'plan') && <section id="commercial-status" aria-labelledby="commercial-status-title" className="apex-agreement-card">
          <h2 id="commercial-status-title">{t('Commercial status', 'الحالة التجارية')}</h2>
          <p><strong>{statusLabels[context.commercialStatus.state] ?? context.commercialStatus.state}</strong>
            {' · '}{t('Next step', 'الخطوة التالية')}: {nextActionLabels[context.commercialStatus.nextAction] ?? context.commercialStatus.nextAction}</p>
          {context.commercialStatus.paidThrough && <p>{t('Paid through', 'مدفوع حتى')}: <bdi>{context.commercialStatus.paidThrough}</bdi></p>}
          {!context.commercialStatus.setupComplete && <p>{t('Complete the academy setup before billing can activate.', 'أكمل إعداد الأكاديمية قبل تفعيل الفوترة.')}</p>}
        </section>}
        {!platform && agreement && <div className="contract-layout">
          <section className="apex-commercial-hero contract-summary" id="commercial-status" aria-labelledby="contract-title">
            <div className="contract-line">
              <h2 id="contract-title">{t('Current plan', 'الخطة الحالية')}</h2>
              <strong className="contract-state">{t('Status', 'الحالة')}: {status
                ? statusLabels[status.state] ?? status.state : labels[agreement.status] ?? agreement.status}</strong>
            </div>
            <div>{t('Agreed offer version', 'إصدار العرض المتفق عليه')}: {agreement.planVersion}</div>
            <div className="contract-line">
              <div>{t('Monthly price', 'السعر الشهري')}
                <div className="contract-price"><bdi>{formatMoney(agreement.price)}</bdi> <span>{t('fictional units', 'وحدة افتراضية')}</span></div>
              </div>
              {status?.paidThrough ? <div>{t('Paid through', 'مدفوع حتى')}<strong><bdi>{status.paidThrough}</bdi></strong></div>
                : <div>{t('Billing period', 'فترة الفوترة')}<strong><bdi>{agreement.periodStart} – {agreement.periodEnd}</bdi></strong></div>}
            </div>
            {atLimit && <strong className="limit-notice">{used > limit ? t('Over the program limit', 'تم تجاوز حد البرامج') : t('Program limit reached', 'تم بلوغ حد البرامج')} · <bdi>{used} / {limit}</bdi></strong>}
            <div className="contract-actions">
              {hasInvoice && <a id="invoice-entry" href={context.prepaidAvailable ? '#prepaid-billing' : '#current-invoice'}>
                {context.prepaidAvailable ? t('Invoices & receipts', 'الفواتير والإيصالات') : t('Invoice', 'الفاتورة')}</a>}
              {context.capacity && <a href="#commercial-capacity" onClick={() => {
                const details = document.querySelector<HTMLDetailsElement>('#commercial-capacity');
                if (details) details.open = true;
              }}>{t('Usage details', 'تفاصيل الاستخدام')}</a>}
            </div>
          </section>
          <aside className="contract-brief" aria-labelledby="brief-title">
            <h2 id="brief-title">{t('What happens next', 'الخطوة التالية')}</h2>
            {status && <p>{claimPending ? t('Payment pending review', 'الدفع قيد المراجعة')
              : context.prepaidAvailable && ['submit_payment', 'renew_plan'].includes(status.nextAction)
                ? t('Check your prepaid invoice and payment status.', 'راجع فاتورة الدفع المسبق وحالة الدفع.')
                : nextActionLabels[status.nextAction] ?? status.nextAction}</p>}
            {completion?.subscription && status?.state !== 'cancelled_paid' && <div className="contract-period">
              {t('Next billing period starts', 'تبدأ فترة الفوترة التالية')}
              <strong><bdi>{completion.renewal.nextPeriodStart}</bdi></strong>
              {completion.renewal.ready && <span>{t('Ready for renewal', 'جاهز للتجديد')}</span>}
              {completion.renewal.acceptedChange && <span>{t('Accepted change', 'التغيير المقبول')} · {t('Version', 'الإصدار')} {completion.renewal.acceptedChange.toVersion}</span>}
            </div>}
            <div className="contract-links">
              {completion?.subscription && <a href="#commercial-addons">{t('Add-ons', 'الإضافات')}</a>}
              <a href="#commercial-changes">{t('Plan changes', 'تغييرات الخطة')}</a>
              <a href="#commercial-online-providers">{t('Payment channels', 'قنوات الدفع')}</a>
              {context.launchSettingsAvailable && <a href="#commercial-export-retention">{t('Data export and retention', 'تصدير البيانات والاحتفاظ بها')}</a>}
            </div>
          </aside>
          <section className="contract-terms">
            <h2>{t('Agreement dates', 'تواريخ الاتفاقية')}</h2>
            <p>{t('Trial', 'الفترة التجريبية')}: <bdi>{agreement.trialStart} – {agreement.trialEnd}</bdi></p>
            {status?.paidThrough && <p>{t('Billing period', 'فترة الفوترة')}: <bdi>{agreement.periodStart} – {agreement.periodEnd}</bdi></p>}
            <p>{t('Due date', 'تاريخ الاستحقاق')}: <bdi>{agreement.due}</bdi></p>
            <p>{t('Grace ends', 'نهاية السماح')}: <bdi>{agreement.graceEnd}</bdi></p>
          </section>
          <section className="contract-usage">
            <h2>{t('Capacity at a glance', 'السعة الحالية')}</h2>
            <strong>{capacityLabels.program}: <bdi>{used ?? '—'} / {limit ?? '—'}</bdi></strong>
            {used != null && limit != null && limit > 0 && <progress aria-label={capacityLabels.program} value={Math.min(used, limit)} max={limit} />}
            {context.capacity?.resources.storage.used === null && <span>{capacityLabels.storage} · {t('Not measured', 'غير مقاس')}</span>}
            {programs?.exception && <span>{t('Temporary limit until', 'حد مؤقت حتى')} <bdi>{programs.exception.expiresOn}</bdi></span>}
            {context.capacity && (['player', 'branch', 'staff'] as const).map(key => {
              const row = context.capacity!.resources[key];
              if (row.effective === null) return null;
              return <span key={key}>{capacityLabels[key]}: <bdi>{row.used ?? '—'} / {row.effective}</bdi>
                {row.used !== null && row.used >= row.effective && <> · {t('Limit reached', 'تم بلوغ الحد')}</>}</span>;
            })}
          </section>
        </div>}
        {platform && <>
          {!academy && !overview && destination === 'overview' && <section className="apex-planning-card">
            <h2>{t('Business overview', 'نظرة عامة على الأعمال')}</h2>
            <p>{t('Portfolio summary is unavailable for this version.', 'ملخص المحفظة غير متاح لهذا الإصدار.')}</p>
            <a href="#commercial-academies">{t('Find an academy', 'ابحث عن أكاديمية')}</a>
          </section>}
          {!academy && !overview && destination === 'academies' && <section id="commercial-academies" className="apex-planning-card">
            <h2>{t('Academies', 'الأكاديميات')}</h2>
            {academyPicker}
          </section>}
          {overviewPanel}
          {!academy && catalog && <div hidden={destination !== 'catalog'} className="commercial-panel"><PlatformCommercialCatalog data={catalog} {...{ t, allowed }}
            initialKind={initialCatalogKind} onKindChange={kind => {
              const url = new URL(window.location.href);
              if (url.searchParams.get('catalogKind') === kind) return;
              url.searchParams.set('catalogKind', kind);
              window.history.pushState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
            }} run={(action, fields) => command(action, fields, '')} /></div>}
          {!academy && !catalog && destination === 'catalog' && <section id="commercial-catalog" className="apex-planning-card"><h2>{t('Plan catalog', 'كتالوج الخطط')}</h2>
            {context.plans.map(item => <p key={item.id}>{t('Plan version', 'إصدار الخطة')} {item.version} · {formatMoney(item.price)} · {item.trialDays} {t('trial days', 'يوماً تجريبياً')} · {item.programLimit} {t('programs', 'برامج')}</p>)}
            {nextVersion === 1 && <Button disabled={!allowed} onClick={() => void command('publish_plan', {}, '')}>{t('Publish fictional plan', 'نشر الخطة الافتراضية')}</Button>}
            {nextVersion === 2 && <>
              <p>{t('Version 2: 1,000.00 monthly · 14 trial days · 3 programs. Existing agreements stay unchanged.', 'الإصدار 2: 1,000.00 شهرياً · 14 يوماً تجريبياً · 3 برامج. تبقى الاتفاقيات الحالية دون تغيير.')}</p>
              <Button disabled={!allowed} onClick={() => void command('publish_plan', { version: 2 }, '')}>{t('Publish version 2', 'نشر الإصدار 2')}</Button>
            </>}
          </section>}
          {!academy && <section hidden={destination !== 'demos-audit'} id="commercial-demos-audit" className="apex-planning-card">
            <div className="po-card-header">
              <div>
                <h2 id="commercial-demos">{t('Synthetic demo management', 'إدارة العروض التجريبية الافتراضية')}</h2>
                <p className="po-card-subtitle">{t('Delivery is synthetic. No real email is sent.', 'التسليم افتراضي. لا يتم إرسال بريد حقيقي.')}</p>
              </div>
              <span className="po-pill" data-tone="info"><bdi>{demos.length}</bdi></span>
            </div>
            <div className="apex-focus-card" style={{ marginBlockStart: '0.85rem' }}>
              <div className="po-form-grid">
                <label>{t('Prospect name', 'اسم المهتم')} <Input value={demoName} maxLength={120} disabled={!allowed} onChange={event => setDemoName(event.target.value)} /></label>
                <label>{t('Prospect email', 'بريد المهتم')} <Input type="email" value={demoEmail} maxLength={200} disabled={!allowed} onChange={event => setDemoEmail(event.target.value)} /></label>
                <label>{t('Prospect phone', 'هاتف المهتم')} <Input value={demoPhone} maxLength={40} disabled={!allowed} onChange={event => setDemoPhone(event.target.value)} /></label>
                <div className="po-form-actions">
                  <Button variant="primary" disabled={!allowed || !demoName.trim()} onClick={() => void command('create_demo', { name: demoName.trim(), email: demoEmail.trim() || undefined, phone: demoPhone.trim() || undefined }, '')}>
                    {t('Create synthetic demo', 'إنشاء عرض تجريبي افتراضي')}
                  </Button>
                </div>
              </div>
            </div>
            {demos.length === 0 ? (
              <div className="po-empty-state" style={{ marginBlockStart: '0.75rem' }}>
                <p>{t('No synthetic demos created yet.', 'لا توجد عروض تجريبية افتراضية بعد.')}</p>
              </div>
            ) : (
              <div className="po-demo-list">
                {demos.map(demo => <article key={demo.academyId} className="apex-settlement-card po-demo-card">
                  <div className="po-card-header">
                    <div>
                      <h3 style={{ margin: 0 }}><bdi>{demo.name}</bdi></h3>
                      <div className="po-meta-strip" style={{ marginBlockStart: '0.25rem' }}>
                        <span>{t('Delivery', 'التسليم')}: <strong>{demo.deliveryStatus ?? t('Queued', 'في الانتظار')}</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>{t('Attempts', 'المحاولات')}: <strong><bdi>{demo.deliveryAttempts ?? 0}</bdi></strong></span>
                      </div>
                    </div>
                    <span className="po-pill" data-tone={demo.status === 'active' ? 'success' : demo.status === 'held' ? 'warning' : 'neutral'}>
                      {demo.status}
                    </span>
                  </div>
                  {demo.seedItems && demo.seedItems.length > 0 && <p className="po-note">{t('Seeded data', 'البيانات المزروعة')}: {demo.seedItems.map(item => `${ar ? item.labelAr : item.labelEn} ${item.quantity}`).join(' · ')}</p>}
                  {demo.status === 'active' && <PlatformDemoPreview academy={demo.academyId} t={t} read={api} />}
                  <div className="po-action-row">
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
              </div>
            )}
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
        {context.subscription && (!platform || academyDetailSection === 'plan') && <>
          {platform && <section className="apex-plan-card platform-owner-plan-summary" style={{ display: 'grid', gap: '0.65rem' }}>
          <h2>{t('Current plan', 'الخطة الحالية')}</h2>
          <span className="po-pill" data-tone={context.subscription.status === 'active' ? 'success' : context.subscription.status === 'restricted' ? 'error' : ['due', 'grace'].includes(context.subscription.status) ? 'warning' : 'info'}>
            {labels[context.subscription.status] ?? context.subscription.status}
          </span>
          <div className="apex-kpi-strip">
            <div><small>{t('Status', 'الحالة')}</small><strong>{labels[context.subscription.status] ?? context.subscription.status}</strong></div>
            <div><small>{t('Monthly price', 'السعر الشهري')}</small><strong><bdi>{formatMoney(context.subscription.price)}</bdi></strong><small>{t('fictional units', 'وحدة افتراضية')}</small></div>
            <div><small>{t('Agreement version', 'إصدار الاتفاقية')}</small><strong><bdi>{context.subscription.planVersion}</bdi></strong></div>
            {context.invoice
              ? <div><small>{t('Balance due', 'الرصيد المستحق')}</small><strong><bdi>{formatMoney(context.invoice.balance)}</bdi></strong><small>{t('fictional units', 'وحدة افتراضية')}</small></div>
              : <div><small>{t('Training programs', 'برامج التدريب')}</small><strong><bdi>{context.subscription.programCount} / {context.subscription.programLimit}</bdi></strong></div>}
          </div>
          {!context.prepaidCurrent && <dl className="po-kv-grid">
            <div><dt>{t('Coverage', 'فترة التغطية')}</dt><dd><bdi>{context.subscription.periodStart} – {context.subscription.periodEnd}</bdi></dd></div>
            <div><dt>{t('Due', 'الاستحقاق')}</dt><dd><bdi>{context.subscription.due}</bdi></dd></div>
            <div><dt>{t('Grace ends', 'نهاية السماح')}</dt><dd><bdi>{context.subscription.graceEnd}</bdi></dd></div>
          </dl>}
          <div className="po-plan-summary-actions">
            {platform && context.commercialStatus && <div id="commercial-next-step">
              {claimPending && !context.prepaidCurrent
                ? <a className="btn primary" href="#academy-payment-claims" onClick={event => {
                  event.preventDefault();
                  selectAcademyDetailSection('billing', 'academy-payment-claims');
                }}>{t('Review pending payment claim', 'مراجعة طلب الدفع المعلّق')}</a>
                : <p className="po-note">{t('Next step', 'الخطوة التالية')}: {claimPending
                  ? t('Payment claim is awaiting review.', 'طلب الدفع بانتظار المراجعة.')
                  : context.commercialStatus.nextAction === 'submit_payment'
                    ? t('Await a payment claim from the Academy Owner.', 'بانتظار طلب الدفع من مالك الأكاديمية.')
                    : nextActionLabels[context.commercialStatus.nextAction] ?? context.commercialStatus.nextAction}
                  {context.commercialStatus.paidThrough && !context.prepaidAvailable && <> · {t('Paid through', 'مدفوع حتى')}: <bdi>{context.commercialStatus.paidThrough}</bdi></>}
                </p>}
            </div>}
            {platform && !context.prepaidAvailable && !context.invoice && <Button variant="primary" disabled={!allowed} onClick={() => void command('issue', { subscription: context.subscription?.id })}>{t('Issue invoice', 'إصدار الفاتورة')}</Button>}
          </div>
          </section>}
          {context.subscription.dunningState && context.subscription.dunningState !== 'none' && <p style={{ margin: 0 }}>{t('Dunning state', 'حالة المتابعة')}: {labels[context.subscription.dunningState] ?? context.subscription.dunningState}{context.subscription.dunningStarted && <> · {t('Started', 'بدأت')}: <bdi>{context.subscription.dunningStarted}</bdi></>}{context.subscription.retryCount > 0 && <> · {t('Retries', 'المحاولات')}: {context.subscription.retryCount}</>}</p>}
          {context.subscription.status === 'restricted' && <p className="apex-recovery-panel" style={{ margin: 0 }}>{t('New registrations, programs and publications are paused. Existing attendance, billing and recovery remain available.', 'توقفت التسجيلات والبرامج والمنشورات الجديدة مؤقتاً. يظل الحضور الحالي والفوترة والاستعادة متاحين.')}</p>}
        </>}
        {context.prepaidAvailable && (!platform || academyDetailSection === 'billing') && <div id="prepaid-billing" tabIndex={-1}><PlatformPrepaidBilling key={`prepaid:${academy}`} {...{ academy, view, t, allowed, refresh, command }}
          initialInvoice={selectedInvoice} locale={ar ? 'ar' : 'en'} read={readPrepaid} />
          {!platform && agreement && <a className="contract-return" href="#invoice-entry">{t('Back to overview', 'العودة إلى النظرة العامة')}</a>}
        </div>}
        {!platform && academy && (
          <details id="commercial-online-providers" tabIndex={-1} className="apex-planning-card">
            <summary>{t('Payment channels', 'قنوات الدفع')}</summary>
            <ul className="apex-checklist">
              <li className="apex-checklist-row is-ready"><span className="apex-checklist-label">{t('Manual Prepaid — Active (InstaPay, mobile wallet, or bank transfer with payment proof review).', 'الدفع اليدوي المسبق — نشط (إنستاباي، محفظة إلكترونية، أو تحويل بنكي مع مراجعة إثبات الدفع).')}</span></li>
              <li className="apex-checklist-row is-warning"><span className="apex-checklist-label">{t('Paymob Egypt — On hold.', 'بايموب مصر — قيد الإيقاف المؤقت.')}</span></li>
              <li className="apex-checklist-row is-warning"><span className="apex-checklist-label">{t('Whop International — On hold.', 'Whop الدولي — قيد الإيقاف المؤقت.')}</span></li>
            </ul>
          </details>
        )}
        {!platform && academy && context.launchSettingsAvailable && <PlatformAcademyBillingSettings key={`settings:${academy}`}
          {...{ academy, t, allowed, refresh, command }} read={readPrepaid} />}
        {platform && academy && context.launchSettingsAvailable && academyDetailSection === 'finance' && <PlatformReceivables key={`receivables:${academy}`} t={t} refresh={refresh} read={readPrepaid} command={command} allowed={allowed} />}
        {platform && academy && academyDetailSection === 'usage' && context.launchSettingsAvailable && context.subscription &&
          context.capacity && <CapacityException key={`exception:${academy}`} t={t}
            resources={context.capacity.resources} allowed={allowed} command={command} />}
        {completion?.subscription && (!platform || !academy || academyDetailSection === 'usage') && <section className="apex-planning-card" style={{ display: 'grid', gap: '0.85rem' }}>
          <div className="po-card-header">
            <h2>{t('Commercial operations', 'العمليات التجارية')}</h2>
            <span className="po-pill" data-tone={completion.renewal.ready ? 'warning' : 'neutral'}>
              {completion.renewal.ready ? t('Ready for renewal', 'جاهز للتجديد') : t('Not due yet', 'لم يحل موعده')}
            </span>
          </div>
          <dl className="po-kv-grid">
            <div><dt>{t('Storage usage', 'استخدام التخزين')}</dt><dd>{completion.storage.measuredOn
              ? <>{Math.round(completion.storage.bytes / 1000000)} MB / {Math.round(completion.storage.limitBytes / 1000000)} MB · <bdi>{completion.storage.measuredOn}</bdi></>
              : <>{t('Measurement unavailable', 'بيانات القياس غير متاحة')} / {Math.round(completion.storage.limitBytes / 1000000)} MB</>}</dd></div>
            <div><dt>{t('Renewal', 'التجديد')}</dt><dd><bdi>{completion.renewal.nextPeriodStart}</bdi></dd></div>
            {completion.renewal.acceptedChange && <div><dt>{t('Accepted change', 'التغيير المقبول')}</dt><dd>{completion.renewal.acceptedChange.changeType} → {t('version', 'الإصدار')} <bdi>{completion.renewal.acceptedChange.toVersion}</bdi></dd></div>}
          </dl>
          {platform && <div className="apex-focus-card">
            <div className="po-form-grid">
              <label>{t('Measured storage bytes', 'بايتات التخزين المقاسة')} <Input type="number" min="0" value={storageBytes} disabled={!allowed} onChange={event => setStorageBytes(Number(event.target.value))} /></label>
              <label>{t('Measured on', 'تاريخ القياس')} <Input type="date" value={storageMeasuredOn} disabled={!allowed} onChange={event => setStorageMeasuredOn(event.target.value)} /></label>
              <div className="po-form-actions">
                <Button disabled={!allowed || !storageMeasuredOn || storageBytes < 0} onClick={() => void command('storage_usage_record', { storageBytes, measuredOn: storageMeasuredOn, source: 'synthetic_measurement' })}>{t('Record usage snapshot', 'تسجيل لقطة الاستخدام')}</Button>
              </div>
            </div>
          </div>}
          {platform && !context.prepaidAvailable && <div className="po-action-row">
            <Button variant="primary" disabled={!allowed || !completion.renewal.ready || Boolean(completion.invoice && completion.invoice.balance > 0)} onClick={() => void command('renew', {})}>{t('Apply renewal', 'تطبيق التجديد')}</Button>
          </div>}
          <div className="apex-commercial-grid apex-compare">
          <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.65rem' }}>
          <h3 id="commercial-addons" tabIndex={-1} style={{ margin: 0 }}>{t('Add-ons', 'الإضافات')}</h3>
          {completion.addons.filter(item => !item.removedOn).map(item => <p key={item.id ?? item.code} className="po-note">{item.name} · {item.quantity} · {formatMoney(item.unitPrice)} · <bdi>{item.effectiveOn}</bdi>{item.removedOn && <> · {t('removed', 'أزيلت')}</>}</p>)}
          <div className="po-field-stack">
            <label>{t('Add-on', 'الإضافة')} <Select value={addonCode} disabled={!allowed} onChange={event => setAddonCode(event.target.value)}>
              <option value="">{t('Select an add-on', 'اختر إضافة')}</option>
              {completion.availableAddons.map(item => <option key={item.code} value={item.code}>{item.name} · {formatMoney(item.unitPrice)}</option>)}
            </Select></label>
            <label>{t('Quantity', 'الكمية')} <Input type="number" min="1" max="1000" value={addonQuantity} disabled={!allowed} onChange={event => setAddonQuantity(Number(event.target.value))} /></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={addonEffectiveOn} disabled={!allowed} onChange={event => setAddonEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !addonCode || addonQuantity < 1 || !addonEffectiveOn} onClick={() => void command('addon_add', { code: addonCode, quantity: addonQuantity, effectiveOn: addonEffectiveOn })}>{t('Add capacity', 'إضافة سعة')}</Button>
          </div>
          </div>
          <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.65rem' }}>
          <h3 style={{ margin: 0 }}>{t('Manual payment methods', 'طرق الدفع اليدوية')}</h3>
          {completion.paymentMethods.filter(item => item.status === 'active').map(item => <p key={item.id} className="po-note" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}><span>{item.label}{item.last4 ? ` · •••• ${item.last4}` : ''} · {item.type}</span> <Button disabled={!allowed} onClick={() => void command('payment_method_remove', { methodId: item.id })}>{t('Remove', 'إزالة')}</Button></p>)}
          <div className="po-field-stack">
            <label>{t('Type', 'النوع')} <Select value={methodType} disabled={!allowed} onChange={event => setMethodType(event.target.value)}><option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option><option value="manual_card">{t('Manual card', 'بطاقة يدوية')}</option><option value="cash">{t('Cash', 'نقدي')}</option></Select></label>
            <label>{t('Label', 'الوصف')} <Input value={methodLabel} maxLength={120} disabled={!allowed} onChange={event => setMethodLabel(event.target.value)} /></label>
            {methodType === 'manual_card' && <label>{t('Last four digits', 'آخر أربعة أرقام')} <Input value={methodLast4} maxLength={4} disabled={!allowed} onChange={event => setMethodLast4(event.target.value)} /></label>}
            <Button disabled={!allowed || !methodLabel.trim() || (methodType === 'manual_card' && !/^\d{4}$/.test(methodLast4))} onClick={() => void command('payment_method_add', { type: methodType, label: methodLabel.trim(), last4: methodType === 'manual_card' ? methodLast4 : undefined })}>{t('Save manual method', 'حفظ طريقة يدوية')}</Button>
          </div>
          </div>
          </div>
        </section>}
        {context.invoice && !context.prepaidCurrent && (!platform || !academy || academyDetailSection === 'billing') && <section id="current-invoice" tabIndex={-1} className="apex-settlement-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <div className="po-card-header">
            <h2>{t('Invoice', 'الفاتورة')}</h2>
            <span className="po-pill" data-tone={context.invoice.balance === 0 ? 'success' : 'warning'}>
              {context.invoice.balance === 0 ? t('Paid', 'مدفوعة') : t('Due', 'مستحقة')}
            </span>
          </div>
          <dl className="po-inline-kpi">
            <div><dt>{t('Amount', 'المبلغ')}</dt><dd><bdi>{formatMoney(context.invoice.amount)}</bdi></dd></div>
            <div><dt>{t('Paid', 'المدفوع')}</dt><dd><bdi>{formatMoney(context.invoice.paid)}</bdi></dd></div>
            <div><dt>{t('Balance', 'المتبقي')}</dt><dd><bdi>{formatMoney(context.invoice.balance)}</bdi></dd></div>
          </dl>
          <dl className="po-kv-grid">
            <div><dt>{t('Billing period', 'فترة الفوترة')}</dt><dd><bdi>{context.invoice.periodStart} – {context.invoice.periodEnd}</bdi></dd></div>
            <div><dt>{t('Issued', 'تاريخ الإصدار')}</dt><dd><bdi>{context.invoice.issuedOn}</bdi></dd></div>
            <div><dt>{t('Due date', 'تاريخ الاستحقاق')}</dt><dd><bdi>{context.invoice.due}</bdi></dd></div>
          </dl>
          <p className="po-note">{t('Amounts in fictional units', 'المبالغ بوحدات افتراضية')}</p>
          {!platform && context.invoice.balance > 0 && (claimPending
            ? <p role="status">{t('Your payment claim is awaiting review. The balance updates after the Platform Owner verifies the payment.', 'طلب الدفع قيد المراجعة. يتحدّث الرصيد بعد أن يتحقق مالك المنصة من الدفع.')}</p>
            : !context.prepaidAvailable && <section className="apex-focus-card" style={{ width: '100%' }}><h3>{t('Submit a bank payment claim', 'تقديم طلب دفع بنكي')}</h3>
            <p>{t('Claim amount', 'مبلغ الطلب')}: {formatMoney(context.invoice.balance)} · {t('Fictional units', 'وحدات افتراضية')}</p>
            <label>{t('Bank reference', 'المرجع البنكي')} <Input value={reference} maxLength={120} disabled={!allowed} onChange={event => setReference(event.target.value)} /></label>
            <Button disabled={!allowed || !reference.trim()} onClick={() => void command('claim', { invoice: context.invoice?.id, amount: context.invoice?.balance, reference: reference.trim() })}>{t('Submit claim', 'تقديم الطلب')}</Button>
          </section>)}
        </section>}
        {academy && !context.prepaidCurrent && context.claims.length > 0 && (!platform || academyDetailSection === 'billing') && <section id="academy-payment-claims" tabIndex={-1} className="apex-settlement-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <div className="po-card-header">
            <h2>{t('Payment claims', 'طلبات الدفع')}</h2>
            <span className="po-pill" data-tone={claimPending ? 'warning' : 'success'}><bdi>{context.claims.length}</bdi></span>
          </div>
          {context.claims.map(claim => <article key={claim.id} className="apex-plan-card po-claim-card">
            <div className="po-card-header">
              <div>
                <strong style={{ fontSize: '0.95rem' }}><bdi>{formatMoney(claim.amount)}</bdi> {t('fictional units', 'وحدة افتراضية')}</strong>
                <div className="po-meta-strip" style={{ marginBlockStart: '0.2rem' }}>
                  <span>{t('Bank reference', 'المرجع البنكي')}: <strong><bdi>{claim.reference}</bdi></strong></span>
                  <span aria-hidden="true">·</span>
                  <span>{t('Submitted', 'تاريخ التقديم')}: <bdi>{claim.submittedOn}</bdi></span>
                </div>
              </div>
              <span className="po-pill" data-tone={claim.state === 'accepted' ? 'success' : claim.state === 'rejected' ? 'error' : 'warning'}>
                {labels[claim.state] ?? claim.state}
              </span>
            </div>
            {claim.reason && <p className="po-note"><strong>{t('Review reason', 'سبب المراجعة')}:</strong> {claim.reason}</p>}
          </article>)}
          {platform && claimPending && <div className="apex-focus-card" style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
            <label>{t('Claim to review', 'الطلب المراد مراجعته')} <Select value={claimId} disabled={!allowed} onChange={event => { setClaimId(event.target.value); setVerified(false); }}>
              <option value="">{t('Select a claim', 'اختر طلباً')}</option>
              {context.claims.filter(claim => claim.state === 'pending').map(claim => <option key={claim.id} value={claim.id}>{formatMoney(claim.amount)} · {claim.reference}</option>)}
            </Select></label>
            <label>{t('Decision', 'القرار')} <Select value={decision} disabled={!allowed} onChange={event => { setDecision(event.target.value as 'accepted' | 'rejected'); setVerified(false); }}>
              <option value="accepted">{t('Accept', 'قبول')}</option><option value="rejected">{t('Reject', 'رفض')}</option>
            </Select></label>
            {selectedClaim && context.invoice && (
              <p role="status" style={{ margin: 0, color: 'var(--muted)' }}>
                {decision === 'accepted'
                  ? t(
                      `Effect: records ${formatMoney(selectedClaim.amount)} against invoice balance ${formatMoney(context.invoice.balance)} (remaining ${formatMoney(Math.max(0, context.invoice.balance - selectedClaim.amount))}).`,
                      `الأثر: تسجيل ${formatMoney(selectedClaim.amount)} مقابل رصيد الفاتورة ${formatMoney(context.invoice.balance)} (المتبقي ${formatMoney(Math.max(0, context.invoice.balance - selectedClaim.amount))}).`,
                    )
                  : t(
                      `Effect: rejects this claim and leaves invoice balance unchanged at ${formatMoney(context.invoice.balance)}.`,
                      `الأثر: رفض هذا الطلب وإبقاء رصيد الفاتورة دون تغيير عند ${formatMoney(context.invoice.balance)}.`,
                    )}
              </p>
            )}
            <label>{t('Review reason', 'سبب المراجعة')} <Input value={reviewReason} maxLength={300} disabled={!allowed} onChange={event => setReviewReason(event.target.value)} /></label>
            <label><input type="checkbox" checked={verified} disabled={!allowed} onChange={event => setVerified(event.target.checked)} /> {t('I reviewed this fictional claim', 'راجعت طلب الدفع الافتراضي')}</label>
            {allowed && (!selectedClaim || !reviewReason.trim() || !verified) && (
              <small style={{ color: 'var(--muted)' }}>
                {!selectedClaim
                  ? t('Select a pending claim to review.', 'اختر طلباً معلّقاً للمراجعة.')
                  : !reviewReason.trim()
                    ? t('Enter a review reason before confirming.', 'أدخل سبب المراجعة قبل التأكيد.')
                    : t('Confirm that you reviewed this claim to continue.', 'أكّد مراجعتك لهذا الطلب للمتابعة.')}
              </small>
            )}
            <Button disabled={!allowed || !selectedClaim || !reviewReason.trim() || !verified} onClick={() => {
              if (selectedClaim) void command('review', { claim: selectedClaim.id, version: selectedClaim.version, decision, reason: reviewReason.trim() });
            }}>{t('Confirm review', 'تأكيد المراجعة')}</Button>
          </div>}
        </section>}
        {((platform && academy && academyDetailSection === 'plan') || (!platform && academy && Boolean(context.subscription))) && <div className={platform ? 'platform-owner-plan-operations' : undefined}>
        {academy && context.subscription && (!platform || academyDetailSection === 'plan') && <section className={platform ? 'apex-planning-card platform-owner-operation-card' : 'apex-planning-card'} style={{ display: 'grid', gap: '0.75rem' }}>
          <h2 id="commercial-changes" tabIndex={-1}>{t('Plan changes', 'تغييرات الخطة')}</h2>
          {!platform && planChanges?.requests.length === 0 && <p>{t('No plan changes to review.', 'لا توجد تغييرات في الخطة للمراجعة.')}</p>}
          {planChanges?.requests.map(change => <article key={change.id} className="apex-plan-card">
            <p>{t('Version', 'الإصدار')} {change.fromVersion} → {change.toVersion} · {change.changeType} · {t('Effective', 'السريان')}: <bdi>{change.effectiveOn}</bdi></p>
            <p>{t('Status', 'الحالة')}: {labels[change.status] ?? change.status}</p>
            {!platform && change.status === 'pending' && <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button disabled={!allowed} onClick={() => void command('plan_change_accept', { changeId: change.id })}>{t('Accept change', 'قبول التغيير')}</Button>
              <Button disabled={!allowed} onClick={() => void command('plan_change_decline', { changeId: change.id })}>{t('Decline change', 'رفض التغيير')}</Button>
            </div>}
          </article>)}
          {platform && <div className="platform-owner-operation-fields">
            <label>{t('New plan', 'الخطة الجديدة')} <Select value={changePlan} disabled={!allowed} onChange={event => setChangePlan(event.target.value)}>
              <option value="">{t('Select a plan', 'اختر خطة')}</option>
              {context.plans.map(item => <option key={item.id} value={item.id}>{item.version} · {formatMoney(item.price)}</option>)}
            </Select></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={changeEffectiveOn} disabled={!allowed} onChange={event => setChangeEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !changePlan || !changeEffectiveOn} onClick={() => void command('plan_change_propose', { toPlan: changePlan, effectiveOn: changeEffectiveOn })}>{t('Propose plan change', 'اقتراح تغيير الخطة')}</Button>
          </div>}
        </section>}
        {platform && academy && academyDetailSection === 'plan' && <section className="apex-planning-card platform-owner-operation-card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2>{t('Approved benefit migrations', 'ترقيات المزايا المعتمدة')}</h2>
          {benefitMigrations.map(item => <p key={item.id} style={{ margin: 0 }}>{item.benefit} · {item.fromVersion} → {item.toVersion} · <bdi>{item.effectiveOn}</bdi></p>)}
          <div className="platform-owner-operation-fields">
            <label>{t('Benefit', 'الميزة')} <Input value={benefit} maxLength={200} disabled={!allowed} onChange={event => setBenefit(event.target.value)} /></label>
            <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" value={benefitEffectiveOn} disabled={!allowed} onChange={event => setBenefitEffectiveOn(event.target.value)} /></label>
            <Button disabled={!allowed || !benefit.trim() || !benefitEffectiveOn || !context.subscription} onClick={() => void command('benefit_migration_apply', { fromVersion: context.subscription?.planVersion, toVersion: Math.max(...context.plans.map(item => item.version)), benefit: benefit.trim(), effectiveOn: benefitEffectiveOn, approved: true })}>{t('Record approved benefit', 'تسجيل الميزة المعتمدة')}</Button>
          </div>
        </section>}
        </div>}
        {academy && context.capacity && (!platform || academyDetailSection === 'usage') && <details id="commercial-capacity" tabIndex={-1} className="apex-planning-card">
          <summary>{t('Usage and limits', 'الاستخدام والحدود')}</summary>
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
                : (row.used ?? t('Not measured', 'غير مقاس'));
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
        </details>}
      </>}
      </>}
    </main>
  </WorkspaceShell>;
}
