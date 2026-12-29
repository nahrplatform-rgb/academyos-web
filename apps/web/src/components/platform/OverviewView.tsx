'use client';

import Link from 'next/link';
import PlatformHeroStrip from './PlatformHeroStrip';
import PlatformQuotaBar from './PlatformQuotaBar';
import {
  academyInitials,
  formatMoney,
  isNearQuota,
  statusTone,
  type AcademyEnrichment,
  type AcademyStatusFilter,
  type PlatformFinanceSummary,
  type PlatformOverviewData,
} from './types';

type OverviewViewProps = {
  locale: string;
  t: (en: string, ar: string) => string;
  labels: Record<string, string>;
  overview: PlatformOverviewData;
  finance: PlatformFinanceSummary | null;
  financeState: 'loading' | 'ready' | 'failed';
  onRetryFinance: () => void;
  enrichments: Record<string, AcademyEnrichment>;
  query: string;
  onQueryChange: (val: string) => void;
  statusFilter: AcademyStatusFilter;
  onStatusFilterChange: (val: AcademyStatusFilter) => void;
  selectedId: string | null;
  onInspectAcademy: (id: string) => void;
  onOpenBilling: (id: string, tab?: 'plan' | 'invoices', invoiceId?: string) => void;
  onNavigate: (dest: 'academies' | 'payment-review' | 'finance') => void;
};

