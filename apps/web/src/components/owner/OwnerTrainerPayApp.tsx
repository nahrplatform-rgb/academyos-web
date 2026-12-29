'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { sessionTime } from '@/lib/experience-format';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { useRecoveryState } from './use-recovery-state';
import OwnerDrawer from './OwnerDrawer';

type Staff = { id: string; name: string; branch: string };
type Coverage = { staff: string | null; status: 'present' | 'absent'; version: number; stale?: boolean };
type Event = {
  id: string;
  name: string;
  day: string;
  startsAt: string;
  endsAt: string;
  branch: string;
  assigned: string | null;
  assignedName: string | null;
  status: string;
  coverage: Coverage | null;
};
type Line = { id: string; event: string | null; day: string; name: string; amount: number; start: string; terms: string };
type Run = {
  id: string;
  status: string;
  review: string;
  stale?: boolean;
  total: number;
  approved: number;
  payable: number;
  lines: Line[];
  payouts: { id: string; amount: number; method: string; date: string }[];
  adjustments: { id: string; line: string; amount: number }[];
  requests: { id: string; line: string; reason: string; status: string }[];
  periodStart?: string;
  periodEnd?: string;
  exceptions?: { id: string; name: string; day: string; status: string }[];
};
type Context = {
  role: 'owner' | 'trainer';
  timezone: string;
  staff: Staff[];
  events: Event[];
  next: string | null;
  terms: { id: string; start: string; end?: string; rate: number | null; basis?: string; fixed?: number; fixedUnit?: string; frequency?: string }[];
  run: Run | null;
  periodStart?: string;
  periodEnd?: string;
  defaultFrequency?: string;
};

function scrollPayrollTable(event: KeyboardEvent<HTMLDivElement>) {
  if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const table = event.currentTarget;
  if (table.scrollWidth <= table.clientWidth) return;
  event.preventDefault();
  table.scrollBy({ left: event.key === 'ArrowLeft' ? -48 : 48 });
}

const money = (amount: number) => (amount / 100).toFixed(2);
function minor(value: string, signed = false): number {
  const normal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) - (d <= '٩' ? 0x660 : 0x6f0)))
    .replace('٫', '.');
  if (!(signed ? /^-?\d{1,8}(?:\.\d{1,2})?$/ : /^\d{1,8}(?:\.\d{1,2})?$/).test(normal)) return NaN;
  const negative = normal.startsWith('-');
  const [whole, fraction = ''] = (negative ? normal.slice(1) : normal).split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amount > 0 && amount <= 1_000_000_000 ? (negative ? -amount : amount) : NaN;
}

