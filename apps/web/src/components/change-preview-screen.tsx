'use client';

import { Button } from './ui/controls';

type Locale = 'en' | 'ar';

type ChangePreview = {
  currentPlan: string;
  newPlan: string;
  changes: { dimension: string; from: string; to: string }[];
  chargeToday: number;
  nextRenewal: number;
  previousRenewal: number;
  renewalDate: string;
  effectiveOnPayment: boolean;
};

type Props = {
  locale: Locale;
  preview: ChangePreview;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
};

export default function ChangePreviewScreen({ locale, preview, onConfirm, onCancel, busy }: Props) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const formatMoney = (amount: number) => (amount / 100).toFixed(2);

  return (
    <section className="apex-plan-card apex-planning-card" aria-labelledby="change-preview-heading" style={{ maxWidth: '38rem', minWidth: 0 }}>
      <div className="apex-studio-title">
        <span className="apex-role-badge">{t('Plan change', 'تغيير الخطة')}</span>
        <h3 id="change-preview-heading" style={{ margin: 0 }}>{t('Change preview', 'معاينة التغيير')}</h3>
      </div>

      <div className="apex-compare">
        <div className="apex-focus-card" style={{ width: '100%' }}>
          <p style={{ margin: 0 }}>{t('Current', 'الحالي')}: <strong>{preview.currentPlan}</strong></p>
        </div>
        <div className="apex-focus-card" style={{ width: '100%' }}>
          <p style={{ margin: 0 }}>{t('New', 'الجديد')}: <strong>{preview.newPlan}</strong></p>
        </div>
      </div>

      <div style={{ display: 'grid', gap: '0.5rem' }}>
        <h4 style={{ margin: 0 }}>{t('What changes', 'ماذا يتغير')}</h4>
        <ul className="apex-checklist">
          {preview.changes.map((c, i) => (
            <li key={i} className="apex-checklist-row">
              <span className="apex-checklist-label">{c.dimension}</span>
              <span className="apex-checklist-meta"><bdi>{c.from}</bdi> → <bdi>{c.to}</bdi></span>
            </li>
          ))}
        </ul>
      </div>

      <div className="apex-settlement-card" style={{ display: 'grid', gap: '0.4rem' }}>
        <h4 style={{ margin: 0 }}>{t('Billing', 'الفوترة')}</h4>
        <p style={{ margin: 0 }}>{t('Due today (prorated)', 'مستحق اليوم (按比例)')}: <strong><bdi>{formatMoney(preview.chargeToday)}</bdi></strong></p>
        <p style={{ margin: 0 }}>{t('Next renewal', 'التجديد القادم')} (<bdi>{preview.renewalDate}</bdi>): <strong><bdi>{formatMoney(preview.nextRenewal)}</bdi></strong></p>
        {preview.nextRenewal !== preview.previousRenewal && (
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--muted)' }}>
            ({t('was', 'كان')} <bdi>{formatMoney(preview.previousRenewal)}</bdi>{t('/month', '/شهرياً')})
          </p>
        )}
        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--muted)' }}>
          {preview.effectiveOnPayment
            ? t('Effective: When payment is confirmed', 'ساري: عند تأكيد الدفع')
            : t('Effective: At next renewal', 'ساري: عند التجديد القادم')}
        </p>
      </div>

      <div className="journey-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <Button disabled={busy} onClick={onConfirm}>
          {t('Confirm & Pay', 'تأكيد والدفع')}
        </Button>
        <Button disabled={busy} onClick={onCancel}>
          {t('Cancel', 'إلغاء')}
        </Button>
      </div>
    </section>
  );
}
