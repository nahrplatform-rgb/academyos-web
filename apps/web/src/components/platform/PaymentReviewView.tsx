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
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="po-header">
        <div className="po-header-copy">
          <h1 className="po-title">{t('Payment review', 'مراجعة الدفع')}</h1>
          <p className="po-subtitle">
            {t(
              'Pending bank transfer proofs awaiting your decision, followed by open commercial invoices.',
              'إثباتات التحويل البنكي بانتظار قرارك، تليها الفواتير التجارية المفتوحة.',
            )}
          </p>
        </div>
        <div className="po-header-actions">
          <div className="po-filter-pills" role="group" aria-label={t('Payment review filter', 'تصفية مراجعة الدفع')}>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'all'} onClick={() => onQueueFilterChange('all')}>
              {t('All', 'الكل')} ({overview.claims.length + overview.outstanding.length})
            </button>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'claims'} onClick={() => onQueueFilterChange('claims')}>
              {t('Pending proofs', 'إثباتات معلّقة')} ({overview.claims.length})
            </button>
            <button type="button" className="po-filter-pill" aria-pressed={queueFilter === 'invoices'} onClick={() => onQueueFilterChange('invoices')}>
              {t('Open invoices', 'فواتير مفتوحة')} ({overview.outstanding.length})
            </button>
          </div>
          <button className="po-btn po-btn--sm" type="button" onClick={onBackOverview}>
            {t('Back to overview', 'العودة للنظرة العامة')}
          </button>
        </div>
      </header>

      {showClaims && (
        <section className="po-panel">
          <div className="po-panel-head">
            <div>
              <h2>{t('Pending payment proofs', 'إثباتات الدفع المعلّقة')}</h2>
              <p>
                {t(
                  'Open an academy record to inspect the transfer image beside the invoice and accept or reject with a required reason.',
                  'افتح سجل الأكاديمية لمعاينة صورة التحويل بجانب الفاتورة ثم القبول أو الرفض مع سبب مطلوب.',
                )}
              </p>
            </div>
            <span className="po-status-pill po-status-pill--warn"><bdi>{overview.claims.length}</bdi></span>
          </div>
          {overview.claims.length === 0 ? (
            <div className="po-empty">{t('No payment proofs waiting for review.', 'لا توجد إثباتات دفع بانتظار المراجعة.')}</div>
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
                    {t('Inspect & decide', 'معاينة واتخاذ قرار')}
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
              <h2>{t('Open invoices', 'الفواتير المفتوحة')}</h2>
              <p>
                {t(
                  'Issued commercial invoices still awaiting payment proof or settlement.',
                  'فواتير تجارية صادرة ما زالت بانتظار إثبات الدفع أو التسوية.',
                )}
              </p>
            </div>
            <span className="po-status-pill po-status-pill--bad"><bdi>{overview.outstanding.length}</bdi></span>
          </div>
          {overview.outstanding.length === 0 ? (
            <div className="po-empty">{t('No open invoices.', 'لا توجد فواتير مفتوحة.')}</div>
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
                    {t('Open billing', 'فتح الفوترة')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
