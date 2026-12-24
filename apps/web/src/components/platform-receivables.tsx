'use client';

import { useEffect, useState } from 'react';
import { Button, Input, Select } from './ui/controls';

type Totals = {
  invoiced: number;
  applied: number;
  confirmedCash: number;
  unappliedCredit: number;
  unpaidOutstanding: number;
  pendingClaims: number;
};

type AvailableCredit = {
  settlementId: string;
  originalAmount: number;
  remainingAmount: number;
  createdAt: string;
};

type RefundRecord = {
  id: string;
  sourceType: 'overpayment_credit' | 'annual_cancellation' | 'goodwill';
  amount: number;
  method: 'instapay' | 'wallet' | 'bank_transfer';
  reference: string;
  reason: string;
  status: string;
  createdAt: string;
};

type AcademyFinanceSummary = {
  unappliedCreditRemaining: number;
  refundedTotal: number;
  unpaidOutstandingTotal: number;
  availableCredits: AvailableCredit[];
  refunds: RefundRecord[];
};

type RetentionState = 'active' | 'read_only' | 'retention_window' | 'archived' | 'deleted';

type RetentionInfo = {
  state: RetentionState | string;
  readOnlyStartsOn: string | null;
  retentionStartsOn: string | null;
  archiveStartsOn: string | null;
  deleteEligibleOn: string | null;
  financialRetainUntil: string | null;
  updatedAt?: string | null;
};

type ExportJob = {
  id: string;
  scopes: string[];
  status: string;
  expiresAt: string;
  createdAt: string;
};

type ExportStatusSummary = {
  retention: RetentionInfo;
  exports: ExportJob[];
};

type Props = {
  t: (en: string, ar: string) => string;
  refresh: number;
  read: <T>(input: Record<string, unknown>) => Promise<T>;
  command?: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
  allowed?: boolean;
};

const uuidPattern = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;

