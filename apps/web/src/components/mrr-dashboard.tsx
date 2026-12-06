'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from './ui/controls';

type Locale = 'en' | 'ar';

type MrrData = {
  mrr: number;
  arr: number;
  newMrr: number;
  expansionMrr: number;
  reactivationMrr: number;
  contractionMrr: number;
  churnedMrr: number;
  netMrrChange: number;
  payingAcademies: number;
  freeAcademies: number;
  demoAcademies: number;
  totalAcademies: number;
};

type Props = { locale: Locale };

export default function MrrDashboard({ locale }: Props) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const formatMoney = (amount: number) => (amount / 100).toFixed(2);
  const [data, setData] = useState<MrrData | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      // In production, this would fetch from the API
      // For now, show placeholder data
      setData({
        mrr: 0, arr: 0, newMrr: 0, expansionMrr: 0,
        reactivationMrr: 0, contractionMrr: 0, churnedMrr: 0,
        netMrrChange: 0, payingAcademies: 0, freeAcademies: 0,
        demoAcademies: 0, totalAcademies: 0,
      });
    } finally { setBusy(false); }
  }, []);

  // Loading remote dashboard data is an external synchronization effect.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  if (!data) return <p role="status">{t('Loading…', 'جارٍ التحميل…')}</p>;

  return (
    <div style={{ display: 'grid', gap: '1rem', minWidth: 0 }}>
      <header className="apex-commercial-hero apex-studio-head">
        <div className="apex-studio-title">
          <span className="apex-role-badge">{t('Platform finance', 'مالية المنصة')}</span>
          <h2>{t('Revenue overview', 'نظرة عامة على الإيرادات')}</h2>
        </div>
        <Button onClick={() => void load()} disabled={busy}>
          {t('Refresh', 'تحديث')}
        </Button>
      </header>

      <section className="apex-planning-card" aria-label={t('Revenue overview', 'نظرة عامة على الإيرادات')}>
        <div className="apex-mrr-strip apex-kpi-strip">
          <div className="apex-focus-card" style={{ width: '100%' }}>
            <span>{t('MRR', 'الإيرادات الشهرية المتكررة')}</span>
            <strong style={{ fontSize: '1.5rem' }}><bdi>{formatMoney(data.mrr)}</bdi></strong>
          </div>
          <div className="apex-focus-card" style={{ width: '100%' }}>
            <span>{t('ARR', 'الإيرادات السنوية المتكررة')}</span>
            <strong style={{ fontSize: '1.5rem' }}><bdi>{formatMoney(data.arr)}</bdi></strong>
          </div>
          <div className="apex-focus-card" style={{ width: '100%' }}>
            <span>{t('Net MRR change', 'صافي تغيير الإيرادات')}</span>
            <strong style={{ fontSize: '1.5rem', color: data.netMrrChange >= 0 ? 'var(--green)' : 'var(--red)' }}>
              <bdi>{data.netMrrChange >= 0 ? '+' : ''}{formatMoney(data.netMrrChange)}</bdi>
            </strong>
          </div>
        </div>
      </section>

      <div className="apex-commercial-grid apex-compare">
        <section className="apex-planning-card">
          <h2>{t('MRR movement', 'حركة الإيرادات')}</h2>
          <ul className="apex-checklist">
            <li className="apex-checklist-row is-ready">
              <span className="apex-checklist-label">{t('New MRR', 'إيرادات جديدة')}</span>
              <span className="apex-checklist-meta"><bdi>+{formatMoney(data.newMrr)}</bdi></span>
            </li>
            <li className="apex-checklist-row is-ready">
              <span className="apex-checklist-label">{t('Expansion MRR', 'إيرادات التوسع')}</span>
              <span className="apex-checklist-meta"><bdi>+{formatMoney(data.expansionMrr)}</bdi></span>
            </li>
            <li className="apex-checklist-row is-ready">
              <span className="apex-checklist-label">{t('Reactivation MRR', 'إيرادات إعادة التفعيل')}</span>
              <span className="apex-checklist-meta"><bdi>+{formatMoney(data.reactivationMrr)}</bdi></span>
            </li>
            <li className="apex-checklist-row is-warning">
              <span className="apex-checklist-label">{t('Contraction MRR', 'إيرادات الانكماش')}</span>
              <span className="apex-checklist-meta"><bdi>-{formatMoney(data.contractionMrr)}</bdi></span>
            </li>
            <li className="apex-checklist-row is-blocked">
              <span className="apex-checklist-label">{t('Churned MRR', 'إيرادات الإلغاء')}</span>
              <span className="apex-checklist-meta"><bdi>-{formatMoney(data.churnedMrr)}</bdi></span>
            </li>
          </ul>
        </section>

        <section className="apex-planning-card">
          <h2>{t('Academy counts', 'عدد الأكاديميات')}</h2>
          <div className="apex-kpi-strip">
            <div>
              <span>{t('Paying', 'مدفوعة')}</span>
              <strong style={{ fontSize: '1.5rem' }}>{data.payingAcademies}</strong>
            </div>
            <div>
              <span>{t('Free', 'مجانية')}</span>
              <strong style={{ fontSize: '1.5rem' }}>{data.freeAcademies}</strong>
            </div>
            <div>
              <span>{t('Demo', 'تجريبية')}</span>
              <strong style={{ fontSize: '1.5rem' }}>{data.demoAcademies}</strong>
            </div>
            <div>
              <span>{t('Total', 'الإجمالي')}</span>
              <strong style={{ fontSize: '1.5rem' }}>{data.totalAcademies}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
