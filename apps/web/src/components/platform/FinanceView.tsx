'use client';

import { formatMoney, type PlatformFinanceSummary } from './types';

type FinanceViewProps = {
  t: (en: string, ar: string) => string;
  finance: PlatformFinanceSummary | null;
  financeState: 'loading' | 'ready' | 'failed';
  onRetry: () => void;
};

export default function FinanceView({ t, finance, financeState, onRetry }: FinanceViewProps) {
  const unit = t('fictional units', 'وحدة افتراضية');

  return (
    <>
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Commercial ledger', 'السجل التجاري')}</span>
          <h1 className="po-title">{t('Platform finance', 'مالية المنصة')}</h1>
          <p className="po-subtitle">
            {t('Authoritative totals separated between contracted MRR, invoiced amounts, cash and credit.', 'المجاميع المعتمدة مفصولة بين الإيراد المتكرر والمفوتر والنقد والرصيد.')}
          </p>
        </div>
      </header>

      {financeState === 'loading' && (
        <div className="po-panel"><div className="po-empty" role="status">{t('Loading platform finance summary…', 'جارٍ تحميل ملخص مالية المنصة…')}</div></div>
      )}

      {financeState === 'failed' && (
        <div className="po-recovery" role="alert">
          <span>{t('Platform finance summary is unavailable.', 'ملخص مالية المنصة غير متاح.')}</span>
          <button className="po-btn po-btn--sm" type="button" onClick={onRetry}>{t('Try again', 'حاول مجدداً')}</button>
        </div>
      )}

      {financeState === 'ready' && finance && (
        <>
          <div className="po-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
            <div className="po-kpi-tile po-kpi-tile--lilac">
              <span className="po-kpi-label">{t('Net MRR', 'صافي الإيراد الشهري')}</span>
              <div className="po-kpi-value"><bdi>{formatMoney(finance.mrr.netMrr)}</bdi></div>
              <span className="po-kpi-sub">{finance.mrr.activeSubscriptions} {t('active subscriptions', 'اشتراك نشط')}</span>
            </div>
            <div className="po-kpi-tile po-kpi-tile--mint">
              <span className="po-kpi-label">{t('Confirmed cash', 'النقد المؤكد')}</span>
              <div className="po-kpi-value"><bdi>{formatMoney(finance.confirmedCashTotal)}</bdi></div>
              <span className="po-kpi-sub">{unit}</span>
            </div>
            <div className="po-kpi-tile po-kpi-tile--glacier">
              <span className="po-kpi-label">{t('Unpaid outstanding', 'المتبقي غير المدفوع')}</span>
              <div className="po-kpi-value"><bdi>{formatMoney(finance.unpaidOutstandingTotal)}</bdi></div>
              <span className="po-kpi-sub">{unit}</span>
            </div>
            <div className="po-kpi-tile po-kpi-tile--champagne">
              <span className="po-kpi-label">{t('Total invoiced', 'إجمالي المفوتر')}</span>
              <div className="po-kpi-value"><bdi>{formatMoney(finance.invoicedTotal)}</bdi></div>
              <span className="po-kpi-sub">{unit}</span>
            </div>
          </div>

          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Supporting totals', 'المجاميع المساندة')}</h2>
                <p>{t('Credits, refunds and financial record custody policy.', 'الأرصدة والاستردادات وسياسة الاحتفاظ بالسجلات المالية.')}</p>
              </div>
            </div>
            <div className="po-panel-body">
              <div className="po-kv-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Applied to invoices', 'المخصص للفواتير')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.appliedToInvoicesTotal)}</bdi> {unit}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Unapplied credit', 'الرصيد غير المخصص')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.unappliedCreditRemaining)}</bdi> {unit}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Refunded', 'المسترد')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.refundedTotal)}</bdi> {unit}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Financial retention', 'مدة الاحتفاظ المالي')}</div>
                  <div className="po-kv-value"><bdi>{finance.financialRetentionYears}</bdi> {t('years', 'سنوات')}</div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