function amountInCents(input: string) {
  const normalized = input.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660)).replace('٫', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) return 0;
  const [whole, fraction = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export default function PlatformReceivables({ t, refresh, read, command, allowed = true }: Props) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<{ refresh: number; totals?: Totals }>({ refresh: -1 });
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [financeRefresh, setFinanceRefresh] = useState(0);
  const financeKey = `${refresh}:${financeRefresh}`;
  const [financeSnapshot, setFinanceSnapshot] = useState<{ key: string; summary?: AcademyFinanceSummary }>({ key: '' });
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [retentionRefresh, setRetentionRefresh] = useState(0);
  const retentionKey = `${refresh}:${retentionRefresh}`;
  const [retentionSnapshot, setRetentionSnapshot] = useState<{ key: string; retention?: RetentionInfo; exports?: ExportJob[] }>({ key: '' });

  useEffect(() => {
    if (!open) return;
    let active = true;
    void read<Totals>({ action: 'platform_receivables' }).then(
      totals => { if (active) setSnapshot({ refresh, totals }); },
      () => { if (active) setSnapshot({ refresh }); },
    );
    return () => { active = false; };
  }, [open, read, refresh]);

  useEffect(() => {
    if (!creditsOpen) return;
    let active = true;
    void read<AcademyFinanceSummary>({ action: 'platform_finance_summary' }).then(
      summary => { if (active) setFinanceSnapshot({ key: financeKey, summary }); },
      () => { if (active) setFinanceSnapshot({ key: financeKey }); },
    );
    return () => { active = false; };
  }, [creditsOpen, financeKey, read]);

  useEffect(() => {
    if (!command || !retentionOpen) return;
    let active = true;
    void read<ExportStatusSummary>({ action: 'owner_export_status' }).then(
      result => { if (active) setRetentionSnapshot({ key: retentionKey, retention: result?.retention, exports: result?.exports ?? [] }); },
      () => { if (active) setRetentionSnapshot({ key: retentionKey }); },
    );
    return () => { active = false; };
  }, [command, read, retentionKey, retentionOpen]);

  const rows: [keyof Totals, string][] = [
    ['invoiced', t('Invoiced', 'المفوتر')],
    ['confirmedCash', t('Confirmed cash', 'النقد المؤكد')],
    ['applied', t('Applied to invoices', 'المخصص للفواتير')],
    ['unappliedCredit', t('Unapplied credit', 'الرصيد غير المخصص')],
    ['unpaidOutstanding', t('Unpaid invoices', 'الفواتير غير المسددة')],
    ['pendingClaims', t('Claims awaiting review', 'المطالبات قيد المراجعة')],
  ];
  return <div style={{ display: 'grid', gap: '0.75rem' }}>
    <details className="apex-settlement-card" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{t('Commercial reconciliation', 'تسوية الحسابات التجارية')}</summary>
      {open && (snapshot.refresh !== refresh
        ? <p role="status">{t('Loading reconciliation…', 'جارٍ تحميل التسوية…')}</p>
        : snapshot.totals
          ? <dl className="apex-kpi-strip" style={{ marginBlockStart: '0.75rem', marginBlockEnd: 0 }}>{rows.map(([key, label]) => <div key={key}><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{label}</dt>
            <dd style={{ margin: '0.25rem 0 0', fontWeight: 650 }}><bdi>{key === 'pendingClaims' ? snapshot.totals![key] : (snapshot.totals![key] / 100).toFixed(2)}</bdi></dd></div>)}</dl>
          : <p role="alert" className="apex-recovery-panel">{t('Reconciliation is unavailable.', 'التسوية غير متاحة.')}</p>)}
    </details>
    <details id="commercial-credits-refunds" className="apex-settlement-card" onToggle={event => setCreditsOpen(event.currentTarget.open)}>
      <summary>{t('Credits and manual refunds', 'الأرصدة والاستردادات اليدوية')}</summary>
      {creditsOpen && (financeSnapshot.key !== financeKey
        ? <p role="status">{t('Loading credits and refunds…', 'جارٍ تحميل الأرصدة والاستردادات…')}</p>
        : financeSnapshot.summary
          ? <CreditsAndRefunds t={t} summary={financeSnapshot.summary} allowed={allowed} command={command}
            onUpdated={() => setFinanceRefresh(value => value + 1)} />
          : <p role="alert" className="apex-recovery-panel">{t('Credits and refunds are unavailable.', 'الأرصدة والاستردادات غير متاحة.')}</p>)}
    </details>
    {command && <details id="commercial-retention" className="apex-settlement-card" open={retentionOpen} onToggle={event => setRetentionOpen(event.currentTarget.open)}>
      <summary>{t('Data export and retention', 'تصدير البيانات والاحتفاظ')}</summary>
      {retentionOpen && (retentionSnapshot.key !== retentionKey
        ? <p role="status">{t('Loading retention lifecycle…', 'جارٍ تحميل دورة الاحتفاظ بالبيانات…')}</p>
        : retentionSnapshot.retention
          ? <RetentionLifecycle t={t} retention={retentionSnapshot.retention} exports={retentionSnapshot.exports ?? []} allowed={allowed} command={command}
            onUpdated={() => setRetentionRefresh(value => value + 1)} />
          : <p role="alert" className="apex-recovery-panel">{t('Retention lifecycle is unavailable.', 'دورة الاحتفاظ بالبيانات غير متاحة.')}</p>)}
    </details>}
  </div>;
}

