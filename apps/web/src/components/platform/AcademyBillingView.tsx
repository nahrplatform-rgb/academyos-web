'use client';

import { afterCommit } from '../../lib/after-commit';
import { useEffect, useState } from 'react';
import PlatformDrawer from './PlatformDrawer';
import PlatformQuotaBar from './PlatformQuotaBar';
import {
  formatMoney,
  platformApi,
  statusTone,
  type BenefitMigration,
  type BillingTab,
  type CompletionData,
  type PlanChangeContext,
  type PlatformContext,
} from './types';

type PrepaidClaim = {
  id: string;
  amount: number;
  reference: string;
  state: 'pending' | 'rejected' | 'accepted';
  version: number;
  transferredOn: string;
  reason: string | null;
  proofStatus: 'available' | 'expired' | 'deleted';
};

type PrepaidQuote = {
  months: number;
  amount: number;
  revision: string;
  start?: string;
  end?: string;
};

type PrepaidInvoice = {
  id: string;
  amount: number;
  paid: number;
  due: string;
  start: string;
  end: string;
  state: 'due' | 'pending' | 'paid' | 'expired' | 'superseded';
};

type PrepaidData = {
  current: string | null;
  detail?: string | null;
  paidThrough: string | null;
  creditBalance: number;
  needsCycleInvoice: boolean;
  invoices: PrepaidInvoice[];
  claims: PrepaidClaim[];
};

type AcademyFinanceData = {
  unappliedCreditRemaining: number;
  refundedTotal: number;
  unpaidOutstandingTotal: number;
  availableCredits: { settlementId: string; originalAmount: number; remainingAmount: number; createdAt: string }[];
  refunds: { id: string; sourceType: string; amount: number; method: string; reference: string; reason: string; status: string; createdAt: string }[];
};

type RetentionInfo = {
  state: string;
  readOnlyStartsOn: string | null;
  retentionStartsOn: string | null;
  archiveStartsOn: string | null;
  deleteEligibleOn: string | null;
  financialRetainUntil: string | null;
};

type SettingsData = {
  revision?: number;
  profile?: { billingName?: string | null; billingEmail?: string | null } | null;
  preferences?: { billingReminders?: boolean } | null;
  billingEmail?: string | null;
  companyName?: string | null;
  cancellation?: { canCancel?: boolean; cancelledAt?: string | null } | null;
};

type ExportStatusData = {
  retention?: RetentionInfo | null;
  exports?: { id: string; status: string; createdAt?: string; scopes?: string[] }[];
};

type AcademyBillingViewProps = {
  locale: string;
  t: (en: string, ar: string) => string;
  labels: Record<string, string>;
  academyId: string;
  academyName: string;
  context: PlatformContext;
  completion: CompletionData | null;
  planChanges: PlanChangeContext | null;
  benefitMigrations: BenefitMigration[];
  initialInvoice?: string;
  tab: BillingTab;
  onTabChange: (tab: BillingTab) => void;
  allowed: boolean;
  refresh: number;
  onSelectAcademy: (id: string) => void;
  onBack: () => void;
  onCommand: (action: string, extra?: Record<string, unknown>, scope?: string, operation?: string, demo?: boolean) => Promise<boolean>;
};

