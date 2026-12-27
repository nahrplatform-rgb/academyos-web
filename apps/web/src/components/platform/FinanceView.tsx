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
    <div style={{ display: 'grid', gap: 18 }}>
      <header className="po-header">
        <div className="po-header-copy">
          <h1 className="po-title">{t('Platform finance', 'مالية المنصة')}</h1>
          <p className="po-subtitle">
            {t(
              'Portfolio totals separated by what each number measures: unpaid balances, confirmed cash, invoiced obligations, and active plan value.',
              'مجاميع المحفظة مفصولة حسب ما يقيسه كل رقم: الأرصدة غير المدفوعة، النقد المؤكد، الفواتير الصادرة، وقيمة الخطط النشطة.',
            )}
          </p>
        </div>
      </header>

      {financeState === 'loading' && (
        <div className="po-panel">
          <div className="po-empty" role="status">{t('Loading platform finance summary…', 'جارٍ تحميل ملخص مالية المنصة…')}</div>
        </div>
      )}

      {financeState === 'failed' && (
        <div className="po-recovery" role="alert">
          <span>{t('Platform finance summary is unavailable.', 'ملخص مالية المنصة غير متاح.')}</span>
          <button className="po-btn po-btn--sm" type="button" onClick={onRetry}>{t('Try again', 'حاول مجدداً')}</button>
        </div>
      )}

      {financeState === 'ready' && finance && (
        <>
          <div className="po-kpi-grid" aria-label={t('Platform finance headline totals', 'المجاميع الرئيسية لمالية المنصة')}>
            <div className="po-kpi-card" style={{ borderBlockEnd: '3px solid var(--po-bad, #dc2626)' }}>
              <div className="po-kpi-label">{t('Unpaid outstanding', 'المتبقي غير المدفوع')}</div>
              <div className="po-kpi-val"><bdi>{formatMoney(finance.unpaidOutstandingTotal)}</bdi></div>
              <div className="po-kpi-sub">{unit} · {t('Open invoice balances awaiting settlement', 'أرصدة فواتير مفتوحة بانتظار التسوية')}</div>
            </div>

            <div className="po-kpi-card" style={{ borderBlockEnd: '3px solid var(--po-ok, #16a34a)' }}>
              <div className="po-kpi-label">{t('Confirmed cash', 'النقد المؤكد')}</div>
              <div className="po-kpi-val"><bdi>{formatMoney(finance.confirmedCashTotal)}</bdi></div>
              <div className="po-kpi-sub">{unit} · {t('Verified receipts (pending proofs excluded)', 'المقبوضات المؤكدة (لا تشمل الإثباتات المعلّقة)')}</div>
            </div>

            <div className="po-kpi-card">
              <div className="po-kpi-label">{t('Total invoiced', 'إجمالي المفوتر')}</div>
              <div className="po-kpi-val"><bdi>{formatMoney(finance.invoicedTotal)}</bdi></div>
              <div className="po-kpi-sub">{unit} · {t('Issued commercial invoices in scope', 'الفواتير التجارية الصادرة ضمن النطاق')}</div>
            </div>

            <div className="po-kpi-card">
              <div className="po-kpi-label">{t('Active monthly plan value', 'قيمة الخطط الشهرية النشطة')}</div>
              <div className="po-kpi-val"><bdi>{formatMoney(finance.mrr.netMrr)}</bdi></div>
              <div className="po-kpi-sub">
                {unit} · <bdi>{finance.mrr.activeSubscriptions}</bdi> {t('active non-demo subscriptions', 'اشتراك نشط غير تجريبي')}
              </div>
            </div>
          </div>

          <section className="po-panel">
            <div className="po-panel-head">
              <div>
                <h2>{t('Allocations, credits & refunds', 'التخصيصات والأرصدة والاستردادات')}</h2>
                <p>
                  {t(
                    'Explains how confirmed cash maps to invoices, remaining credit balances, and recorded external refunds.',
                    'يوضّح كيف يرتبط النقد المؤكد بالفواتير والأرصدة المتبقية والاستردادات الخارجية المسجلة.',
                  )}
                </p>
              </div>
            </div>
            <div className="po-panel-body">
              <div className="po-kv-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Applied to invoices', 'المخصص للفواتير')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.appliedToInvoicesTotal)}</bdi> {unit}</div>
                  <div className="po-row-sub">{t('Cash + credit allocated against invoices', 'نقد ورصيد مخصص لسداد الفواتير')}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Unapplied credit', 'الرصيد غير المخصص')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.unappliedCreditRemaining)}</bdi> {unit}</div>
                  <div className="po-row-sub">{t('Available to allocate to future open invoices', 'متاح للتخصيص على فواتير مفتوحة لاحقاً')}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Recorded refunds', 'الاستردادات المسجلة')}</div>
                  <div className="po-kv-value"><bdi>{formatMoney(finance.refundedTotal)}</bdi> {unit}</div>
                  <div className="po-row-sub">{t('External manual refunds logged in ledger', 'استردادات يدوية خارجية مسجلة بالدفتر')}</div>
                </div>
                <div className="po-kv">
                  <div className="po-kv-label">{t('Financial retention policy', 'سياسة الاحتفاظ المالي')}</div>
                  <div className="po-kv-value"><bdi>{finance.financialRetentionYears}</bdi> {t('years', 'سنوات')}</div>
                  <div className="po-row-sub">{t('Minimum ledger custody window', 'الحد الأدنى لمدة حفظ السجلات المالية')}</div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