function RetentionLifecycle({ t, retention, exports, allowed, command, onUpdated }: {
  t: Props['t'];
  retention: RetentionInfo;
  exports: ExportJob[];
  allowed: boolean;
  command: NonNullable<Props['command']>;
  onUpdated: () => void;
}) {
  const [nextState, setNextState] = useState<RetentionState>('read_only');
  const [effectiveOn, setEffectiveOn] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const retentionLabels: Record<string, string> = {
    active: t('Active', 'نشط'),
    read_only: t('Read-only', 'للقراءة فقط'),
    retention_window: t('Retention window', 'فترة الاحتفاظ'),
    archived: t('Archived', 'مؤرشف'),
    deleted: t('Deleted', 'محذوف'),
  };
  const retentionStates: RetentionState[] = ['active', 'read_only', 'retention_window', 'archived', 'deleted'];
  const exportScopeLabels: Record<string, string> = {
    players: t('Players', 'اللاعبون'),
    guardians: t('Guardians', 'أولياء الأمور'),
    attendance: t('Attendance', 'الحضور'),
    schedules: t('Schedules', 'الجداول'),
    billing: t('Billing', 'الفوترة'),
    staff: t('Staff', 'الموظفون'),
    notes: t('Notes', 'الملاحظات'),
    media_manifest: t('Media manifest', 'بيان الوسائط'),
  };
  const exportStatusLabels: Record<string, string> = {
    queued: t('Queued', 'في الانتظار'),
    ready: t('Ready', 'جاهز'),
    expired: t('Expired', 'منتهي الصلاحية'),
    failed: t('Failed', 'تعذر التصدير'),
  };
  const canSubmit = allowed && !submitting && effectiveOn.trim().length > 0;

  return <div style={{ display: 'grid', gap: '0.75rem', paddingBlockStart: '0.5rem' }}>
    <section id="commercial-export-requests" aria-labelledby="commercial-export-requests-title">
      <h3 id="commercial-export-requests-title">{t('Recent data export requests', 'طلبات تصدير البيانات الأخيرة')}</h3>
      {exports.length === 0
        ? <p>{t('No export requests for this academy.', 'لا توجد طلبات تصدير لهذه الأكاديمية.')}</p>
        : <ul className="apex-checklist">
          {exports.map(job => <li key={job.id} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
            <span className="apex-checklist-label">
              <strong>{exportStatusLabels[job.status] ?? job.status}</strong>
              {' · '}{job.scopes.map(scope => exportScopeLabels[scope] ?? scope).join(', ')}
              <br />{t('Requested', 'تاريخ الطلب')}: <bdi>{new Intl.DateTimeFormat(t('en', 'ar'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(job.createdAt))}</bdi>
              {' · '}{t('Expires', 'ينتهي')}: <bdi>{new Intl.DateTimeFormat(t('en', 'ar'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(job.expiresAt))}</bdi>
            </span>
          </li>)}
        </ul>}
    </section>
    <p style={{ margin: 0 }}>{t('Current state', 'الحالة الحالية')}: <strong>{retentionLabels[retention.state] ?? retention.state}</strong> (<bdi>{retention.state}</bdi>)</p>
    <dl className="apex-kpi-strip" style={{ marginBlock: 0 }}>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Read-only starts on', 'بداية القراءة فقط')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.readOnlyStartsOn ?? '—'}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Retention window starts on', 'بداية فترة الاحتفاظ')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.retentionStartsOn ?? '—'}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Archive starts on', 'بداية الأرشفة')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.archiveStartsOn ?? '—'}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Eligible for deletion on', 'تاريخ إتاحة الحذف')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.deleteEligibleOn ?? '—'}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Financial records retained until', 'الاحتفاظ بالسجلات المالية حتى')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.financialRetainUntil ?? '—'}</bdi></dd></div>
      {retention.updatedAt && <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Last updated', 'آخر تحديث')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 600 }}><bdi>{retention.updatedAt}</bdi></dd></div>}
    </dl>
    <form className="apex-focus-card" aria-labelledby="advance-retention-title" onSubmit={async event => {
      event.preventDefault();
      if (!canSubmit) return;
      setSubmitting(true);
      try {
        if (await command('platform_advance_retention', { nextState, effectiveOn })) {
          setEffectiveOn('');
          onUpdated();
        }
      } finally { setSubmitting(false); }
    }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem', width: '100%' }}>
      <h3 id="advance-retention-title">{t('Advance retention state', 'تحديث حالة الاحتفاظ')}</h3>
      <label>{t('Next state', 'الحالة التالية')} <Select name="nextState" value={nextState} disabled={!allowed || submitting}
        onChange={event => setNextState(event.target.value as RetentionState)}>
        {retentionStates.map(state => <option key={state} value={state}>{retentionLabels[state]}</option>)}
      </Select></label>
      <label>{t('Effective date', 'تاريخ السريان')} <Input type="date" name="effectiveOn" min="2020-01-01" max="9998-12-31"
        required value={effectiveOn} disabled={!allowed || submitting} onChange={event => setEffectiveOn(event.target.value)} /></label>
      <Button type="submit" disabled={!canSubmit}>
        {submitting ? t('Updating retention…', 'جارٍ تحديث الاحتفاظ…') : t('Update retention state', 'تحديث حالة الاحتفاظ')}
      </Button>
    </form>
  </div>;
}

function CreditsAndRefunds({ t, summary, allowed, command, onUpdated }: {
  t: Props['t'];
  summary: AcademyFinanceSummary;
  allowed: boolean;
  command?: Props['command'];
  onUpdated: () => void;
}) {
  const [applyCreditId, setApplyCreditId] = useState('');
  const [applyInvoiceId, setApplyInvoiceId] = useState('');
  const [applyAmount, setApplyAmount] = useState('');
  const [refundSourceType, setRefundSourceType] = useState<'overpayment_credit' | 'annual_cancellation' | 'goodwill'>('overpayment_credit');
  const [refundCreditId, setRefundCreditId] = useState('');
  const [refundInvoiceId, setRefundInvoiceId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState<'instapay' | 'wallet' | 'bank_transfer'>('instapay');
  const [refundReference, setRefundReference] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [submitting, setSubmitting] = useState<'apply' | 'refund' | null>(null);

  const applyCents = amountInCents(applyAmount);
  const refundCents = amountInCents(refundAmount);
  const canCommand = Boolean(command) && allowed && submitting === null;
  const canSubmitApply = canCommand
    && uuidPattern.test(applyCreditId.trim())
    && uuidPattern.test(applyInvoiceId.trim())
    && applyCents >= 1;
  const refundTargetValid = refundSourceType === 'overpayment_credit'
    ? uuidPattern.test(refundCreditId.trim())
    : uuidPattern.test(refundInvoiceId.trim());
  const canSubmitRefund = canCommand
    && refundTargetValid
    && refundCents >= 1
    && refundReference.trim().length > 0
    && refundReason.trim().length > 0;

  const sourceLabels: Record<RefundRecord['sourceType'], string> = {
    overpayment_credit: t('Overpayment credit', 'رصيد دفع زائد'),
    annual_cancellation: t('Annual cancellation', 'إلغاء سنوي'),
    goodwill: t('Goodwill', 'حسن نية'),
  };
  const methodLabels: Record<RefundRecord['method'], string> = {
    instapay: t('InstaPay', 'إنستاباي'),
    wallet: t('Mobile wallet', 'محفظة إلكترونية'),
    bank_transfer: t('Bank transfer', 'تحويل بنكي'),
  };

  return <div style={{ display: 'grid', gap: '1rem', paddingBlockStart: '0.5rem' }}>
    <dl className="apex-kpi-strip" style={{ marginBlock: 0 }}>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Unapplied credit', 'الرصيد غير المخصص')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}><bdi>{(summary.unappliedCreditRemaining / 100).toFixed(2)}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Refunded', 'المسترد')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}><bdi>{(summary.refundedTotal / 100).toFixed(2)}</bdi></dd></div>
      <div><dt style={{ fontSize: '12px', color: 'var(--muted)' }}>{t('Unpaid outstanding', 'المتبقي غير المدفوع')}</dt><dd style={{ margin: '0.2rem 0 0', fontWeight: 650 }}><bdi>{(summary.unpaidOutstandingTotal / 100).toFixed(2)}</bdi></dd></div>
    </dl>

    <section className="apex-plan-card" aria-labelledby="available-credits-title">
      <h3 id="available-credits-title">{t('Available credits', 'الأرصدة المتاحة')}</h3>
      {summary.availableCredits.length === 0
        ? <p>{t('No unapplied credits.', 'لا توجد أرصدة غير مخصصة.')}</p>
        : <ul className="apex-checklist">
          {summary.availableCredits.map(credit => <li key={credit.settlementId} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
            <span className="apex-checklist-label">
              <bdi>{credit.settlementId}</bdi> · {t('Remaining', 'المتبقي')}: <bdi>{(credit.remainingAmount / 100).toFixed(2)}</bdi> / <bdi>{(credit.originalAmount / 100).toFixed(2)}</bdi>
            </span>
            <Button type="button" onClick={() => {
              const formatted = (credit.remainingAmount / 100).toFixed(2);
              setApplyCreditId(credit.settlementId);
              setApplyAmount(formatted);
              if (refundSourceType === 'overpayment_credit') {
                setRefundCreditId(credit.settlementId);
                setRefundAmount(formatted);
              }
            }}>{t('Use credit', 'استخدام الرصيد')}</Button>
          </li>)}
        </ul>}
    </section>

    <div className="apex-commercial-grid apex-compare">
    <form className="apex-focus-card" aria-labelledby="apply-credit-title" onSubmit={async event => {
      event.preventDefault();
      if (!command || !canSubmitApply) return;
      setSubmitting('apply');
      try {
        if (await command('prepaid_apply_credit', {
          creditSettlementId: applyCreditId.trim(),
          targetInvoiceId: applyInvoiceId.trim(),
          amount: applyCents,
        })) {
          setApplyCreditId('');
          setApplyInvoiceId('');
          setApplyAmount('');
          onUpdated();
        }
      } finally { setSubmitting(null); }
    }} style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
      <h3 id="apply-credit-title">{t('Apply credit to invoice', 'تخصيص رصيد لفاتورة')}</h3>
      <label>{t('Credit settlement ID', 'معرّف تسوية الرصيد')} <Input required value={applyCreditId}
        disabled={!canCommand} onChange={event => setApplyCreditId(event.target.value)} /></label>
      <label>{t('Target invoice ID', 'معرّف الفاتورة المستهدفة')} <Input required value={applyInvoiceId}
        disabled={!canCommand} onChange={event => setApplyInvoiceId(event.target.value)} /></label>
      <label>{t('Amount', 'المبلغ')} <Input required inputMode="decimal" placeholder="0.00" value={applyAmount}
        disabled={!canCommand} onChange={event => setApplyAmount(event.target.value)} /></label>
      <Button type="submit" disabled={!canSubmitApply}>
        {submitting === 'apply' ? t('Applying credit…', 'جارٍ تخصيص الرصيد…') : t('Apply credit', 'تخصيص الرصيد')}
      </Button>
    </form>

    <form className="apex-focus-card" aria-labelledby="record-refund-title" onSubmit={async event => {
      event.preventDefault();
      if (!command || !canSubmitRefund) return;
      setSubmitting('refund');
      try {
        if (await command('prepaid_record_refund', {
          sourceType: refundSourceType,
          ...(refundSourceType === 'overpayment_credit'
            ? { creditSettlementId: refundCreditId.trim(), invoiceId: null }
            : { creditSettlementId: null, invoiceId: refundInvoiceId.trim() }),
          amount: refundCents,
          method: refundMethod,
          reference: refundReference.trim(),
          reason: refundReason.trim(),
        })) {
          setRefundCreditId('');
          setRefundInvoiceId('');
          setRefundAmount('');
          setRefundReference('');
          setRefundReason('');
          onUpdated();
        }
      } finally { setSubmitting(null); }
    }} style={{ display: 'grid', gap: '0.5rem', width: '100%' }}>
      <h3 id="record-refund-title">{t('Record manual refund', 'تسجيل استرداد يدوي')}</h3>
      <label>{t('Refund source', 'مصدر الاسترداد')} <Select value={refundSourceType} disabled={!canCommand}
        onChange={event => setRefundSourceType(event.target.value as typeof refundSourceType)}>
        <option value="overpayment_credit">{sourceLabels.overpayment_credit}</option>
        <option value="annual_cancellation">{sourceLabels.annual_cancellation}</option>
        <option value="goodwill">{sourceLabels.goodwill}</option>
      </Select></label>
      {refundSourceType === 'overpayment_credit'
        ? <label>{t('Credit settlement ID', 'معرّف تسوية الرصيد')} <Input required value={refundCreditId}
          disabled={!canCommand} onChange={event => setRefundCreditId(event.target.value)} /></label>
        : <label>{t('Settled invoice ID', 'معرّف الفاتورة المسددة')} <Input required value={refundInvoiceId}
          disabled={!canCommand} onChange={event => setRefundInvoiceId(event.target.value)} /></label>}
      <label>{t('Amount', 'المبلغ')} <Input required inputMode="decimal" placeholder="0.00" value={refundAmount}
        disabled={!canCommand} onChange={event => setRefundAmount(event.target.value)} /></label>
      <label>{t('Refund method', 'طريقة الاسترداد')} <Select value={refundMethod} disabled={!canCommand}
        onChange={event => setRefundMethod(event.target.value as typeof refundMethod)}>
        <option value="instapay">{methodLabels.instapay}</option>
        <option value="wallet">{methodLabels.wallet}</option>
        <option value="bank_transfer">{methodLabels.bank_transfer}</option>
      </Select></label>
      <label>{t('External reference', 'المرجع الخارجي')} <Input required maxLength={120} value={refundReference}
        disabled={!canCommand} onChange={event => setRefundReference(event.target.value)} /></label>
      <label>{t('Reason', 'السبب')} <Input required maxLength={300} value={refundReason}
        disabled={!canCommand} onChange={event => setRefundReason(event.target.value)} /></label>
      <Button type="submit" disabled={!canSubmitRefund}>
        {submitting === 'refund' ? t('Recording refund…', 'جارٍ تسجيل الاسترداد…') : t('Record refund', 'تسجيل الاسترداد')}
      </Button>
    </form>
    </div>

    {summary.refunds.length > 0 && <section className="apex-plan-card" aria-labelledby="recorded-refunds-title">
      <h3 id="recorded-refunds-title">{t('Recorded refunds', 'الاستردادات المسجلة')}</h3>
      <ul className="apex-checklist">
        {summary.refunds.map(refund => <li key={refund.id} className="apex-checklist-row" style={{ flexWrap: 'wrap' }}>
          <span className="apex-checklist-label">{sourceLabels[refund.sourceType] ?? refund.sourceType} · <bdi>{(refund.amount / 100).toFixed(2)}</bdi> · {methodLabels[refund.method] ?? refund.method} · <bdi>{refund.reference}</bdi></span>
          <span className="apex-checklist-meta">{refund.reason}</span>
        </li>)}
      </ul>
    </section>}
  </div>;
}