async function compApi<T>(academy: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/trainer-compensation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ academy, ...body }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Object.hasOwn(json, 'data')) {
    const code = res.status === 401 ? 'sign_in_required' : typeof json.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerTrainerPayApp({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? 'anonymous';
  const storageKey = `academyos:trainer-compensation:${subject}:${academy}:owner`;

  const reqSection = searchParams.get('section');
  const section: 'terms' | 'coverage' | 'run' | 'statement' =
    reqSection === 'coverage' || reqSection === 'run' || reqSection === 'statement' ? reqSection : 'terms';
  const [periodMode, setPeriodMode] = useState<'month' | 'week'>('month');
  const [periodDay, setPeriodDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [month, setMonth] = useState(() => {
    const m = searchParams.get('month');
    return m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : new Date().toISOString().slice(0, 7);
  });
  const [staffId, setStaffId] = useState(() => searchParams.get('staff') ?? '');
  const [context, setContext] = useState<Context | null>(null);
  const [overviewRows, setOverviewRows] = useState<Array<{
    staff: Staff;
    termsLabel: string;
    sessions: number;
    total: number;
    approved: number;
    payable: number;
    status: string;
  }>>([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useRecoveryState<string | null>(storageKey, raw => {
    try {
      const value = JSON.parse(raw ?? 'null')?.operation;
      return typeof value === 'string' ? value : null;
    } catch { return null; }
  });

  const errText = (code: string) => ({
    sign_in_required: t('Session expired. Please sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Trainer compensation access is unavailable.', 'الوصول إلى مستحقات المدربين غير متاح.'),
    invalid: t('Check the entered rate, date, or reference.', 'تحقق من الأجر أو التاريخ أو المرجع.'),
    conflict: t('The saved record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
    review_required: t('Coverage changed after preparation. Refresh the run first.', 'تغيرت التغطية بعد التجهيز. أعد تجهيز المسير.'),
    limited: t('Too many requests. Wait briefly and retry.', 'طلبات كثيرة. انتظر قليلاً وحاول مجدداً.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية قبل الإعادة.'),
  })[code] ?? t('Could not complete the request. Try again.', 'تعذر إتمام الطلب. حاول مجدداً.');

  // Drawer state
  const [drawer, setDrawer] = useState<'none' | 'terms' | 'payout' | 'adjust' | 'approve' | 'extra'>('none');
  const [extraEvent, setExtraEvent] = useState('');
  const [extraReason, setExtraReason] = useState('');
  const [adjRequestId, setAdjRequestId] = useState('');

  // Terms form
  const [basis, setBasis] = useState<'session' | 'fixed' | 'hybrid'>('session');
  const [start, setStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState('');
  const [rate, setRate] = useState('');
  const [fixed, setFixed] = useState('');
  const [fixedUnit, setFixedUnit] = useState<'week' | 'month'>('month');
  const [frequency, setFrequency] = useState<'week' | 'month'>('month');

  // Approve / Payout / Adjust forms
  const [approvalReason, setApprovalReason] = useState('');
  const [confirmedPayout, setConfirmedPayout] = useState<string | null>(null);
  const [payoutAmt, setPayoutAmt] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'cash' | 'instapay' | 'vodafone_cash' | 'bank'>('cash');
  const [payoutDate, setPayoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payoutRef, setPayoutRef] = useState('');
  const [adjLine, setAdjLine] = useState('');
  const [adjAmt, setAdjAmt] = useState('');
  const [adjReason, setAdjReason] = useState('');

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, [storageKey]);

  const readNumber = useRef(0);
  const load = useCallback(async (after?: string | null) => {
    const request = ++readNumber.current;
    setLoading(true);
    setError('');
    try {
      const data = await compApi<Context>(academy, {
        action: 'context',
        view: 'owner',
        ...(periodMode === 'week' ? { period: periodDay } : { month }),
        ...(staffId ? { staff: staffId } : {}),
        ...(after ? { after } : {}),
      });
      if (!mounted.current || request !== readNumber.current) return;
      setContext(prev => (after && prev ? { ...data, events: [...prev.events, ...data.events] } : data));
    } catch (err) {
      if (!mounted.current || request !== readNumber.current) return;
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      if (mounted.current && request === readNumber.current) setLoading(false);
    }
  }, [academy, month, periodDay, periodMode, staffId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setContext(null);
        void load();
      }
    });
    return () => { active = false; };
  }, [load]);

  // Load All-Trainers Payroll Overview when "All trainers" (staffId === '') is selected
  useEffect(() => {
    const staffList = context?.staff ?? [];
    if (staffId || staffList.length === 0) return;
    let active = true;
    Promise.all(
      staffList.slice(0, 25).map(async st => {
        try {
          const res = await compApi<Context>(academy, {
            action: 'context',
            view: 'owner',
            ...(periodMode === 'week' ? { period: periodDay } : { month }),
            staff: st.id,
          });
          const latestTerm = res.terms?.[0];
          const termsLabel = latestTerm
            ? latestTerm.basis === 'fixed'
              ? `${money(latestTerm.fixed ?? 0)} / ${latestTerm.fixedUnit ?? 'mo'}`
              : latestTerm.basis === 'hybrid'
                ? `${money(latestTerm.fixed ?? 0)} + ${money(latestTerm.rate ?? 0)}/sess`
                : `${money(latestTerm.rate ?? 0)}/sess`
            : '—';
          return {
            staff: st,
            termsLabel,
            sessions: res.events?.length ?? 0,
            total: res.run?.total ?? 0,
            approved: res.run?.approved ?? 0,
            payable: res.run?.payable ?? 0,
            status: res.run?.status ?? 'not_prepared',
          };
        } catch {
          return {
            staff: st,
            termsLabel: '—',
            sessions: 0,
            total: 0,
            approved: 0,
            payable: 0,
            status: 'unavailable',
          };
        }
      }),
    ).then(rows => {
      if (!active) return;
      setOverviewRows(rows);
      setOverviewLoading(false);
    });
    return () => {
      active = false;
    };
  }, [academy, context?.staff, month, periodDay, periodMode, staffId]);

  const markAllPresent = async (andPrepare = false) => {
    const unconfirmed = (context?.events ?? []).filter(ev => ev.status !== 'cancelled' && !ev.coverage && (ev.assigned || staffId));
    if (busy || pendingOp) return;
    setBusy(true);
    setError('');
    let count = 0;
    try {
      for (const ev of unconfirmed) {
        await compApi(academy, {
          action: 'coverage',
          operation: crypto.randomUUID(),
          event: ev.id,
          staff: ev.assigned ?? staffId,
          status: 'present',
          version: 0,
        });
        count += 1;
      }
      if (andPrepare && staffId) {
        await compApi(academy, {
          action: 'prepare',
          operation: crypto.randomUUID(),
          staff: staffId,
          ...(periodMode === 'week' ? { period: periodDay } : { month }),
        });
        showToast(
          count > 0
            ? t(`Confirmed ${count} session(s) and prepared payroll run.`, `تم تأكيد ${count} حصة وتجهيز مسير المستحقات.`)
            : t('Payroll run prepared.', 'تم تجهيز مسير المستحقات.'),
          'success',
        );
        switchSection('run');
      } else if (count > 0) {
        showToast(t(`Marked ${count} session(s) present.`, `تم تأكيد حضور ${count} حصة.`), 'success');
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const openApproveDrawer = () => {
    if (!approvalReason.trim()) {
      setApprovalReason(t('Approved for payout', 'تم الاعتماد للصرف'));
    }
    setDrawer('approve');
  };

  const run = context?.run ?? null;
  const payoutKey = JSON.stringify([run?.id, run?.payable, payoutAmt, payoutMethod, payoutDate, payoutRef]);
  const payoutAboveBalance = Boolean(run && minor(payoutAmt) > run.payable);
  const payoutReady = run && run.payable > 0 && !payoutAboveBalance && !Number.isNaN(minor(payoutAmt))
    && payoutDate && (payoutMethod === 'cash' || payoutRef.trim());
  const openPayoutDrawer = () => {
    if (!run || run.payable <= 0 || busy || pendingOp) return;
    setConfirmedPayout(null);
    setPayoutAmt(money(run.payable));
    setPayoutMethod('cash');
    setPayoutRef('');
    setPayoutDate(new Date().toISOString().slice(0, 10));
    setDrawer('payout');
  };

  const runCommand = async (action: string, fields: Record<string, unknown>, onSuccess?: () => void) => {
    if (busy || pendingOp) return;
    const operation = crypto.randomUUID();
    try { sessionStorage.setItem(storageKey, JSON.stringify({ operation })); } catch { /* ignore */ }
    setPendingOp(operation);
    setBusy(true);
    setError('');
    try {
      await compApi(academy, { action, operation, ...fields });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Saved successfully.', 'تم الحفظ بنجاح.'), 'success');
      await load();
      if (onSuccess) onSuccess();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'conflict', 'review_required', 'limited'].includes(code)) {
        sessionStorage.removeItem(storageKey);
        setPendingOp(null);
        setError(code);
      } else {
        setError('unknown');
      }
    } finally {
      setBusy(false);
    }
  };

  const reconcileOp = async () => {
    if (!pendingOp || busy) return;
    setBusy(true);
    setError('');
    try {
      await compApi(academy, { action: 'operation', operation: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Operation reconciled.', 'تمت مطابقة العملية.'), 'success');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  const downloadPayslip = async () => {
    if (!context?.run) return;
    setBusy(true);
    try {
      const res = await fetch('/api/trainer-compensation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'payslip', academy, view: 'owner', run: context.run.id, locale }),
      });
      if (!res.ok) throw new Error('unavailable');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trainer-payslip-${context.run.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('unavailable');
    } finally {
      setBusy(false);
    }
  };

  const selectedTrainer = context?.staff.find(s => s.id === staffId) ?? null;

  const tabs: Array<{ id: 'terms' | 'coverage' | 'run' | 'statement'; label: string }> = [
    { id: 'terms', label: t('Pay terms', 'شروط الأجر') },
    { id: 'coverage', label: t('Session coverage', 'تغطية الحصص') },
    { id: 'run', label: t('Payroll run', 'مسير المستحقات') },
    { id: 'statement', label: t('Payouts & payslip', 'الصرف وكشف الراتب') },
  ];

  const sourceLine = run?.lines.find(line => line.id === searchParams.get('coverageLine') && line.event);
  const sourceCovered = Boolean(sourceLine && context?.events.some(event => event.id === sourceLine.event));
  const returnToRun = useRef<HTMLButtonElement>(null);
  const sourceAction = useRef<HTMLButtonElement>(null);
  const sourceLineId = sourceLine?.id;
  useEffect(() => {
    if (!sourceLineId) return;
    if (section === 'coverage') returnToRun.current?.focus();
    if (section === 'run') sourceAction.current?.focus();
  }, [section, sourceLineId, sourceCovered]);

  const switchSection = (next: typeof section, coverageLine?: string) => {
    if (next === section && !coverageLine) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('section', next);
    if (coverageLine) params.set('coverageLine', coverageLine);
    else params.delete('coverageLine');
    params.set('month', month);
    if (staffId) params.set('staff', staffId);
    else params.delete('staff');
    router.push(`/${locale}/workspace/${academy}/trainer-compensation?${params.toString()}`, { scroll: false });
  };

  const backToEarnings = sourceLine && (
    <button type="button" className="ao-btn" ref={returnToRun} onClick={() => switchSection('run', sourceLine.id)}>
      {t('Back to earnings review', 'العودة إلى مراجعة المستحقات')}
    </button>
  );

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ao-page-head">
        <div>
          <h1>{t('Trainer Pay', 'مستحقات المدربين')}</h1>
          <p className="ao-subtitle">
            {t('Configure pay terms, confirm session coverage, approve runs, and record payouts.', 'ضبط شروط الأجر وتأكيد تغطية الحصص واعتماد المسيرات وتسجيل الصرف.')}
          </p>
        </div>
        <div className="ao-head-actions">
          <div className="ao-tabs">
            <button type="button" className="ao-tab" aria-pressed={periodMode === 'month'} onClick={() => setPeriodMode('month')}>
              {t('Month', 'شهري')}
            </button>
            <button type="button" className="ao-tab" aria-pressed={periodMode === 'week'} onClick={() => setPeriodMode('week')}>
              {t('Week', 'أسبوعي')}
            </button>
          </div>
          {periodMode === 'month' ? (
            <input type="month" className="ao-input" style={{ width: 'auto' }} value={month} onChange={e => setMonth(e.target.value)} />
          ) : (
            <input type="date" className="ao-input" style={{ width: 'auto' }} value={periodDay} onChange={e => setPeriodDay(e.target.value)} />
          )}
          <select
            className="ao-input"
            style={{ width: 'auto', minWidth: 180 }}
            value={staffId}
            onChange={e => setStaffId(e.target.value)}
          >
            <option value="">{t('All trainers', 'كل المدربين')}</option>
            {(context?.staff ?? []).map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <button type="button" className="ao-btn ao-btn-primary" disabled={!staffId} onClick={() => setDrawer('terms')}>
            {t('Set pay terms', 'تعيين شروط الأجر')}
          </button>
        </div>
      </div>

      {staffId && (
        <div
          className="ao-card"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13 }}>
            <button type="button" className="ao-btn" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setStaffId('')}>
              {t('← All trainers', '→ كل المدربين')}
            </button>
            <strong>{selectedTrainer?.name ?? ''}</strong>
            <span style={{ color: 'var(--ao-muted)' }}>·</span>
            <span>
              <strong>1.</strong> {t('Coverage', 'التغطية')}:{' '}
              {(context?.events ?? []).filter(e => Boolean(e.coverage)).length}/{context?.events.length ?? 0}
            </span>
            <span style={{ color: 'var(--ao-muted)' }}>→</span>
            <span>
              <strong>2.</strong> {t('Run', 'المسير')}:{' '}
              {run ? `${money(run.total)} (${run.status})` : t('Not prepared', 'غير مجهز')}
            </span>
            <span style={{ color: 'var(--ao-muted)' }}>→</span>
            <span>
              <strong>3.</strong> {t('Payable', 'المستحق')}:{' '}
              <strong>{run ? money(run.payable) : '0.00'}</strong>
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(context?.events ?? []).some(ev => ev.status !== 'cancelled' && !ev.coverage && (ev.assigned || staffId)) ? (
              <button type="button" className="ao-btn ao-btn-primary" disabled={busy || Boolean(pendingOp)} onClick={() => void markAllPresent(true)}>
                {t('Confirm all & Prepare run', 'تأكيد الكل وتجهيز المسير')}
              </button>
            ) : !run ? (
              <button
                type="button"
                className="ao-btn ao-btn-primary"
                disabled={busy || Boolean(pendingOp)}
                onClick={() =>
                  void runCommand(
                    'prepare',
                    periodMode === 'week' ? { staff: staffId, period: periodDay } : { staff: staffId, month },
                    () => switchSection('run'),
                  )
                }
              >
                {t('Prepare payroll run', 'تجهيز مسير المستحقات')}
              </button>
            ) : run.approved < run.total ? (
              <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={openApproveDrawer}>
                {t(`Approve ${money(run.total)}`, `اعتماد ${money(run.total)}`)}
              </button>
            ) : run.payable > 0 ? (
              <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={openPayoutDrawer}>
                {t(`Pay ${money(run.payable)}`, `صرف ${money(run.payable)}`)}
              </button>
            ) : (
              <button type="button" className="ao-btn" disabled={busy} onClick={() => void downloadPayslip()}>
                {t('Download PDF payslip', 'تنزيل كشف الراتب PDF')}
              </button>
            )}
          </div>
        </div>
      )}

      {staffId && (
        <div className="ao-pill-tabs" style={{ marginBottom: 18 }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`ao-pill-tab ${section === tab.id ? 'active' : ''}`}
              aria-current={section === tab.id ? 'page' : undefined}
              onClick={() => switchSection(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}
        aria-label={t('Payroll totals', 'مجاميع المستحقات')}
      >
        <div className="ao-kpi" style={{ borderBlockEnd: '3px solid #f59e0b' }}>
          <div className="ao-kpi-label">{t('Payable now', 'المستحق للصرف الآن')}</div>
          <div className="ao-kpi-val"><bdi>{money(staffId ? run?.payable ?? 0 : overviewRows.reduce((total, row) => total + row.payable, 0))}</bdi></div>
        </div>
        <div className="ao-kpi">
          <div className="ao-kpi-label">{t('Accrued / Run total', 'الإجمالي المستحق')}</div>
          <div className="ao-kpi-val"><bdi>{money(staffId ? run?.total ?? 0 : overviewRows.reduce((total, row) => total + row.total, 0))}</bdi></div>
        </div>
        <div className="ao-kpi" style={{ borderBlockEnd: '3px solid #22c55e' }}>
          <div className="ao-kpi-label">{t('Approved', 'المعتمد')}</div>
          <div className="ao-kpi-val"><bdi>{money(staffId ? run?.approved ?? 0 : overviewRows.reduce((total, row) => total + row.approved, 0))}</bdi></div>
        </div>
        <div className="ao-kpi">
          <div className="ao-kpi-label">{t('Sessions in period', 'الحصص في الفترة')}</div>
          <div className="ao-kpi-val"><bdi>{staffId ? context?.events.length ?? 0 : overviewRows.reduce((total, row) => total + row.sessions, 0)}</bdi></div>
        </div>
      </div>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('Unconfirmed payroll operation pending reconciliation.', 'توجد عملية مستحقات غير مؤكدة بانتظار المطابقة.')}</span>
          <button type="button" className="ao-btn ao-btn-primary" onClick={() => void reconcileOp()} disabled={busy}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{errText(error)}</span>
          <button type="button" className="ao-btn" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading ? (
        <div className="ao-card" style={{ display: 'grid', gap: 10 }}>
          <div className="ao-skel" style={{ height: 48 }} />
          <div className="ao-skel" style={{ height: 48 }} />
          <div className="ao-skel" style={{ height: 48 }} />
        </div>
      ) : !staffId ? (
        <section className="ao-card">
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">{t('All Trainers Payroll Overview', 'ملخص مستحقات جميع المدربين')}</h2>
              <p className="ao-subtitle">
                {t('Click any trainer to manage their pay terms, session coverage, payroll run, and payouts.', 'اضغط على أي مدرب لإدارة شروط الأجر وتغطية الحصص ومسير الرواتب والصرف.')}
              </p>
            </div>
          </div>
          {overviewLoading ? (
            <div className="ao-skel" style={{ height: 64 }} />
          ) : overviewRows.length === 0 ? (
            <div className="ao-empty">{t('No trainers found for this academy.', 'لا يوجد مدربون في هذه الأكاديمية.')}</div>
          ) : (
            <div className="ao-table-wrap ao-payroll-scroll" role="region" tabIndex={0} onKeyDown={scrollPayrollTable} aria-label={t('All trainers payroll overview', 'ملخص مستحقات جميع المدربين')}>
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Trainer', 'المدرب')}</th>
                    <th>{t('Pay Terms', 'شروط الأجر')}</th>
                    <th>{t('Sessions', 'الحصص')}</th>
                    <th>{t('Run Total', 'الإجمالي')}</th>
                    <th>{t('Payable', 'المستحق')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Actions', 'الإجراءات')}</th>
                  </tr>
                </thead>
                <tbody>
                  {overviewRows.map(row => (
                    <tr key={row.staff.id} style={{ cursor: 'pointer' }} onClick={() => setStaffId(row.staff.id)}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{row.staff.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{row.staff.branch}</div>
                      </td>
                      <td>{row.termsLabel}</td>
                      <td>{row.sessions}</td>
                      <td><bdi>{money(row.total)}</bdi></td>
                      <td><strong style={{ color: row.payable > 0 ? '#dc2626' : 'inherit' }}><bdi>{money(row.payable)}</bdi></strong></td>
                      <td><span className="ao-badge muted">{row.status}</span></td>
                      <td onClick={e => e.stopPropagation()}>
                        <button type="button" className="ao-btn ao-btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setStaffId(row.staff.id)}>
                          {t('Manage', 'إدارة')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : section === 'terms' ? (
        <section className="ao-card">
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">{t('Active & historical pay terms', 'شروط الأجر الحالية والسابقة')}</h2>
              <p className="ao-subtitle">
                {selectedTrainer?.name ?? t('Select a trainer above', 'اختر مدرباً من الأعلى')}
                {context?.defaultFrequency ? ` · ${t('Academy default', 'افتراضي الأكاديمية')}: ${context.defaultFrequency}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ao-btn"
                disabled={busy}
                onClick={() =>
                  void runCommand('default', {
                    frequency: context?.defaultFrequency === 'week' ? 'month' : 'week',
                  })
                }
              >
                {context?.defaultFrequency === 'week'
                  ? t('Switch default to monthly', 'تحويل الافتراضي إلى شهري')
                  : t('Switch default to weekly', 'تحويل الافتراضي إلى أسبوعي')}
              </button>
              <button type="button" className="ao-btn ao-btn-primary" disabled={!staffId} onClick={() => setDrawer('terms')}>
                {t('Add pay terms', 'إضافة شروط أجر')}
              </button>
            </div>
          </div>
          {(context?.terms ?? []).length === 0 ? (
            <div className="ao-empty">{t('No pay terms recorded for this trainer.', 'لا توجد شروط أجر مسجلة لهذا المدرب.')}</div>
          ) : (
            <div className="ao-table-wrap ao-payroll-scroll" role="region" tabIndex={0} onKeyDown={scrollPayrollTable} aria-label={t('Pay terms', 'شروط الأجر')}>
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Basis', 'الأساس')}</th>
                    <th>{t('Session rate', 'أجر الحصة')}</th>
                    <th>{t('Fixed', 'الثابت')}</th>
                    <th>{t('Effective window', 'فترة السريان')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(context?.terms ?? []).map(term => (
                    <tr key={term.id}>
                      <td><strong>{term.basis ?? 'session'}</strong></td>
                      <td><bdi>{term.rate != null ? money(term.rate) : '—'}</bdi></td>
                      <td><bdi>{term.fixed ? `${money(term.fixed)} / ${term.fixedUnit ?? 'month'}` : '—'}</bdi></td>
                      <td><bdi>{term.start}{term.end ? ` → ${term.end}` : ''}</bdi></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : section === 'coverage' ? (
        <section className="ao-card">
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">{t('Session coverage confirmation', 'تأكيد تغطية الحصص')}</h2>
              <p className="ao-subtitle">{t('Mark each session present or absent before preparing the payroll run.', 'حدد حضور أو غياب المدرب لكل حصة قبل تجهيز المسير.')}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(context?.events ?? []).some(ev => ev.status !== 'cancelled' && !ev.coverage && (ev.assigned || staffId)) && (
                <button type="button" className="ao-btn ao-btn-primary" disabled={busy || Boolean(pendingOp)} onClick={() => void markAllPresent()}>
                  {t(
                    `Mark all present (${(context?.events ?? []).filter(ev => ev.status !== 'cancelled' && !ev.coverage && (ev.assigned || staffId)).length})`,
                    `تأكيد حضور الكل (${(context?.events ?? []).filter(ev => ev.status !== 'cancelled' && !ev.coverage && (ev.assigned || staffId)).length})`,
                  )}
                </button>
              )}
              <button type="button" className="ao-btn" disabled={!staffId || (context?.events ?? []).length === 0} onClick={() => setDrawer('extra')}>
                {t('+ Add extra session', '+ إضافة حصة إضافية')}
              </button>
            </div>
          </div>
          {sourceLine && !sourceCovered && (
            <div className="ao-alert">
              <p><bdi>{sourceLine.name}</bdi> · <bdi>{sourceLine.day}</bdi></p>
              {backToEarnings}
            </div>
          )}
          {(context?.events ?? []).length === 0 ? (
            <div className="ao-empty">{t('No sessions in this period.', 'لا توجد حصص في هذه الفترة.')}</div>
          ) : (
            <div className="ao-table-wrap ao-payroll-scroll" role="region" tabIndex={0} onKeyDown={scrollPayrollTable} aria-label={t('Session coverage', 'تغطية الحصص')}>
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Session', 'الحصة')}</th>
                    <th>{t('Date & time', 'التاريخ والوقت')}</th>
                    <th>{t('Status', 'الحالة')}</th>
                    <th>{t('Confirm coverage', 'تأكيد التغطية')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(context?.events ?? []).map(ev => (
                    <tr key={ev.id} className={sourceLine?.event === ev.id ? 'ao-payroll-source-row' : undefined}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{ev.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}>{ev.assignedName ?? t('Unassigned', 'غير معين')}</div>
                        {sourceLine?.event === ev.id && backToEarnings}
                      </td>
                      <td>
                        <bdi>{ev.day}</bdi> · <bdi>{sessionTime(locale, context?.timezone ?? 'UTC', ev.startsAt, ev.endsAt).time}</bdi>
                      </td>
                      <td>
                        <span className={`ao-badge ${ev.coverage?.status === 'present' ? 'ok' : ev.coverage?.status === 'absent' ? 'danger' : 'muted'}`}>
                          {ev.coverage?.status ?? t('Unconfirmed', 'غير مؤكد')}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="ao-btn"
                            disabled={busy || Boolean(pendingOp) || ev.status === 'cancelled' || (!ev.assigned && !staffId)}
                            onClick={() =>
                              void runCommand('coverage', {
                                event: ev.id,
                                staff: ev.assigned ?? staffId,
                                status: 'present',
                                version: ev.coverage?.version ?? 0,
                              })
                            }
                          >
                            {t('Present', 'حاضر')}
                          </button>
                          {staffId && ev.assigned && ev.assigned !== staffId && (
                            <button type="button" className="ao-btn"
                              disabled={busy || Boolean(pendingOp) || ev.status === 'cancelled'}
                              onClick={() => void runCommand('coverage', {
                                event: ev.id, staff: staffId, status: 'present', version: ev.coverage?.version ?? 0,
                              })}>
                              {t('Use substitute', 'تعيين بديل')} · {selectedTrainer?.name}
                            </button>
                          )}
                          <button
                            type="button"
                            className="ao-btn"
                            disabled={busy || Boolean(pendingOp) || ev.status === 'cancelled'}
                            onClick={() =>
                              void runCommand('coverage', {
                                event: ev.id,
                                staff: null,
                                status: 'absent',
                                version: ev.coverage?.version ?? 0,
                              })
                            }
                          >
                            {t('Absent', 'غائب')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {context?.next && (
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="ao-btn" disabled={loading || busy} onClick={() => void load(context?.next)}>
                {t('Load more sessions', 'تحميل المزيد من الحصص')}
              </button>
            </div>
          )}
        </section>
      ) : section === 'run' ? (
        <section className="ao-card">
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">{t('Payroll run', 'مسير المستحقات')}</h2>
              <p className="ao-subtitle">
                {run ? `${t('Status', 'الحالة')}: ${run.status}` : t('Prepare a run to calculate earnings from confirmed coverage.', 'جهّز المسير لحساب المستحقات من التغطية المؤكدة.')}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ao-btn"
                disabled={busy || !staffId}
                onClick={() =>
                  void runCommand(
                    'prepare',
                    periodMode === 'week' ? { staff: staffId, period: periodDay } : { staff: staffId, month },
                  )
                }
              >
                {run ? t('Refresh run', 'إعادة التجهيز') : t('Prepare run', 'تجهيز المسير')}
              </button>
              {run && (
                <>
                  <button type="button" className="ao-btn" onClick={() => setDrawer('adjust')}>
                    {t('Adjust line', 'تعديل بند')}
                  </button>
                  <button type="button" className="ao-btn ao-btn-primary" onClick={openApproveDrawer}>
                    {t('Approve run', 'اعتماد المسير')}
                  </button>
                </>
              )}
            </div>
          </div>

          {!run ? (
            <div className="ao-empty">{t('No payroll run prepared for this trainer and month yet.', 'لم يتم تجهيز مسير لهذا المدرب والشهر بعد.')}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {(run.requests?.length ?? 0) > 0 && (
                <div className="ao-alert" style={{ display: 'grid', gap: 8 }}>
                  <strong>{t('Trainer correction requests', 'طلبات تعديل من المدرب')} ({run.requests.length})</strong>
                  {run.requests.map(req => (
                    <div key={req.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span>{req.reason} · <em>{req.status}</em></span>
                      <button
                        type="button"
                        className="ao-btn ao-btn--sm"
                        onClick={() => { setAdjLine(req.line); setAdjRequestId(req.id); setDrawer('adjust'); }}
                      >
                        {t('Adjust line', 'تعديل البند')}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {(run.exceptions?.length ?? 0) > 0 && (
                <div className="ao-alert" style={{ display: 'grid', gap: 6 }}>
                  <strong>{t('Coverage exceptions', 'استثناءات التغطية')} ({run.exceptions!.length})</strong>
                  {run.exceptions!.map(ex => (
                    <div key={ex.id} style={{ fontSize: 12.5 }}>
                      <bdi>{ex.day}</bdi> · {ex.name} ({ex.status})
                    </div>
                  ))}
                </div>
              )}

              <div className="ao-table-wrap ao-payroll-scroll" role="region" tabIndex={0} onKeyDown={scrollPayrollTable} aria-label={t('Earning lines', 'تفاصيل المستحقات')}>
                <table className="ao-table">
                  <thead>
                    <tr>
                      <th>{t('Date', 'التاريخ')}</th>
                      <th>{t('Session / Line', 'الحصة / البند')}</th>
                      <th>{t('Amount', 'المبلغ')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {run.lines.map(l => (
                      <tr key={l.id}>
                        <td><bdi>{l.day}</bdi></td>
                        <td>
                          {l.event ? (
                            <button type="button" className="ao-btn ao-payroll-source"
                              ref={l.id === sourceLineId ? sourceAction : undefined}
                              onClick={() => switchSection('coverage', l.id)}
                            >
                              {l.name}
                            </button>
                          ) : l.name}
                        </td>
                        <td><strong><bdi>{money(l.amount)}</bdi></strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="ao-card">
          <div className="ao-card-head">
            <div>
              <h2 className="ao-card-title">{t('Payouts & payslip', 'المدفوعات وكشف الراتب')}</h2>
              <p className="ao-subtitle">{t('Record bank or cash payouts and export the signed PDF payslip.', 'تسجيل الصرف النقدي أو البنكي وتصدير كشف الراتب PDF.')}</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {run && (
                <>
                  <button type="button" className="ao-btn" disabled={busy} onClick={() => void downloadPayslip()}>
                    {t('Download PDF payslip', 'تنزيل كشف الراتب PDF')}
                  </button>
                  <button type="button" className="ao-btn ao-btn-primary" onClick={openPayoutDrawer}>
                    {t('Record payout', 'تسجيل صرف')}
                  </button>
                </>
              )}
            </div>
          </div>
          {!run || run.payouts.length === 0 ? (
            <div className="ao-empty">{t('No payouts recorded for this run yet.', 'لا توجد مدفوعات مسجلة لهذا المسير بعد.')}</div>
          ) : (
            <div className="ao-table-wrap ao-payroll-scroll" role="region" tabIndex={0} onKeyDown={scrollPayrollTable} aria-label={t('Recorded payouts', 'المدفوعات المسجلة')}>
              <table className="ao-table">
                <thead>
                  <tr>
                    <th>{t('Date', 'التاريخ')}</th>
                    <th>{t('Method', 'الطريقة')}</th>
                    <th>{t('Amount', 'المبلغ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {run.payouts.map(p => (
                    <tr key={p.id}>
                      <td><bdi>{p.date}</bdi></td>
                      <td>{p.method}</td>
                      <td><strong><bdi>{money(p.amount)}</bdi></strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Pay Terms Drawer */}
      <OwnerDrawer
        open={drawer === 'terms'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Set pay terms', 'تعيين شروط الأجر')}
        subtitle={selectedTrainer?.name}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Pay basis', 'أساس الأجر')}</span>
            <select className="ao-input" value={basis} onChange={e => setBasis(e.target.value as 'session' | 'fixed' | 'hybrid')}>
              <option value="session">{t('Per session', 'لكل حصة')}</option>
              <option value="fixed">{t('Fixed salary', 'راتب ثابت')}</option>
              <option value="hybrid">{t('Hybrid (fixed + session)', 'هجين (ثابت + حصة)')}</option>
            </select>
          </label>
          {basis !== 'fixed' && (
            <label className="ao-field">
              <span>{t('Session rate', 'أجر الحصة')}</span>
              <input className="ao-input" value={rate} onChange={e => setRate(e.target.value)} placeholder="150.00" />
            </label>
          )}
          {basis !== 'session' && (
            <>
              <label className="ao-field">
                <span>{t('Fixed amount', 'المبلغ الثابت')}</span>
                <input className="ao-input" value={fixed} onChange={e => setFixed(e.target.value)} placeholder="3000.00" />
              </label>
              <label className="ao-field">
                <span>{t('Fixed unit', 'وحدة الثابت')}</span>
                <select className="ao-input" value={fixedUnit} onChange={e => setFixedUnit(e.target.value as 'week' | 'month')}>
                  <option value="month">{t('Per month', 'شهرياً')}</option>
                  <option value="week">{t('Per week', 'أسبوعياً')}</option>
                </select>
              </label>
            </>
          )}
          <label className="ao-field">
            <span>{t('Pay frequency', 'دورية الصرف')}</span>
            <select className="ao-input" value={frequency} onChange={e => setFrequency(e.target.value as 'week' | 'month')}>
              <option value="month">{t('Monthly', 'شهري')}</option>
              <option value="week">{t('Weekly', 'أسبوعي')}</option>
            </select>
          </label>
          <label className="ao-field">
            <span>{t('Start date', 'تاريخ البدء')}</span>
            <input type="date" className="ao-input" value={start} onChange={e => setStart(e.target.value)} />
          </label>
          <label className="ao-field">
            <span>{t('Optional end date', 'تاريخ الانتهاء (اختياري)')}</span>
            <input type="date" className="ao-input" value={end} onChange={e => setEnd(e.target.value)} />
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !staffId}
            onClick={() =>
              void runCommand(
                'terms',
                {
                  staff: staffId,
                  start,
                  end: end || null,
                  basis,
                  rate: basis === 'fixed' ? 0 : minor(rate),
                  fixed: basis === 'session' ? 0 : minor(fixed),
                  fixedUnit: basis === 'session' ? null : fixedUnit,
                  frequency,
                },
                () => { setRate(''); setFixed(''); setDrawer('none'); },
              )
            }
          >
            {t('Save pay terms', 'حفظ شروط الأجر')}
          </button>
        </div>
      </OwnerDrawer>

      {/* Approve Run Drawer */}
      <OwnerDrawer
        open={drawer === 'approve'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Approve payroll run', 'اعتماد مسير المستحقات')}
        subtitle={run ? `${t('Total', 'الإجمالي')}: ${money(run.total)}` : undefined}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Approval note (required)', 'ملاحظة الاعتماد (مطلوبة)')}</span>
            <input className="ao-input" value={approvalReason} onChange={e => setApprovalReason(e.target.value)} placeholder={t('Verified coverage & rates', 'تم التحقق من التغطية والأجور')} />
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !run || !approvalReason.trim()}
            onClick={() =>
              void runCommand(
                'approve',
                { run: run!.id, review: run!.review, reason: approvalReason.trim() },
                () => { setApprovalReason(''); setDrawer('none'); },
              )
            }
          >
            {t('Confirm approval', 'تأكيد الاعتماد')}
          </button>
        </div>
      </OwnerDrawer>

      {/* Adjust Line Drawer */}
      <OwnerDrawer
        open={drawer === 'adjust'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Adjust payroll line', 'تعديل بند في المسير')}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Line', 'البند')}</span>
            <select className="ao-input" value={adjLine} onChange={e => setAdjLine(e.target.value)}>
              <option value="">{t('Select line…', 'اختر بنداً…')}</option>
              {(run?.lines ?? []).map(l => (
                <option key={l.id} value={l.id}>{l.day} · {l.name} ({money(l.amount)})</option>
              ))}
            </select>
          </label>
          <label className="ao-field">
            <span>{t('Signed adjustment amount (+/-)', 'مبلغ التعديل (+/-)')}</span>
            <input className="ao-input" value={adjAmt} onChange={e => setAdjAmt(e.target.value)} placeholder="-50.00 or 50.00" />
          </label>
          <label className="ao-field">
            <span>{t('Reason (required)', 'السبب (مطلوب)')}</span>
            <input className="ao-input" value={adjReason} onChange={e => setAdjReason(e.target.value)} />
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !adjLine || Number.isNaN(minor(adjAmt, true)) || !adjReason.trim()}
            onClick={() =>
              void runCommand(
                'adjust',
                {
                  line: adjLine,
                  amount: minor(adjAmt, true),
                  reason: adjReason.trim(),
                  ...(adjRequestId ? { request: adjRequestId } : {}),
                },
                () => { setAdjAmt(''); setAdjReason(''); setAdjRequestId(''); setDrawer('none'); },
              )
            }
          >
            {t('Save adjustment', 'حفظ التعديل')}
          </button>
        </div>
      </OwnerDrawer>

      {/* Extra Session Drawer */}
      <OwnerDrawer
        open={drawer === 'extra'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Add extra session coverage', 'إضافة تغطية حصة إضافية')}
        subtitle={selectedTrainer?.name}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Session', 'الحصة')}</span>
            <select className="ao-input" value={extraEvent} onChange={e => setExtraEvent(e.target.value)}>
              <option value="">{t('Select session…', 'اختر حصة…')}</option>
              {(context?.events ?? []).map(ev => (
                <option key={ev.id} value={ev.id}>{ev.day} · {ev.name}</option>
              ))}
            </select>
          </label>
          <label className="ao-field">
            <span>{t('Reason (required)', 'السبب (مطلوب)')}</span>
            <input className="ao-input" value={extraReason} onChange={e => setExtraReason(e.target.value)} />
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !staffId || !extraEvent || !extraReason.trim()}
            onClick={() =>
              void runCommand(
                'extra',
                { event: extraEvent, staff: staffId, reason: extraReason.trim() },
                () => { setExtraEvent(''); setExtraReason(''); setDrawer('none'); },
              )
            }
          >
            {t('Record extra session', 'تسجيل الحصة الإضافية')}
          </button>
        </div>
      </OwnerDrawer>

      {/* Record Payout Drawer */}
      <OwnerDrawer
        open={drawer === 'payout'}
        onClose={() => setDrawer('none')}
        locale={locale}
        title={t('Record payout', 'تسجيل صرف مستحقات')}
      >
        <div onChangeCapture={() => setConfirmedPayout(null)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Payout amount', 'مبلغ الصرف')}</span>
            <input className="ao-input" value={payoutAmt} onChange={e => setPayoutAmt(e.target.value)} placeholder={run ? money(run.payable) : '0.00'} />
          </label>
          <label className="ao-field">
            <span>{t('Method', 'طريقة الصرف')}</span>
            <select
              className="ao-input"
              value={payoutMethod}
              onChange={e => setPayoutMethod(e.target.value as 'cash' | 'instapay' | 'vodafone_cash' | 'bank')}
            >
              <option value="cash">{t('Cash', 'نقدي')}</option>
              <option value="instapay">InstaPay</option>
              <option value="vodafone_cash">Vodafone Cash</option>
              <option value="bank">{t('Bank transfer', 'تحويل بنكي')}</option>
            </select>
          </label>
          <label className="ao-field">
            <span>{t('Payout date', 'تاريخ الصرف')}</span>
            <input type="date" className="ao-input" value={payoutDate} onChange={e => setPayoutDate(e.target.value)} />
          </label>
          <label className="ao-field">
            <span>{payoutMethod !== 'cash' ? t('Reference / Handle (required)', 'المرجع / الحساب (مطلوب)') : t('Reference (optional)', 'المرجع (اختياري)')}</span>
            <input
              className="ao-input"
              value={payoutRef}
              onChange={e => setPayoutRef(e.target.value)}
              placeholder={payoutMethod === 'instapay' ? 'IPN-123456' : payoutMethod === 'vodafone_cash' ? '010XXXXXXXX' : ''}
            />
          </label>
          {payoutAboveBalance && <p role="alert">{t('Amount exceeds the unpaid balance.', 'المبلغ يتجاوز الرصيد المستحق.')}</p>}
          <label>
            <input type="checkbox" disabled={!payoutReady || busy || Boolean(pendingOp)}
              checked={confirmedPayout === payoutKey}
              onChange={e => setConfirmedPayout(e.target.checked ? payoutKey : null)} />
            {t('I confirm this payout', 'أؤكد هذا الصرف')}
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || Boolean(pendingOp) || !payoutReady || confirmedPayout !== payoutKey}
            onClick={() => {
              const apiMethod = payoutMethod === 'cash' ? 'cash' : 'bank';
              const refValue =
                payoutMethod === 'instapay'
                  ? `InstaPay: ${payoutRef.trim()}`
                  : payoutMethod === 'vodafone_cash'
                    ? `Vodafone Cash: ${payoutRef.trim()}`
                    : payoutRef.trim();
              void runCommand(
                'payout',
                { run: run!.id, amount: minor(payoutAmt), method: apiMethod, date: payoutDate, reference: refValue },
                () => { setPayoutAmt(''); setPayoutRef(''); setDrawer('none'); },
              );
            }}
          >
            {t('Confirm payout', 'تأكيد الصرف')}
          </button>
        </div>
      </OwnerDrawer>
    </div>
  );
}
