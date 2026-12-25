'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';
import {
  buildPrintableReportHtml,
  type BilingualText,
  type DateRange,
  type DurablePrivacyRequest,
  type PrivacySubsystemId,
  type PrivacySubsystemItem,
  type PrivacySubsystemState,
  type QuickRangePreset,
  type ReportEnvelope,
  type ReportId,
} from '@/lib/reports-privacy';

type HubResponse = {
  academy: string;
  academyName: string | null;
  timezone: string;
  asOf: string;
  period: DateRange;
  calculationVersion: string;
  cards: ReportEnvelope[];
};

type OwnerPrivacyOverview = {
  academy: string;
  generatedAt: string;
  durableEnabled: boolean;
  retentionState: string;
  requestCounts: { total: number; open: number; completed: number; rejected: number };
  requests: DurablePrivacyRequest[];
  guardianLinks: Array<{
    link_id?: string;
    player_id?: string;
    player_name?: string;
    guardian_name?: string;
    state?: string;
    training_visibility?: boolean;
    development_visibility?: boolean;
    payer_authority?: boolean;
  }>;
  exportJobs: Array<{
    id: string;
    status: string;
    scopes: string[];
    created_at?: string;
    expires_at?: string;
  }>;
  subsystems: PrivacySubsystemItem[];
};

const QUICK_RANGES: Array<{ id: QuickRangePreset; en: string; ar: string }> = [
  { id: 'today', en: 'Today', ar: 'اليوم' },
  { id: 'this_week', en: 'This week', ar: 'هذا الأسبوع' },
  { id: 'this_month', en: 'This month', ar: 'هذا الشهر' },
  { id: 'last_month', en: 'Last month', ar: 'الشهر الماضي' },
  { id: 'this_year', en: 'This year', ar: 'هذه السنة' },
  { id: 'custom', en: 'Custom', ar: 'مخصص' },
];