type CapacityResource = { base: number | null; effective: number | null; used: number | null; exception: { limit: number; expiresOn: string; reason: string } | null };

export function CapacityException({ t, resources, allowed, command }: {
  t: Props['t'];
  resources: Record<'program' | 'player' | 'branch' | 'staff' | 'storage', CapacityResource>;
  allowed: boolean;
  command: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
}) {
  const [resource, setResource] = useState<'program' | 'player' | 'branch' | 'staff'>('program');
  const [capacity, setCapacity] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [reason, setReason] = useState('');
  const current = resources[resource]?.effective ?? 0;
  const labels: Record<string, string> = {
    program: t('Training programs', 'برامج التدريب'), player: t('Active players', 'اللاعبون النشطون'),
    branch: t('Branches', 'الفروع'), staff: t('Staff accounts', 'حسابات الموظفين'),
  };
  return <details className="apex-settlement-card">
    <summary>{t('Temporary capacity exception', 'استثناء سعة مؤقت')}</summary>
    <p>{t('Effective limit', 'الحد الفعلي')} · {labels[resource]} <bdi>{current}</bdi></p>
    <form className="apex-focus-card" onSubmit={async event => {
      event.preventDefault();
      if (!allowed || Number(capacity) <= current || !expiresOn || !reason.trim()) return;
      if (await command('platform_grant_capacity_exception', { resource, limit: Number(capacity), expiresOn, reason: reason.trim() })) {
        setCapacity(''); setExpiresOn(''); setReason('');
      }
    }} style={{ display: 'grid', gap: '0.5rem', maxWidth: '34rem', width: '100%' }}>
      <label>{t('Capacity', 'السعة')} <Select value={resource} disabled={!allowed} onChange={event => setResource(event.target.value as typeof resource)}>
        {(['program', 'player', 'branch', 'staff'] as const).map(key => <option key={key} value={key}>{labels[key]}</option>)}
      </Select></label>
      <label>{t('New total limit', 'الحد الإجمالي الجديد')} <Input type="number" required
        min={current + 1} max={999999999} value={capacity} disabled={!allowed} onChange={event => setCapacity(event.target.value)} /></label>
      <label>{t('Last day the limit applies', 'آخر يوم يسري فيه الحد')} <Input type="date" required
        value={expiresOn} disabled={!allowed} onChange={event => setExpiresOn(event.target.value)} /></label>
      <label>{t('Reason for the exception', 'سبب الاستثناء')} <Input required maxLength={300}
        value={reason} disabled={!allowed} onChange={event => setReason(event.target.value)} /></label>
      <Button type="submit" disabled={!allowed || Number(capacity) <= current || !expiresOn || !reason.trim()}>
        {t('Grant temporary limit', 'منح حد مؤقت')}
      </Button>
    </form>
  </details>;
}
