'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from './ui/controls';

type Customer = { id: string; name: string; setup: boolean; planVersion: number | null; status: string | null; periodEnd: string | null };
type Outstanding = { id: string; academy: string; name: string; due: string; amount: number; prepaid: boolean };
type Claim = { id: string; invoice: string; academy: string; name: string; submitted: string; amount: number; prepaid: boolean };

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

export default function PlatformOwnerCommercialOverview({ data, base, t, labels, read }: {
  data: CommercialOverview;
  base: string;
  t: (en: string, ar: string) => string;
  labels: Record<string, string>;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
}) {
  const sectionStyle = { minInlineSize: 0 };
  const rowsStyle = { listStyle: 'none', margin: 0, padding: 0 };
  const rowStyle = { display: 'flex', flexWrap: 'wrap' as const, alignItems: 'baseline', justifyContent: 'space-between', gap: '0.25rem 1rem', paddingBlock: '0.5rem', borderBlockEnd: '1px solid var(--line)', overflowWrap: 'anywhere' as const };
  const open = (academy: string, invoice?: string) =>
    `${base}?academy=${academy}${invoice ? `&invoice=${invoice}` : ''}#academy-billing`;
  const counts = [
    [t('Academies', 'الأكاديميات'), data.customerCount, '#commercial-customers'],
    [t('Active subscriptions', 'الاشتراكات النشطة'), data.activeCount, null],
    [t('Outstanding invoices', 'الفواتير غير المسددة'), data.outstandingCount, '#commercial-invoices'],
    [t('Claims to review', 'طلبات الدفع للمراجعة'), data.pendingCount, '#commercial-claims'],
  ] as const;
  const amount = (minor: number) => (minor / 100).toFixed(2);
  const auditLabels: Record<string, string> = {
    'platform_commerce.catalog_save': t('Catalog draft saved', 'حُفظت مسودة الكتالوج'),
    'platform_commerce.catalog_publish': t('Catalog version published', 'نُشر إصدار الكتالوج'),
    'platform_commerce.catalog_retire': t('Catalog version retired', 'أُوقف إصدار الكتالوج'),
    'platform_prepaid.issue': t('Invoice issued', 'أُصدرت فاتورة'),
    'platform_prepaid.claim': t('Payment claim submitted', 'قُدّم طلب دفع'),
    'platform_prepaid.review': t('Payment claim reviewed', 'رُوجع طلب الدفع'),
    'platform_prepaid.recovery': t('Original operation checked', 'تم التحقق من العملية الأصلية'),
  };
  const [financeOpen, setFinanceOpen] = useState(true);
  return <div style={{ display: 'grid', gap: '1rem' }}>
    <nav aria-label={t('Commercial sections', 'أقسام الإدارة التجارية')} className="apex-tabs" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
      <a href="#commercial-finance">{t('Platform finance', 'مالية المنصة')}</a>
      <a href="#commercial-claims">{t('Payment review', 'مراجعة الدفع')}</a>
      <a href="#commercial-customers">{t('Customers', 'العملاء')}</a>
      <a href="#commercial-catalog">{t('Catalog', 'الكتالوج')}</a>
      <a href="#commercial-demos">{t('Demos', 'العروض التجريبية')}</a>
      <a href="#commercial-audit">{t('Commercial audit', 'التدقيق التجاري')}</a>
    </nav>
    <dl className="apex-kpi-strip" style={{ marginBlock: 0 }}>{counts.map(([label, count, target]) =>
      <div key={label}>
        <dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{target ? <a href={target}>{label}</a> : label}</dt>
        <dd style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: 680 }}>{count}</dd>
      </div>)}
    </dl>
    <div className="apex-commercial-grid apex-compare">
      <section id="commercial-claims" aria-labelledby="commercial-claims-title" className="apex-settlement-card" style={sectionStyle}>
        <h2 id="commercial-claims-title">{t('Payment review', 'مراجعة الدفع')}</h2>
        {data.claims.length === 0
          ? <p>{t('No claims awaiting review.', 'لا توجد طلبات تنتظر المراجعة.')}</p>
          : <ul style={rowsStyle}>{data.claims.map(item => <li key={item.id} style={rowStyle}>
            <a href={open(item.academy, item.prepaid ? item.invoice : undefined)} aria-label={t(`Review payment for ${item.name}`, `مراجعة دفعة ${item.name}`)}><bdi>{item.name}</bdi></a>
            <span><bdi>{amount(item.amount)}</bdi> · <bdi>{item.submitted}</bdi></span>
          </li>)}</ul>}
        {data.pendingCount > data.claims.length && <p>{t(`Showing ${data.claims.length} of ${data.pendingCount} claims.`, `عرض ${data.claims.length} من ${data.pendingCount} طلباً.`)}</p>}
      </section>
      <section id="commercial-invoices" aria-labelledby="commercial-invoices-title" className="apex-settlement-card" style={sectionStyle}>
        <h2 id="commercial-invoices-title">{t('Outstanding invoices', 'الفواتير غير المسددة')}</h2>
        {data.outstanding.length === 0
          ? <p>{t('No outstanding invoices.', 'لا توجد فواتير غير مسددة.')}</p>
          : <ul style={rowsStyle}>{data.outstanding.map(item => <li key={item.id} style={rowStyle}>
            <a href={open(item.academy, item.prepaid ? item.id : undefined)} aria-label={t(`Open invoice for ${item.name}`, `فتح فاتورة ${item.name}`)}><bdi>{item.name}</bdi></a>
            <span><bdi>{amount(item.amount)}</bdi> · <bdi>{item.due}</bdi></span>
          </li>)}</ul>}
        {data.outstandingCount > data.outstanding.length && <p>{t(`Showing ${data.outstanding.length} of ${data.outstandingCount} invoices.`, `عرض ${data.outstanding.length} من ${data.outstandingCount} فاتورة.`)}</p>}
      </section>
    </div>
    <section id="commercial-customers" aria-labelledby="commercial-customers-title" className="apex-planning-card" style={sectionStyle}>
      <h2 id="commercial-customers-title">{t('Customers and subscriptions', 'العملاء والاشتراكات')}</h2>
      {data.customers.length === 0
        ? <p>{t('No academies to show.', 'لا توجد أكاديميات للعرض.')}</p>
        : <ul style={rowsStyle}>{data.customers.map(item => <li key={item.id} style={rowStyle}>
          <a href={open(item.id)}><bdi>{item.name}</bdi></a>
          <span>{item.status ? labels[item.status] ?? item.status
            : item.setup ? t('No plan assigned', 'لم تُعيَّن خطة') : t('Setup incomplete', 'الإعداد غير مكتمل')}
            {item.planVersion !== null && <> · {t('Version', 'الإصدار')} <bdi>{item.planVersion}</bdi></>}
            {item.periodEnd && <> · <bdi>{item.periodEnd}</bdi></>}
          </span>
        </li>)}</ul>}
      {data.customerCount > data.customers.length && <p>{t(`Showing ${data.customers.length} of ${data.customerCount} academies. Find another academy below.`,
        `عرض ${data.customers.length} من ${data.customerCount} أكاديمية. اختر أكاديمية أخرى أدناه.`)}</p>}
    </section>
    <div className="apex-plan-card">
      <p style={{ margin: 0 }}>{t('Demos', 'العروض التجريبية')} · {t('Active', 'نشطة')} <bdi>{data.demos.active}</bdi> · {t('Held', 'موقوفة')} <bdi>{data.demos.held}</bdi> · {t('Deleted', 'محذوفة')} <bdi>{data.demos.deleted}</bdi></p>
    </div>
    <details id="commercial-finance" className="apex-settlement-card" open={financeOpen} onToggle={event => setFinanceOpen(event.currentTarget.open)}>
      <summary>{t('Platform finance', 'مالية المنصة')}</summary>
      {financeOpen && <CommercialFinance amount={amount} t={t} read={read} />}
    </details>
    <details id="commercial-audit" className="apex-settlement-card" open>
      <summary>{t('Recent commercial activity', 'النشاط التجاري الأخير')}</summary>
      <CommercialAudit base={base} labels={auditLabels} t={t} read={read} />
    </details>
  </div>;
}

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