export default function AcademyBillingView({
  locale,
  t,
  labels,
  academyId,
  academyName,
  context,
  completion,
  planChanges,
  benefitMigrations,
  initialInvoice,
  tab,
  onTabChange,
  allowed,
  refresh,
  onSelectAcademy,
  onBack,
  onCommand,
}: AcademyBillingViewProps) {
  const unit = t('fictional units', 'وحدة افتراضية');

  // Plan tab forms
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [changePlan, setChangePlan] = useState('');
  const [changeDate, setChangeDate] = useState('');
  const [benefit, setBenefit] = useState('');
  const [benefitDate, setBenefitDate] = useState('');
  const [addonCode, setAddonCode] = useState('');
  const [addonQty, setAddonQty] = useState('1');
  const [addonDate, setAddonDate] = useState('');

  // Invoices & Claims forms
  const [prepaid, setPrepaid] = useState<PrepaidData | null>(null);
  const [quoteMonths, setQuoteMonths] = useState('');
  const [quote, setQuote] = useState<PrepaidQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [proofDrawer, setProofDrawer] = useState<{ claim: PrepaidClaim; invoice: PrepaidInvoice | undefined; image: string | null; loading: boolean } | null>(null);
  const [prepaidReason, setPrepaidReason] = useState('');
  const [claimId, setClaimId] = useState('');
  const [decision, setDecision] = useState<'accepted' | 'rejected'>('accepted');
  const [reviewReason, setReviewReason] = useState('');
  const [verified, setVerified] = useState(false);

  // Payments & Credits forms
  const [academyFinance, setAcademyFinance] = useState<AcademyFinanceData | null>(null);
  const [applyCreditId, setApplyCreditId] = useState('');
  const [applyInvoiceId, setApplyInvoiceId] = useState('');
  const [applyAmount, setApplyAmount] = useState('');
  const [refundSourceType, setRefundSourceType] = useState<'goodwill' | 'annual_cancellation' | 'overpayment_credit'>('goodwill');
  const [refundTargetId, setRefundTargetId] = useState('');
  const [refundMethod, setRefundMethod] = useState<'bank_transfer' | 'instapay' | 'wallet'>('bank_transfer');
  const [refundRef, setRefundRef] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [methodType, setMethodType] = useState('bank_transfer');
  const [methodLabel, setMethodLabel] = useState('');
  const [methodLast4, setMethodLast4] = useState('');

  // Capacity exception & storage snapshot forms
  const [exResource, setExResource] = useState<'player' | 'branch' | 'program' | 'staff'>('player');
  const [exLimit, setExLimit] = useState('');
  const [exExpires, setExExpires] = useState('');
  const [exReason, setExReason] = useState('');
  const [storageMb, setStorageMb] = useState('');
  const [storageDate, setStorageDate] = useState('');

  // Settings & Data
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [billingEmail, setBillingEmail] = useState('');
  const [billingName, setBillingName] = useState('');
  const [billingReminders, setBillingReminders] = useState(true);
  const [retentionState, setRetentionState] = useState('');
  const [retentionDate, setRetentionDate] = useState('');
  const [exportsData, setExportsData] = useState<ExportStatusData | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Reset transaction-specific drafts when switching academy
  useEffect(() => {
    return afterCommit(() => {
      setQuoteMonths('');
      setQuote(null);
      setProofDrawer(null);
      setPrepaidReason('');
      setClaimId('');
      setReviewReason('');
      setVerified(false);
      setApplyCreditId('');
      setApplyInvoiceId('');
      setApplyAmount('');
      setRefundTargetId('');
      setRefundRef('');
      setRefundAmount('');
      setRefundReason('');
      setConfirmCancel(false);
    });
  }, [academyId]);

  useEffect(() => {
    let live = true;
    void Promise.all([
      context.prepaidAvailable
        ? platformApi<PrepaidData>({ action: 'prepaid_context', view: 'platform', academy: academyId, ...(initialInvoice ? { invoice: initialInvoice } : {}) }).catch(() => null)
        : Promise.resolve(null),
      platformApi<AcademyFinanceData>({ action: 'platform_finance_summary', academy: academyId }).catch(() => null),
      context.launchSettingsAvailable
        ? platformApi<SettingsData>({ action: 'owner_settings_context', academy: academyId }).catch(() => null)
        : Promise.resolve(null),
      platformApi<ExportStatusData>({ action: 'owner_export_status', academy: academyId }).catch(() => null),
    ]).then(([p, f, s, e]) => {
      if (!live) return;
      setPrepaid(p);
      setAcademyFinance(f);
      setSettings(s);
      if (s) {
        setBillingEmail(s.profile?.billingEmail ?? s.billingEmail ?? '');
        setBillingName(s.profile?.billingName ?? s.companyName ?? '');
        setBillingReminders(s.preferences?.billingReminders ?? true);
      }
      setExportsData(e);
    });
    return () => { live = false; };
  }, [academyId, context.launchSettingsAvailable, context.prepaidAvailable, initialInvoice, refresh]);

  const sub = context.subscription;
  const inv = context.invoice;
  const pendingClaims = context.claims.filter(c => c.state === 'pending');
  const availableAddons = completion?.availableAddons ?? [];
  const selectedClaim = pendingClaims.find(c => c.id === claimId) ?? null;

  // Derived prepaid & access decision state (single source of truth across banner & tabs)
  const currentPrepaidInv = prepaid?.invoices.find(i => i.id === prepaid.current) ?? null;
  const openPrepaidInv = currentPrepaidInv && (currentPrepaidInv.state === 'due' || currentPrepaidInv.state === 'pending')
    ? currentPrepaidInv
    : null;
  const pendingPrepaidClaim = prepaid?.claims.find(c => c.state === 'pending') ?? null;
  const restricted = sub?.status === 'restricted';
  const active = sub?.status === 'active';
  const paidThrough = prepaid?.paidThrough ?? sub?.periodEnd ?? null;
  const invIsPaidHistory = Boolean(inv && inv.balance === 0);

  // Program quota summary for decision strip
  const programRes = context.capacity?.resources.program;
  const programUsed = programRes?.used ?? null;
  const programLimit = programRes ? (programRes.effective ?? programRes.base ?? null) : null;
  const programOver = programUsed != null && programLimit != null && programLimit > 0 ? Math.max(0, programUsed - programLimit) : 0;

  const openProofReview = async (claim: PrepaidClaim) => {
    const invoice = prepaid?.invoices.find(item => item.id === prepaid.detail) ?? currentPrepaidInv ?? prepaid?.invoices[0];
    setPrepaidReason('');
    setProofDrawer({ claim, invoice, image: null, loading: true });
    try {
      const res = await platformApi<{ image?: string }>({
        action: 'prepaid_proof',
        academy: academyId,
        claim: claim.id,
        view: 'platform',
        operation: crypto.randomUUID(),
      });
      const raw = res.image?.trim() ?? '';
      const imageSrc = !raw
        ? null
        : raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('http')
          ? raw
          : `data:image/jpeg;base64,${raw}`;
      setProofDrawer(current => (current?.claim.id === claim.id ? { ...current, image: imageSrc, loading: false } : current));
    } catch {
      setProofDrawer(current => (current?.claim.id === claim.id ? { ...current, image: null, loading: false } : current));
    }
  };

  const loadQuote = async (months: string) => {
    setQuoteMonths(months);
    setQuote(null);
    if (!months) return;
    setQuoteLoading(true);
    try {
      const res = await platformApi<{ quote: PrepaidQuote | null }>({
        action: 'prepaid_quote',
        academy: academyId,
        months: Number(months),
      });
      setQuote(res.quote);
    } catch {
      setQuote(null);
    } finally {
      setQuoteLoading(false);
    }
  };

  const actionGuidance: Record<string, string> = {
    choose_plan: t('Assign a commercial plan to this academy.', 'عيّن خطة تجارية لهذه الأكاديمية.'),
    await_start: t('Access starts on the scheduled start date.', 'يبدأ الوصول في التاريخ المحدد.'),
    review_plan: t('Review plan terms and coverage dates.', 'راجع شروط الخطة وتواريخ التغطية.'),
    submit_payment: t('Waiting on the Academy Owner to submit payment proof for the open invoice.', 'بانتظار إرسال مالك الأكاديمية إثبات الدفع للفاتورة المفتوحة.'),
    renew_plan: t('Paid coverage has ended. Issue a prepaid invoice for the next term; access returns after settlement.', 'انتهت فترة التغطية المدفوعة. أصدر فاتورة مسبقة الدفع للمدة التالية؛ يعود الوصول بعد التسوية.'),
    access_until_paid_through: t('Access continues through the paid coverage date.', 'يستمر الوصول حتى نهاية تاريخ التغطية المدفوعة.'),
    none: t('No action needed right now.', 'لا يلزم اتخاذ إجراء حالياً.'),
  };
  const nextAction = context.commercialStatus?.nextAction;

  const tabs: [BillingTab, string][] = [
    ['plan', t('Plan & subscription', 'الخطة والاشتراك')],
    ['invoices', pendingPrepaidClaim ? t('Billing & invoices (1 proof)', 'الفواتير (1 إثبات)') : t('Billing & invoices', 'الفواتير والمسبق')],
    ['payments', t('Payments & credits', 'الدفع والأرصدة')],
    ['usage', programOver > 0 ? t(`Usage & quotas (+${programOver} over)`, `الحصص (+${programOver} فوق الحد)`) : t('Usage & quotas', 'الاستخدام والحصص')],
    ['settings', t('Settings & data', 'الإعدادات والبيانات')],
  ];

  const capLabels: Record<'player' | 'branch' | 'staff' | 'program' | 'storage', string> = {
    player: t('Players', 'اللاعبون'),
    branch: t('Branches', 'الفروع'),
    staff: t('Staff & coaches', 'الموظفون والمدربون'),
    program: t('Training programs', 'برامج التدريب'),
    storage: t('Storage', 'التخزين'),
  };

  // Eligible records for dropdowns (no raw UUID guessing!)
  const availableCredits = academyFinance?.availableCredits ?? [];
  const hasCredit = (academyFinance?.unappliedCreditRemaining ?? 0) > 0 || availableCredits.length > 0;
  const openInvoicesForCredit: { id: string; label: string; balance: number }[] = [];
  if (openPrepaidInv) {
    const bal = Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid);
    if (bal > 0) {
      openInvoicesForCredit.push({
        id: openPrepaidInv.id,
        label: `${t('Prepaid', 'مسبق')} · ${openPrepaidInv.start}–${openPrepaidInv.end} · ${formatMoney(bal)} ${unit}`,
        balance: bal,
      });
    }
  }
  if (inv && inv.balance > 0 && !openInvoicesForCredit.some(x => x.id === inv.id)) {
    openInvoicesForCredit.push({
      id: inv.id,
      label: `${t('Invoice', 'فاتورة')} · ${inv.due} · ${formatMoney(inv.balance)} ${unit}`,
      balance: inv.balance,
    });
  }

  const refundableInvoices: { id: string; label: string; paid: number }[] = [];
  for (const pi of prepaid?.invoices ?? []) {
    if (pi.paid > 0) {
      refundableInvoices.push({
        id: pi.id,
        label: `${t('Prepaid', 'مسبق')} · ${pi.start}–${pi.end} · ${t('Paid', 'مدفوع')} ${formatMoney(pi.paid)} ${unit}`,
        paid: pi.paid,
      });
    }
  }
  if (inv && inv.paid > 0 && !refundableInvoices.some(x => x.id === inv.id)) {
    refundableInvoices.push({
      id: inv.id,
      label: `${t('Invoice', 'فاتورة')} · ${inv.due} · ${t('Paid', 'مدفوع')} ${formatMoney(inv.paid)} ${unit}`,
      paid: inv.paid,
    });
  }

  const reviewInvoice = proofDrawer?.invoice;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="po-header">
        <div className="po-header-copy">
          <button type="button" className="po-btn po-btn--sm" style={{ justifySelf: 'start', marginBottom: 6 }} onClick={onBack}>
            {t('← Back to academies', '→ العودة إلى الأكاديميات')}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="po-title"><bdi>{academyName}</bdi></h1>
            <span className={`po-status-pill po-status-pill--${statusTone(sub?.status ?? context.commercialStatus?.state)}`}>
              {sub ? (labels[sub.status] ?? sub.status) : (context.commercialStatus?.state ?? t('Unassigned', 'غير معيّن'))}
            </span>
          </div>
          <p className="po-subtitle">
            {t('Subscription access, prepaid billing, credits, quotas, and data governance.', 'وصول الاشتراك والفوترة المسبقة والأرصدة والحصص وحوكمة البيانات.')}
          </p>
        </div>

        <div className="po-header-actions">
          <select
            className="po-select"
            style={{ width: 'auto', minInlineSize: 210 }}
            aria-label={t('Switch academy', 'تبديل الأكاديمية')}
            value={academyId}
            onChange={e => onSelectAcademy(e.target.value)}
          >
            {context.academies.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </header>

      {/* PLAIN-LANGUAGE ACCESS & COVERAGE DECISION CARD */}
      {sub && (
        <section className="po-panel" aria-label={t('Academy access decision', 'قرار وصول الأكاديمية')}>
          <div className="po-panel-head" style={{ alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {pendingPrepaidClaim
                  ? t('Payment proof awaiting review · Registration restricted', 'إثبات دفع بانتظار المراجعة · التسجيل مقيّد')
                  : restricted && openPrepaidInv
                    ? t('Prepaid invoice open · Registration restricted', 'فاتورة مسبقة مفتوحة · التسجيل مقيّد')
                    : restricted
                      ? t(`Restricted · Paid coverage ended ${paidThrough ?? ''}`.trim(), `مقيّد · انتهت التغطية المدفوعة ${paidThrough ?? ''}`.trim())
                      : active
                        ? t(`Active · Paid through ${paidThrough ?? '—'}`, `نشط · مدفوع حتى ${paidThrough ?? '—'}`)
                        : t(`Subscription status: ${labels[sub.status] ?? sub.status}`, `حالة الاشتراك: ${labels[sub.status] ?? sub.status}`)}
              </h2>
              <p style={{ marginTop: 4 }}>
                {pendingPrepaidClaim
                  ? t(
                      `Transfer proof (${formatMoney(pendingPrepaidClaim.amount)} ${unit}) is waiting for Platform Owner approval. Registration stays restricted until settled.`,
                      `إثبات التحويل (${formatMoney(pendingPrepaidClaim.amount)} ${unit}) بانتظار موافقة مالك المنصة. يبقى التسجيل مقيّداً حتى التسوية.`,
                    )
                  : restricted && openPrepaidInv
                    ? t(
                        `Invoice for ${openPrepaidInv.start} – ${openPrepaidInv.end} is open (${formatMoney(Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid))} ${unit} due). Next step: Academy Owner submits transfer proof.`,
                        `الفاتورة للفترة ${openPrepaidInv.start} – ${openPrepaidInv.end} مفتوحة (${formatMoney(Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid))} ${unit} مستحق). الخطوة التالية: يرسل مالك الأكاديمية إثبات التحويل.`,
                      )
                    : restricted
                      ? t(
                          `${invIsPaidHistory ? 'The last invoice was paid in full. ' : ''}There is no open prepaid invoice. Review a prepaid quote to issue the next term; registration returns after settlement.`,
                          `${invIsPaidHistory ? 'تم سداد الفاتورة السابقة بالكامل. ' : ''}لا توجد فاتورة دفع مسبق مفتوحة حالياً. راجع عرض المدة لإصدار فاتورة جديدة؛ يعود التسجيل بعد التسوية.`,
                        )
                      : t(
                          'Registration is permitted under this subscription, subject to academy roles and separate resource quotas.',
                          'التسجيل متاح بموجب هذا الاشتراك، وفق صلاحيات الأكاديمية وحدود الحصص المنفصلة.',
                        )}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {pendingPrepaidClaim ? (
                <button type="button" className="po-btn po-btn--primary" onClick={() => void openProofReview(pendingPrepaidClaim)}>
                  {t('Inspect & decide proof', 'معاينة الإثبات واتخاذ قرار')}
                </button>
              ) : restricted && tab !== 'invoices' ? (
                <button type="button" className="po-btn po-btn--primary" onClick={() => onTabChange('invoices')}>
                  {openPrepaidInv ? t('View open invoice', 'عرض الفاتورة المفتوحة') : t('Preview prepaid quote', 'معاينة عرض الدفع المسبق')}
                </button>
              ) : null}
            </div>
          </div>

          <div className="po-panel-body">
            <div className="po-kv-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
              <div className="po-kv">
                <div className="po-kv-label">{t('Access today', 'الوصول اليوم')}</div>
                <div className="po-kv-value">{labels[sub.status] ?? sub.status}</div>
                <div className="po-row-sub">
                  {restricted
                    ? t('New registrations blocked', 'التسجيلات الجديدة متوقفة')
                    : t('Operating normally', 'يعمل بشكل طبيعي')}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{invIsPaidHistory ? t('Last paid invoice', 'آخر فاتورة مسددة') : t('Coverage period', 'فترة التغطية')}</div>
                <div className="po-kv-value">
                  {inv ? <><bdi>{formatMoney(inv.amount)}</bdi> {unit}</> : <bdi>{sub.periodStart} → {sub.periodEnd}</bdi>}
                </div>
                <div className="po-row-sub">
                  <bdi>{sub.periodStart} → {sub.periodEnd}</bdi>
                  {invIsPaidHistory ? ` · ${t('Paid in full', 'مسددة بالكامل')}` : ''}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Next obligation', 'الالتزام التالي')}</div>
                <div className="po-kv-value">
                  {openPrepaidInv
                    ? <><bdi>{formatMoney(Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid))}</bdi> {unit}</>
                    : t('No open invoice', 'لا توجد فاتورة مفتوحة')}
                </div>
                <div className="po-row-sub">
                  {openPrepaidInv
                    ? <>{t('Due', 'الاستحقاق')}: <bdi>{openPrepaidInv.due}</bdi></>
                    : t('Issue next prepaid term to renew', 'أصدر مدة مسبقة جديدة للتجديد')}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Program quota (separate)', 'حصة البرامج (منفصلة)')}</div>
                <div className="po-kv-value">
                  {programUsed != null && programLimit != null
                    ? <><bdi>{programUsed}/{programLimit}</bdi>{programOver > 0 ? <span style={{ color: 'var(--po-bad, #dc2626)', marginInlineStart: 6, fontSize: '0.82rem' }}>+{programOver} {t('over', 'فوق الحد')}</span> : null}</>
                    : '—'}
                </div>
                <div className="po-row-sub">
                  {programOver > 0
                    ? t('Quota overage is separate from billing', 'تجاوز الحصة منفصل عن حالة الدفع')
                    : t('Within plan limit', 'ضمن حد الخطة')}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* NATIVE HORIZONTAL APEX TABS */}
      <div className="po-tabs" role="tablist" aria-label={t('Academy billing sections', 'أقسام فوترة الأكاديمية')}>
        {tabs.map(([key, label]) => (
          <button key={key} type="button" role="tab" className="po-tab" aria-selected={tab === key} onClick={() => onTabChange(key)}>
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: PLAN & SUBSCRIPTION */}
      {tab === 'plan' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {!sub ? (
            <section className="po-panel">
              <div className="po-panel-head">
                <div>
                  <h2>{t('Assign a plan', 'تعيين خطة')}</h2>
                  <p>{t('No active commercial subscription is assigned yet.', 'لم تُعيَّن خطة تجارية نشطة بعد.')}</p>
                </div>
              </div>
              <div className="po-panel-body">
                <div className="po-form-grid">
                  <label>
                    {t('Plan version', 'إصدار الخطة')}
                    <select className="po-select" value={planId} disabled={!allowed} onChange={e => setPlanId(e.target.value)}>
                      <option value="">{t('Select a plan', 'اختر خطة')}</option>
                      {context.plans.map(p => <option key={p.id} value={p.id}>v{p.version} · {formatMoney(p.price)}</option>)}
                    </select>
                  </label>
                  <label>
                    {t('Trial start', 'بداية الفترة التجريبية')}
                    <input className="po-input" type="date" value={startDate} disabled={!allowed} onChange={e => setStartDate(e.target.value)} />
                  </label>
                  <button type="button" className="po-btn po-btn--primary" disabled={!allowed || !planId || !startDate} onClick={() => void onCommand('assign', { plan: planId, start: startDate })}>
                    {t('Assign plan', 'تعيين الخطة')}
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <div className="po-hero-card">
              <div className="po-hero-top">
                <span>{t('Assigned plan', 'الخطة المعيّنة')}</span>
                <span className="po-hero-badge">{t('Version', 'الإصدار')} {sub.planVersion}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
                <div>
                  <div className="po-hero-top">{t('Monthly price', 'السعر الشهري')}</div>
                  <div className="po-hero-value"><bdi>{formatMoney(sub.price)}</bdi></div>
                  <div className="po-hero-meta">{unit}</div>
                </div>
                <div>
                  <div className="po-hero-top">{t('Open invoice balance', 'الرصيد المفتوح')}</div>
                  <div className="po-hero-value">
                    <bdi>{openPrepaidInv ? formatMoney(Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid)) : (inv ? formatMoney(inv.balance) : '0.00')}</bdi>
                  </div>
                  <div className="po-hero-meta">
                    {openPrepaidInv
                      ? <>{t('Due', 'الاستحقاق')}: <bdi>{openPrepaidInv.due}</bdi></>
                      : invIsPaidHistory
                        ? t('Last invoice settled', 'آخر فاتورة مسددة')
                        : <>{t('Due', 'الاستحقاق')}: <bdi>{sub.due}</bdi></>}
                  </div>
                </div>
                <div>
                  <div className="po-hero-top">{t('Coverage dates', 'تواريخ التغطية')}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 700, marginTop: 6 }}><bdi>{sub.periodStart} → {sub.periodEnd}</bdi></div>
                  <div className="po-hero-meta">{t('Grace ends', 'نهاية السماح')}: <bdi>{sub.graceEnd}</bdi></div>
                </div>
              </div>
              {nextAction && (
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 10, fontSize: 12.5, color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span>{t('Next step', 'الخطوة التالية')}: {actionGuidance[nextAction] ?? t('Review plan and billing details.', 'راجع تفاصيل الخطة والفوترة.')}</span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {context.prepaidAvailable ? (
                      <button type="button" className="po-btn po-btn--sm" onClick={() => onTabChange('invoices')}>
                        {t('Manage prepaid term →', 'إدارة الدفع المسبق ←')}
                      </button>
                    ) : (
                      <>
                        <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('issue', { subscription: sub.id })}>
                          {t('Issue invoice', 'إصدار فاتورة')}
                        </button>
                        {completion?.renewal?.ready && (
                          <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('renew', {})}>
                            {t('Renew subscription', 'تجديد الاشتراك')}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {sub && (
            <div className="po-split-even">
              <section className="po-panel">
                <div className="po-panel-head">
                  <div>
                    <h2>{t('Plan change proposals', 'مقترحات تغيير الخطة')}</h2>
                    <p>{t('Proposals require Academy Owner acceptance before taking effect.', 'تتطلب المقترحات موافقة مالك الأكاديمية قبل السريان.')}</p>
                  </div>
                </div>
                <div className="po-panel-body">
                  {planChanges?.requests.map(ch => (
                    <div key={ch.id} className="po-kv">
                      <div className="po-kv-label">{t('Version', 'الإصدار')} {ch.fromVersion} → {ch.toVersion} · {ch.changeType}</div>
                      <div className="po-kv-value">{labels[ch.status] ?? ch.status} · <bdi>{ch.effectiveOn}</bdi></div>
                    </div>
                  ))}
                  <div className="po-form-grid">
                    <label>
                      {t('New plan', 'الخطة الجديدة')}
                      <select className="po-select" value={changePlan} disabled={!allowed} onChange={e => setChangePlan(e.target.value)}>
                        <option value="">{t('Select a plan', 'اختر خطة')}</option>
                        {context.plans.map(p => <option key={p.id} value={p.id}>v{p.version} · {formatMoney(p.price)}</option>)}
                      </select>
                    </label>
                    <label>
                      {t('Effective date', 'تاريخ السريان')}
                      <input className="po-input" type="date" value={changeDate} disabled={!allowed} onChange={e => setChangeDate(e.target.value)} />
                    </label>
                    <button type="button" className="po-btn po-btn--primary" disabled={!allowed || !changePlan || !changeDate} onClick={() => void onCommand('plan_change_propose', { toPlan: changePlan, effectiveOn: changeDate })}>
                      {t('Propose plan change', 'اقتراح تغيير الخطة')}
                    </button>
                  </div>
                </div>
              </section>

              <section className="po-panel">
                <div className="po-panel-head"><h2>{t('Approved benefit migrations', 'ترقيات المزايا المعتمدة')}</h2></div>
                <div className="po-panel-body">
                  {benefitMigrations.map(m => (
                    <div key={m.id} className="po-kv">
                      <div className="po-kv-label">{m.fromVersion} → {m.toVersion} · <bdi>{m.effectiveOn}</bdi></div>
                      <div className="po-kv-value">{m.benefit}</div>
                    </div>
                  ))}
                  <div className="po-form-grid">
                    <label>
                      {t('Benefit', 'الميزة')}
                      <input className="po-input" value={benefit} maxLength={200} disabled={!allowed} onChange={e => setBenefit(e.target.value)} />
                    </label>
                    <label>
                      {t('Effective date', 'تاريخ السريان')}
                      <input className="po-input" type="date" value={benefitDate} disabled={!allowed} onChange={e => setBenefitDate(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="po-btn po-btn--primary"
                      disabled={!allowed || !benefit.trim() || !benefitDate}
                      onClick={() => void onCommand('benefit_migration_apply', {
                        fromVersion: sub.planVersion,
                        toVersion: Math.max(...context.plans.map(p => p.version)),
                        benefit: benefit.trim(),
                        effectiveOn: benefitDate,
                        approved: true,
                      })}
                    >
                      {t('Record approved benefit', 'تسجيل الميزة المعتمدة')}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {completion && (
            <section className="po-panel">
              <div className="po-panel-head"><h2>{t('Add-ons', 'الإضافات')}</h2></div>
              <div className="po-panel-body">
                {completion.addons.length === 0 ? (
                  <div className="po-row-sub">{t('No active add-ons attached.', 'لا توجد إضافات نشطة.')}</div>
                ) : (
                  <div className="po-kv-grid">
                    {completion.addons.map(a => (
                      <div key={a.id ?? a.code} className="po-kv">
                        <div className="po-kv-label">{a.unit}</div>
                        <div className="po-kv-value">{a.name} · <bdi>{formatMoney(a.unitPrice)}</bdi></div>
                      </div>
                    ))}
                  </div>
                )}
                {availableAddons.length > 0 && (
                  <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                    <label>
                      {t('Available add-on', 'إضافة متاحة')}
                      <select className="po-select" value={addonCode} disabled={!allowed} onChange={e => setAddonCode(e.target.value)}>
                        <option value="">{t('Select add-on', 'اختر إضافة')}</option>
                        {availableAddons.map(a => (
                          <option key={a.code} value={a.code}>{a.name} · {formatMoney(a.unitPrice)}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t('Quantity', 'الكمية')}
                      <input className="po-input" type="number" min="1" value={addonQty} disabled={!allowed} onChange={e => setAddonQty(e.target.value)} />
                    </label>
                    <label>
                      {t('Effective date', 'تاريخ السريان')}
                      <input className="po-input" type="date" value={addonDate} disabled={!allowed} onChange={e => setAddonDate(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="po-btn po-btn--primary"
                      disabled={!allowed || !addonCode || Number(addonQty) < 1 || !addonDate}
                      onClick={async () => {
                        const ok = await onCommand('addon_add', { code: addonCode, quantity: Number(addonQty), effectiveOn: addonDate });
                        if (ok) { setAddonCode(''); setAddonQty('1'); setAddonDate(''); }
                      }}
                    >
                      {t('Attach add-on', 'إضافة السعة')}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: BILLING & INVOICES */}
      {tab === 'invoices' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {context.prepaidAvailable && (
            <section className="po-panel">
              <div className="po-panel-head">
                <div>
                  <h2>{t('Prepaid term & open obligation', 'الدفع المسبق والالتزام المفتوح')}</h2>
                  <p>
                    {openPrepaidInv
                      ? t('An open prepaid invoice exists. Registration returns once transfer proof is accepted and settled.', 'توجد فاتورة مسبقة مفتوحة. يعود التسجيل بعد قبول إثبات التحويل وتسويته.')
                      : t('No prepaid invoice is open. Preview a term quote below or let the Academy Owner issue one from Platform Plan.', 'لا توجد فاتورة مسبقة مفتوحة. عاين عرض المدة أدناه أو يتيح مالك الأكاديمية إصدارها من خطة المنصة.')}
                  </p>
                </div>
                {prepaid?.needsCycleInvoice && (
                  <button type="button" className="po-btn po-btn--primary po-btn--sm" disabled={!allowed} onClick={() => void onCommand('prepaid_cycle', { view: 'platform' })}>
                    {t('Issue next cycle invoice', 'إصدار فاتورة الدورة التالية')}
                  </button>
                )}
              </div>
              <div className="po-panel-body" style={{ display: 'grid', gap: 14 }}>
                {/* Open prepaid invoice OR quote preview */}
                {openPrepaidInv ? (
                  <div className="po-kv-grid">
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Open prepaid invoice', 'فاتورة مسبقة مفتوحة')}</div>
                      <div className="po-kv-value"><bdi>{formatMoney(openPrepaidInv.amount)}</bdi> {unit}</div>
                      <div className="po-row-sub"><bdi>{openPrepaidInv.start} → {openPrepaidInv.end}</bdi></div>
                    </div>
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Balance due', 'المتبقي')}</div>
                      <div className="po-kv-value"><bdi>{formatMoney(Math.max(0, openPrepaidInv.amount - openPrepaidInv.paid))}</bdi> {unit}</div>
                      <div className="po-row-sub">{labels[openPrepaidInv.state] ?? openPrepaidInv.state}</div>
                    </div>
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Due date', 'الاستحقاق')}</div>
                      <div className="po-kv-value"><bdi>{openPrepaidInv.due}</bdi></div>
                    </div>
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Credit balance', 'رصيد الائتمان')}</div>
                      <div className="po-kv-value"><bdi>{formatMoney(prepaid?.creditBalance ?? 0)}</bdi> {unit}</div>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div className="po-form-grid">
                      <label>
                        {t('Preview prepaid term', 'معاينة مدة الدفع المسبق')}
                        <select
                          className="po-select"
                          value={quoteMonths}
                          disabled={!allowed}
                          onChange={e => void loadQuote(e.target.value)}
                        >
                          <option value="">{t('Select term (months)', 'اختر المدة (أشهر)')}</option>
                          {[1, 3, 6, 12].map(m => (
                            <option key={m} value={String(m)}>
                              {m === 1 ? t('1 month', 'شهر واحد') : `${m} ${t('months', 'أشهر')}`}
                            </option>
                          ))}
                        </select>
                      </label>
                      {quoteLoading && (
                        <div className="po-row-sub" style={{ alignSelf: 'end', paddingBottom: 8 }}>
                          {t('Calculating quote…', 'جارٍ حساب العرض…')}
                        </div>
                      )}
                      {quote && (
                        <div className="po-kv">
                          <div className="po-kv-label">{t('Quoted total & coverage', 'إجمالي العرض والتغطية')}</div>
                          <div className="po-kv-value"><bdi>{formatMoney(quote.amount)}</bdi> {unit}</div>
                          {quote.start && quote.end && (
                            <div className="po-row-sub"><bdi>{quote.start} → {quote.end}</bdi></div>
                          )}
                        </div>
                      )}
                      {quote && (
                        <button
                          type="button"
                          className="po-btn po-btn--primary"
                          disabled={!allowed}
                          onClick={async () => {
                            const ok = await onCommand('prepaid_issue', { months: quote.months, revision: quote.revision });
                            if (ok) { setQuoteMonths(''); setQuote(null); }
                          }}
                        >
                          {t('Issue prepaid invoice', 'إصدار فاتورة مسبقة')}
                        </button>
                      )}
                    </div>
                    {quote && (
                      <div className="po-row-sub">
                        {t(
                          'Issuing creates a payment obligation for the quoted period. Registration remains restricted until transfer proof is submitted and settled.',
                          'يُنشئ الإصدار التزاماً مالياً للفترة المعروضة. يبقى التسجيل مقيّداً حتى إرسال إثبات التحويل وتسويته.',
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Submitted prepaid proofs */}
                {prepaid?.claims && prepaid.claims.length > 0 && (
                  <div className="po-list" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 10 }}>
                    <div className="po-kv-label" style={{ marginBottom: 6 }}>{t('Submitted prepaid proofs', 'إثباتات الدفع المسبق المرسلة')}</div>
                    {prepaid.claims.map(c => (
                      <div key={c.id} className="po-list-row" style={{ paddingInline: 0 }}>
                        <div>
                          <div className="po-row-title"><bdi>{formatMoney(c.amount)}</bdi> {unit} · <bdi>{c.reference}</bdi></div>
                          <div className="po-row-sub">
                            {t('Transferred', 'تاريخ التحويل')}: <bdi>{c.transferredOn}</bdi>
                            {c.reason ? ` · ${c.reason}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={`po-status-pill po-status-pill--${statusTone(c.state)}`}>{labels[c.state] ?? c.state}</span>
                          <button type="button" className={`po-btn po-btn--sm${c.state === 'pending' ? ' po-btn--primary' : ''}`} onClick={() => void openProofReview(c)}>
                            {c.state === 'pending' ? t('Inspect & decide', 'معاينة واتخاذ قرار') : t('View proof', 'عرض الإثبات')}
                          </button>
                          {c.proofStatus === 'expired' && (
                            <button type="button" className="po-btn po-btn--danger po-btn--sm" disabled={!allowed} onClick={() => void onCommand('prepaid_purge_proof', { claim: c.id })}>
                              {t('Purge proof', 'حذف الإثبات')}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Clearly labeled Paid History vs Open Invoice */}
          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>
                  {invIsPaidHistory
                    ? t('Last paid invoice (history)', 'آخر فاتورة مسددة (سجل تاريخي)')
                    : t('Invoice & payment claims', 'الفاتورة وطلبات الدفع')}
                </h2>
                <p>
                  {invIsPaidHistory
                    ? t('Settled in full for its previous period. This paid invoice does not grant coverage after its end date.', 'مسددة بالكامل لفترتها السابقة. لا تمنح هذه الفاتورة تغطية بعد تاريخ انتهائها.')
                    : t('Review submitted bank transfer proofs and confirm settlement.', 'راجع إثباتات التحويل البنكي وأكّد التسوية.')}
                </p>
              </div>
              {inv && (
                <span className={`po-status-pill po-status-pill--${invIsPaidHistory ? 'ok' : 'warn'}`}>
                  {invIsPaidHistory ? t('Paid in full', 'مسددة بالكامل') : t('Open balance', 'رصيد مفتوح')}
                </span>
              )}
            </div>
            <div className="po-panel-body">
              {inv ? (
                <div className="po-kv-grid">
                  <div className="po-kv"><div className="po-kv-label">{t('Amount', 'المبلغ')}</div><div className="po-kv-value"><bdi>{formatMoney(inv.amount)}</bdi> {unit}</div></div>
                  <div className="po-kv"><div className="po-kv-label">{t('Paid', 'المدفوع')}</div><div className="po-kv-value"><bdi>{formatMoney(inv.paid)}</bdi> {unit}</div></div>
                  <div className="po-kv"><div className="po-kv-label">{t('Balance', 'المتبقي')}</div><div className="po-kv-value"><bdi>{formatMoney(inv.balance)}</bdi> {unit}</div></div>
                  <div className="po-kv"><div className="po-kv-label">{t('Due date', 'الاستحقاق')}</div><div className="po-kv-value"><bdi>{inv.due}</bdi></div></div>
                </div>
              ) : (
                <div className="po-row-sub">{t('No invoice recorded for this academy yet.', 'لا توجد فاتورة مسجلة لهذه الأكاديمية بعد.')}</div>
              )}

              {context.claims.length > 0 && (
                <div className="po-list" style={{ borderTop: '1px solid var(--po-border)', marginTop: 12 }}>
                  {context.claims.map(c => (
                    <div key={c.id} className="po-list-row" style={{ paddingInline: 0 }}>
                      <div>
                        <div className="po-row-title"><bdi>{formatMoney(c.amount)}</bdi> {unit} · <bdi>{c.reference}</bdi></div>
                        <div className="po-row-sub">{t('Submitted', 'قُدّم')}: <bdi>{c.submittedOn}</bdi>{c.reason ? ` · ${c.reason}` : ''}</div>
                      </div>
                      <span className={`po-status-pill po-status-pill--${statusTone(c.state)}`}>{labels[c.state] ?? c.state}</span>
                    </div>
                  ))}
                </div>
              )}

              {pendingClaims.length > 0 && (
                <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 14, marginTop: 12 }}>
                  <label>
                    {t('Claim to review', 'الطلب المراد مراجعته')}
                    <select className="po-select" value={claimId} disabled={!allowed} onChange={e => { setClaimId(e.target.value); setVerified(false); }}>
                      <option value="">{t('Select a claim', 'اختر طلباً')}</option>
                      {pendingClaims.map(c => <option key={c.id} value={c.id}>{formatMoney(c.amount)} · {c.reference}</option>)}
                    </select>
                  </label>
                  <label>
                    {t('Decision', 'القرار')}
                    <select className="po-select" value={decision} disabled={!allowed} onChange={e => setDecision(e.target.value as 'accepted' | 'rejected')}>
                      <option value="accepted">{t('Accept', 'قبول')}</option>
                      <option value="rejected">{t('Reject', 'رفض')}</option>
                    </select>
                  </label>
                  <label>
                    {t('Review reason (required)', 'سبب المراجعة (مطلوب)')}
                    <input className="po-input" value={reviewReason} maxLength={300} disabled={!allowed} onChange={e => setReviewReason(e.target.value)} />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked={verified} disabled={!allowed} onChange={e => setVerified(e.target.checked)} />
                    {t('I reviewed this claim', 'راجعت هذا الطلب')}
                  </label>
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !selectedClaim || !reviewReason.trim() || !verified}
                    onClick={() => {
                      if (selectedClaim) void onCommand('review', { claim: selectedClaim.id, version: selectedClaim.version, decision, reason: reviewReason.trim() });
                    }}
                  >
                    {t('Confirm review', 'تأكيد المراجعة')}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: PAYMENTS & CREDITS (Zero raw UUID guessing!) */}
      {tab === 'payments' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="po-split-even">
            <section className="po-panel">
              <div className="po-panel-head">
                <div>
                  <h2>{t('Credits & manual refunds', 'الأرصدة والاستردادات اليدوية')}</h2>
                  <p>{t('Allocate available credit to an open invoice or record an external refund.', 'خصّص الرصيد المتاح لفاتورة مفتوحة أو سجّل استرداداً خارجياً.')}</p>
                </div>
              </div>
              <div className="po-panel-body" style={{ display: 'grid', gap: 14 }}>
                <div className="po-kv-grid">
                  <div className="po-kv">
                    <div className="po-kv-label">{t('Unapplied credit', 'الرصيد غير المخصص')}</div>
                    <div className="po-kv-value"><bdi>{formatMoney(academyFinance?.unappliedCreditRemaining ?? 0)}</bdi> {unit}</div>
                  </div>
                  <div className="po-kv">
                    <div className="po-kv-label">{t('Refunded total', 'إجمالي الاستردادات')}</div>
                    <div className="po-kv-value"><bdi>{formatMoney(academyFinance?.refundedTotal ?? 0)}</bdi> {unit}</div>
                  </div>
                </div>

                {/* Apply credit — only show form when credit actually exists! */}
                <div style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                  <div className="po-kv-label" style={{ marginBottom: 8 }}>{t('Apply available credit', 'تطبيق الرصيد المتاح')}</div>
                  {!hasCredit ? (
                    <div className="po-row-sub">
                      {t('No unapplied credit is available for this academy right now.', 'لا يوجد رصيد غير مخصص متاح لهذه الأكاديمية حالياً.')}
                    </div>
                  ) : openInvoicesForCredit.length === 0 ? (
                    <div className="po-row-sub">
                      {t('Credit is available, but there is no open invoice with a remaining balance to apply it to.', 'يوجد رصيد متاح، لكن لا توجد فاتورة مفتوحة برصيد متبقٍ لتطبيقه عليها.')}
                    </div>
                  ) : (
                    <div className="po-form-grid">
                      <label>
                        {t('Credit source', 'مصدر الرصيد')}
                        <select
                          className="po-select"
                          value={applyCreditId}
                          disabled={!allowed}
                          onChange={e => {
                            const id = e.target.value;
                            setApplyCreditId(id);
                            const found = availableCredits.find(c => c.settlementId === id);
                            if (found) setApplyAmount((found.remainingAmount / 100).toFixed(2));
                          }}
                        >
                          <option value="">{t('Select available credit', 'اختر الرصيد المتاح')}</option>
                          {availableCredits.map(cr => (
                            <option key={cr.settlementId} value={cr.settlementId}>
                              {formatMoney(cr.remainingAmount)} {unit} · {cr.createdAt.slice(0, 10)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('Target open invoice', 'الفاتورة المفتوحة المستهدفة')}
                        <select
                          className="po-select"
                          value={applyInvoiceId}
                          disabled={!allowed}
                          onChange={e => setApplyInvoiceId(e.target.value)}
                        >
                          <option value="">{t('Select open invoice', 'اختر فاتورة مفتوحة')}</option>
                          {openInvoicesForCredit.map(oi => (
                            <option key={oi.id} value={oi.id}>{oi.label}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('Amount to apply', 'المبلغ المراد تطبيقه')}
                        <input className="po-input" type="number" min="0.01" step="0.01" value={applyAmount} disabled={!allowed} onChange={e => setApplyAmount(e.target.value)} />
                      </label>
                      <button
                        type="button"
                        className="po-btn po-btn--primary"
                        disabled={!allowed || !applyCreditId || !applyInvoiceId || !applyAmount}
                        onClick={async () => {
                          const ok = await onCommand('prepaid_apply_credit', {
                            creditSettlementId: applyCreditId,
                            targetInvoiceId: applyInvoiceId,
                            amount: Math.round(Number(applyAmount) * 100),
                          });
                          if (ok) { setApplyCreditId(''); setApplyInvoiceId(''); setApplyAmount(''); }
                        }}
                      >
                        {t('Apply credit', 'تطبيق الرصيد')}
                      </button>
                    </div>
                  )}
                </div>

                {/* Recorded refunds history */}
                {academyFinance?.refunds && academyFinance.refunds.length > 0 && (
                  <div className="po-list" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 10 }}>
                    <div className="po-kv-label" style={{ marginBottom: 6 }}>{t('Recorded refunds', 'الاستردادات المسجلة')}</div>
                    {academyFinance.refunds.map(rf => (
                      <div key={rf.id} className="po-list-row" style={{ paddingInline: 0 }}>
                        <div>
                          <div className="po-row-title"><bdi>{formatMoney(rf.amount)}</bdi> {unit} · <bdi>{rf.reference}</bdi></div>
                          <div className="po-row-sub">{rf.sourceType} · {rf.method} · {rf.reason}</div>
                        </div>
                        <span className="po-status-pill po-status-pill--neutral">{rf.status}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Record external refund — uses selectable records instead of raw UUIDs */}
                <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="po-kv-label">{t('Record manual refund', 'تسجيل استرداد يدوي')}</div>
                    <div className="po-row-sub">
                      {t('Records a refund transferred outside AcademyOS. No money is sent automatically.', 'يسجّل استرداداً تم تحويله خارج النظام. لا يُرسل أي مبلغ تلقائياً.')}
                    </div>
                  </div>
                  <label>
                    {t('Refund source', 'مصدر الاسترداد')}
                    <select className="po-select" value={refundSourceType} disabled={!allowed} onChange={e => { setRefundSourceType(e.target.value as typeof refundSourceType); setRefundTargetId(''); }}>
                      <option value="goodwill">{t('Goodwill (from paid invoice)', 'تسوية تقديرية (من فاتورة مسددة)')}</option>
                      <option value="annual_cancellation">{t('Annual cancellation (from paid invoice)', 'إلغاء سنوي (من فاتورة مسددة)')}</option>
                      <option value="overpayment_credit">{t('Overpayment credit', 'رصيد دفع زائد')}</option>
                    </select>
                  </label>
                  <label>
                    {refundSourceType === 'overpayment_credit' ? t('Credit record', 'سجل الرصيد') : t('Paid invoice', 'الفاتورة المسددة')}
                    <select className="po-select" value={refundTargetId} disabled={!allowed} onChange={e => setRefundTargetId(e.target.value)}>
                      <option value="">
                        {refundSourceType === 'overpayment_credit'
                          ? (availableCredits.length ? t('Select credit', 'اختر الرصيد') : t('No eligible credit', 'لا يوجد رصيد مؤهل'))
                          : (refundableInvoices.length ? t('Select paid invoice', 'اختر فاتورة مسددة') : t('No paid invoice', 'لا توجد فاتورة مسددة'))}
                      </option>
                      {refundSourceType === 'overpayment_credit'
                        ? availableCredits.map(cr => (
                            <option key={cr.settlementId} value={cr.settlementId}>
                              {formatMoney(cr.remainingAmount)} {unit} · {cr.createdAt.slice(0, 10)}
                            </option>
                          ))
                        : refundableInvoices.map(ri => (
                            <option key={ri.id} value={ri.id}>{ri.label}</option>
                          ))}
                    </select>
                  </label>
                  <label>
                    {t('Refund method', 'طريقة الاسترداد')}
                    <select className="po-select" value={refundMethod} disabled={!allowed} onChange={e => setRefundMethod(e.target.value as typeof refundMethod)}>
                      <option value="bank_transfer">{t('Bank transfer', 'تحويل بنكي')}</option>
                      <option value="instapay">InstaPay</option>
                      <option value="wallet">{t('Wallet', 'محفظة')}</option>
                    </select>
                  </label>
                  <label>
                    {t('External transfer reference', 'مرجع التحويل الخارجي')}
                    <input className="po-input" value={refundRef} maxLength={120} disabled={!allowed} onChange={e => setRefundRef(e.target.value)} placeholder="REF-..." />
                  </label>
                  <label>
                    {t('Refund amount', 'مبلغ الاسترداد')}
                    <input className="po-input" type="number" min="0.01" step="0.01" value={refundAmount} disabled={!allowed} onChange={e => setRefundAmount(e.target.value)} />
                  </label>
                  <label>
                    {t('Reason (required)', 'السبب (مطلوب)')}
                    <input className="po-input" value={refundReason} maxLength={240} disabled={!allowed} onChange={e => setRefundReason(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !refundTargetId || !refundRef.trim() || !refundAmount || !refundReason.trim()}
                    onClick={async () => {
                      const ok = await onCommand('prepaid_record_refund', {
                        sourceType: refundSourceType,
                        creditSettlementId: refundSourceType === 'overpayment_credit' ? refundTargetId : null,
                        invoiceId: refundSourceType === 'overpayment_credit' ? null : refundTargetId,
                        method: refundMethod,
                        reference: refundRef.trim(),
                        amount: Math.round(Number(refundAmount) * 100),
                        reason: refundReason.trim(),
                      });
                      if (ok) { setRefundTargetId(''); setRefundRef(''); setRefundAmount(''); setRefundReason(''); }
                    }}
                  >
                    {t('Record manual refund', 'تسجيل استرداد يدوي')}
                  </button>
                </div>
              </div>
            </section>

            <section className="po-panel">
              <div className="po-panel-head"><h2>{t('Manual payment methods', 'طرق الدفع اليدوية')}</h2></div>
              <div className="po-panel-body">
                {completion?.paymentMethods.filter(pm => pm.status === 'active').map(pm => (
                  <div key={pm.id} className="po-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div>
                      <div className="po-kv-label">{pm.type} · {pm.status}</div>
                      <div className="po-kv-value">{pm.label}{pm.last4 ? ` •••• ${pm.last4}` : ''}</div>
                    </div>
                    <button type="button" className="po-btn po-btn--danger po-btn--sm" disabled={!allowed} onClick={() => void onCommand('payment_method_remove', { methodId: pm.id })}>
                      {t('Remove', 'إزالة')}
                    </button>
                  </div>
                ))}
                <div className="po-form-grid">
                  <label>
                    {t('Type', 'النوع')}
                    <select className="po-select" value={methodType} disabled={!allowed} onChange={e => setMethodType(e.target.value)}>
                      <option value="bank_transfer">{t('Manual bank', 'تحويل بنكي يدوي')}</option>
                      <option value="manual_card">{t('Manual card', 'بطاقة يدوية')}</option>
                    </select>
                  </label>
                  <label>
                    {t('Label', 'الاسم')}
                    <input className="po-input" value={methodLabel} maxLength={80} disabled={!allowed} onChange={e => setMethodLabel(e.target.value)} />
                  </label>
                  {methodType === 'manual_card' && (
                    <label>
                      {t('Last 4 digits', 'آخر 4 أرقام')}
                      <input className="po-input" value={methodLast4} maxLength={4} disabled={!allowed} onChange={e => setMethodLast4(e.target.value)} />
                    </label>
                  )}
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !methodLabel.trim() || (methodType === 'manual_card' && !/^\d{4}$/.test(methodLast4))}
                    onClick={() => void onCommand('payment_method_add', { type: methodType, label: methodLabel.trim(), last4: methodType === 'manual_card' ? methodLast4 : undefined })}
                  >
                    {t('Save manual method', 'حفظ طريقة يدوية')}
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: USAGE & QUOTAS */}
      {tab === 'usage' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Quotas & capacity usage', 'الحصص واستخدام السعة')}</h2>
                <p>
                  {t(
                    'Capacity limits are separate from subscription billing. Exceeding a limit blocks new items for that resource, not paid subscription access.',
                    'حدود السعة منفصلة عن فوترة الاشتراك. تجاوز الحد يوقف إنشاء عناصر جديدة لذلك المورد فقط وليس الوصول المدفوع.',
                  )}
                </p>
              </div>
            </div>
            <div className="po-panel-body">
              {!context.capacity ? (
                <div className="po-empty">{t('Capacity telemetry is not available for this academy.', 'بيانات السعة غير متاحة لهذه الأكاديمية.')}</div>
              ) : (
                <div className="po-list">
                  {(['player', 'branch', 'program', 'staff', 'storage'] as const).map(key => {
                    const r = context.capacity!.resources[key];
                    const used = key === 'storage' && r.used != null ? Math.round(r.used / 1000000) : r.used;
                    const limit = key === 'storage' && (r.effective ?? r.base) != null ? Math.round(((r.effective ?? r.base)!) / 1000000) : (r.effective ?? r.base);
                    return (
                      <div key={key} className="po-list-row" style={{ paddingInline: 0 }}>
                        <div>
                          <div className="po-row-title">{capLabels[key]}{key === 'storage' ? ' (MB)' : ''}</div>
                          {r.exception && (
                            <div className="po-row-sub">
                              {t('Exception until', 'استثناء حتى')} <bdi>{r.exception.expiresOn}</bdi> · {r.exception.reason}
                            </div>
                          )}
                        </div>
                        <PlatformQuotaBar
                          used={used}
                          limit={limit}
                          label={capLabels[key]}
                          unlimitedLabel={t('No cap', 'بلا حد')}
                          overLabel={n => t(`+${n} over`, `+${n} فوق الحد`)}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {context.capacity && context.capacityExceptionsAvailable && (
            <section className="po-panel">
              <div className="po-panel-head">
                <div>
                  <h2>{t('Grant temporary capacity exception', 'منح استثناء مؤقت للسعة')}</h2>
                  <p>{t('Raises a single resource cap until the expiry date. Does not restore an expired subscription.', 'يرفع حد مورد واحد حتى تاريخ الانتهاء. لا يستعيد اشتراكاً منتهي الصلاحية.')}</p>
                </div>
              </div>
              <div className="po-panel-body">
                <div className="po-form-grid">
                  <label>
                    {t('Resource', 'المورد')}
                    <select className="po-select" value={exResource} onChange={e => setExResource(e.target.value as typeof exResource)}>
                      <option value="player">{capLabels.player}</option>
                      <option value="branch">{capLabels.branch}</option>
                      <option value="program">{capLabels.program}</option>
                      <option value="staff">{capLabels.staff}</option>
                    </select>
                  </label>
                  <label>
                    {t('New limit', 'الحد الجديد')}
                    <input className="po-input" type="number" min="1" value={exLimit} onChange={e => setExLimit(e.target.value)} />
                  </label>
                  <label>
                    {t('Expires on', 'ينتهي في')}
                    <input className="po-input" type="date" value={exExpires} onChange={e => setExExpires(e.target.value)} />
                  </label>
                  <label>
                    {t('Reason', 'السبب')}
                    <input className="po-input" value={exReason} maxLength={200} onChange={e => setExReason(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !exLimit || !exExpires || !exReason.trim()}
                    onClick={async () => {
                      const ok = await onCommand('platform_grant_capacity_exception', {
                        resource: exResource,
                        limit: Number(exLimit),
                        expiresOn: exExpires,
                        reason: exReason.trim(),
                      });
                      if (ok) { setExLimit(''); setExExpires(''); setExReason(''); }
                    }}
                  >
                    {t('Grant exception', 'منح الاستثناء')}
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="po-panel">
            <div className="po-panel-head"><h2>{t('Record storage usage snapshot', 'تسجيل لقطة استخدام التخزين')}</h2></div>
            <div className="po-panel-body">
              <div className="po-form-grid">
                <label>
                  {t('Measured storage (MB)', 'التخزين المقاس (ميغابايت)')}
                  <input className="po-input" type="number" min="0" value={storageMb} disabled={!allowed} onChange={e => setStorageMb(e.target.value)} />
                </label>
                <label>
                  {t('Measured date', 'تاريخ القياس')}
                  <input className="po-input" type="date" value={storageDate} disabled={!allowed} onChange={e => setStorageDate(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="po-btn po-btn--primary"
                  disabled={!allowed || storageMb === '' || !storageDate}
                  onClick={async () => {
                    const ok = await onCommand('storage_usage_record', {
                      storageBytes: Math.round(Number(storageMb) * 1000000),
                      measuredOn: storageDate,
                      source: 'synthetic_measurement',
                    });
                    if (ok) { setStorageMb(''); setStorageDate(''); }
                  }}
                >
                  {t('Record snapshot', 'تسجيل اللقطة')}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: SETTINGS & DATA */}
      {tab === 'settings' && (
        <div className="po-split-even">
          <section className="po-panel">
            <div className="po-panel-head"><h2>{t('Billing profile & renewal', 'ملف الفوترة والتجديد')}</h2></div>
            <div className="po-panel-body">
              <div className="po-form-grid">
                <label>
                  {t('Billing contact email', 'بريد الفوترة')}
                  <input className="po-input" type="email" value={billingEmail} disabled={!allowed} onChange={e => setBillingEmail(e.target.value)} />
                </label>
                <label>
                  {t('Billing contact name', 'اسم جهة الفوترة')}
                  <input className="po-input" value={billingName} maxLength={120} disabled={!allowed} onChange={e => setBillingName(e.target.value)} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input type="checkbox" checked={billingReminders} disabled={!allowed} onChange={e => setBillingReminders(e.target.checked)} />
                  {t('Billing reminders', 'تذكيرات الفوترة')}
                </label>
                <button
                  type="button"
                  className="po-btn po-btn--primary"
                  disabled={!allowed || settings?.revision == null || !billingEmail.trim() || !billingName.trim()}
                  onClick={() => void onCommand('owner_settings_save', {
                    revision: settings?.revision,
                    profile: { billingName: billingName.trim(), billingEmail: billingEmail.trim() },
                    preferences: { billingReminders },
                  })}
                >
                  {t('Save billing profile', 'حفظ ملف الفوترة')}
                </button>
              </div>
              {settings?.cancellation?.canCancel && !confirmCancel && (
                <button type="button" className="po-btn po-btn--danger po-btn--sm" style={{ justifySelf: 'start' }} onClick={() => setConfirmCancel(true)}>
                  {t('Cancel renewal', 'إلغاء التجديد')}
                </button>
              )}
              {confirmCancel && (
                <div className="po-recovery" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <strong>{t('Confirm renewal cancellation', 'تأكيد إلغاء التجديد')}</strong>
                  <span style={{ fontSize: 12.5 }}>{t('Access continues until the end of the paid period.', 'يستمر الوصول حتى نهاية الفترة المدفوعة.')}</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="po-btn po-btn--danger po-btn--sm"
                      disabled={!allowed}
                      onClick={async () => {
                        const ok = await onCommand('owner_cancel_renewal', { revision: settings?.revision });
                        if (ok) setConfirmCancel(false);
                      }}
                    >
                      {t('Confirm cancellation', 'تأكيد الإلغاء')}
                    </button>
                    <button type="button" className="po-btn po-btn--sm" onClick={() => setConfirmCancel(false)}>
                      {t('Keep renewal', 'الإبقاء على التجديد')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Data exports & retention lifecycle', 'تصدير البيانات ودورة الاحتفاظ')}</h2>
                <p>
                  {t(
                    'Data retention tracks storage custody separately from subscription access (an academy can be restricted while its data remains active).',
                    'يتتبع الاحتفاظ بالبيانات حالة التخزين بشكل منفصل عن وصول الاشتراك (يمكن أن يكون الاشتراك مقيّداً بينما البيانات نشطة).',
                  )}
                </p>
              </div>
              <button
                type="button"
                className="po-btn po-btn--sm"
                disabled={!allowed}
                onClick={() => void onCommand('owner_request_export', { scopes: ['billing', 'players', 'guardians', 'attendance', 'schedules', 'staff'] })}
              >
                {t('Request export', 'طلب تصدير')}
              </button>
            </div>
            <div className="po-panel-body">
              {exportsData?.retention && (
                <div className="po-kv-grid">
                  <div className="po-kv">
                    <div className="po-kv-label">{t('Data retention state', 'حالة الاحتفاظ بالبيانات')}</div>
                    <div className="po-kv-value">{exportsData.retention.state}</div>
                  </div>
                  <div className="po-kv">
                    <div className="po-kv-label">{t('Financial records kept until', 'الاحتفاظ بالسجلات المالية حتى')}</div>
                    <div className="po-kv-value"><bdi>{exportsData.retention.financialRetainUntil ?? '—'}</bdi></div>
                  </div>
                </div>
              )}
              <div className="po-form-grid">
                <label>
                  {t('Transition data lifecycle state', 'تغيير حالة دورة البيانات')}
                  <select className="po-select" value={retentionState} disabled={!allowed} onChange={e => setRetentionState(e.target.value)}>
                    <option value="">{t('Select next state', 'اختر الحالة التالية')}</option>
                    {(['active', 'read_only', 'retention_window', 'archived', 'deleted'] as const).map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('Effective date', 'تاريخ السريان')}
                  <input className="po-input" type="date" value={retentionDate} disabled={!allowed} onChange={e => setRetentionDate(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="po-btn po-btn--primary"
                  disabled={!allowed || !retentionState || !retentionDate}
                  onClick={async () => {
                    const ok = await onCommand('platform_advance_retention', { nextState: retentionState, effectiveOn: retentionDate });
                    if (ok) { setRetentionState(''); setRetentionDate(''); }
                  }}
                >
                  {t('Advance retention', 'تحديث الاحتفاظ')}
                </button>
              </div>
              {retentionState && (
                <div className="po-row-sub">
                  {t(
                    'Applies the chosen data lifecycle state starting on the effective date. Financial ledgers remain retained per policy.',
                    'يطبّق حالة دورة البيانات المختارة بدءاً من تاريخ السريان. تبقى السجلات المالية محفوظة وفق السياسة.',
                  )}
                </div>
              )}

              {exportsData?.exports && exportsData.exports.length > 0 ? (
                <div className="po-list" style={{ borderTop: '1px solid var(--po-border)', marginTop: 12 }}>
                  {exportsData.exports.map(exp => (
                    <div key={exp.id} className="po-list-row" style={{ paddingInline: 0 }}>
                      <div>
                        <div className="po-row-title"><bdi>{exp.id.slice(0, 8)}</bdi></div>
                        <div className="po-row-sub">{exp.createdAt ? new Date(exp.createdAt).toLocaleDateString() : '—'}</div>
                      </div>
                      <span className="po-status-pill po-status-pill--neutral">{exp.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="po-row-sub">{t('No recent data export jobs for this academy.', 'لا توجد طلبات تصدير بيانات حديثة لهذه الأكاديمية.')}</div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* RIGHT DRAWER: SIDE-BY-SIDE PREPAID PROOF & CLAIM REVIEW */}
      <PlatformDrawer
        open={Boolean(proofDrawer)}
        onClose={() => setProofDrawer(null)}
        eyebrow={t('Prepaid claim review', 'مراجعة طلب الدفع المسبق')}
        title={proofDrawer ? `${formatMoney(proofDrawer.claim.amount)} ${unit} · ${proofDrawer.claim.reference}` : ''}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={proofDrawer && proofDrawer.claim.state === 'pending' ? (
          <>
            <button
              type="button"
              className="po-btn po-btn--danger"
              disabled={!allowed || proofDrawer.loading || !prepaidReason.trim()}
              onClick={async () => {
                const ok = await onCommand('prepaid_review', {
                  claim: proofDrawer.claim.id,
                  version: proofDrawer.claim.version,
                  decision: 'rejected',
                  reason: prepaidReason.trim(),
                  credited: false,
                });
                if (ok) setProofDrawer(null);
              }}
            >
              {t('Reject claim', 'رفض الطلب')}
            </button>
            <button
              type="button"
              className="po-btn po-btn--primary"
              disabled={!allowed || proofDrawer.loading || !proofDrawer.image || !prepaidReason.trim()}
              onClick={async () => {
                const ok = await onCommand('prepaid_review', {
                  claim: proofDrawer.claim.id,
                  version: proofDrawer.claim.version,
                  decision: 'accepted',
                  reason: prepaidReason.trim(),
                  credited: true,
                });
                if (ok) setProofDrawer(null);
              }}
            >
              {t('Accept & settle', 'قبول وتسوية')}
            </button>
          </>
        ) : undefined}
      >
        {proofDrawer && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 16, alignItems: 'start' }}>
            <div>
              {proofDrawer.loading ? (
                <div className="po-empty">{t('Loading payment proof…', 'جارٍ تحميل إثبات الدفع…')}</div>
              ) : proofDrawer.image ? (
                <img
                  src={proofDrawer.image}
                  alt={t('Payment proof', 'إثبات الدفع')}
                  style={{ width: '100%', borderRadius: 12, border: '1px solid var(--po-border)' }}
                />
              ) : (
                <div className="po-kv">{t('No proof image stored for this claim.', 'لا توجد صورة إثبات محفوظة لهذا الطلب.')}</div>
              )}
            </div>

            <div style={{ display: 'grid', gap: 12 }}>
              <div className="po-kv-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Submitted amount', 'المبلغ المقدّم')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(proofDrawer.claim.amount)}</bdi> {unit}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Transferred on', 'تاريخ التحويل')}</div>
                  <div className="po-kv-value"><bdi>{proofDrawer.claim.transferredOn}</bdi></div>
                </div>
                {reviewInvoice && (
                  <>
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Invoice coverage', 'تغطية الفاتورة')}</div>
                      <div className="po-kv-value" style={{ fontSize: '0.88rem' }}><bdi>{reviewInvoice.start} – {reviewInvoice.end}</bdi></div>
                    </div>
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Balance due', 'الرصيد المستحق')}</div>
                      <div className="po-kv-value"><bdi>{formatMoney(Math.max(0, reviewInvoice.amount - reviewInvoice.paid))}</bdi> {unit}</div>
                    </div>
                  </>
                )}
              </div>

              <div className="po-kv" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                <strong>{t('What happens next:', 'ماذا يحدث بعد القرار:')}</strong>
                <div className="po-row-sub" style={{ marginTop: 4 }}>
                  {t(
                    'Accept records settlement against this invoice and restores coverage when eligible. Reject leaves the invoice open and registration restricted.',
                    'القبول يسجّل التسوية لهذه الفاتورة ويستعيد التغطية عند الاستحقاق. الرفض يترك الفاتورة مفتوحة والتسجيل مقيّداً.',
                  )}
                </div>
              </div>

              {proofDrawer.claim.state === 'pending' && (
                <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                  {t('Review reason (required)', 'سبب المراجعة (مطلوب)')}
                  <input
                    required
                    className="po-input"
                    value={prepaidReason}
                    maxLength={300}
                    onChange={e => setPrepaidReason(e.target.value)}
                    placeholder={t('Verified transfer receipt', 'تم التحقق من إيصال التحويل')}
                  />
                </label>
              )}
            </div>
          </div>
        )}
      </PlatformDrawer>
    </div>
  );
}
