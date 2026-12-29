'use client';

import Link from 'next/link';
import PlatformQuotaBar from './PlatformQuotaBar';
import {
  academyInitials,
  formatMoney,
  isNearQuota,
  statusTone,
  type AcademyEnrichment,
  type AcademyStatusFilter,
  type PlatformOverviewData,
} from './types';

type AcademiesViewProps = {
  locale: string;
  t: (en: string, ar: string) => string;
  labels: Record<string, string>;
  overview: PlatformOverviewData;
  enrichments: Record<string, AcademyEnrichment>;
  query: string;
  onQueryChange: (val: string) => void;
  statusFilter: AcademyStatusFilter;
  onStatusFilterChange: (val: AcademyStatusFilter) => void;
  selectedId: string | null;
  onInspectAcademy: (id: string) => void;
  onOpenBilling: (id: string) => void;
};

export default function AcademiesView({
  locale,
  t,
  labels,
  overview,
  enrichments,
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  selectedId,
  onInspectAcademy,
  onOpenBilling,
}: AcademiesViewProps) {
  const q = query.trim().toLowerCase();
  const rows = overview.customers.filter(item => {
    if (q && !item.name.toLowerCase().includes(q)) return false;
    const enr = enrichments[item.id];
    const st = item.status ?? enr?.status ?? null;
    if (statusFilter === 'all') return true;
    if (statusFilter === 'setup') return !item.setup && !st;
    if (statusFilter === 'no_plan') return item.setup && !st;
    if (statusFilter === 'near_quota') return isNearQuota(enr?.capacity);
    return st === statusFilter;
  });

  const filters: [AcademyStatusFilter, string][] = [
    ['all', t('All', 'الكل')],
    ['active', labels.active],
    ['due', labels.due],
    ['grace', labels.grace],
    ['no_plan', t('No plan', 'بلا خطة')],
    ['near_quota', t('Near quota (≥80%)', 'قريب من الحد (≥80%)')],
  ];

  return (
    <>
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Commercial directory', 'الدليل التجاري')}</span>
          <h1 className="po-title">{t('Academies & subscriptions', 'الأكاديميات والاشتراكات')}</h1>
          <p className="po-subtitle">
            {t('Every academy, its live quotas, billing terms and quick drill-down.', 'كل أكاديمية وحصصها المباشرة وشروط فوترتها والوصول السريع لسجلها.')}
          </p>
        </div>
        <div className="po-header-actions">
          <Link className="po-btn po-btn--primary" href={`/${locale}/platform`}>{t('Create academy / Admission', 'إنشاء أكاديمية / القبول')}</Link>
        </div>
      </header>

      <section className="po-panel">
        <div className="po-toolbar">
          <div className="po-filter-pills" role="group" aria-label={t('Filter academies', 'تصفية الأكاديميات')}>
            {filters.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="po-filter-pill"
                aria-pressed={statusFilter === key}
                onClick={() => onStatusFilterChange(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="po-input"
            placeholder={t('Search listed academies…', 'بحث في الأكاديميات…')}
            value={query}
            onChange={event => onQueryChange(event.target.value)}
            style={{ maxInlineSize: 260 }}
          />
        </div>

        {rows.length === 0 ? (
          <div className="po-empty">{t('No academies match your filter.', 'لا توجد أكاديميات مطابقة للتصفية.')}</div>
        ) : (
          <div className="po-table-scroll">
            <table className="po-table">
              <thead>
                <tr>
                  <th>{t('Academy', 'الأكاديمية')}</th>
                  <th>{t('Status', 'الحالة')}</th>
                  <th>{t('Players quota', 'حصة اللاعبين')}</th>
                  <th>{t('Programs quota', 'حصة البرامج')}</th>
                  <th>{t('Monthly price', 'السعر الشهري')}</th>
                  <th>{t('Due date', 'تاريخ الاستحقاق')}</th>
                  <th>{t('Action', 'إجراء')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(item => {
                  const enr = enrichments[item.id];
                  const st = item.status ?? enr?.status ?? null;
                  const price = item.monthlyPrice ?? enr?.monthlyPrice ?? null;
                  const due = item.dueOn ?? enr?.dueOn ?? null;
                  const players = enr?.capacity?.resources.player;
                  const programs = enr?.capacity?.resources.program;
                  return (
                    <tr
                      key={item.id}
                      data-academy-id={item.id}
                      className={`po-row-clickable${selectedId === item.id ? ' po-row-selected' : ''}`}
                      onClick={() => onInspectAcademy(item.id)}
                    >
                      <td>
                        <div className="po-academy-cell">
                          <span className="po-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
                          <div>
                            <div className="po-row-title"><bdi>{item.name}</bdi></div>
                            <div className="po-row-sub">
                              {item.planVersion !== null ? `${t('Offer version', 'إصدار العرض')} ${item.planVersion}` : t('No plan assigned', 'بلا خطة')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`po-status-pill po-status-pill--${statusTone(st)}`}>
                          {st ? (labels[st] ?? st) : t('Unassigned', 'غير معيّن')}
                        </span>
                      </td>
                      <td>
                        <PlatformQuotaBar used={players?.used} limit={players?.effective ?? players?.base} unlimitedLabel={t('No cap', 'بلا حد')} />
                      </td>
                      <td>
                        <PlatformQuotaBar used={programs?.used} limit={programs?.effective ?? programs?.base} unlimitedLabel={t('No cap', 'بلا حد')} />
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {price !== null ? <bdi>{formatMoney(price)}</bdi> : '—'}
                      </td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {due ? <bdi>{due}</bdi> : '—'}
                      </td>
                      <td onClick={event => event.stopPropagation()}>
                        <button className="po-btn po-btn--sm" type="button" onClick={() => onOpenBilling(item.id)}>
                          {t('Billing', 'الفوترة')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