function CommercialFinance({ amount, t, read }: {
  amount: (minor: number) => string;
  t: (en: string, ar: string) => string;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
}) {
  const [summary, setSummary] = useState<PlatformFinanceSummary | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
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
  }, [read]);

  if (state === 'loading') return <p role="status">{t('Loading platform finance summary…', 'جارٍ تحميل ملخص مالية المنصة…')}</p>;
  if (state === 'failed' || !summary) return <p role="alert">{t('Platform finance summary is unavailable.', 'ملخص مالية المنصة غير متاح.')}</p>;

  const metrics: [string, string][] = [
    [
      t('Net MRR', 'صافي الإيراد الشهري المتكرر'),
      `${amount(summary.mrr.netMrr)} (${summary.mrr.activeSubscriptions} ${t('active subscriptions', 'اشتراك نشط')})`,
    ],
    [t('Invoiced', 'المفوتر'), amount(summary.invoicedTotal)],
    [t('Confirmed cash', 'النقد المؤكد'), amount(summary.confirmedCashTotal)],
    [t('Applied to invoices', 'المخصص للفواتير'), amount(summary.appliedToInvoicesTotal)],
    [t('Unapplied credit', 'الرصيد غير المخصص'), amount(summary.unappliedCreditRemaining)],
    [t('Refunded', 'المسترد'), amount(summary.refundedTotal)],
    [t('Unpaid outstanding', 'المتبقي غير المدفوع'), amount(summary.unpaidOutstandingTotal)],
    [t('Financial retention', 'مدة الاحتفاظ المالي'), `${summary.financialRetentionYears} ${t('years', 'سنوات')}`],
  ];

  return <div style={{ display: 'grid', gap: '0.75rem', paddingBlockStart: '0.5rem' }}>
    <p style={{ margin: 0 }}>{t('Totals are separated and do not mix invoiced amounts, confirmed cash, unapplied credits, or refunds.', 'المجاميع مفصولة بدقة ولا تخلط بين المفوتر والنقد المؤكد والأرصدة غير المخصصة والاستردادات.')}</p>
    <dl className="apex-mrr-strip apex-kpi-strip" style={{ marginBlock: 0 }}>
      {metrics.map(([label, value]) => <div key={label}>
        <dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{label}</dt>
        <dd style={{ margin: '0.25rem 0 0', fontSize: '1.1rem', fontWeight: 650 }}><bdi>{value}</bdi></dd>
      </div>)}
    </dl>
  </div>;
}

