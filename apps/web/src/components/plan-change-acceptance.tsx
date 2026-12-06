'use client';

import { useState } from 'react';
import { Button } from './ui/controls';

type Locale = 'en' | 'ar';

type ChangeType = 'price_increase' | 'limit_decrease' | 'feature_removal' | 'plan_deprecation';

type Props = {
  locale: Locale;
  changeType: ChangeType;
  currentValue: string;
  newValue: string;
  effectiveDate: string;
  onAccept: () => void;
  onDecline: () => void;
  busy: boolean;
};

export default function PlanChangeAcceptance({ locale, changeType, currentValue, newValue, effectiveDate, onAccept, onDecline, busy }: Props) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const [acknowledged, setAcknowledged] = useState(false);

  const titles: Record<ChangeType, { en: string; ar: string }> = {
    price_increase: { en: 'Price increase notice', ar: 'إشعار زيادة السعر' },
    limit_decrease: { en: 'Limit decrease notice', ar: 'إشعار تقليل الحد' },
    feature_removal: { en: 'Feature removal notice', ar: 'إشعار إزالة ميزة' },
    plan_deprecation: { en: 'Plan deprecation notice', ar: 'إشعار إيقاف خطة' },
  };

  const descriptions: Record<ChangeType, { en: string; ar: string }> = {
    price_increase: { en: 'Your plan price will change. Review the new price before it takes effect.', ar: 'سيتغير سعر خطتك. راجع السعر الجديد قبل أن يصبح ساري المفعول.' },
    limit_decrease: { en: 'Your plan limit will decrease. You may need to reduce usage or upgrade.', ar: 'سيقل حد خطتك. قد تحتاج إلى تقليل الاستخدام أو الترقية.' },
    feature_removal: { en: 'A feature will be removed from your plan. Existing access is grandfathered.', ar: 'ستتم إزالة ميزة من خطتك. يُحتفظ بالوصول الحالي.' },
    plan_deprecation: { en: 'Your plan is being phased out. Migrate to a new plan.', ar: 'خطتك قيد الإيقاف. انتقل إلى خطة جديدة.' },
  };

  return (
    <section className="apex-planning-card apex-plan-card" style={{ maxWidth: '38rem', minWidth: 0 }}>
      <div className="apex-recovery-panel">
        <span className="apex-role-badge">{t('Action required', 'إجراء مطلوب')}</span>
        <h3 style={{ margin: 0 }}>{t(titles[changeType].en, titles[changeType].ar)}</h3>
        <p style={{ margin: 0 }}>{t(descriptions[changeType].en, descriptions[changeType].ar)}</p>
      </div>

      <div className="apex-compare">
        <div className="apex-focus-card" style={{ width: '100%' }}>
          <p style={{ margin: 0 }}>{t('Current', 'الحالي')}: <strong>{currentValue}</strong></p>
        </div>
        <div className="apex-focus-card" style={{ width: '100%' }}>
          <p style={{ margin: 0 }}>{t('New', 'الجديد')}: <strong>{newValue}</strong></p>
        </div>
      </div>

      <p style={{ margin: 0 }}>{t('Effective date', 'تاريخ السريان')}: <bdi>{effectiveDate}</bdi></p>

      <label className="apex-checklist-row" style={{ cursor: 'pointer' }}>
        <span>
          <input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} />
          {' '}{t('I understand and accept this change', 'أفهم وأقبل هذا التغيير')}
        </span>
      </label>

      <div className="journey-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <Button disabled={busy || !acknowledged} onClick={onAccept}>
          {t('Accept', 'قبول')}
        </Button>
        <Button disabled={busy} onClick={onDecline}>
          {t('Decline', 'رفض')}
        </Button>
      </div>

      {!acknowledged && <p style={{ fontSize: '0.875rem', color: 'var(--muted)', margin: 0 }}>
        {t('You must acknowledge the change before accepting.', 'يجب الإقرار بالتغيير قبل القبول.')}
      </p>}
    </section>
  );
}