const money = (minor: unknown) => {
  const n = Number(minor);
  if (!Number.isFinite(n)) return '—';
  return (n / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

function drilldownHref(locale: string, academy: string, reportId: ReportId): string {
  const base = `/${locale}/workspace/${academy}`;
  switch (reportId) {
    case 'family_billing':
      return `${base}/billing`;
    case 'trainer_payroll':
      return `${base}/trainer-compensation`;
    case 'attendance_exceptions':
      return `${base}/calendar`;
    case 'evaluations':
      return `${base}/development`;
    case 'commercial_plan':
      return `${base}/platform-plan`;
    case 'churn_risk':
      return `${base}/billing`;
  }
}

function columnsFor(reportId: ReportId): Array<{ key: string; label: BilingualText }> {
  switch (reportId) {
    case 'family_billing':
      return [
        { key: 'playerName', label: { en: 'Player', ar: 'اللاعب' } },
        { key: 'payerName', label: { en: 'Payer', ar: 'المسؤول المالي' } },
        { key: 'periodBilledMinor', label: { en: 'Billed (minor)', ar: 'الفواتير' } },
        { key: 'periodReceiptsMinor', label: { en: 'Receipts (minor)', ar: 'التحصيلات' } },
        { key: 'currentDueMinor', label: { en: 'Current Due', ar: 'المستحق الحالي' } },
        { key: 'overdue', label: { en: 'Overdue', ar: 'متأخر' } },
      ];
    case 'trainer_payroll':
      return [
        { key: 'month', label: { en: 'Month', ar: 'الشهر' } },
        { key: 'status', label: { en: 'Status', ar: 'الحالة' } },
        { key: 'staffCount', label: { en: 'Trainers', ar: 'المدربون' } },
        { key: 'accruedMinor', label: { en: 'Accrued (minor)', ar: 'المستحق' } },
        { key: 'payableMinor', label: { en: 'Payable (minor)', ar: 'المتبقي للصرف' } },
        { key: 'paidMinor', label: { en: 'Paid (minor)', ar: 'المصروف' } },
      ];
    case 'attendance_exceptions':
      return [
        { key: 'date', label: { en: 'Date', ar: 'التاريخ' } },
        { key: 'title', label: { en: 'Session', ar: 'الحصة' } },
        { key: 'branch', label: { en: 'Branch', ar: 'الفرع' } },
        { key: 'exceptionType', label: { en: 'Status / Exception', ar: 'الحالة / الاستثناء' } },
        { key: 'rosterCount', label: { en: 'Rostered', ar: 'المسجلون' } },
        { key: 'capacity', label: { en: 'Capacity', ar: 'السعة' } },
      ];
    case 'evaluations':
      return [
        { key: 'sessionDate', label: { en: 'Date', ar: 'التاريخ' } },
        { key: 'playerName', label: { en: 'Player', ar: 'اللاعب' } },
        { key: 'sessionTitle', label: { en: 'Session', ar: 'الحصة' } },
        { key: 'branch', label: { en: 'Branch', ar: 'الفرع' } },
        { key: 'state', label: { en: 'State', ar: 'الحالة' } },
      ];
    case 'commercial_plan':
      return [
        { key: 'issuedOn', label: { en: 'Issued On', ar: 'تاريخ الإصدار' } },
        { key: 'dueOn', label: { en: 'Due On', ar: 'الاستحقاق' } },
        { key: 'periodStart', label: { en: 'Period Start', ar: 'بداية الفترة' } },
        { key: 'periodEnd', label: { en: 'Period End', ar: 'نهاية الفترة' } },
        { key: 'amountMinor', label: { en: 'Amount (minor)', ar: 'المبلغ' } },
        { key: 'status', label: { en: 'Status', ar: 'الحالة' } },
      ];
    case 'churn_risk':
      return [
        { key: 'playerName', label: { en: 'Player', ar: 'اللاعب' } },
        { key: 'payerName', label: { en: 'Payer', ar: 'المسؤول المالي' } },
        { key: 'riskLevel', label: { en: 'Risk', ar: 'الخطر' } },
        { key: 'reasonCode', label: { en: 'Reason', ar: 'السبب' } },
        { key: 'currentDueMinor', label: { en: 'Due (minor)', ar: 'المستحق' } },
      ];
  }
}

function cardKpis(card: ReportEnvelope, ar: boolean): Array<{ label: BilingualText; value: string }> {
  const s = card.summary;
  switch (card.reportId) {
    case 'family_billing':
      return [
        { label: { en: 'Period Receipts', ar: 'تحصيلات الفترة' }, value: money(s.periodReceiptsMinor) },
        { label: { en: 'Current Due', ar: 'المستحق الحالي' }, value: money(s.totalDueMinor) },
        {
          label: { en: 'Collection Rate', ar: 'نسبة التحصيل' },
          value: s.collectionRatePct == null ? '—' : `${String(s.collectionRatePct)}%`,
        },
        { label: { en: 'Overdue Accounts', ar: 'حسابات متأخرة' }, value: String(s.overdueAccounts ?? 0) },
      ];
    case 'trainer_payroll':
      return [
        { label: { en: 'Accrued', ar: 'المستحق' }, value: money(s.totalAccruedMinor) },
        { label: { en: 'Payable', ar: 'المتبقي للصرف' }, value: money(s.totalPayableMinor) },
        { label: { en: 'Paid Out', ar: 'المصروف' }, value: money(s.totalPaidMinor) },
        { label: { en: 'Exceptions', ar: 'الاستثناءات' }, value: String(s.totalExceptions ?? 0) },
      ];
    case 'attendance_exceptions':
      return [
        { label: { en: 'Sessions', ar: 'الحصص' }, value: String(s.totalSessions ?? 0) },
        { label: { en: 'Missing Registers', ar: 'سجلات ناقصة (S23)' }, value: String(s.missingRegisterCount ?? 0) },
        { label: { en: 'Unpublished', ar: 'غير منشورة' }, value: String(s.draftUnpublishedCount ?? 0) },
        {
          label: { en: 'Seat Utilization', ar: 'إشغال المقاعد' },
          value: s.seatUtilizationPct == null ? '—' : `${String(s.seatUtilizationPct)}%`,
        },
      ];
    case 'evaluations':
      return [
        { label: { en: 'Total', ar: 'الإجمالي' }, value: String(s.totalEvaluations ?? 0) },
        { label: { en: 'Published', ar: 'منشور' }, value: String(s.published ?? 0) },
        { label: { en: 'Awaiting Review', ar: 'بانتظار المراجعة' }, value: String(s.submittedAwaitingReview ?? 0) },
        {
          label: { en: 'Publication Rate', ar: 'نسبة النشر' },
          value: s.publicationRatePct == null ? '—' : `${String(s.publicationRatePct)}%`,
        },
      ];
    case 'commercial_plan':
      return [
        { label: { en: 'Plan', ar: 'الخطة' }, value: String(s.planName ?? '—') },
        { label: { en: 'Settled', ar: 'المسدد' }, value: money(s.totalSettledMinor) },
        { label: { en: 'Invoices', ar: 'الفواتير' }, value: String(s.invoiceCount ?? 0) },
        { label: { en: 'Exports', ar: 'التصديرات' }, value: String(s.exportJobsCount ?? 0) },
      ];
    case 'churn_risk':
      return [
        { label: { en: 'Flagged Families', ar: 'أسر مرصودة' }, value: String(s.flaggedFamilies ?? 0) },
        { label: { en: 'High Risk', ar: 'خطر مرتفع' }, value: String(s.highRiskAccounts ?? 0) },
        { label: { en: 'Medium Risk', ar: 'خطر متوسط' }, value: String(s.mediumRiskAccounts ?? 0) },
        {
          label: { en: 'Missing Registers', ar: 'سجلات ناقصة' },
          value: s.missingRegistersInPeriod == null ? (ar ? 'غير متاح' : 'N/A') : String(s.missingRegistersInPeriod),
        },
      ];
  }
}

export default function OwnerReportsApp({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const loc: 'en' | 'ar' = ar ? 'ar' : 'en';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [tab, setTab] = useState<'reports' | 'privacy'>('reports');
  const [preset, setPreset] = useState<QuickRangePreset>('this_month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [hub, setHub] = useState<HubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeDetail, setActiveDetail] = useState<ReportEnvelope | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [exportingId, setExportingId] = useState<ReportId | null>(null);

  const [privacy, setPrivacy] = useState<OwnerPrivacyOverview | null>(null);
  const [privacyLoading, setPrivacyLoading] = useState(false);
  const [selectedReq, setSelectedReq] = useState<DurablePrivacyRequest | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [policyBasis, setPolicyBasis] = useState('');
  const [privacyActionBusy, setPrivacyActionBusy] = useState(false);
  const [subsystemDrafts, setSubsystemDrafts] = useState<Record<string, { status: PrivacySubsystemState; note: string }>>({});

  const loadHub = useCallback(
    async (nextPreset: QuickRangePreset = preset, from = customFrom, to = customTo) => {
      if (nextPreset === 'custom' && (!from || !to)) return;
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify({
            action: 'hub_overview',
            academy,
            preset: nextPreset,
            ...(nextPreset === 'custom' ? { from, to } : {}),
            locale: loc,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) {
          throw new Error(json?.error ?? (res.status === 403 ? 'denied' : 'unavailable'));
        }
        setHub(json.data as HubResponse);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'unavailable');
      } finally {
        setLoading(false);
      }
    },
    [academy, customFrom, customTo, loc, preset],
  );

  const loadPrivacy = useCallback(async () => {
    setPrivacyLoading(true);
    try {
      const res = await fetch('/api/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ action: 'owner_privacy_overview', academy }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) throw new Error(json?.error ?? 'unavailable');
      setPrivacy(json.data as OwnerPrivacyOverview);
    } catch {
      showToast(t('Could not load privacy governance data.', 'تعذر تحميل بيانات حوكمة الخصوصية.'), 'error');
    } finally {
      setPrivacyLoading(false);
    }
  }, [academy, showToast, t]);

  useEffect(() => {
    let active = true;
    const ac = new AbortController();
    fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: ac.signal,
      body: JSON.stringify({
        action: 'hub_overview',
        academy,
        preset: 'this_month',
        locale: loc,
      }),
    })
      .then(async res => {
        const json = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok || !json?.data) {
          setError(json?.error ?? (res.status === 403 ? 'denied' : 'unavailable'));
        } else {
          setHub(json.data as HubResponse);
        }
      })
      .catch(() => {
        if (active) setError('unavailable');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      ac.abort();
    };
  }, [academy, loc]);

  const openDetail = useCallback(
    async (reportId: ReportId) => {
      setDetailLoading(true);
      try {
        const res = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify({
            action: 'report_detail',
            academy,
            reportId,
            preset,
            ...(preset === 'custom' ? { from: customFrom, to: customTo } : {}),
            locale: loc,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) throw new Error(json?.error ?? 'unavailable');
        setActiveDetail(json.data as ReportEnvelope);
      } catch {
        showToast(t('Could not load full report rows.', 'تعذر تحميل تفاصيل التقرير.'), 'error');
      } finally {
        setDetailLoading(false);
      }
    },
    [academy, customFrom, customTo, loc, preset, showToast, t],
  );

  const downloadCsv = useCallback(
    async (reportId: ReportId) => {
      setExportingId(reportId);
      try {
        const res = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify({
            action: 'export_csv',
            academy,
            reportId,
            preset,
            ...(preset === 'custom' ? { from: customFrom, to: customTo } : {}),
            locale: loc,
          }),
        });
        if (!res.ok) throw new Error('export_failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `academyos-${reportId}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(t('Formula-safe CSV downloaded.', 'تم تنزيل ملف CSV الآمن.'), 'success');
      } catch {
        showToast(t('CSV export failed. Try again.', 'فشل تصدير CSV. حاول مجدداً.'), 'error');
      } finally {
        setExportingId(null);
      }
    },
    [academy, customFrom, customTo, loc, preset, showToast, t],
  );

  const printSummary = useCallback(
    (report: ReportEnvelope) => {
      const html = buildPrintableReportHtml(report, loc, columnsFor(report.reportId), cardKpis(report, ar));
      const w = window.open('', '_blank', 'noopener,noreferrer');
      if (!w) {
        showToast(t('Allow pop-ups to open the printable PDF summary.', 'اسمح بالنوافذ المنبثقة لفتح ملخص PDF القابل للطباعة.'), 'info');
        return;
      }
      w.document.open();
      w.document.write(html);
      w.document.close();
      w.focus();
      setTimeout(() => w.print(), 250);
    },
    [ar, loc, showToast, t],
  );

  const openPrivacyRequest = useCallback((req: DurablePrivacyRequest) => {
    setSelectedReq(req);
    setDecisionNote(req.decisionNote ?? '');
    setPolicyBasis(req.policyBasis ?? 'd015_pending_jurisdiction');
    const drafts: Record<string, { status: PrivacySubsystemState; note: string }> = {};
    for (const s of req.subsystems) {
      drafts[s.subsystem] = { status: s.status, note: s.evidenceNote ?? '' };
    }
    setSubsystemDrafts(drafts);
  }, []);

  const updateSubsystem = useCallback(
    async (req: DurablePrivacyRequest, subsystem: PrivacySubsystemId) => {
      const draft = subsystemDrafts[subsystem];
      if (!draft) return;
      setPrivacyActionBusy(true);
      try {
        const res = await fetch('/api/privacy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            action: 'owner_update_subsystem',
            academy,
            operation: crypto.randomUUID(),
            requestId: req.id,
            subsystem,
            nextStatus: draft.status,
            evidenceNote: draft.note,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) throw new Error(json?.error ?? 'unavailable');
        const updated = json.data as DurablePrivacyRequest;
        setSelectedReq(updated);
        setPrivacy(prev =>
          prev ? { ...prev, requests: prev.requests.map(r => (r.id === updated.id ? updated : r)) } : prev,
        );
        showToast(t('Subsystem verification saved.', 'تم حفظ تحقق النظام الفرعي.'), 'success');
      } catch {
        showToast(t('Could not update subsystem.', 'تعذر تحديث النظام الفرعي.'), 'error');
      } finally {
        setPrivacyActionBusy(false);
      }
    },
    [academy, showToast, subsystemDrafts, t],
  );

  const decideRequest = useCallback(
    async (req: DurablePrivacyRequest, nextStatus: 'in_review' | 'approved' | 'completed' | 'rejected') => {
      setPrivacyActionBusy(true);
      try {
        const res = await fetch('/api/privacy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            action: 'owner_decide_request',
            academy,
            operation: crypto.randomUUID(),
            requestId: req.id,
            version: req.version,
            nextStatus,
            decisionNote,
            policyBasis,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) {
          if (json?.error === 'subsystems_incomplete') {
            showToast(
              t(
                'Cannot complete: every subsystem must be verified, retention_hold, or not_applicable first.',
                'لا يمكن الإغلاق: يجب توثيق جميع الأنظمة الفرعية الستة أولاً.',
              ),
              'error',
            );
            return;
          }
          if (res.status === 409) {
            await loadPrivacy();
            showToast(t('Request changed elsewhere. Refreshed queue.', 'تغير الطلب في مكان آخر. تم تحديث القائمة.'), 'info');
            return;
          }
          throw new Error(json?.error ?? 'unavailable');
        }
        const updated = json.data as DurablePrivacyRequest;
        setSelectedReq(updated);
        setPrivacy(prev =>
          prev ? { ...prev, requests: prev.requests.map(r => (r.id === updated.id ? updated : r)) } : prev,
        );
        showToast(t('Privacy request status updated.', 'تم تحديث حالة طلب الخصوصية.'), 'success');
      } catch {
        showToast(t('Could not update privacy request.', 'تعذر تحديث طلب الخصوصية.'), 'error');
      } finally {
        setPrivacyActionBusy(false);
      }
    },
    [academy, decisionNote, loadPrivacy, policyBasis, showToast, t],
  );

  const activeColumns = useMemo(() => (activeDetail ? columnsFor(activeDetail.reportId) : []), [activeDetail]);

  return (
    <div style={{ padding: '20px 24px', maxWidth: 1280, margin: '0 auto' }} dir={ar ? 'rtl' : 'ltr'}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
            {t('Reconciled Reports & Privacy Hub', 'مركز التقارير المطابقة وحوكمة الخصوصية')}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            {t(
              'Authoritative totals from live EX-21, EX-22, EX-23/30, attendance and evaluation ledgers — never silent zeros or page-only exports.',
              'إجماليات معتمدة مباشرة من دفاتر الفوترة والرواتب والخطة التجارية والحضور والتقييمات — بلا أصفار مضللة أو تصديرات ناقصة.',
            )}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setTab('reports')}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid var(--border, #334155)',
              fontWeight: 600,
              cursor: 'pointer',
              background: tab === 'reports' ? 'var(--accent, #1B5E3F)' : 'transparent',
              color: tab === 'reports' ? '#fff' : 'inherit',
            }}
          >
            {t('Reports Hub (6)', 'مركز التقارير (6)')}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('privacy');
              if (!privacy && !privacyLoading) void loadPrivacy();
            }}
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid var(--border, #334155)',
              fontWeight: 600,
              cursor: 'pointer',
              background: tab === 'privacy' ? 'var(--accent, #1B5E3F)' : 'transparent',
              color: tab === 'privacy' ? '#fff' : 'inherit',
            }}
          >
            {t('Privacy & Exports (D-015)', 'الخصوصية والتصديرات (D-015)')}
          </button>
        </div>
      </header>

      {tab === 'reports' && (
        <>
          <section
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              padding: 12,
              borderRadius: 10,
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              marginBottom: 16,
            }}
          >
            {QUICK_RANGES.map(r => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setPreset(r.id);
                  if (r.id !== 'custom') void loadHub(r.id);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: '1px solid var(--border, rgba(148,163,184,0.35))',
                  fontSize: 13,
                  cursor: 'pointer',
                  fontWeight: preset === r.id ? 700 : 500,
                  background: preset === r.id ? 'var(--accent, #1B5E3F)' : 'transparent',
                  color: preset === r.id ? '#fff' : 'inherit',
                }}
              >
                {ar ? r.ar : r.en}
              </button>
            ))}

            {preset === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <input
                  type="date"
                  value={customFrom}
                  onChange={e => setCustomFrom(e.target.value)}
                  aria-label={t('From date', 'من تاريخ')}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border, #475569)' }}
                />
                <span>→</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={e => setCustomTo(e.target.value)}
                  aria-label={t('To date', 'إلى تاريخ')}
                  style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border, #475569)' }}
                />
                <button
                  type="button"
                  onClick={() => void loadHub('custom', customFrom, customTo)}
                  disabled={!customFrom || !customTo || loading}
                  style={{ padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
                >
                  {t('Apply', 'تطبيق')}
                </button>
              </div>
            )}

            <div style={{ marginInlineStart: 'auto', display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, opacity: 0.8 }}>
              {hub && (
                <span>
                  {hub.period.from} → {hub.period.to} · {hub.timezone} · {t('As of', 'بتاريخ')}{' '}
                  {hub.asOf.slice(0, 19).replace('T', ' ')}
                </span>
              )}
              <button
                type="button"
                onClick={() => void loadHub()}
                disabled={loading}
                style={{ padding: '5px 10px', borderRadius: 6, border: '1px solid var(--border, #475569)', cursor: 'pointer' }}
              >
                {loading ? t('Refreshing…', 'جارٍ التحديث…') : t('Refresh', 'تحديث')}
              </button>
            </div>
          </section>

          {error && (
            <div style={{ padding: 14, borderRadius: 8, border: '1px solid #ef4444', marginBottom: 16 }}>
              {error === 'denied'
                ? t('You do not have permission to view academy reports.', 'ليس لديك صلاحية عرض تقارير الأكاديمية.')
                : t('Could not reconcile reports right now. Please retry.', 'تعذر مطابقة التقارير حالياً. يرجى المحاولة مجدداً.')}
            </div>
          )}

          {loading && !hub ? (
            <div style={{ padding: 32, textAlign: 'center', opacity: 0.75 }}>
              {t('Reconciling authoritative academy ledgers…', 'جارٍ مطابقة دفاتر الأكاديمية المعتمدة…')}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
              {(hub?.cards ?? []).map(card => {
                const kpis = cardKpis(card, ar);
                return (
                  <article
                    key={card.reportId}
                    style={{
                      border: '1px solid var(--border, rgba(148,163,184,0.28))',
                      borderRadius: 12,
                      padding: 16,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                          {ar ? card.title.ar : card.title.en}
                        </h2>
                        <div style={{ fontSize: 11, opacity: 0.72, marginTop: 2 }}>
                          {ar ? card.dateBasis.ar : card.dateBasis.en}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: card.status === 'ok' ? 'rgba(27,94,63,0.16)' : 'rgba(239,68,68,0.16)',
                          fontWeight: 600,
                        }}
                      >
                        {card.status === 'ok'
                          ? `${card.completeness.totalRecords} ${t('rows', 'سجل')}`
                          : t('Unavailable', 'غير متاح')}
                      </span>
                    </div>

                    {card.status === 'unavailable' ? (
                      <div style={{ fontSize: 13, color: '#ef4444' }}>
                        {t('Source unavailable — never displayed as zero.', 'المصدر غير متاح — لا يُعرض كصفر أبداً.')}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {kpis.map(k => (
                          <div
                            key={k.label.en}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              background: 'rgba(148,163,184,0.08)',
                            }}
                          >
                            <div style={{ fontSize: 11, opacity: 0.75 }}>{ar ? k.label.ar : k.label.en}</div>
                            <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{k.value}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                      <button
                        type="button"
                        disabled={card.status !== 'ok' || detailLoading}
                        onClick={() => void openDetail(card.reportId)}
                        style={{ padding: '6px 12px', borderRadius: 7, cursor: 'pointer', fontWeight: 600, fontSize: 12 }}
                      >
                        {t('View rows & formulas', 'عرض السجلات والمعادلات')}
                      </button>
                      <button
                        type="button"
                        disabled={card.status !== 'ok' || exportingId === card.reportId}
                        onClick={() => void downloadCsv(card.reportId)}
                        style={{ padding: '6px 12px', borderRadius: 7, cursor: 'pointer', fontSize: 12 }}
                      >
                        {exportingId === card.reportId ? t('Exporting…', 'جارٍ التصدير…') : t('Export CSV', 'تصدير CSV')}
                      </button>
                      <Link
                        href={drilldownHref(locale, academy, card.reportId)}
                        style={{ fontSize: 12, padding: '6px 10px', textDecoration: 'underline', marginInlineStart: 'auto' }}
                      >
                        {t('Open ledger →', 'فتح المصدر ←')}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'privacy' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              padding: 16,
              borderRadius: 12,
              border: '1px solid var(--border, rgba(148,163,184,0.28))',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                {t('8-Scope Academy Export & Retention State', 'تصدير بيانات الأكاديمية (8 نطاقات) وحالة الاحتفاظ')}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
                {t('Retention state:', 'حالة الاحتفاظ:')}{' '}
                <strong>{privacy?.retentionState ?? '—'}</strong> ·{' '}
                {t('Export jobs recorded:', 'مهام التصدير المسجلة:')}{' '}
                <strong>{privacy?.exportJobs.length ?? 0}</strong>
              </p>
            </div>
            <Link
              href={`/${locale}/workspace/${academy}/platform-plan`}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                background: 'var(--accent, #1B5E3F)',
                color: '#fff',
                fontWeight: 600,
                textDecoration: 'none',
                fontSize: 13,
              }}
            >
              {t('Run 8-Scope Academy Export', 'تشغيل تصدير 8 نطاقات')}
            </Link>
          </div>

          <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>
              {t('Per-Subsystem Privacy & Erasure Inventory (D-015)', 'جرد الخصوصية والحذف حسب كل نظام فرعي (D-015)')}
            </h2>
            {privacyLoading && !privacy ? (
              <p style={{ opacity: 0.75 }}>{t('Loading privacy inventory…', 'جارٍ تحميل جرد الخصوصية…')}</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
                {(privacy?.subsystems ?? []).map(sub => (
                  <div
                    key={sub.id}
                    style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border, rgba(148,163,184,0.25))' }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{ar ? sub.label.ar : sub.label.en}</div>
                    <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
                      {ar ? sub.dataClasses.ar : sub.dataClasses.en}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 6, opacity: 0.9 }}>
                      <strong>{t('Boundary:', 'حد الحذف:')}</strong> {ar ? sub.erasureBoundary.ar : sub.erasureBoundary.en}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                  {t('Guardian Privacy Requests Queue (EX-26)', 'قائمة مراجعة طلبات خصوصية أولياء الأمور (EX-26)')}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.75 }}>
                  {t('Total:', 'الإجمالي:')} <strong>{privacy?.requestCounts?.total ?? 0}</strong> ·{' '}
                  {t('Open:', 'مفتوح:')} <strong>{privacy?.requestCounts?.open ?? 0}</strong> ·{' '}
                  {t('Completed:', 'مكتمل:')} <strong>{privacy?.requestCounts?.completed ?? 0}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadPrivacy()}
                disabled={privacyLoading}
                style={{ padding: '5px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
              >
                {privacyLoading ? t('Refreshing…', 'جارٍ التحديث…') : t('Refresh', 'تحديث')}
              </button>
            </div>

            {!privacy?.durableEnabled && privacy && (
              <p style={{ fontSize: 12, color: '#f59e0b', margin: '0 0 10px' }}>
                {t(
                  'Durable privacy request tables (20261225144000_ex26_privacy_requests.sql) are not yet applied on this environment.',
                  'جداول طلبات الخصوصية الدائمة لم تُطبق بعد على قاعدة بيانات هذه البيئة.',
                )}
              </p>
            )}

            {(privacy?.requests ?? []).length === 0 ? (
              <p style={{ opacity: 0.72, fontSize: 13 }}>
                {t('No guardian privacy requests submitted yet.', 'لا توجد طلبات خصوصية مقدمة من أولياء الأمور بعد.')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(privacy?.requests ?? []).map(req => (
                  <div
                    key={req.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border, rgba(148,163,184,0.25))',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {req.playerName} · <span>{req.kind}</span>
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.75 }}>
                        {req.guardianRecipient} · {req.createdAt.slice(0, 19).replace('T', ' ')} ·{' '}
                        <strong>{req.status}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPrivacyRequest(req)}
                      style={{ padding: '6px 12px', borderRadius: 7, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                    >
                      {t('Review & Verify Subsystems', 'مراجعة وتوثيق الأنظمة')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>
              {t('Guardian Authority & Visibility Audit (C2 / C4 + Payer)', 'تدقيق صلاحيات ورؤية أولياء الأمور (C2 / C4 + الدفع)')}
            </h2>
            <p style={{ fontSize: 12, opacity: 0.75, margin: '0 0 10px' }}>
              {t(
                'Guardians can export their own verified child-scoped records and submit tracked privacy requests at /guardian/privacy.',
                'يمكن لأولياء الأمور تصدير سجلات أبنائهم الموثقة وتقديم طلبات الخصوصية المتتابعة عبر /guardian/privacy.',
              )}
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('Player', 'اللاعب')}
                    </th>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('Guardian', 'ولي الأمر')}
                    </th>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('State', 'الحالة')}
                    </th>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('Training (C2)', 'التدريب (C2)')}
                    </th>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('Progress (C4)', 'التطور (C4)')}
                    </th>
                    <th style={{ textAlign: ar ? 'right' : 'left', padding: 8, borderBottom: '1px solid var(--border, #334155)' }}>
                      {t('Payer', 'الدفع')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(privacy?.guardianLinks ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: 12, opacity: 0.7 }}>
                        {t('No guardian links found.', 'لا توجد روابط أولياء أمور.')}
                      </td>
                    </tr>
                  ) : (
                    (privacy?.guardianLinks ?? []).map((g, idx) => (
                      <tr key={g.link_id ?? idx}>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>{g.player_name ?? '—'}</td>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>{g.guardian_name ?? '—'}</td>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>{g.state ?? '—'}</td>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                          {g.training_visibility ? t('Granted', 'ممنوحة') : t('No', 'لا')}
                        </td>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                          {g.development_visibility ? t('Granted', 'ممنوحة') : t('No', 'لا')}
                        </td>
                        <td style={{ padding: 8, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                          {g.payer_authority ? t('Granted', 'ممنوحة') : t('No', 'لا')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <OwnerDrawer
        open={Boolean(activeDetail)}
        onClose={() => setActiveDetail(null)}
        title={activeDetail ? (ar ? activeDetail.title.ar : activeDetail.title.en) : ''}
        subtitle={
          activeDetail
            ? `${activeDetail.period.from} → ${activeDetail.period.to} · ${activeDetail.completeness.totalRecords} ${t('rows', 'سجل')}`
            : undefined
        }
      >
        {activeDetail && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => void downloadCsv(activeDetail.reportId)}
                style={{ padding: '7px 12px', borderRadius: 7, fontWeight: 600, cursor: 'pointer' }}
              >
                {t('Export Full CSV', 'تصدير CSV الكامل')}
              </button>
              <button
                type="button"
                onClick={() => printSummary(activeDetail)}
                style={{ padding: '7px 12px', borderRadius: 7, fontWeight: 600, cursor: 'pointer' }}
              >
                {t('Print / Save PDF Summary', 'طباعة / حفظ ملخص PDF')}
              </button>
            </div>

            {activeDetail.metricDefinitions.length > 0 && (
              <div style={{ fontSize: 12, padding: 10, borderRadius: 8, background: 'rgba(148,163,184,0.08)' }}>
                <strong>{t('Metric definitions:', 'تعريفات المؤشرات:')}</strong>
                <ul style={{ margin: '6px 0 0', paddingInlineStart: 18 }}>
                  {activeDetail.metricDefinitions.map(d => (
                    <li key={d.key}>
                      <strong>{ar ? d.label.ar : d.label.en}:</strong> {ar ? d.formula.ar : d.formula.en}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr>
                    {activeColumns.map(c => (
                      <th
                        key={c.key}
                        style={{ textAlign: ar ? 'right' : 'left', padding: 6, borderBottom: '1px solid var(--border, #334155)' }}
                      >
                        {ar ? c.label.ar : c.label.en}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeDetail.rows.length === 0 ? (
                    <tr>
                      <td colSpan={activeColumns.length} style={{ padding: 14, opacity: 0.7 }}>
                        {t('No matching records in this period.', 'لا توجد سجلات مطابقة في هذه الفترة.')}
                      </td>
                    </tr>
                  ) : (
                    activeDetail.rows.map((row, idx) => (
                      <tr key={idx}>
                        {activeColumns.map(c => (
                          <td key={c.key} style={{ padding: 6, borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                            {row[c.key] === null || row[c.key] === undefined ? '—' : String(row[c.key])}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </OwnerDrawer>

      <OwnerDrawer
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={
          selectedReq
            ? `${selectedReq.playerName} · ${selectedReq.kind}`
            : t('Privacy Request Review', 'مراجعة طلب الخصوصية')
        }
        subtitle={
          selectedReq
            ? `${selectedReq.guardianRecipient} · ${selectedReq.status} · v${selectedReq.version}`
            : undefined
        }
      >
        {selectedReq && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {selectedReq.note && (
              <div style={{ padding: 10, borderRadius: 8, background: 'rgba(148,163,184,0.08)', fontSize: 12 }}>
                <strong>{t('Guardian note:', 'ملاحظة ولي الأمر:')}</strong> {selectedReq.note}
              </div>
            )}

            <div>
              <h3 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 8px' }}>
                {t('6-Subsystem Verification (Required Before Completion)', 'التحقق من الأنظمة الستة (مطلوب قبل الإغلاق)')}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {selectedReq.subsystems.map(sub => {
                  const draft = subsystemDrafts[sub.subsystem] ?? { status: sub.status, note: sub.evidenceNote };
                  return (
                    <div
                      key={sub.subsystem}
                      style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>{sub.subsystem}</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <select
                          value={draft.status}
                          onChange={e =>
                            setSubsystemDrafts(prev => ({
                              ...prev,
                              [sub.subsystem]: { ...draft, status: e.target.value as PrivacySubsystemState },
                            }))
                          }
                          style={{ padding: '4px 6px', borderRadius: 6, fontSize: 12 }}
                        >
                          <option value="pending">pending</option>
                          <option value="verified">verified</option>
                          <option value="retention_hold">retention_hold</option>
                          <option value="not_applicable">not_applicable</option>
                          <option value="failed">failed</option>
                        </select>
                        <input
                          type="text"
                          value={draft.note}
                          maxLength={500}
                          placeholder={t('Evidence / retention note', 'ملاحظة الدليل / الاحتفاظ')}
                          onChange={e =>
                            setSubsystemDrafts(prev => ({
                              ...prev,
                              [sub.subsystem]: { ...draft, note: e.target.value },
                            }))
                          }
                          style={{ flex: 1, minWidth: 160, padding: '4px 8px', borderRadius: 6, fontSize: 12 }}
                        />
                        <button
                          type="button"
                          disabled={privacyActionBusy}
                          onClick={() => void updateSubsystem(selectedReq, sub.subsystem)}
                          style={{ padding: '4px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
                        >
                          {t('Save', 'حفظ')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>{t('Policy / Jurisdiction Basis (D-015)', 'الأساس القانوني / الاختصاص (D-015)')}</span>
                <input
                  type="text"
                  value={policyBasis}
                  maxLength={120}
                  onChange={e => setPolicyBasis(e.target.value)}
                  style={{ padding: 7, borderRadius: 6, fontSize: 12 }}
                />
              </label>
              <label style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span>{t('Decision / Completion Note', 'ملاحظة القرار / الإغلاق')}</span>
                <textarea
                  rows={2}
                  value={decisionNote}
                  maxLength={1000}
                  onChange={e => setDecisionNote(e.target.value)}
                  style={{ padding: 7, borderRadius: 6, fontSize: 12 }}
                />
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  disabled={privacyActionBusy}
                  onClick={() => void decideRequest(selectedReq, 'in_review')}
                  style={{ padding: '6px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
                >
                  {t('Mark In Review', 'قيد المراجعة')}
                </button>
                <button
                  type="button"
                  disabled={privacyActionBusy}
                  onClick={() => void decideRequest(selectedReq, 'approved')}
                  style={{ padding: '6px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
                >
                  {t('Approve', 'اعتماد')}
                </button>
                <button
                  type="button"
                  disabled={privacyActionBusy}
                  onClick={() => void decideRequest(selectedReq, 'completed')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'var(--accent, #1B5E3F)',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  {t('Complete (All 6 Verified)', 'إغلاق (بعد توثيق الستة)')}
                </button>
                <button
                  type="button"
                  disabled={privacyActionBusy}
                  onClick={() => void decideRequest(selectedReq, 'rejected')}
                  style={{ padding: '6px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer', color: '#ef4444' }}
                >
                  {t('Reject', 'رفض')}
                </button>
              </div>
            </div>
          </div>
        )}
      </OwnerDrawer>
    </div>
  );
}