type AuditItem = { id: string; event: string; at: string; academy: string | null; academyName: string | null; operation: string };

function CommercialAudit({ base, labels, t, read }: {
  base: string;
  labels: Record<string, string>;
  t: (en: string, ar: string) => string;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
}) {
  const [page, setPage] = useState<{ before: number | null; items: AuditItem[]; nextBefore: number | null; total: number }>({ before: null, items: [], nextBefore: null, total: 0 });
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const load = useCallback((before: number | null) => {
    setState('loading');
    void read<{ items: AuditItem[]; nextBefore: number | null; total: number }>({ action: 'commercial_audit', ...(before === null ? {} : { before }) }).then(
      result => {
        if (!Array.isArray(result.items)) { setState('failed'); return; }
        setPage({ before, items: result.items, nextBefore: result.nextBefore, total: result.total });
        setState('ready');
      },
      () => setState('failed'),
    );
  }, [read]);
  useEffect(() => {
    let live = true;
    void read<{ items: AuditItem[]; nextBefore: number | null; total: number }>({ action: 'commercial_audit' }).then(
      result => {
        if (!live) return;
        if (!Array.isArray(result.items)) { setState('failed'); return; }
        setPage({ before: null, items: result.items, nextBefore: result.nextBefore, total: result.total });
        setState('ready');
      },
      () => { if (live) setState('failed'); },
    );
    return () => { live = false; };
  }, [read]);
  const rowsStyle = { listStyle: 'none', margin: 0, padding: 0 };
  const rowStyle = { display: 'flex', flexWrap: 'wrap' as const, alignItems: 'baseline', justifyContent: 'space-between', gap: '0.25rem 1rem', paddingBlock: '0.5rem', borderBlockEnd: '1px solid var(--line)', overflowWrap: 'anywhere' as const };
  return <>
    {state === 'loading' && <p role="status">{t('Loading audit history…', 'جارٍ تحميل سجل التدقيق…')}</p>}
    {state === 'failed' && <p role="alert">{t('Audit history is unavailable.', 'سجل التدقيق غير متاح.')}</p>}
    {state === 'ready' && <>
      <p>{t('Commercial events', 'الأحداث التجارية')}: <bdi>{page.total}</bdi></p>
      {page.items.length === 0
        ? <p>{t('No commercial events yet.', 'لا توجد أحداث تجارية بعد.')}</p>
        : <ul style={rowsStyle}>{page.items.map(item => <li key={item.id} style={rowStyle}>
          <span>{labels[item.event] ?? <bdi>{item.event}</bdi>}</span>
          <time dateTime={item.at}>{new Intl.DateTimeFormat(t('en', 'ar'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.at))}</time>
          {item.academy && <a href={`${base}?academy=${item.academy}#academy-billing`}>{item.academyName ?? t('Open academy', 'فتح الأكاديمية')}</a>}
        </li>)}</ul>}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {page.before !== null && <Button type="button" onClick={() => load(null)}>{t('First page', 'الصفحة الأولى')}</Button>}
        {page.nextBefore !== null && page.items.length > 0 &&
          <Button type="button" onClick={() => load(page.nextBefore)}>{t('Older events', 'أحداث أقدم')}</Button>}
      </div>
    </>}
  </>;
}
