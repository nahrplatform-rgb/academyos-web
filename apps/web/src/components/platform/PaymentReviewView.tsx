'use client';

import { formatMoney, type PaymentQueueFilter, type PlatformOverviewData } from './types';

type PaymentReviewViewProps = {
  t: (en: string, ar: string) => string;
  overview: PlatformOverviewData;
  queueFilter: PaymentQueueFilter;
  onQueueFilterChange: (filter: PaymentQueueFilter) => void;
  onOpenBilling: (academyId: string, invoiceId?: string) => void;
  onBackOverview: () => void;
};

export default function PaymentReviewView({
  t,
  overview,
  queueFilter,
  onQueueFilterChange,
  onOpenBilling,
  onBackOverview,
}: PaymentReviewViewProps) {
  const unit = t('fictional units', 'وحدة افتراضية');
  const showClaims = queueFilter === 'all' || queueFilter === 'claims';
  const showInvoices = queueFilter === 'all' || queueFilter === 'invoices';

  return (
    <>
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Receivables triage', 'فرز التحصيلات')}</span>
          <h1 className="po-title">{t('Payment review', 'مراجعة الدفع')}</h1>
          <p className="po-subtitle">
            {t('Pending bank payment claims and open invoices requiring a decision.', 'طلبات الدفع البنكية المعلّقة والفواتير المفتوحة التي تحتاج إلى قرار.')}
          </p>
        </div>
        <div className="po-header-actions">
          <div className="po-filter-pills" role="group" aria-label={t('Payment review filter', 'تصفية مراجعة الدفع')}>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'all'} onClick={() => onQueueFilterChange('all')}>
              {t('All', 'الكل')} ({overview.claims.length + overview.outstanding.length})
            </button>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'claims'} onClick={() => onQueueFilterChange('claims')}>
              {t('Pending claims', 'طلبات معلّقة')} ({overview.claims.length})
            </button>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'invoices'} onClick={() => onQueueFilterChange('invoices')}>
              {t('Outstanding invoices', 'فواتير غير مسددة')} ({overview.outstanding.length})
            </button>
          </div>
          <button className="po-btn po-btn--sm" type="button" onClick={onBackOverview}>{t('Back to overview', 'العودة للنظرة العامة')}</button>
        </div>
      </header>

      <div className={showClaims && showInvoices ? 'po-split-even' : undefined}>
        {showClaims && (
          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Pending payment claims', 'طلبات الدفع المعلّقة')}</h2>
                <p>{t('Verify proof and confirm or reject inside the academy billing record.', 'تحقق من الإثبات واقبل أو ارفض ضمن سجل فوترة الأكاديمية.')}</p>
              </div>
              <span className="po-status-pill po-status-pill--warn"><bdi>{overview.claims.length}</bdi></span>
            </div>
            {overview.claims.length === 0 ? (
              <div className="po-empty">{t('No payment claims waiting for review.', 'لا توجد طلبات دفع بانتظار المراجعة.')}</div>
            ) : (
              <div className="po-list">
                {overview.claims.map(claim => (
                  <div key={claim.id} className="po-list-row">
                    <div>
                      <div className="po-row-title"><bdi>{claim.name}</bdi></div>
                      <div className="po-row-sub">
                        <bdi>{formatMoney(claim.amount)}</bdi> {unit} · {t('Submitted', 'قُدّم')}: <bdi>{claim.submitted}</bdi>
                        {claim.prepaid ? ` · ${t('Prepaid', 'مسبق الدفع')}` : ''}
                      </div>
                    </div>
                    <button className="po-btn po-btn--primary po-btn--sm" type="button" onClick={() => onOpenBilling(claim.academy, claim.invoice)}>
                      {t('Review claim', 'مراجعة الطلب')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {showInvoices && (
          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Outstanding invoices', 'الفواتير غير المسددة')}</h2>
                <p>{t('Open commercial balances not yet settled.', 'الأرصدة التجارية المفتوحة غير المسددة بعد.')}</p>
              </div>
              <span className="po-status-pill po-status-pill--bad"><bdi>{overview.outstanding.length}</bdi></span>
            </div>
            {overview.outstanding.length === 0 ? (
              <div className="po-empty">{t('No outstanding invoices.', 'لا توجد فواتير غير مسددة.')}</div>
            ) : (
              <div className="po-list">
                {overview.outstanding.map(inv => (
                  <div key={inv.id} className="po-list-row">
                    <div>
                      <div className="po-row-title"><bdi>{inv.name}</bdi></div>
                      <div className="po-row-sub">
                        <bdi>{formatMoney(inv.amount)}</bdi> {unit} · {t('Due', 'الاستحقاق')}: <bdi>{inv.due}</bdi>
                      </div>
                    </div>
                    <button className="po-btn po-btn--sm" type="button" onClick={() => onOpenBilling(inv.academy, inv.id)}>
                      {t('Open invoice', 'فتح الفاتورة')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