export default function OverviewView({
  locale,
  t,
  labels,
  overview,
  finance,
  financeState,
  onRetryFinance,
  enrichments,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  selectedId,
  onInspectAcademy,
  onOpenBilling,
  onNavigate,
}: OverviewViewProps) {
  const unitLabel = t('fictional units', 'وحدة افتراضية');
  const q = query.trim().toLowerCase();

  const rows = overview.customers.filter(item => {
    if (q && !item.name.toLowerCase().includes(q)) return false;
    const enriched = enrichments[item.id];
    const effectiveStatus = item.status ?? enriched?.status ?? null;
    if (statusFilter === 'all') return true;
    if (statusFilter === 'setup') return !item.setup && !effectiveStatus;
    if (statusFilter === 'no_plan') return item.setup && !effectiveStatus;
    if (statusFilter === 'near_quota') return isNearQuota(enriched?.capacity);
    return effectiveStatus === statusFilter;
  });

  const healthTotal = overview.customers.length;
  const healthActive = overview.customers.filter(c => (c.status ?? enrichments[c.id]?.status) === 'active').length;
  const healthDue = overview.customers.filter(c => (c.status ?? enrichments[c.id]?.status) === 'due').length;
  const healthGrace = overview.customers.filter(c => ['grace', 'restricted'].includes((c.status ?? enrichments[c.id]?.status) ?? '')).length;
  const healthNone = Math.max(0, healthTotal - healthActive - healthDue - healthGrace);
  const pct = (n: number) => (healthTotal > 0 ? `${Math.round((n / healthTotal) * 100)}%` : '0%');

  const attentionItems = [
    ...overview.claims.slice(0, 4).map(c => ({
      key: `claim:${c.id}`,
      academy: c.academy,
      title: c.name,
      meta: `${t('Payment claim', 'طلب دفع')} · ${formatMoney(c.amount)} ${unitLabel} · ${c.submitted}`,
      tone: 'warn' as const,
      badge: t('Review claim', 'مراجعة الطلب'),
      invoiceId: c.invoice,
    })),
    ...overview.outstanding
      .filter(inv => !overview.claims.some(c => c.invoice === inv.id))
      .slice(0, 4)
      .map(inv => ({
        key: `inv:${inv.id}`,
        academy: inv.academy,
        title: inv.name,
        meta: `${t('Outstanding invoice', 'فاتورة غير مسددة')} · ${formatMoney(inv.amount)} ${unitLabel} · ${t('Due', 'الاستحقاق')} ${inv.due}`,
        tone: 'bad' as const,
        badge: t('Open invoice', 'فتح الفاتورة'),
        invoiceId: inv.id,
      })),
  ].slice(0, 5);

  return (
    <>
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Platform workspace', 'مساحة المنصة')}</span>
          <h1 className="po-title">{t('Business overview', 'نظرة عامة على الأعمال')}</h1>
          <p className="po-subtitle">
            {t('Subscriptions, live quotas, balances and payment exceptions across every academy.', 'الاشتراكات والحصص المباشرة والأرصدة واستثناءات الدفع لكل الأكاديميات.')}
          </p>
        </div>
        <div className="po-header-actions">
          <Link className="po-btn" href={`/${locale}/platform`}>{t('Academy admission', 'قبول الأكاديمية')}</Link>
          <button className="po-btn po-btn--primary" type="button" onClick={() => onNavigate('payment-review')}>
            {t('Payment review', 'مراجعة الدفع')} ({overview.pendingCount + overview.outstandingCount})
          </button>
        </div>
      </header>

      <PlatformHeroStrip
        heroLabel={t('Contracted MRR', 'الإيراد الشهري المتعاقد عليه')}
        heroBadge={unitLabel}
        heroValue={finance ? formatMoney(finance.mrr.netMrr) : '—'}
        heroMeta={
          financeState === 'ready' && finance
            ? `${finance.mrr.activeSubscriptions} ${t('active subscriptions · recurring agreements, not cash', 'اشتراك نشط · اتفاقيات متكررة وليست نقدًا')}`
            : financeState === 'failed'
              ? t('Financial summary unavailable', 'ملخص المالية غير متاح')
              : t('Loading financial summary…', 'جارٍ تحميل ملخص المالية…')
        }
        kpis={[
          {
            key: 'active',
            label: t('Active academies', 'الأكاديميات النشطة'),
            value: overview.activeCount,
            sublabel: `${overview.customerCount} ${t('total listed', 'إجمالي المسجل')}`,
            tone: 'lilac',
            href: '#commercial-academies',
          },
          {
            key: 'claims',
            label: t('Claims to review', 'طلبات الدفع للمراجعة'),
            value: overview.pendingCount,
            sublabel: t('Verified proof workflow', 'مراجعة إثبات الدفع'),
            tone: 'champagne',
            href: '#commercial-payment-review',
          },
          {
            key: 'outstanding',
            label: t('Outstanding balance', 'الرصيد المستحق'),
            value: finance ? formatMoney(finance.unpaidOutstandingTotal) : '—',
            sublabel: `${overview.outstandingCount} ${t('open invoices', 'فواتير مفتوحة')}`,
            tone: 'glacier',
            href: '#commercial-payment-review',
          },
          {
            key: 'cash',
            label: t('Confirmed cash', 'النقد المؤكد'),
            value: finance ? formatMoney(finance.confirmedCashTotal) : '—',
            sublabel: t('Settled platform receipts', 'المقبوضات المؤكدة'),
            tone: 'mint',
            href: '#commercial-finance',
          },
        ]}
      />

      {financeState === 'failed' && (
        <div className="po-recovery" role="alert">
          <span>{t('Financial summary could not be loaded right now.', 'تعذر تحميل ملخص المالية الآن.')}</span>
          <button className="po-btn po-btn--sm" type="button" onClick={onRetryFinance}>{t('Try again', 'حاول مجدداً')}</button>
        </div>
      )}

      {healthTotal > 0 && (
        <div className="po-health-strip" aria-label={t('Portfolio health', 'حالة المحفظة')}>
          <div className="po-health-track" aria-hidden="true">
            {healthActive > 0 && <span className="po-health-seg po-health-seg--active" style={{ width: pct(healthActive) }} />}
            {healthDue > 0 && <span className="po-health-seg po-health-seg--due" style={{ width: pct(healthDue) }} />}
            {healthGrace > 0 && <span className="po-health-seg po-health-seg--grace" style={{ width: pct(healthGrace) }} />}
            {healthNone > 0 && <span className="po-health-seg po-health-seg--none" style={{ width: pct(healthNone) }} />}
          </div>
          <div className="po-health-legend">
            <span><span className="po-health-dot" style={{ background: '#10b981' }} />{t('Active', 'نشط')}: <strong><bdi>{healthActive}</bdi></strong></span>
            <span><span className="po-health-dot" style={{ background: '#f59e0b' }} />{t('Due', 'مستحق')}: <strong><bdi>{healthDue}</bdi></strong></span>
            <span><span className="po-health-dot" style={{ background: '#ef4444' }} />{t('Grace / Restricted', 'سماح / مقيّد')}: <strong><bdi>{healthGrace}</bdi></strong></span>
            <span><span className="po-health-dot" style={{ background: '#94a3b8' }} />{t('No plan / Setup', 'بلا خطة / إعداد')}: <strong><bdi>{healthNone}</bdi></strong></span>
          </div>
        </div>
      )}

      <div className="po-split-main">
        <section className="po-panel" aria-labelledby="po-overview-portfolio-title">
          <div className="po-panel-head">
            <div>
              <h2 id="po-overview-portfolio-title">{t('Academy portfolio', 'محفظة الأكاديميات')}</h2>
              <p>{t('Click any academy row to inspect quotas and commercial status in the right drawer.', 'انقر على أي صف لمعاينة الحصص والحالة التجارية في اللوحة الجانبية.')}</p>
            </div>
            <button className="po-btn po-btn--sm" type="button" onClick={() => onNavigate('academies')}>{t('View all academies', 'عرض كل الأكاديميات')}</button>
          </div>

          <div className="po-toolbar">
            <input
              type="search"
              className="po-input"
              placeholder={t('Search academy…', 'بحث في الأكاديميات…')}
              value={query}
              onChange={event => onQueryChange(event.target.value)}
              style={{ maxInlineSize: 280 }}
            />
            <select className="po-select" style={{ width: 'auto', minInlineSize: 170 }} value={statusFilter} onChange={event => onStatusFilterChange(event.target.value as AcademyStatusFilter)}>
              <option value="all">{t('All statuses', 'كل الحالات')}</option>
              <option value="active">{labels.active}</option>
              <option value="due">{labels.due}</option>
              <option value="grace">{labels.grace}</option>
              <option value="no_plan">{t('No plan assigned', 'بلا خطة')}</option>
              <option value="setup">{t('Setup incomplete', 'الإعداد غير مكتمل')}</option>
              <option value="near_quota">{t('Near quota (≥80%)', 'قريب من الحد (≥80%)')}</option>
            </select>
          </div>

          {rows.length === 0 ? (
            <div className="po-empty">
              {overview.customers.length === 0
                ? t('No commercial academies yet.', 'لا توجد أكاديميات تجارية بعد.')
                : t('No academies match the current filter.', 'لا توجد أكاديميات مطابقة للتصفية الحالية.')}
            </div>
          ) : (
            <div className="po-table-scroll">
              <table className="po-table">
                <thead>
                  <tr>
                    <th>{t('Academy', 'الأكاديمية')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Quotas (Players)', 'الحصة (اللاعبون)')}</th>
                    <th>{t('Monthly price', 'السعر الشهري')}</th>
                    <th>{t('Due date', 'تاريخ الاستحقاق')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 6).map(item => {
                    const enr = enrichments[item.id];
                    const statusVal = item.status ?? enr?.status ?? null;
                    const priceVal = item.monthlyPrice ?? enr?.monthlyPrice ?? null;
                    const dueVal = item.dueOn ?? enr?.dueOn ?? null;
                    const playerCap = enr?.capacity?.resources.player;
                    const progCap = enr?.capacity?.resources.program;
                    const primaryCap = playerCap && (playerCap.effective ?? playerCap.base) ? playerCap : progCap;
                    return (
                      <tr
                        key={item.id}
                        className={`po-row-clickable${selectedId === item.id ? ' po-row-selected' : ''}`}
                        onClick={() => onInspectAcademy(item.id)}
                      >
                        <td>
                          <div className="po-academy-cell">
                            <span className="po-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
                            <div>
                              <div className="po-row-title"><bdi>{item.name}</bdi></div>
                              <div className="po-row-sub">
                                {item.planVersion !== null
                                  ? `${t('Offer v', 'عرض v')}${item.planVersion}`
                                  : item.setup ? t('No plan', 'بلا خطة') : t('Setup pending', 'الإعداد معلق')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`po-status-pill po-status-pill--${statusTone(statusVal)}`}>
                            {statusVal ? (labels[statusVal] ?? statusVal) : t('Unassigned', 'غير معيّن')}
                          </span>
                        </td>
                        <td>
                          <PlatformQuotaBar
                            used={primaryCap?.used}
                            limit={primaryCap?.effective ?? primaryCap?.base}
                            unlimitedLabel={t('No cap', 'بلا حد')}
                          />
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {priceVal !== null ? <bdi>{formatMoney(priceVal)}</bdi> : '—'}
                        </td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {dueVal ? <bdi>{dueVal}</bdi> : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="po-panel" aria-labelledby="po-overview-attention-title">
          <div className="po-panel-head">
            <div>
              <h2 id="po-overview-attention-title">{t('Needs attention', 'يتطلب الانتباه')}</h2>
              <p>{t('Pending payment claims and open platform invoices.', 'طلبات الدفع المعلّقة والفواتير المفتوحة.')}</p>
            </div>
            <button className="po-btn po-btn--sm" type="button" onClick={() => onNavigate('payment-review')}>{t('Queue', 'القائمة')}</button>
          </div>
          {attentionItems.length === 0 ? (
            <div className="po-empty">{t('All clear — no pending claims or overdue invoices.', 'كل شيء مستقر — لا توجد طلبات دفع أو فواتير متأخرة.')}</div>
          ) : (
            <div className="po-list">
              {attentionItems.map(item => (
                <div key={item.key} className="po-list-row">
                  <div style={{ minInlineSize: 0 }}>
                    <div className="po-row-title"><bdi>{item.title}</bdi></div>
                    <div className="po-row-sub">{item.meta}</div>
                  </div>
                  <button className="po-btn po-btn--sm" type="button" onClick={() => onOpenBilling(item.academy, 'invoices', item.invoiceId)}>
                    {item.badge}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
