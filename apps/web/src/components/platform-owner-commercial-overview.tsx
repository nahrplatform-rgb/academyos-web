'use client';

import { afterCommit } from '../lib/after-commit';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { Button, Input, Select } from './ui/controls';

type Customer = { id: string; name: string; setup: boolean; planVersion: number | null; monthlyPrice: number | null; dueOn: string | null; status: string | null; periodEnd: string | null };
type Outstanding = { id: string; academy: string; name: string; due: string; amount: number; prepaid: boolean };
type Claim = { id: string; invoice: string; academy: string; name: string; submitted: string; amount: number; prepaid: boolean };
type PlatformFinanceSummary = {
  invoicedTotal: number;
  confirmedCashTotal: number;
  appliedToInvoicesTotal: number;
  unappliedCreditRemaining: number;
  refundedTotal: number;
  unpaidOutstandingTotal: number;
  mrr: {
    activeSubscriptions: number;
    activeMrr: number;
    cancelledPendingMrr: number;
    netMrr: number;
  };
  financialRetentionYears: number;
};

export type CommercialOverview = {
  customerCount: number;
  activeCount: number;
  outstandingCount: number;
  pendingCount: number;
  customers: Customer[];
  outstanding: Outstanding[];
  claims: Claim[];
  audit: { id: string; event: string; at: string; academy: string | null; operation: string }[];
  demos: { active: number; held: number; deleted: number };
};

