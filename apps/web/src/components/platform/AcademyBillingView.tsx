'use client';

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
};

type PrepaidInvoice = {
  id: string;
  amount: number;
  paid: number;
  due: string;
  state: 'due' | 'pending' | 'paid' | 'expired' | 'superseded';
};

type PrepaidData = {
  current: string | null;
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
  const [proofDrawer, setProofDrawer] = useState<{ claim: PrepaidClaim; image: string | null; loading: boolean } | null>(null);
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
  const selectedClaim = pendingClaims.find(c => c.id === claimId) ?? null;

  const tabs: [BillingTab, string][] = [
    ['plan', t('Plan & subscription', 'الخطة والاشتراك')],
    ['invoices', t('Billing & invoices', 'الفواتير والمسبق')],
    ['payments', t('Payments & credits', 'الدفع والأرصدة')],
    ['usage', t('Usage & quotas', 'الاستخدام والحصص')],
    ['settings', t('Settings & data', 'الإعدادات والبيانات')],
  ];

  const capLabels: Record<'player' | 'branch' | 'staff' | 'program' | 'storage', string> = {
    player: t('Players', 'اللاعبون'),
    branch: t('Branches', 'الفروع'),
    staff: t('Staff & coaches', 'الموظفون والمدربون'),
    program: t('Training programs', 'برامج التدريب'),
    storage: t('Storage', 'التخزين'),
  };

  return (
    <>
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
            {t('Plan terms, prepaid & postpaid invoices, credits, quotas and data governance.', 'شروط الخطة والفواتير والأرصدة والحصص وحوكمة البيانات.')}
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
                <span>{t('Current plan', 'الخطة الحالية')}</span>
                <span className="po-hero-badge">{t('Version', 'الإصدار')} {sub.planVersion}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 14 }}>
                <div>
                  <div className="po-hero-top">{t('Monthly price', 'السعر الشهري')}</div>
                  <div className="po-hero-value"><bdi>{formatMoney(sub.price)}</bdi></div>
                  <div className="po-hero-meta">{unit}</div>
                </div>
                <div>
                  <div className="po-hero-top">{t('Balance due', 'الرصيد المستحق')}</div>
                  <div className="po-hero-value"><bdi>{inv ? formatMoney(inv.balance) : '0.00'}</bdi></div>
                  <div className="po-hero-meta">{t('Due', 'الاستحقاق')}: <bdi>{sub.due}</bdi></div>
                </div>
                <div>
                  <div className="po-hero-top">{t('Coverage', 'الفترة')}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 700, marginTop: 6 }}><bdi>{sub.periodStart} → {sub.periodEnd}</bdi></div>
                  <div className="po-hero-meta">{t('Grace ends', 'نهاية السماح')}: <bdi>{sub.graceEnd}</bdi></div>
                </div>
              </div>
              {context.commercialStatus?.nextAction && (
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 10, fontSize: 12.5, color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span>{t('Next step', 'الخطوة التالية')}: {context.commercialStatus.nextAction}</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!context.prepaidAvailable && (
                      <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('issue', { subscription: sub.id })}>
                        {t('Issue invoice', 'إصدار فاتورة')}
                      </button>
                    )}
                    {completion?.renewal?.ready && (
                      <button type="button" className="po-btn po-btn--sm" disabled={!allowed} onClick={() => void onCommand('renew', {})}>
                        {t('Renew subscription', 'تجديد الاشتراك')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {sub && (
            <div className="po-split-even">
              <section className="po-panel">
                <div className="po-panel-head"><h2>{t('Plan changes', 'تغييرات الخطة')}</h2></div>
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
                {completion.availableAddons.length > 0 && (
                  <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                    <label>
                      {t('Available add-on', 'إضافة متاحة')}
                      <select className="po-select" value={addonCode} disabled={!allowed} onChange={e => setAddonCode(e.target.value)}>
                        <option value="">{t('Select add-on', 'اختر إضافة')}</option>
                        {completion.availableAddons.map(a => (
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

      {/* TAB 2: BILLING & INVOICES (100% native .po-*!) */}
      {tab === 'invoices' && (
        <div style={{ display: 'grid', gap: 18 }}>
          {context.prepaidAvailable && (
            <section className="po-panel">
              <div className="po-panel-head">
                <div>
                  <h2>{t('Prepaid billing', 'الفوترة مسبقة الدفع')}</h2>
                  <p>{t('Prepaid cycle status and open prepaid invoice.', 'حالة دورة الدفع المسبق والفاتورة المفتوحة.')}</p>
                </div>
                {prepaid?.needsCycleInvoice && (
                  <button type="button" className="po-btn po-btn--primary po-btn--sm" disabled={!allowed} onClick={() => void onCommand('prepaid_cycle', { view: 'platform' })}>
                    {t('Issue next cycle invoice', 'إصدار فاتورة الدورة التالية')}
                  </button>
                )}
              </div>
              <div className="po-panel-body">
                <div className="po-form-grid">
                  <label>
                    {t('Prepaid term quote', 'عرض الدفع المسبق')}
                    <select
                      className="po-select"
                      value={quoteMonths}
                      disabled={!allowed}
                      onChange={async e => {
                        const val = e.target.value;
                        setQuoteMonths(val);
                        setQuote(null);
                        if (!val) return;
                        try {
                          const res = await platformApi<{ quote: PrepaidQuote | null }>({ action: 'prepaid_quote', academy: academyId, months: Number(val) });
                          setQuote(res.quote);
                        } catch {
                          setQuote(null);
                        }
                      }}
                    >
                      <option value="">{t('Select term (months)', 'اختر المدة (أشهر)')}</option>
                      <option value="3">3 {t('months', 'أشهر')}</option>
                      <option value="6">6 {t('months', 'أشهر')}</option>
                      <option value="12">12 {t('months', 'شهراً')}</option>
                    </select>
                  </label>
                  {quote && (
                    <div className="po-kv">
                      <div className="po-kv-label">{t('Quoted total', 'إجمالي العرض')}</div>
                      <div className="po-kv-value"><bdi>{formatMoney(quote.amount)}</bdi> {unit}</div>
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

                {(() => {
                  const activePrepaidInv = prepaid?.invoices?.find(i => i.id === prepaid.current) ?? prepaid?.invoices?.[0] ?? null;
                  if (!activePrepaidInv) {
                    return <div className="po-row-sub">{t('No open prepaid invoice right now.', 'لا توجد فاتورة دفع مسبق مفتوحة حالياً.')}</div>;
                  }
                  const bal = Math.max(0, activePrepaidInv.amount - activePrepaidInv.paid);
                  return (
                    <div className="po-kv-grid">
                      <div className="po-kv"><div className="po-kv-label">{t('Prepaid invoice', 'فاتورة مسبقة')}</div><div className="po-kv-value"><bdi>{formatMoney(activePrepaidInv.amount)}</bdi> {unit}</div></div>
                      <div className="po-kv"><div className="po-kv-label">{t('Balance', 'المتبقي')}</div><div className="po-kv-value"><bdi>{formatMoney(bal)}</bdi> {unit}</div></div>
                      <div className="po-kv"><div className="po-kv-label">{t('Due', 'الاستحقاق')}</div><div className="po-kv-value"><bdi>{activePrepaidInv.due}</bdi></div></div>
                      <div className="po-kv"><div className="po-kv-label">{t('Credit balance', 'رصيد الائتمان')}</div><div className="po-kv-value"><bdi>{formatMoney(prepaid?.creditBalance ?? 0)}</bdi> {unit}</div></div>
                    </div>
                  );
                })()}

                {prepaid?.claims && prepaid.claims.length > 0 && (
                  <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
                    {prepaid.claims.map(c => (
                      <div key={c.id} className="po-list-row" style={{ paddingInline: 0 }}>
                        <div>
                          <div className="po-row-title"><bdi>{formatMoney(c.amount)}</bdi> {unit} · <bdi>{c.reference}</bdi></div>
                          <div className="po-row-sub">{t('Transferred', 'تاريخ التحويل')}: <bdi>{c.transferredOn}</bdi></div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={`po-status-pill po-status-pill--${statusTone(c.state)}`}>{labels[c.state] ?? c.state}</span>
                          <button
                            type="button"
                            className="po-btn po-btn--sm"
                            onClick={async () => {
                              setPrepaidReason('');
                              setProofDrawer({ claim: c, image: null, loading: true });
                              try {
                                const res = await platformApi<{ image?: string }>({ action: 'prepaid_proof', academy: academyId, claim: c.id, view: 'platform', operation: crypto.randomUUID() });
                                setProofDrawer({ claim: c, image: res.image ?? null, loading: false });
                              } catch {
                                setProofDrawer({ claim: c, image: null, loading: false });
                              }
                            }}
                          >
                            {t('Inspect / Review', 'معاينة ومراجعة')}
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

          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Current invoice & payment claims', 'الفاتورة الحالية وطلبات الدفع')}</h2>
                <p>{t('Review submitted bank transfer proofs and confirm settlement.', 'راجع إثباتات التحويل البنكي وأكّد التسوية.')}</p>
              </div>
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
                <div className="po-row-sub">{t('No active invoice for this academy.', 'لا توجد فاتورة نشطة لهذه الأكاديمية.')}</div>
              )}

              {context.claims.length > 0 && (
                <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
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
                <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 14 }}>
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
                    {t('Review reason', 'سبب المراجعة')}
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

      {/* TAB 3: PAYMENTS & CREDITS (100% native .po-*!) */}
      {tab === 'payments' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="po-split-even">
            <section className="po-panel">
              <div className="po-panel-head"><h2>{t('Credits & manual refunds', 'الأرصدة والاستردادات اليدوية')}</h2></div>
              <div className="po-panel-body">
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
                {academyFinance?.availableCredits && academyFinance.availableCredits.length > 0 && (
                  <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
                    {academyFinance.availableCredits.map(cr => (
                      <div key={cr.settlementId} className="po-list-row" style={{ paddingInline: 0 }}>
                        <div>
                          <div className="po-row-title"><bdi>{formatMoney(cr.remainingAmount)}</bdi> {unit}</div>
                          <div className="po-row-sub"><bdi>{cr.settlementId}</bdi></div>
                        </div>
                        <button
                          type="button"
                          className="po-btn po-btn--sm"
                          onClick={() => {
                            setApplyCreditId(cr.settlementId);
                            setApplyAmount((cr.remainingAmount / 100).toFixed(2));
                            if (inv?.id) setApplyInvoiceId(inv.id);
                          }}
                        >
                          {t('Use credit', 'استخدام')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {academyFinance?.refunds && academyFinance.refunds.length > 0 && (
                  <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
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
                <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                  <label>
                    {t('Apply credit (Settlement ID)', 'تطبيق رصيد (معرّف التسوية)')}
                    <input className="po-input" value={applyCreditId} disabled={!allowed} onChange={e => setApplyCreditId(e.target.value)} placeholder="UUID" />
                  </label>
                  <label>
                    {t('Target invoice ID', 'معرّف الفاتورة')}
                    <input className="po-input" value={applyInvoiceId} disabled={!allowed} onChange={e => setApplyInvoiceId(e.target.value)} placeholder={inv?.id ?? 'UUID'} />
                  </label>
                  <label>
                    {t('Amount', 'المبلغ')}
                    <input className="po-input" type="number" min="0.01" step="0.01" value={applyAmount} disabled={!allowed} onChange={e => setApplyAmount(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !applyCreditId.trim() || !applyInvoiceId.trim() || !applyAmount}
                    onClick={async () => {
                      const ok = await onCommand('prepaid_apply_credit', {
                        creditSettlementId: applyCreditId.trim(),
                        targetInvoiceId: applyInvoiceId.trim(),
                        amount: Math.round(Number(applyAmount) * 100),
                      });
                      if (ok) { setApplyCreditId(''); setApplyInvoiceId(''); setApplyAmount(''); }
                    }}
                  >
                    {t('Apply credit', 'تطبيق الرصيد')}
                  </button>
                </div>

                <div className="po-form-grid" style={{ borderTop: '1px solid var(--po-border)', paddingTop: 12 }}>
                  <label>
                    {t('Refund source', 'مصدر الاسترداد')}
                    <select className="po-select" value={refundSourceType} disabled={!allowed} onChange={e => setRefundSourceType(e.target.value as typeof refundSourceType)}>
                      <option value="goodwill">{t('Goodwill', 'تسوية تقديرية')}</option>
                      <option value="annual_cancellation">{t('Annual cancellation', 'إلغاء سنوي')}</option>
                      <option value="overpayment_credit">{t('Overpayment credit', 'رصيد دفع زائد')}</option>
                    </select>
                  </label>
                  <label>
                    {refundSourceType === 'overpayment_credit' ? t('Credit settlement ID', 'معرّف تسوية الرصيد') : t('Invoice ID', 'معرّف الفاتورة')}
                    <input className="po-input" value={refundTargetId} disabled={!allowed} onChange={e => setRefundTargetId(e.target.value)} placeholder={refundSourceType === 'overpayment_credit' ? 'UUID' : (inv?.id ?? 'UUID')} />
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
                    {t('Reference', 'المرجع')}
                    <input className="po-input" value={refundRef} maxLength={120} disabled={!allowed} onChange={e => setRefundRef(e.target.value)} placeholder="REF-..." />
                  </label>
                  <label>
                    {t('Refund amount', 'مبلغ الاسترداد')}
                    <input className="po-input" type="number" min="0.01" step="0.01" value={refundAmount} disabled={!allowed} onChange={e => setRefundAmount(e.target.value)} />
                  </label>
                  <label>
                    {t('Reason', 'السبب')}
                    <input className="po-input" value={refundReason} maxLength={240} disabled={!allowed} onChange={e => setRefundReason(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    className="po-btn po-btn--primary"
                    disabled={!allowed || !refundTargetId.trim() || !refundRef.trim() || !refundAmount || !refundReason.trim()}
                    onClick={async () => {
                      const ok = await onCommand('prepaid_record_refund', {
                        sourceType: refundSourceType,
                        creditSettlementId: refundSourceType === 'overpayment_credit' ? refundTargetId.trim() : null,
                        invoiceId: refundSourceType === 'overpayment_credit' ? null : refundTargetId.trim(),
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

      {/* TAB 4: USAGE & QUOTAS (100% native .po-*!) */}
      {tab === 'usage' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Quotas & capacity usage', 'الحصص واستخدام السعة')}</h2>
                <p>{t('Live counts against approved plan limits and active exceptions.', 'الأرقام الفعلية مقابل حدود الخطة المعتمدة والاستثناءات النشطة.')}</p>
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
                        <PlatformQuotaBar used={used} limit={limit} label={capLabels[key]} unlimitedLabel={t('No cap', 'بلا حد')} />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {context.capacity && context.capacityExceptionsAvailable && (
            <section className="po-panel">
              <div className="po-panel-head"><h2>{t('Grant temporary capacity exception', 'منح استثناء مؤقت للسعة')}</h2></div>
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

      {/* TAB 5: SETTINGS & DATA (100% native .po-*!) */}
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
              <h2>{t('Data exports & retention', 'تصدير البيانات والاحتفاظ')}</h2>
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
                    <div className="po-kv-label">{t('Retention state', 'حالة الاحتفاظ')}</div>
                    <div className="po-kv-value">{exportsData.retention.state}</div>
                  </div>
                  <div className="po-kv">
                    <div className="po-kv-label">{t('Financial retain until', 'الاحتفاظ المالي حتى')}</div>
                    <div className="po-kv-value"><bdi>{exportsData.retention.financialRetainUntil ?? '—'}</bdi></div>
                  </div>
                </div>
              )}
              <div className="po-form-grid">
                <label>
                  {t('Advance retention state', 'تحديث حالة الاحتفاظ')}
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

              {exportsData?.exports && exportsData.exports.length > 0 ? (
                <div className="po-list" style={{ borderTop: '1px solid var(--po-border)' }}>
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

      {/* RIGHT DRAWER: PREPAID PROOF & CLAIM REVIEW */}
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
              disabled={!allowed || !prepaidReason.trim()}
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
              disabled={!allowed || !prepaidReason.trim()}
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
          <div style={{ display: 'grid', gap: 14 }}>
            {proofDrawer.loading ? (
              <div className="po-empty">{t('Loading payment proof…', 'جارٍ تحميل إثبات الدفع…')}</div>
            ) : proofDrawer.image ? (
              <img src={proofDrawer.image} alt={t('Payment proof', 'إثبات الدفع')} style={{ width: '100%', borderRadius: 12, border: '1px solid var(--po-border)' }} />
            ) : (
              <div className="po-kv">{t('No proof image stored for this claim.', 'لا توجد صورة إثبات محفوظة لهذا الطلب.')}</div>
            )}
            {proofDrawer.claim.state === 'pending' && (
              <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
                {t('Review reason (required)', 'سبب المراجعة (مطلوب)')}
                <input className="po-input" value={prepaidReason} maxLength={300} onChange={e => setPrepaidReason(e.target.value)} placeholder={t('Verified transfer receipt', 'تم التحقق من إيصال التحويل')} />
              </label>
            )}
          </div>
        )}
      </PlatformDrawer>
    </>
  );
}