export type CommercialDestination = 'overview' | 'academies' | 'payment-review' | 'finance' | 'catalog' | 'demos-audit';
export type PaymentQueueFilter = 'all' | 'claims' | 'invoices';
const destinationHashes: Record<CommercialDestination, string> = {
  overview: 'commercial-overview', academies: 'commercial-academies', 'payment-review': 'commercial-payment-review',
  finance: 'commercial-finance', catalog: 'commercial-catalog', 'demos-audit': 'commercial-demos-audit',
};
export function commercialDestination(hash: string): CommercialDestination {
  const key = hash.replace(/^#/, '');
  if (key === 'commercial-customers') return 'academies';
  if (['commercial-claims', 'commercial-invoices'].includes(key)) return 'payment-review';
  if (['commercial-demos', 'commercial-audit'].includes(key)) return 'demos-audit';
  return (Object.keys(destinationHashes) as CommercialDestination[]).find(item => destinationHashes[item] === key) ?? 'overview';
}
export function paymentQueueFilterFromHash(hash: string): PaymentQueueFilter {
  const key = hash.replace(/^#/, '');
  if (key === 'commercial-claims') return 'claims';
  if (key === 'commercial-invoices') return 'invoices';
  return 'all';
}
export function paymentQueueHash(filter: PaymentQueueFilter) {
  if (filter === 'claims') return '#commercial-claims';
  if (filter === 'invoices') return '#commercial-invoices';
  return '#commercial-payment-review';
}
export function isLegacyCommercialAudit(hash: string) { return hash.replace(/^#/, '') === 'commercial-audit'; }
export function commercialHash(destination: CommercialDestination) { return '#' + destinationHashes[destination]; }
export function commercialAuditLabels(t: (en: string, ar: string) => string): Record<string, string> {
  return {
    'platform_commerce.catalog_save': t('Catalog draft saved', 'حُفظت مسودة الكتالوج'),
    'platform_commerce.catalog_publish': t('Catalog version published', 'نُشر إصدار الكتالوج'),
    'platform_commerce.catalog_retire': t('Catalog version retired', 'أُوقف إصدار الكتالوج'),
    'platform_commerce.assign': t('Plan assigned', 'عُيّنت الخطة'),
    'platform_commerce.issue': t('Invoice issued', 'أُصدرت فاتورة'),
    'platform_commerce.claim': t('Payment claim submitted', 'قُدّم طلب دفع'),
    'platform_commerce.review': t('Payment claim reviewed', 'رُوجع طلب الدفع'),
    'platform_commerce.owner_download_export': t('Export downloaded', 'نُزّل التصدير'),
    'platform_commerce.owner_request_export': t('Export requested', 'طُلب تصدير البيانات'),
    'platform_commerce.owner_cancel_renewal': t('Renewal cancelled', 'أُلغي التجديد'),
    'platform_commerce.owner_settings_save': t('Billing settings saved', 'حُفظت إعدادات الفوترة'),
    'platform_commerce.hold_demo': t('Demo placed on hold', 'أُوقف العرض التجريبي'),
    'platform_commerce.reactivate_demo': t('Demo reactivated', 'أُعيد تفعيل العرض التجريبي'),
    'platform_commerce.delete_demo': t('Demo deleted', 'حُذف العرض التجريبي'),
    'platform_commerce.demo_verification_issued': t('Demo verification sent', 'أُرسل تحقق العرض التجريبي'),
    'platform_commerce.convert_demo': t('Demo converted to academy', 'حُوّل العرض التجريبي إلى أكاديمية'),
    'platform_commerce.webhook_paymob': t('Paymob event', 'حدث بايموب'),
    'platform_commerce.webhook_whop': t('Whop event', 'حدث Whop'),
    'platform_commerce.catalog_set_provider_ids': t('Provider references updated', 'حُدّثت مراجع مزود الدفع'),
    'platform_prepaid.proof_viewed': t('Proof viewed', 'عُرض إثبات الدفع'),
    'platform_prepaid.replay': t('Operation replayed', 'أُعيد طلب العملية'),
    'platform_prepaid.accepted': t('Payment approved', 'اعتُمد الدفع'),
    'platform_prepaid.rejected': t('Payment rejected', 'رُفض الدفع'),
    'platform_prepaid.cycle': t('Next invoice issued', 'أُصدرت الفاتورة التالية'),
    'platform_prepaid.issue': t('Invoice issued', 'أُصدرت فاتورة'),
    'platform_prepaid.claim': t('Payment claim submitted', 'قُدّم طلب دفع'),
    'platform_prepaid.review': t('Payment claim reviewed', 'رُوجع طلب الدفع'),
    'platform_prepaid.recovery': t('Original operation checked', 'تم التحقق من العملية الأصلية'),
  };
}

export default function PlatformOwnerCommercialOverview({ data, base, locale, t, labels, read, destination, queueFilter = 'all', onQueueFilterChange, academyPicker, legacyAuditOpen = false, hidden = false, query, onQueryChange, onAcademyOpen, canOpenAcademy, statusFilter: controlledStatusFilter, onStatusFilterChange, selectedAcademyId }: {
  destination: CommercialDestination;
  queueFilter?: PaymentQueueFilter;
  onQueueFilterChange?: (filter: PaymentQueueFilter) => void;
  data: CommercialOverview;
  base: string;
  locale?: string;
  t: (en: string, ar: string) => string;
  labels: Record<string, string>;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
  academyPicker?: ReactNode;
  legacyAuditOpen?: boolean;
  hidden?: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onAcademyOpen?: (academyId: string, event: ReactMouseEvent<HTMLAnchorElement>, originFrom?: string, invoiceId?: string) => void;
  canOpenAcademy: boolean;
  statusFilter?: 'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup';
  onStatusFilterChange?: (value: 'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup') => void;
  selectedAcademyId?: string;
}) {
  const [localStatusFilter, setLocalStatusFilter] = useState<'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup'>('all');
  const statusFilter = controlledStatusFilter ?? localStatusFilter;
  const setStatusFilter = (value: 'all' | 'active' | 'due' | 'grace' | 'no_plan' | 'setup') => {
    if (onStatusFilterChange) onStatusFilterChange(value);
    else setLocalStatusFilter(value);
  };
  const [financeSummary, setFinanceSummary] = useState<PlatformFinanceSummary | null>(null);
  const [financeSummaryState, setFinanceSummaryState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [financeSummaryAttempt, setFinanceSummaryAttempt] = useState(0);
  const admissionHref = `/${locale ?? (base.startsWith('/ar/') ? 'ar' : 'en')}/platform`;
  const sectionStyle = { minInlineSize: 0 };
  const rowsStyle = { listStyle: 'none', margin: 0, padding: 0 };
  useEffect(() => {
    return afterCommit(() => {
      if (hidden || destination !== 'overview') return;
      let live = true;
      setFinanceSummary(null);
      setFinanceSummaryState('loading');
      void read<PlatformFinanceSummary>({ action: 'platform_finance_summary' }).then(result => {
        if (!live) return;
        if (!result || !result.mrr || typeof result.mrr.netMrr !== 'number' ||
            typeof result.unpaidOutstandingTotal !== 'number') {
          setFinanceSummaryState('failed');
          return;
        }
        setFinanceSummary(result);
        setFinanceSummaryState('ready');
      }, () => { if (live) setFinanceSummaryState('failed'); });
      return () => { live = false; };
    });
  }, [destination, hidden, read, financeSummaryAttempt]);
  const retryFinanceSummary = () => {
    setFinanceSummaryState('loading');
    setFinanceSummaryAttempt(value => value + 1);
  };
  const formatOverviewNum = (minor: number) => (minor / 100).toFixed(2);
  const unitLabel = t('fictional units', 'وحدة افتراضية');
  const open = (academy: string, invoice?: string, fromKey?: string) =>
    `${base}?academy=${academy}${invoice ? `&invoice=${invoice}` : ''}&from=${fromKey ?? destination}#academy-billing`;
  const counts = [
    [t('Contracted MRR', 'الإيراد الشهري المتكرر المتعاقد عليه'), financeSummary ? formatOverviewNum(financeSummary.mrr.netMrr) : '—', '#commercial-finance',
      financeSummaryState === 'ready'
        ? `${unitLabel} · ${financeSummary?.mrr.activeSubscriptions} ${t('active subscriptions', 'اشتراك نشط')} · ${t('recurring agreements, not cash', 'اتفاقيات متكررة وليست نقدًا')}`
        : financeSummaryState === 'failed' ? t('Financial summary unavailable', 'ملخص المالية غير متاح') : t('Loading financial summary…', 'جارٍ تحميل ملخص المالية…')],
    [t('Active academies', 'الأكاديميات النشطة'), data.activeCount, '#commercial-academies', t('Active platform agreements', 'اتفاقيات المنصة النشطة')],
    [t('Outstanding balance', 'الرصيد المستحق'), financeSummary ? formatOverviewNum(financeSummary.unpaidOutstandingTotal) : '—', '#commercial-invoices',
      financeSummaryState === 'ready' ? `${unitLabel} · ${t('Open platform invoices', 'فواتير المنصة المفتوحة')}`
        : financeSummaryState === 'failed' ? t('Balance unavailable', 'الرصيد غير متاح') : t('Open platform invoices', 'فواتير المنصة المفتوحة')],
    [t('Claims to review', 'طلبات الدفع للمراجعة'), data.pendingCount, '#commercial-claims', t('Verified proof workflow', 'مراجعة إثبات الدفع')],
  ] as const;
  const academyInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'AC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };
  const statusTone = (item: Customer) => {
    if (item.status === 'active') return 'success';
    if (item.status === 'restricted') return 'error';
    if (item.status === 'grace' || item.status === 'due') return 'warning';
    return 'neutral';
  };
  const statusLabel = (item: Customer) => item.status
    ? labels[item.status] ?? item.status
    : item.setup ? t('No plan assigned', 'لم تُعيَّن خطة') : t('Setup incomplete', 'الإعداد غير مكتمل');
  const amount = (minor: number) => (minor / 100).toFixed(2) + ' ' + t('fictional units', 'وحدة افتراضية');
  const normalizedQuery = query.trim().toLowerCase();
  const matching = data.customers.filter(item => item.name.toLowerCase().includes(normalizedQuery));
  const portfolioMatching = matching.filter(item => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'setup') return !item.setup && !item.status;
    if (statusFilter === 'no_plan') return item.setup && !item.status;
    return item.status === statusFilter;
  });
  const portfolioRows = portfolioMatching.slice(0, 4);
  const queueOrigin = queueFilter === 'claims' ? 'claims' : queueFilter === 'invoices' ? 'invoices' : 'payment-review';
  const showClaims = queueFilter === 'all' || queueFilter === 'claims';
  const showInvoices = queueFilter === 'all' || queueFilter === 'invoices';
  const attentionRows = [
    ...data.claims.slice(0, 3).map(claim => {
      const invoice = data.outstanding.find(item => item.id === claim.invoice);
      return {
        id: `claim:${claim.id}`, academy: claim.academy, name: claim.name,
        invoiceId: invoice?.id ?? claim.invoice, prepaid: invoice?.prepaid ?? claim.prepaid,
        amount: invoice?.amount ?? claim.amount, due: invoice?.due ?? null, submitted: claim.submitted,
        claimAmount: claim.amount, hasClaim: true, hasInvoice: Boolean(invoice),
      };
    }),
    ...data.outstanding.filter(invoice => !data.claims.some(claim => claim.invoice === invoice.id))
      .slice(0, 3).map(invoice => ({
        id: `invoice:${invoice.id}`, academy: invoice.academy, name: invoice.name,
        invoiceId: invoice.id, prepaid: invoice.prepaid, amount: invoice.amount,
        due: invoice.due, submitted: null, claimAmount: null, hasClaim: false, hasInvoice: true,
      })),
  ].slice(0, 3);
  const auditLabels = commercialAuditLabels(t);
  return <div hidden={hidden} className="commercial-destinations">
    <div hidden={destination !== 'overview'} id="commercial-overview" className="commercial-panel">
    <dl className="apex-kpi-strip portfolio-counts" style={{ marginBlock: 0 }}>{counts.map(([label, count, target, note], index) =>
      <div key={label}>
        <dt>{target ? <a href={target}>{label}</a> : label}</dt>
        <dd className="portfolio-kpi-value"><bdi>{count}</bdi></dd>
        <dd className="portfolio-kpi-note">
          {index === 0 && financeSummaryState === 'loading'
            ? <span role="status">{note}</span>
            : index === 0 && financeSummaryState === 'failed'
              ? <span role="alert">{note} <Button type="button" onClick={retryFinanceSummary}>{t('Try again', 'حاول مجدداً')}</Button></span>
              : note}
        </dd>
      </div>)}
    </dl>
    <div className="portfolio-overview-grid">
      <section id="commercial-portfolio" className="apex-planning-card portfolio-overview-card" aria-labelledby="commercial-portfolio-title">
        <div className="portfolio-overview-heading">
          <h2 id="commercial-portfolio-title">{t('Academy portfolio', 'محفظة الأكاديميات')}</h2>
          <a href="#commercial-academies">{t('View all academies', 'عرض كل الأكاديميات')}</a>
        </div>
        <div className="portfolio-overview-tools">
          <label className="portfolio-overview-search">
            <span className="visually-hidden">{t('Search loaded academies', 'البحث في الأكاديميات المعروضة')}</span>
            <Input type="search" placeholder={t('Search academy…', 'بحث في الأكاديميات…')}
              value={query} onChange={event => onQueryChange(event.target.value)} />
          </label>
          <label className="portfolio-overview-filter">
            <span className="visually-hidden">{t('Filter by status', 'تصفية حسب الحالة')}</span>
            <Select value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}>
              <option value="all">{t('All statuses', 'كل الحالات')}</option>
              <option value="active">{labels.active ?? t('Active', 'نشط')}</option>
              <option value="grace">{labels.grace ?? t('Grace period', 'فترة السماح')}</option>
              <option value="due">{labels.due ?? t('Due', 'مستحقة')}</option>
              <option value="no_plan">{t('No plan assigned', 'لم تُعيَّن خطة')}</option>
              <option value="setup">{t('Setup incomplete', 'الإعداد غير مكتمل')}</option>
            </Select>
          </label>
        </div>
        <p role="status">{query.trim() || statusFilter !== 'all'
          ? t(`Showing ${portfolioRows.length} of ${portfolioMatching.length} matching (${data.customers.length} loaded)`,
            `عرض ${portfolioRows.length} من ${portfolioMatching.length} نتيجة مطابقة (${data.customers.length} محمّلة)`)
          : t(`Showing ${portfolioRows.length} of ${data.customerCount} academies`,
            `عرض ${portfolioRows.length} من ${data.customerCount} أكاديمية`)}</p>
        {data.customers.length === 0
          ? <p>{t('No academies to show.', 'لا توجد أكاديميات للعرض.')}</p>
          : portfolioRows.length === 0
            ? <Button type="button" onClick={() => { onQueryChange(''); setStatusFilter('all'); }}>{t('No matches · Clear filters', 'لا توجد نتائج · مسح التصفية')}</Button>
          : <div className="portfolio-overview-table-scroll"><table className="workspace-table portfolio-overview-table">
            <thead><tr>
              <th scope="col">{t('Academy', 'الأكاديمية')}</th>
              <th scope="col">{t('Status', 'الحالة')}</th>
              <th scope="col">{t('Monthly price', 'السعر الشهري')}</th>
              <th scope="col">{t('Due date', 'تاريخ الاستحقاق')}</th>
            </tr></thead>
            <tbody>{portfolioRows.map(item => <tr key={item.id} data-selected={item.id === selectedAcademyId ? 'true' : undefined}>
              <td>
                <div className="portfolio-academy-cell">
                  <span className="portfolio-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
                  <div className="portfolio-academy-meta">
                    <a href={open(item.id)} data-portfolio-academy={item.id} aria-current={item.id === selectedAcademyId ? 'page' : undefined} aria-disabled={!canOpenAcademy || undefined}
                      onClick={event => {
                        if (!canOpenAcademy) { event.preventDefault(); return; }
                        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                        onAcademyOpen?.(item.id, event, 'overview');
                      }}><bdi>{item.name}</bdi></a>
                    {item.planVersion !== null && <small className="portfolio-offer-version">
                      {t('Offer version', 'إصدار العرض')} <bdi>{item.planVersion}</bdi>
                    </small>}
                  </div>
                </div>
              </td>
              <td><span className="portfolio-status-pill" data-tone={statusTone(item)}>{statusLabel(item)}</span></td>
              <td className="portfolio-price-cell">{typeof item.monthlyPrice !== 'number' ? '—' : <>
                <bdi>{(item.monthlyPrice / 100).toFixed(2)}</bdi>
                <small>{t('fictional units', 'وحدة افتراضية')}</small>
              </>}</td>
              <td className="portfolio-date-cell">{item.dueOn ? <bdi>{item.dueOn}</bdi> : '—'}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>
      <section className="apex-planning-card portfolio-overview-card portfolio-attention-summary" aria-labelledby="commercial-attention-title">
        <div className="po-card-header">
          <h2 id="commercial-attention-title">{t('Needs attention', 'يتطلب الانتباه')}</h2>
          {(data.pendingCount > 0 || data.outstandingCount > 0) && (
            <span className="po-pill" data-tone={data.pendingCount > 0 ? 'warning' : 'neutral'}>
              <bdi>{data.pendingCount + data.outstandingCount}</bdi>
            </span>
          )}
        </div>
        {data.pendingCount === 0 && data.outstandingCount === 0
          ? <div className="po-empty-state"><p>{t('No payment claims or outstanding invoices.', 'لا توجد طلبات دفع أو فواتير غير مسددة.')}</p></div>
          : <>
            {attentionRows.length > 0 && <ul className="po-queue-list" aria-label={t('Payment and invoice details', 'تفاصيل الدفع والفواتير')}>
              {attentionRows.map(item => <li key={item.id} className="po-queue-row portfolio-attention-row">
                <span className="po-queue-row-main">
                  <a href={open(item.academy, item.prepaid ? item.invoiceId : undefined)} data-attention-key={item.id}
                    aria-label={item.hasClaim
                      ? t(`Review payment for ${item.name}`, `مراجعة دفعة ${item.name}`)
                      : t(`Open invoice for ${item.name}`, `فتح فاتورة ${item.name}`)} onClick={event => {
                        if (!canOpenAcademy) { event.preventDefault(); return; }
                        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                        onAcademyOpen?.(item.academy, event, undefined, item.prepaid ? item.invoiceId : undefined);
                      }}><bdi>{item.name}</bdi></a>
                  <span className="po-queue-row-meta">
                    {item.hasClaim
                      ? <span className="portfolio-status-pill" data-tone="warning">{t('Claim pending', 'طلب معلّق')}</span>
                      : <span className="portfolio-status-pill" data-tone="neutral">{t('Invoice due', 'فاتورة مستحقة')}</span>}
                    {item.due && <small>{t('Due', 'استحقاق')} · <bdi>{item.due}</bdi></small>}
                    {item.submitted && <small>{t('Submitted', 'قُدّم')} · <bdi>{item.submitted}</bdi></small>}
                  </span>
                  {item.hasClaim && item.claimAmount !== item.amount && <small className="po-note">
                    {t('Claim amount', 'مبلغ الطلب')} · <bdi>{amount(item.claimAmount!)}</bdi>
                  </small>}
                </span>
                <strong className="po-queue-row-end portfolio-attention-amount"><bdi>{amount(item.amount)}</bdi></strong>
              </li>)}
            </ul>}
            {(data.pendingCount > attentionRows.filter(item => item.hasClaim).length ||
              data.outstandingCount > attentionRows.filter(item => item.hasInvoice).length) && <p className="po-note" role="status">
              {t('More items are available in payment review.', 'تتوفر عناصر إضافية في مراجعة الدفع.')}
            </p>}
          </>}
      </section>
    </div>
    </div>
    <div hidden={destination !== 'academies'} id="commercial-academies" className="commercial-panel">
    <section id="commercial-customers" aria-labelledby="commercial-customers-title" className="apex-planning-card" style={sectionStyle}>
      <div className="portfolio-head">
        <div style={{ display: 'grid', gap: '4px' }}>
          <h2 id="commercial-customers-title" style={{ margin: 0 }}>{t('Customers and subscriptions', 'العملاء والاشتراكات')}</h2>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{t(
            'Commercial records exclude synthetic demo accounts. Use Academy admission for owner invitations, email delivery, and initial setup.',
            'تستبعد السجلات التجارية الحسابات التجريبية الافتراضية. استخدم قبول الأكاديمية لإدارة دعوات الملاك وحالة البريد والإعداد الأولي.',
          )}</p>
        </div>
        <a className="btn primary" href={admissionHref}>{t('Create academy / Admission', 'إنشاء أكاديمية / القبول')}</a>
      </div>
      <div className="portfolio-overview-tools" style={{ marginBlockStart: '12px' }}>
        <label className="portfolio-overview-search">
          <span className="visually-hidden">{t('Search listed academies', 'البحث في الأكاديميات المعروضة')}</span>
          <Input type="search" placeholder={t('Search listed academies', 'البحث في الأكاديميات المعروضة')}
            value={query} onChange={event => onQueryChange(event.target.value)} />
        </label>
        <label className="portfolio-overview-filter">
          <span className="visually-hidden">{t('Filter academies by status', 'تصفية الأكاديميات حسب الحالة')}</span>
          <Select value={statusFilter}
            onChange={event => setStatusFilter(event.target.value as typeof statusFilter)}>
            <option value="all">{t('All statuses', 'كل الحالات')}</option>
            <option value="active">{labels.active ?? t('Active', 'نشط')}</option>
            <option value="grace">{labels.grace ?? t('Grace period', 'فترة السماح')}</option>
            <option value="due">{labels.due ?? t('Due', 'مستحقة')}</option>
            <option value="no_plan">{t('No plan assigned', 'لم تُعيَّن خطة')}</option>
            <option value="setup">{t('Setup incomplete', 'الإعداد غير مكتمل')}</option>
          </Select>
        </label>
        {academyPicker}
      </div>
      <p role="status">{query.trim() || statusFilter !== 'all'
        ? t(`Showing ${portfolioMatching.length} of ${data.customers.length} listed academies`,
          `عرض ${portfolioMatching.length} من ${data.customers.length} أكاديمية بالقائمة`)
        : t(`${matching.length} of ${data.customers.length} listed academies`,
          `عرض ${matching.length} من ${data.customers.length} أكاديمية بالقائمة`)}</p>
      {data.customers.length === 0
        ? <p>{t('No academies to show.', 'لا توجد أكاديميات للعرض.')}</p>
        : portfolioMatching.length === 0 ? <Button type="button" onClick={() => { onQueryChange(''); setStatusFilter('all'); }}>{t('No matches · Clear filters', 'لا توجد نتائج · مسح التصفية')}</Button>
        : <div className="portfolio-overview-table-scroll"><table className="workspace-table portfolio-overview-table">
          <thead><tr>
            <th scope="col">{t('Academy', 'الأكاديمية')}</th>
            <th scope="col">{t('Status', 'الحالة')}</th>
            <th scope="col">{t('Monthly price', 'السعر الشهري')}</th>
            <th scope="col">{t('Due date', 'تاريخ الاستحقاق')}</th>
          </tr></thead>
          <tbody>{portfolioMatching.map(item => <tr key={item.id} data-selected={item.id === selectedAcademyId ? 'true' : undefined}>
            <td>
              <div className="portfolio-academy-cell">
                <span className="portfolio-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
                <div className="portfolio-academy-meta">
                  <a href={open(item.id, undefined, 'academies')} data-portfolio-academy={item.id}
                    aria-current={item.id === selectedAcademyId ? 'page' : undefined} aria-disabled={!canOpenAcademy || undefined}
                    onClick={event => {
                      if (!canOpenAcademy) { event.preventDefault(); return; }
                      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      onAcademyOpen?.(item.id, event, 'academies');
                    }}><bdi>{item.name}</bdi></a>
                  {item.planVersion !== null && <small className="portfolio-offer-version">
                    {t('Offer version', 'إصدار العرض')} <bdi>{item.planVersion}</bdi>
                  </small>}
                </div>
              </div>
            </td>
            <td><span className="portfolio-status-pill" data-tone={statusTone(item)}>{statusLabel(item)}</span></td>
            <td className="portfolio-price-cell">{typeof item.monthlyPrice !== 'number' ? '—' : <>
              <bdi>{(item.monthlyPrice / 100).toFixed(2)}</bdi>
              <small>{t('fictional units', 'وحدة افتراضية')}</small>
            </>}</td>
            <td className="portfolio-date-cell">{item.dueOn ? <bdi>{item.dueOn}</bdi> : '—'}</td>
          </tr>)}</tbody>
        </table></div>}
      {data.customerCount > data.customers.length && <p>{t(`Showing ${data.customers.length} of ${data.customerCount} academies. Open another academy from the selector above.`,
        `عرض ${data.customers.length} من ${data.customerCount} أكاديمية. افتح أكاديمية أخرى من القائمة أعلاه.`)}</p>}
    </section>
    </div>
    <div hidden={destination !== 'payment-review'} id="commercial-payment-review" className="commercial-panel portfolio-attention">
      <div className="portfolio-queue-bar">
        <div role="group" aria-label={t('Payment review filter', 'تصفية مراجعة الدفع')} className="portfolio-queue-filters">
          {([
            ['all', t('All', 'الكل')],
            ['claims', `${t('Claims awaiting review', 'طلبات بانتظار المراجعة')} · ${data.pendingCount}`],
            ['invoices', `${t('Outstanding invoices', 'فواتير غير مسددة')} · ${data.outstandingCount}`],
          ] as [PaymentQueueFilter, string][]).map(([filterKey, label]) => (
            <button
              key={filterKey}
              type="button"
              className={`btn${queueFilter === filterKey ? ' primary' : ''}`}
              aria-pressed={queueFilter === filterKey}
              onClick={() => {
                onQueueFilterChange?.(filterKey);
                window.history.replaceState(null, '', paymentQueueHash(filterKey));
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <a href="#commercial-overview">{t('Back to business overview', 'العودة إلى نظرة الأعمال')}</a>
      </div>
      <section hidden={!showClaims} id="commercial-claims" aria-labelledby="commercial-claims-title" className="apex-settlement-card po-queue-card" style={sectionStyle}>
        <div className="po-card-header">
          <h2 id="commercial-claims-title">{t('Payment review', 'مراجعة الدفع')}</h2>
          <span className="po-pill" data-tone={data.pendingCount > 0 ? 'warning' : 'success'}><bdi>{data.pendingCount}</bdi></span>
        </div>
        {data.claims.length === 0
          ? <div className="po-empty-state"><strong>{t('All caught up', 'كل شيء محدث')}</strong><p>{t('No claims awaiting review.', 'لا توجد طلبات تنتظر المراجعة.')}</p></div>
          : <ul className="po-queue-list" style={rowsStyle}>{data.claims.map(item => <li key={item.id} className="po-queue-row portfolio-attention-row">
            <span className="po-queue-row-main">
              <a href={open(item.academy, item.prepaid ? item.invoice : undefined, queueOrigin)}
                data-queue-key={`claim:${item.id}`}
                aria-label={t(`Review payment for ${item.name}`, `مراجعة دفعة ${item.name}`)}
                onClick={event => {
                  if (!canOpenAcademy) { event.preventDefault(); return; }
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  onAcademyOpen?.(item.academy, event, queueOrigin, item.prepaid ? item.invoice : undefined);
                }}><bdi>{item.name}</bdi></a>
              <span className="po-queue-row-meta">
                <span className="po-pill" data-tone="warning">{t('Claim pending', 'طلب معلّق')}</span>
                <small>{t('Submitted', 'قُدّم')} · <bdi>{item.submitted}</bdi></small>
              </span>
            </span>
            <span className="po-queue-row-end portfolio-attention-amount">
              <strong><bdi>{amount(item.amount)}</bdi></strong>
            </span>
          </li>)}</ul>}
        {data.pendingCount > data.claims.length && <p className="po-note">{t(`Showing ${data.claims.length} of ${data.pendingCount} claims.`, `عرض ${data.claims.length} من ${data.pendingCount} طلباً.`)}</p>}
      </section>
      <section hidden={!showInvoices} id="commercial-invoices" aria-labelledby="commercial-invoices-title" className="apex-settlement-card po-queue-card" style={sectionStyle}>
        <div className="po-card-header">
          <h2 id="commercial-invoices-title">{t('Outstanding invoices', 'الفواتير غير المسددة')}</h2>
          <span className="po-pill" data-tone={data.outstandingCount > 0 ? 'neutral' : 'success'}><bdi>{data.outstandingCount}</bdi></span>
        </div>
        {data.outstanding.length === 0
          ? <div className="po-empty-state"><strong>{t('No open balances', 'لا توجد أرصدة مفتوحة')}</strong><p>{t('No outstanding invoices.', 'لا توجد فواتير غير مسددة.')}</p></div>
          : <ul className="po-queue-list" style={rowsStyle}>{data.outstanding.map(item => <li key={item.id} className="po-queue-row portfolio-attention-row">
            <span className="po-queue-row-main">
              <a href={open(item.academy, item.prepaid ? item.id : undefined, queueOrigin)}
                data-queue-key={`invoice:${item.id}`}
                aria-label={t(`Open invoice for ${item.name}`, `فتح فاتورة ${item.name}`)}
                onClick={event => {
                  if (!canOpenAcademy) { event.preventDefault(); return; }
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  onAcademyOpen?.(item.academy, event, queueOrigin, item.prepaid ? item.id : undefined);
                }}><bdi>{item.name}</bdi></a>
              <span className="po-queue-row-meta">
                <span className="po-pill" data-tone="neutral">{t('Invoice due', 'فاتورة مستحقة')}</span>
                <small>{t('Due', 'استحقاق')} · <bdi>{item.due}</bdi></small>
              </span>
            </span>
            <span className="po-queue-row-end portfolio-attention-amount">
              <strong><bdi>{amount(item.amount)}</bdi></strong>
            </span>
          </li>)}</ul>}
        {data.outstandingCount > data.outstanding.length && <p className="po-note">{t(`Showing ${data.outstanding.length} of ${data.outstandingCount} invoices.`, `عرض ${data.outstanding.length} من ${data.outstandingCount} فاتورة.`)}</p>}
      </section>
    </div>
    {destination === 'finance' && <section id="commercial-finance" className="apex-settlement-card commercial-panel">
      <h2>{t('Platform finance', 'مالية المنصة')}</h2>
      <CommercialFinance amount={amount} t={t} read={read} />
    </section>}
    {destination === 'demos-audit' && <CommercialAuditDisclosure key={legacyAuditOpen ? 'legacy-open' : 'default'}
      legacyOpen={legacyAuditOpen} base={base} labels={auditLabels} t={t} read={read} />}
  </div>;
}

function CommercialFinance({ amount, t, read }: {
  amount: (minor: number) => string;
  t: (en: string, ar: string) => string;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
}) {
  const [summary, setSummary] = useState<PlatformFinanceSummary | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read<PlatformFinanceSummary>({ action: 'platform_finance_summary' }).then(
      result => {
        if (!live) return;
        if (!result || !result.mrr || typeof result.invoicedTotal !== 'number') {
          setState('failed');
          return;
        }
        setSummary(result);
        setState('ready');
      },
      () => { if (live) setState('failed'); },
    );
    return () => { live = false; };
  }, [read, attempt]);

  if (state === 'loading') return <p role="status">{t('Loading platform finance summary…', 'جارٍ تحميل ملخص مالية المنصة…')}</p>;
  if (state === 'failed' || !summary) return <div><p role="alert">{t('Platform finance summary is unavailable.', 'ملخص مالية المنصة غير متاح.')}</p>
    <Button onClick={() => { setState('loading'); setAttempt(value => value + 1); }}>{t('Try again', 'حاول مجدداً')}</Button></div>;

  const unitLabel = t('fictional units', 'وحدة افتراضية');
  const formatNum = (minor: number) => (minor / 100).toFixed(2);
  const primaryMetrics: [string, string, string][] = [
    [
      t('Net MRR', 'صافي الإيراد الشهري المتكرر'),
      formatNum(summary.mrr.netMrr),
      `${unitLabel} · ${summary.mrr.activeSubscriptions} ${t('active subscriptions', 'اشتراك نشط')}`,
    ],
    [t('Confirmed cash', 'النقد المؤكد'), formatNum(summary.confirmedCashTotal), unitLabel],
    [t('Unpaid outstanding', 'المتبقي غير المدفوع'), formatNum(summary.unpaidOutstandingTotal), unitLabel],
    [t('Invoiced', 'المفوتر'), formatNum(summary.invoicedTotal), unitLabel],
  ];
  const supportingMetrics: [string, string, string][] = [
    [t('Applied to invoices', 'المخصص للفواتير'), formatNum(summary.appliedToInvoicesTotal), unitLabel],
    [t('Unapplied credit', 'الرصيد غير المخصص'), formatNum(summary.unappliedCreditRemaining), unitLabel],
    [t('Refunded', 'المسترد'), formatNum(summary.refundedTotal), unitLabel],
    [t('Financial retention', 'مدة الاحتفاظ المالي'), String(summary.financialRetentionYears), t('years', 'سنوات')],
  ];
  const financeMetric = ([label, value, caption]: [string, string, string], tone?: 'hero') =>
    <div key={label} data-tone={tone}>
      <dt>{label}</dt>
      <dd className="commercial-finance-value"><bdi>{value}</bdi></dd>
      <dd className="commercial-finance-note"><bdi>{caption}</bdi></dd>
    </div>;

  return <div className="commercial-finance">
    <p className="po-note">{t('Totals are separated and do not mix invoiced amounts, confirmed cash, unapplied credits, or refunds.', 'المجاميع مفصولة بدقة ولا تخلط بين المفوتر والنقد المؤكد والأرصدة غير المخصصة والاستردادات.')}</p>
    <dl className="commercial-finance-strip commercial-finance-primary">
      {primaryMetrics.map((metric, index) => financeMetric(metric, index === 0 ? 'hero' : undefined))}
    </dl>
    <div className="commercial-finance-supporting">
      <h3>{t('Supporting totals', 'المجاميع المساندة')}</h3>
      <dl className="commercial-finance-strip commercial-finance-secondary">
        {supportingMetrics.map(metric => financeMetric(metric))}
      </dl>
    </div>
  </div>;
}

type AuditItem = { id: string; event: string; at: string; academy: string | null; academyName: string | null; operation: string | null };

export function CommercialAuditDisclosure({ legacyOpen, base, labels, t, read, academyId, contextual = false }: {
  legacyOpen: boolean;
  base: string;
  labels: Record<string, string>;
  t: (en: string, ar: string) => string;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
  academyId?: string;
  contextual?: boolean;
}) {
  const [open, setOpen] = useState(legacyOpen);
  return <details id={contextual ? 'academy-commercial-history' : 'commercial-audit'}
    className={contextual ? 'platform-academy-history' : 'apex-settlement-card commercial-panel audit-disclosure'}
    open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{contextual ? t('Commercial history', 'السجل التجاري') : t('Commercial audit history', 'سجل التدقيق التجاري')}</summary>
    {open && <>
      {contextual && <p>{t('Commercial events for this academy only.', 'الأحداث التجارية لهذه الأكاديمية فقط.')}</p>}
      <CommercialAudit base={base} labels={labels} t={t} read={read} academyId={academyId} />
    </>}
  </details>;
}

function CommercialAudit({ base, labels, t, read, academyId }: {
  base: string;
  labels: Record<string, string>;
  t: (en: string, ar: string) => string;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
  academyId?: string;
}) {
  const [page, setPage] = useState<{ before: number | null; items: AuditItem[]; nextBefore: number | null; total: number }>({ before: null, items: [], nextBefore: null, total: 0 });
  const [eventFilter, setEventFilter] = useState('');
  const [retryContext, setRetryContext] = useState<{ before: number | null; filter: string }>({ before: null, filter: '' });
  const [copyStatus, setCopyStatus] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const loadEpoch = useRef(0);
  const load = useCallback((before: number | null, filter: string) => {
    const epoch = ++loadEpoch.current;
    setRetryContext({ before, filter });
    setState('loading');
    void read<{ items: AuditItem[]; nextBefore: number | null; total: number }>({
      action: 'commercial_audit', ...(academyId ? { academy: academyId } : {}),
      ...(before === null ? {} : { before }), ...(filter ? { filter } : {}),
    }).then(
      result => {
        if (epoch !== loadEpoch.current) return;
        if (!Array.isArray(result.items)) { setState('failed'); return; }
        setPage({ before, items: result.items, nextBefore: result.nextBefore, total: result.total });
        setCopyStatus('');
        setState('ready');
      },
      () => { if (epoch === loadEpoch.current) setState('failed'); },
    );
  }, [academyId, read]);
  useEffect(() => {
    return afterCommit(() => {
      let live = true;
      const epoch = ++loadEpoch.current;
      setPage({ before: null, items: [], nextBefore: null, total: 0 });
      setEventFilter('');
      setRetryContext({ before: null, filter: '' });
      setState('loading');
      void read<{ items: AuditItem[]; nextBefore: number | null; total: number }>({
        action: 'commercial_audit', ...(academyId ? { academy: academyId } : {}),
      }).then(
        result => {
          if (!live || epoch !== loadEpoch.current) return;
          if (!Array.isArray(result.items)) { setState('failed'); return; }
          setPage({ before: null, items: result.items, nextBefore: result.nextBefore, total: result.total });
          setState('ready');
        },
        () => { if (live && epoch === loadEpoch.current) setState('failed'); },
      );
      return () => {
        live = false;
        if (loadEpoch.current === epoch) loadEpoch.current += 1;
      };
    });
  }, [academyId, read]);
  const copyOperation = useCallback(async (operation: string) => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(operation);
      setCopyStatus(t('Operation reference copied.', 'تم نسخ مرجع العملية.'));
    } catch {
      setCopyStatus(t('Could not copy the operation reference.', 'تعذر نسخ مرجع العملية.'));
    }
  }, [t]);
  return <>
    {state === 'loading' && <p className="po-note" role="status">{t('Loading audit history…', 'جارٍ تحميل سجل التدقيق…')}</p>}
    {state === 'failed' && <div className="apex-recovery-panel"><p role="alert">{t('Audit history is unavailable.', 'سجل التدقيق غير متاح.')}</p>
      <Button onClick={() => load(retryContext.before, retryContext.filter)}>{t('Try again', 'حاول مجدداً')}</Button></div>}
    {state === 'ready' && <>
      <div className="commercial-audit-tools po-audit-tools">
        <label>
          <span>{t('Event type', 'نوع الحدث')}</span>
          <Select aria-label={t('Filter commercial events by type', 'تصفية الأحداث التجارية حسب النوع')}
            value={eventFilter} onChange={event => {
              const filter = event.target.value;
              setEventFilter(filter);
              load(null, filter);
            }}>
            <option value="">{t('All commercial events', 'كل الأحداث التجارية')}</option>
            {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>
        <p>{t('Commercial events', 'الأحداث التجارية')}: <strong><bdi>{page.total}</bdi></strong></p>
      </div>
      {page.items.length === 0
        ? <div className="po-empty-state"><p>{t('No commercial events yet.', 'لا توجد أحداث تجارية بعد.')}</p></div>
        : <ul className="po-audit-list">{page.items.map(item => <li key={item.id} className="po-audit-row">
          <details>
            <summary>{labels[item.event] ?? t('Commercial event', 'حدث تجاري')}</summary>
            <div className="commercial-audit-event-detail po-audit-detail">
              <bdi>{item.event}</bdi>
              {item.operation && <div className="commercial-audit-operation po-audit-operation">
                <span>{t('Operation reference', 'مرجع العملية')}</span>
                <bdi dir="ltr"><code>{item.operation}</code></bdi>
                <Button type="button" onClick={() => { if (item.operation) void copyOperation(item.operation); }}>
                  {t('Copy reference', 'نسخ المرجع')}
                </Button>
              </div>}
            </div>
          </details>
          <time dateTime={item.at}>{new Intl.DateTimeFormat(t('en', 'ar'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.at))}</time>
          {item.academy && <a href={`${base}?academy=${item.academy}&from=audit#academy-billing`}>{item.academyName ?? t('Open academy', 'فتح الأكاديمية')}</a>}
        </li>)}</ul>}
      {copyStatus && <p className="commercial-audit-copy-status po-note" role="status" aria-live="polite">{copyStatus}</p>}
      <div className="po-action-row" style={{ marginBlockStart: '0.65rem' }}>
        {page.before !== null && <Button type="button" onClick={() => load(null, eventFilter)}>{t('First page', 'الصفحة الأولى')}</Button>}
        {page.nextBefore !== null && page.items.length > 0 &&
          <Button type="button" onClick={() => load(page.nextBefore, eventFilter)}>{t('Older events', 'أحداث أقدم')}</Button>}
      </div>
    </>}
  </>;
}
