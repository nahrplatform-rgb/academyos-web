'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import OwnerDrawer from './OwnerDrawer';

type Subscription = {
  id: string;
  plan: string;
  planVersion: number;
  trialStart: string;
  trialEnd: string;
  periodStart: string;
  periodEnd: string;
  due: string;
  graceEnd: string;
  status: string;
  programCount: number;
  programLimit: number;
  price: number;
};
type Invoice = { id: string; amount: number; paid: number; balance: number; issuedOn: string; due: string; periodStart: string; periodEnd: string };
type Claim = { id: string; amount: number; reference: string; state: string; version: number; submittedOn: string; reason: string | null };
type CapacityResource = { base: number | null; effective: number | null; used: number | null; exception: { limit: number; expiresOn: string; reason: string } | null };
type Capacity = {
  subscribed: boolean;
  enforced: boolean;
  resources: Record<'program' | 'player' | 'branch' | 'staff' | 'storage', CapacityResource>;
  storageMeasuredOn: string | null;
};
type Context = {
  role: 'owner' | 'platform';
  subscription: Subscription | null;
  invoice: Invoice | null;
  claims: Claim[];
  prepaidAvailable?: boolean;
  capacity?: Capacity;
  commercialStatus?: { state: string; accountType: string; setupComplete: boolean; paidThrough: string | null; nextAction: string };
};
type PrepaidQuote = { months: number; amount: number; revision: string; start: string; end: string };
type PrepaidInvoice = { id: string; amount: number; paid: number; due: string; state: string; start: string; end: string };
type PrepaidClaim = { id: string; amount: number; reference: string; state: string; version: number; transferredOn: string; reason: string | null; proofStatus: string };
type PrepaidContext = { available: boolean; today: string; paidThrough?: string | null; current: string | null; creditBalance: number; invoices: PrepaidInvoice[]; claims: PrepaidClaim[] };
type PlanChange = {
  id: string;
  changeType: string;
  effectiveOn: string;
  fromVersion: number;
  toVersion: number;
  currentPrice: number;
  newPrice: number;
  currentProgramLimit: number;
  newProgramLimit: number;
  status: string;
};
type SettingsContext = {
  revision: number;
  profile: { billingName: string; billingEmail: string };
  preferences: { billingReminders: boolean };
  cancellation?: { paidThrough: string | null; canCancel: boolean; cancelledAt: string | null; effectiveOn: string | null };
};
type ExportJob = { id: string; scopes: string[]; status: string; expiresAt: string; createdAt: string };
type ExportStatus = {
  retention?: { state: string; readOnlyStartsOn: string | null; archiveStartsOn: string | null; deleteEligibleOn: string | null };
  exports?: ExportJob[];
};

const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  return `${(bytes / 1_000_000).toFixed(bytes >= 10_000_000 ? 0 : 1)} MB`;
};

const money = (v: number) => (v / 100).toFixed(2);
function minor(value: string): number {
  const decimal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) - (d <= '٩' ? 0x660 : 0x6f0)))
    .replace('٫', '.');
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(decimal)) return NaN;
  const [whole, fraction = ''] = decimal.split('.');
  const amt = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return amt > 0 && amt <= 1_000_000_000 ? amt : NaN;
}

async function commerceApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/platform-commerce', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !Object.hasOwn(json, 'data')) {
    const code = res.status === 401 ? 'sign_in_required' : typeof json.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerPlatformPlanApp({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const serverSubject = useWorkspaceSubject();
  const { user } = useUser();
  const subject = serverSubject ?? user?.id ?? 'anonymous';
  const storageKey = `academyos:platform-commerce:${subject}:owner:${academy}`;

  const [ctx, setCtx] = useState<Context | null>(null);
  const [prepaid, setPrepaid] = useState<PrepaidContext | null>(null);
  const [prepaidMonths, setPrepaidMonths] = useState('');
  const [prepaidQuote, setPrepaidQuote] = useState<PrepaidQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteNotice, setQuoteNotice] = useState('');
  const [prepaidAmount, setPrepaidAmount] = useState('');
  const [prepaidReference, setPrepaidReference] = useState('');
  const [prepaidDate, setPrepaidDate] = useState('');
  const [prepaidSender, setPrepaidSender] = useState('');
  const [prepaidMethod, setPrepaidMethod] = useState('instapay');
  const [prepaidProof, setPrepaidProof] = useState<File | null>(null);
  const [proofError, setProofError] = useState('');
  const [planChanges, setPlanChanges] = useState<PlanChange[]>([]);
  const [settings, setSettings] = useState<SettingsContext | null>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const [drawer, setDrawer] = useState<'none' | 'claim' | 'settings' | 'export'>('none');
  const [claimAmt, setClaimAmt] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [billingName, setBillingName] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [billingReminders, setBillingReminders] = useState(true);
  const [exportScopes, setExportScopes] = useState<string[]>(['players', 'attendance', 'billing']);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.operation) setPendingOp(parsed.operation);
        }
      } catch { /* ignore */ }
    });
    return () => { active = false; mounted.current = false; };
  }, [storageKey]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await commerceApi<Context>({ action: 'context', view: 'owner', academy });
      if (!mounted.current) return;
      setCtx(data);
      if (data.prepaidAvailable) {
        const prepaidData = await commerceApi<PrepaidContext>({ action: 'prepaid_context', view: 'owner', academy });
        if (mounted.current) setPrepaid(prepaidData);
      } else if (mounted.current) {
        setPrepaid(null);
      }
      const [pcRes, setRes, expRes] = await Promise.allSettled([
        commerceApi<{ requests: PlanChange[] }>({ action: 'plan_change_context', academy }),
        commerceApi<SettingsContext>({ action: 'owner_settings_context', academy }),
        commerceApi<ExportStatus>({ action: 'owner_export_status', academy }),
      ]);
      if (!mounted.current) return;
      if (pcRes.status === 'fulfilled' && Array.isArray(pcRes.value.requests)) {
        setPlanChanges(pcRes.value.requests);
      }
      if (setRes.status === 'fulfilled' && setRes.value) {
        setSettings(setRes.value);
        setBillingName(setRes.value.profile?.billingName ?? '');
        setBillingEmail(setRes.value.profile?.billingEmail ?? '');
        setBillingReminders(Boolean(setRes.value.preferences?.billingReminders));
      }
      if (expRes.status === 'fulfilled' && expRes.value) {
        setExportStatus(expRes.value);
      }
    } catch (err) {
      if (!mounted.current) return;
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [academy]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(); });
    return () => { active = false; };
  }, [load]);

  const runCommand = async (action: string, fields: Record<string, unknown>, onSuccess?: () => void) => {
    if (busy || pendingOp) return;
    const operation = crypto.randomUUID();
    try { sessionStorage.setItem(storageKey, JSON.stringify({ operation, academy })); } catch { /* ignore */ }
    setPendingOp(operation);
    setBusy(true);
    setError('');
    try {
      await commerceApi({ action, academy, operation, ...fields });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      showToast(t('Plan request saved.', 'تم حفظ طلب الخطة.'), 'success');
      await load();
      if (onSuccess) onSuccess();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'unavailable';
      if (['sign_in_required', 'denied', 'invalid', 'conflict', 'limited'].includes(code)) {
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
      await commerceApi({ action: 'operation', academy, operation: pendingOp });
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

  const sub = ctx?.subscription ?? null;
  const inv = ctx?.invoice ?? null;
  const currentPrepaid = prepaid?.invoices.find(item => item.id === prepaid.current) ?? null;
  const restricted = sub?.status === 'restricted';
  const active = sub?.status === 'active';
  const waitingForReview = currentPrepaid?.state === 'pending';
  const invoiceDue = currentPrepaid?.state === 'due';
  const openPrepaid = invoiceDue || waitingForReview;
  const paidThrough = prepaid?.paidThrough ?? sub?.periodEnd ?? null;
  const expiredCoverage = restricted && Boolean(sub && prepaid && (prepaid.paidThrough ?? sub.periodEnd) < prepaid.today);
  const lastRejectedClaim = (prepaid?.claims ?? []).find(c => c.state === 'rejected') ?? null;

  // 4-step prepaid recovery progress index (1..4)
  const recoveryStep = active && !openPrepaid
    ? 4
    : waitingForReview
      ? 3
      : invoiceDue
        ? 3
        : prepaidQuote
          ? 2
          : 1;

  const resources = ctx?.capacity?.resources;
  const allExportScopes = ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest'];

  const loadPrepaidQuote = async (months: string) => {
    setPrepaidMonths(months);
    setPrepaidQuote(null);
    setQuoteNotice('');
    if (!months) return;
    setQuoteLoading(true);
    setError('');
    try {
      const response = await commerceApi<{ quote: PrepaidQuote | null }>({ action: 'prepaid_quote', academy, months: Number(months) });
      setPrepaidQuote(response.quote);
      if (!response.quote) {
        setQuoteNotice(
          t(
            `No new quote is needed right now${paidThrough ? ` — your academy is already covered through ${paidThrough}` : ''}.`,
            `لا يتوفر عرض تجديد حالياً${paidThrough ? ` — الأكاديمية مغطّاة بالفعل حتى ${paidThrough}` : ''}.`,
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setQuoteLoading(false);
    }
  };

  const handleProofFile = (file: File | null) => {
    setProofError('');
    if (!file) {
      setPrepaidProof(null);
      return;
    }
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setPrepaidProof(null);
      setProofError(t('Please upload a PNG or JPEG image.', 'يرجى رفع صورة بصيغة PNG أو JPEG.'));
      return;
    }
    setPrepaidProof(file);
  };

  const submitPrepaidClaim = async () => {
    const invoice = prepaid?.invoices.find(item => item.id === prepaid.current);
    if (!invoice || !prepaidProof || !prepaidReference.trim() || !prepaidSender.trim() || !prepaidDate || busy || pendingOp) return;
    const reader = new FileReader();
    const encoded = await new Promise<string>((resolve, reject) => {
      reader.onerror = () => reject(new Error('invalid'));
      reader.onload = () => {
        const value = String(reader.result ?? '');
        const comma = value.indexOf(',');
        if (comma < 0) reject(new Error('invalid'));
        else resolve(value.slice(comma + 1));
      };
      reader.readAsDataURL(prepaidProof);
    });
    await runCommand('prepaid_claim', {
      invoice: invoice.id,
      amount: minor(prepaidAmount),
      reference: prepaidReference.trim(),
      transferredOn: prepaidDate,
      sender: prepaidSender.trim(),
      method: prepaidMethod,
      proof: encoded,
      proofType: prepaidProof.type,
    }, () => {
      setPrepaidReference('');
      setPrepaidSender('');
      setPrepaidProof(null);
      setProofError('');
      setDrawer('none');
    });
  };

  const errText = (code: string) => ({
    sign_in_required: t('Session expired. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Plan settings access is unavailable.', 'الوصول إلى إعدادات الخطة غير متاح.'),
    invalid: t('Check the entered details and try again.', 'تحقق من البيانات المدخلة وحاول مجدداً.'),
    conflict: t('This record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية قبل المحاولة مجدداً.'),
  })[code] ?? t('Could not complete the plan request. Try again.', 'تعذر إتمام الطلب. حاول مجدداً.');

  const statusPillBg = restricted
    ? 'rgba(239, 68, 68, 0.14)'
    : active
      ? 'rgba(34, 197, 94, 0.14)'
      : 'var(--ao-bg-subtle)';
  const statusPillColor = restricted
    ? '#dc2626'
    : active
      ? '#15803d'
      : 'var(--ao-ink)';

  const openPrepaidBalance = currentPrepaid ? Math.max(0, currentPrepaid.amount - currentPrepaid.paid) : 0;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="ao-page-head">
        <div>
          <h1>{t('Platform Plan', 'خطة المنصة')}</h1>
          <p className="ao-subtitle">
            {t(
              'Your academy’s AcademyOS subscription, prepaid renewal, resource quotas, and data exports.',
              'اشتراك الأكاديمية في المنصة والتجديد المسبق وحدود الحصص وتصدير البيانات.',
            )}
          </p>
        </div>
        <div className="ao-head-actions">
          <button type="button" className="ao-btn" onClick={() => setDrawer('settings')}>
            {t('Billing settings', 'إعدادات الفوترة')}
          </button>
          <button type="button" className="ao-btn" onClick={() => setDrawer('export')}>
            {t('Export data', 'تصدير البيانات')}
          </button>
          {!ctx?.prepaidAvailable && inv && inv.balance > 0 && (
            <button type="button" className="ao-btn ao-btn-primary" onClick={() => { setClaimAmt(money(inv.balance)); setDrawer('claim'); }}>
              {t('Submit payment proof', 'إرسال إثبات دفع')}
            </button>
          )}
        </div>
      </div>

      {/* Recovery & Error Alerts */}
      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('Unconfirmed plan operation pending verification.', 'عملية خطة غير مؤكدة بانتظار المطابقة.')}</span>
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

      {/* TOP ACCESS & COVERAGE DECISION BANNER */}
      {sub && (
        <section
          className="ao-card"
          aria-label={t('Academy access', 'وصول الأكاديمية')}
          style={{
            borderInlineStart: `4px solid ${restricted ? '#ef4444' : active ? '#22c55e' : 'var(--ao-border)'}`,
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: statusPillBg,
                    color: statusPillColor,
                  }}
                >
                  {restricted
                    ? t('Registration restricted', 'التسجيل مقيّد')
                    : active
                      ? t('Active', 'نشط')
                      : sub.status}
                </span>
                {paidThrough && (
                  <span style={{ fontSize: 12.5, color: 'var(--ao-muted)', fontWeight: 600 }}>
                    {active ? t('Paid through', 'مدفوع حتى') : t('Previous coverage ended', 'انتهت التغطية السابقة')}:{' '}
                    <bdi>{paidThrough}</bdi>
                  </span>
                )}
              </div>

              <h2 className="ao-card-title" style={{ margin: 0 }}>
                {active && !openPrepaid
                  ? t(`Active · Covered through ${paidThrough ?? '—'}`, `نشط · مغطّى حتى ${paidThrough ?? '—'}`)
                  : waitingForReview
                    ? t('Payment proof submitted · Awaiting Platform Owner review', 'تم إرسال إثبات الدفع · بانتظار مراجعة مالك المنصة')
                    : invoiceDue
                      ? t('Prepaid invoice open · Submit transfer proof to continue', 'فاتورة مسبقة مفتوحة · أرسل إثبات التحويل للمتابعة')
                      : expiredCoverage
                        ? t(`Paid coverage ended on ${paidThrough ?? sub.periodEnd}`, `انتهت التغطية المدفوعة في ${paidThrough ?? sub.periodEnd}`)
                        : t('Registration is restricted until eligible payment is settled', 'يبقى التسجيل مقيّداً حتى تسوية الدفعة المؤهلة')}
              </h2>

              <p className="ao-subtitle" style={{ margin: 0 }}>
                {active && !openPrepaid
                  ? t(
                      'New player registration is available, subject to your role permissions and separate academy quotas.',
                      'تسجيل اللاعبين الجدد متاح، وفق صلاحياتك وحدود الحصص المنفصلة للأكاديمية.',
                    )
                  : waitingForReview
                    ? t(
                        'Your transfer proof is with the Platform Owner. Registration remains restricted until they confirm settlement.',
                        'إثبات التحويل قيد المراجعة لدى مالك المنصة. يبقى التسجيل مقيّداً حتى تأكيد التسوية.',
                      )
                    : invoiceDue
                      ? t(
                          `Invoice covers ${currentPrepaid?.start} – ${currentPrepaid?.end} (${money(openPrepaidBalance)} due by ${currentPrepaid?.due}). Upload PNG or JPEG transfer proof below.`,
                          `تغطي الفاتورة الفترة ${currentPrepaid?.start} – ${currentPrepaid?.end} (المستحق ${money(openPrepaidBalance)} قبل ${currentPrepaid?.due}). ارفع إثبات التحويل بصيغة PNG أو JPEG أدناه.`,
                        )
                      : t(
                          `${inv && inv.balance === 0 ? `Your last invoice (${inv.periodStart} – ${inv.periodEnd}) was paid in full. ` : ''}There is no open prepaid invoice. Choose a term below to preview price and coverage.`,
                          `${inv && inv.balance === 0 ? `تم سداد فاتورتك السابقة (${inv.periodStart} – ${inv.periodEnd}) بالكامل. ` : ''}لا توجد فاتورة دفع مسبق مفتوحة حالياً. اختر مدة أدناه لمعاينة السعر والتغطية.`,
                        )}
              </p>
            </div>

            {invoiceDue && currentPrepaid && openPrepaidBalance > 0 && (
              <button
                type="button"
                className="ao-btn ao-btn-primary"
                onClick={() => {
                  setPrepaidAmount(money(openPrepaidBalance));
                  setPrepaidDate(prepaid?.today ?? currentPrepaid.due);
                  setProofError('');
                  setDrawer('claim');
                }}
              >
                {t('Submit payment proof', 'إرسال إثبات دفع')}
              </button>
            )}
          </div>
        </section>
      )}

      {/* LINEAR 4-STEP PREPAID RECOVERY WORKFLOW */}
      {ctx?.prepaidAvailable && prepaid?.available && (
        <section className="ao-card" aria-label={t('Prepaid renewal workflow', 'مسار التجديد مسبق الدفع')} style={{ display: 'grid', gap: 16 }}>
          <div>
            <h2 className="ao-card-title" style={{ marginBottom: 4 }}>{t('Manual prepaid billing', 'الفوترة اليدوية مسبقة الدفع')}</h2>
            <p className="ao-subtitle" style={{ margin: 0 }}>
              {t(
                'Choose a term, issue an invoice, and upload PNG/JPEG transfer proof. Access returns once Platform Owner settles your payment.',
                'اختر المدة وأصدر الفاتورة وارفع إثبات التحويل (PNG/JPEG). يعود الوصول فور تأكيد مالك المنصة للتسوية.',
              )}
            </p>
          </div>

          {/* 4-Step Visual Progress Rail — shown during renewal/recovery, hidden once Active & settled */}
          {(!active || openPrepaid) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              {[
                { step: 1, label: t('1. Choose term', '١. اختر المدة') },
                { step: 2, label: t('2. Issue invoice', '٢. إصدار الفاتورة') },
                { step: 3, label: t('3. Submit proof & review', '٣. إرسال الإثبات والمراجعة') },
                { step: 4, label: t('4. Active coverage', '٤. التغطية نشطة') },
              ].map(item => {
                const done = recoveryStep > item.step || (item.step === 4 && active && !openPrepaid);
                const current = recoveryStep === item.step && !done;
                return (
                  <div
                    key={item.step}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      fontSize: 12.5,
                      fontWeight: current || done ? 700 : 500,
                      border: `1px solid ${current ? 'var(--ao-accent, #84cc16)' : 'var(--ao-border)'}`,
                      background: done
                        ? 'rgba(34, 197, 94, 0.1)'
                        : current
                          ? 'var(--ao-bg-subtle)'
                          : 'transparent',
                      color: done ? '#15803d' : 'var(--ao-ink)',
                    }}
                  >
                    {done ? '✓ ' : ''}{item.label}
                  </div>
                );
              })}
            </div>
          )}

          {/* Step 1 & 2: Term Picker & Quote Preview (only when no open prepaid invoice) */}
          {!openPrepaid && (
            <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 12, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <label className="ao-field" style={{ minWidth: 210, flex: '1 1 210px', margin: 0 }}>
                  <span>{active ? t('Extend / renew prepaid term', 'تمديد / تجديد الدفع المسبق') : t('Prepaid term', 'مدة الدفع المسبق')}</span>
                  <select
                    className="ao-input"
                    value={prepaidMonths}
                    disabled={busy || Boolean(pendingOp)}
                    onChange={event => void loadPrepaidQuote(event.target.value)}
                  >
                    <option value="">{t('Select term', 'اختر المدة')}</option>
                    {[1, 3, 6, 12].map(months => (
                      <option key={months} value={months}>
                        {months === 1 ? t('1 month', 'شهر واحد') : `${months} ${t('months', 'أشهر')}`}
                      </option>
                    ))}
                  </select>
                </label>

                {quoteLoading && (
                  <span style={{ fontSize: 13, color: 'var(--ao-muted)', paddingBottom: 8 }}>
                    {t('Calculating quote…', 'جارٍ حساب العرض…')}
                  </span>
                )}
              </div>

              {quoteNotice && (
                <div style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>{quoteNotice}</div>
              )}

              {prepaidQuote && (
                <div style={{ display: 'grid', gap: 12, paddingTop: 10, borderTop: '1px solid var(--ao-border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
                    <div className="ao-kpi">
                      <div className="ao-kpi-label">{t('Quoted total', 'إجمالي العرض')}</div>
                      <div className="ao-kpi-val"><bdi>{money(prepaidQuote.amount)}</bdi></div>
                    </div>
                    <div className="ao-kpi">
                      <div className="ao-kpi-label">{t('Coverage dates', 'تواريخ التغطية')}</div>
                      <div className="ao-kpi-val" style={{ fontSize: '0.95rem' }}><bdi>{prepaidQuote.start} – {prepaidQuote.end}</bdi></div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                      {t(
                        'Issuing creates this invoice. Registration remains restricted until your transfer proof is settled.',
                        'يُصدر هذا الزر الفاتورة. يبقى التسجيل مقيّداً حتى تأكيد تسوية إثبات التحويل.',
                      )}
                    </span>
                    <button
                      type="button"
                      className="ao-btn ao-btn-primary"
                      disabled={busy || Boolean(pendingOp)}
                      onClick={() =>
                        void runCommand(
                          'prepaid_issue',
                          { months: prepaidQuote.months, revision: prepaidQuote.revision },
                          () => { setPrepaidMonths(''); setPrepaidQuote(null); },
                        )
                      }
                    >
                      {t('Confirm and issue invoice', 'تأكيد وإصدار الفاتورة')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Open Prepaid Invoice & Proof Submission */}
          {currentPrepaid && openPrepaid && (
            <div style={{ display: 'grid', gap: 12, padding: 14, borderRadius: 12, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                <div className="ao-kpi">
                  <div className="ao-kpi-label">{t('Prepaid invoice', 'فاتورة مسبقة')}</div>
                  <div className="ao-kpi-val"><bdi>{money(currentPrepaid.amount)}</bdi></div>
                </div>
                <div className="ao-kpi champagne">
                  <div className="ao-kpi-label">{t('Balance due', 'المتبقي')}</div>
                  <div className="ao-kpi-val"><bdi>{money(openPrepaidBalance)}</bdi></div>
                </div>
                <div className="ao-kpi">
                  <div className="ao-kpi-label">{t('Invoice coverage', 'تغطية الفاتورة')}</div>
                  <div className="ao-kpi-val" style={{ fontSize: '0.92rem' }}><bdi>{currentPrepaid.start} – {currentPrepaid.end}</bdi></div>
                </div>
                <div className="ao-kpi">
                  <div className="ao-kpi-label">{t('Due date', 'الاستحقاق')}</div>
                  <div className="ao-kpi-val" style={{ fontSize: '0.92rem' }}><bdi>{currentPrepaid.due}</bdi></div>
                </div>
              </div>

              {invoiceDue && openPrepaidBalance > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12.5, color: 'var(--ao-muted)' }}>
                    {lastRejectedClaim
                      ? t(`Previous proof rejected: ${lastRejectedClaim.reason ?? 'check details'}. Upload a corrected PNG/JPEG transfer proof.`, `تم رفض الإثبات السابق: ${lastRejectedClaim.reason ?? 'راجع التفاصيل'}. ارفع إثبات تحويل مصحّح بصيغة PNG/JPEG.`)
                      : t('Transfer the amount above, then upload your PNG or JPEG receipt for Platform Owner review.', 'حوّل المبلغ أعلاه ثم ارفع إيصال التحويل (PNG أو JPEG) لمراجعة مالك المنصة.')}
                  </span>
                  <button
                    type="button"
                    className="ao-btn ao-btn-primary"
                    onClick={() => {
                      setPrepaidAmount(money(openPrepaidBalance));
                      setPrepaidDate(prepaid.today);
                      setProofError('');
                      setDrawer('claim');
                    }}
                  >
                    {t('Submit payment proof', 'إرسال إثبات دفع')}
                  </button>
                </div>
              )}

              {waitingForReview && (
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ao-ink)' }}>
                  {t('Payment pending review · Platform Owner will inspect your proof and settle this invoice.', 'الدفع قيد المراجعة · سيراجع مالك المنصة إثباتك ويسوّي هذه الفاتورة.')}
                </div>
              )}
            </div>
          )}

          {/* Prepaid Claim History */}
          {(prepaid.claims ?? []).length > 0 && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div className="ao-kpi-label">{t('PREPAID PROOF HISTORY', 'سجل إثباتات الدفع المسبق')}</div>
              {(prepaid.claims ?? []).map(claim => (
                <div
                  key={claim.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--ao-border)',
                    fontSize: 13,
                  }}
                >
                  <div>
                    <strong><bdi>{claim.reference}</bdi></strong> · <bdi>{money(claim.amount)}</bdi>
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginTop: 2 }}>
                      <bdi>{claim.transferredOn}</bdi>
                      {claim.reason ? ` · ${claim.reason}` : ''}
                    </div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>
                    {claim.state === 'pending'
                      ? t('Payment pending review', 'الدفع قيد المراجعة')
                      : claim.state === 'accepted'
                        ? t('Accepted & settled', 'مقبول ومسوى')
                        : t('Rejected', 'مرفوض')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUBSCRIPTION DETAILS & TRUE QUOTAS */}
      {loading ? (
        <div className="ao-card" style={{ display: 'grid', gap: 10 }}>
          <div className="ao-skel" style={{ height: 52 }} />
          <div className="ao-skel" style={{ height: 52 }} />
          <div className="ao-skel" style={{ height: 52 }} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
          {/* Subscription Summary */}
          <section className="ao-card" aria-label={t('Subscription details', 'تفاصيل الاشتراك')} style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <h2 className="ao-card-title" style={{ margin: 0 }}>{t('Subscription details', 'تفاصيل الاشتراك')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
                <div className="ao-kpi-label">{t('Plan version', 'إصدار الخطة')}</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{sub ? <bdi>v{sub.planVersion}</bdi> : t('No active plan', 'لا توجد خطة نشطة')}</div>
              </div>
              {sub && (
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
                  <div className="ao-kpi-label">{t('Monthly price', 'السعر الشهري')}</div>
                  <div style={{ fontWeight: 700, marginTop: 4 }}><bdi>{money(sub.price)}</bdi></div>
                </div>
              )}
              {sub && (
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
                  <div className="ao-kpi-label">{t('Last coverage', 'آخر فترة تغطية')}</div>
                  <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}><bdi>{sub.periodStart} – {sub.periodEnd}</bdi></div>
                </div>
              )}
              {inv && (
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)' }}>
                  <div className="ao-kpi-label">{inv.balance === 0 ? t('Last paid invoice', 'آخر فاتورة مسددة') : t('Invoice balance', 'رصيد الفاتورة')}</div>
                  <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                    {inv.balance === 0
                      ? <><bdi>{money(inv.amount)}</bdi> · {t('Paid', 'مسددة')}</>
                      : <><bdi>{money(inv.balance)}</bdi> · {t('Due', 'الاستحقاق')} <bdi>{inv.due}</bdi></>}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* True Quotas & Capacity */}
          <section className="ao-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
            <div>
              <h2 className="ao-card-title" style={{ marginBottom: 4 }}>{t('Academy quotas & usage', 'حصص الأكاديمية والاستخدام')}</h2>
              <p className="ao-subtitle" style={{ margin: 0 }}>
                {t('Resource caps are separate from subscription billing.', 'حدود الموارد منفصلة عن حالة سداد الاشتراك.')}
              </p>
            </div>
            {!resources ? (
              <div className="ao-empty">{t('Quota telemetry unavailable.', 'بيانات الحصص غير متاحة.')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(['program', 'player', 'branch', 'staff', 'storage'] as const).map(key => {
                  const res = resources[key];
                  const used = res?.used ?? 0;
                  const eff = res?.effective ?? res?.base ?? 0;
                  const rawPct = eff > 0 ? Math.round((used / eff) * 100) : 0;
                  const barWidth = Math.min(100, rawPct);
                  const over = eff > 0 ? Math.max(0, used - eff) : 0;
                  const isStorage = key === 'storage';
                  const usedLabel = isStorage ? formatBytes(used) : String(used);
                  const effLabel = eff > 0 ? (isStorage ? formatBytes(eff) : String(eff)) : '∞';
                  const quotaLabel = {
                    program: t('Training programs', 'برامج التدريب'),
                    player: t('Players', 'اللاعبون'),
                    branch: t('Branches', 'الفروع'),
                    staff: t('Staff & coaches', 'الموظفون والمدربون'),
                    storage: t('Storage', 'التخزين'),
                  }[key];
                  return (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                        <span>{quotaLabel}</span>
                        <span>
                          <bdi>{usedLabel} / {effLabel}</bdi>
                          {eff > 0 && (
                            <span style={{ marginInlineStart: 6, fontSize: 12, color: over > 0 ? '#dc2626' : 'var(--ao-muted)' }}>
                              (<bdi>{rawPct}%</bdi>{over > 0 && !isStorage ? ` · +${over} ${t('over', 'فوق الحد')}` : ''})
                            </span>
                          )}
                        </span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: 'var(--ao-bg-subtle)', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${barWidth}%`,
                            borderRadius: 999,
                            background: rawPct > 90 ? '#EF4444' : rawPct > 75 ? '#F59E0B' : '#22C55E',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Plan Proposals & Legacy Claims (only shown if present) */}
      {(planChanges.some(p => p.status === 'proposed') || (ctx?.claims ?? []).length > 0) && (
        <section className="ao-card" style={{ display: 'grid', gap: 12 }}>
          <h2 className="ao-card-title" style={{ margin: 0 }}>{t('Plan proposals & payment history', 'مقترحات الخطة وسجل الدفعات')}</h2>
          {planChanges.filter(p => p.status === 'proposed').map(pc => (
            <div key={pc.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--ao-border)' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                {t('Proposed plan change', 'مقترح تغيير الخطة')}: v{pc.fromVersion} → v{pc.toVersion}
              </div>
              <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginTop: 4 }}>
                <bdi>{money(pc.newPrice)}</bdi> · {t('Effective', 'يسري في')} <bdi>{pc.effectiveOn}</bdi>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button type="button" className="ao-btn ao-btn-primary" disabled={busy} onClick={() => void runCommand('plan_change_accept', { changeId: pc.id })}>
                  {t('Accept', 'قبول')}
                </button>
                <button type="button" className="ao-btn" disabled={busy} onClick={() => void runCommand('plan_change_decline', { changeId: pc.id })}>
                  {t('Decline', 'رفض')}
                </button>
              </div>
            </div>
          ))}
          {(ctx?.claims ?? []).map(c => (
            <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--ao-border)' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13 }}><bdi>{c.reference}</bdi></div>
                <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}><bdi>{c.submittedOn}</bdi> · {c.state}</div>
              </div>
              <strong><bdi>{money(c.amount)}</bdi></strong>
            </div>
          ))}
        </section>
      )}

      {/* Submit Payment Proof Drawer */}
      <OwnerDrawer open={drawer === 'claim'} onClose={() => setDrawer('none')} locale={locale} title={t('Submit payment proof', 'إرسال إثبات دفع')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {prepaid?.available && (
            <>
              {currentPrepaid && (
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)', fontSize: 12.5 }}>
                  <div><strong>{t('Invoice coverage', 'تغطية الفاتورة')}:</strong> <bdi>{currentPrepaid.start} – {currentPrepaid.end}</bdi></div>
                  <div style={{ marginTop: 4 }}><strong>{t('Balance due', 'المتبقي')}:</strong> <bdi>{money(openPrepaidBalance)}</bdi></div>
                </div>
              )}
              <label className="ao-field"><span>{t('Transferred amount', 'المبلغ المحوّل')}</span><input className="ao-input" value={prepaidAmount} onChange={event => setPrepaidAmount(event.target.value)} /></label>
              <label className="ao-field"><span>{t('Payment method', 'طريقة الدفع')}</span><select className="ao-input" value={prepaidMethod} onChange={event => setPrepaidMethod(event.target.value)}><option value="instapay">InstaPay</option><option value="wallet">Wallet</option></select></label>
              <label className="ao-field"><span>{t('Transfer reference', 'مرجع التحويل')}</span><input className="ao-input" value={prepaidReference} onChange={event => setPrepaidReference(event.target.value)} /></label>
              <label className="ao-field"><span>{t('Payment date', 'تاريخ الدفع')}</span><input className="ao-input" type="date" value={prepaidDate || currentPrepaid?.due || ''} onChange={event => setPrepaidDate(event.target.value)} /></label>
              <label className="ao-field"><span>{t('Sender name as shown on the transfer', 'اسم المرسل كما يظهر في التحويل')}</span><input className="ao-input" value={prepaidSender} onChange={event => setPrepaidSender(event.target.value)} /></label>
              <label className="ao-field">
                <span>{t('Payment proof (PNG or JPEG)', 'إثبات الدفع (PNG أو JPEG)')}</span>
                <input className="ao-input" type="file" accept="image/png,image/jpeg" onChange={event => handleProofFile(event.target.files?.[0] ?? null)} />
              </label>
              {proofError && <div style={{ color: '#dc2626', fontSize: 12.5 }}>{proofError}</div>}
              <button
                type="button"
                className="ao-btn ao-btn-primary"
                disabled={busy || Boolean(pendingOp) || Number.isNaN(minor(prepaidAmount)) || !prepaidReference.trim() || !prepaidSender.trim() || !prepaidProof}
                onClick={() => void submitPrepaidClaim()}
              >
                {t('Submit payment claim', 'تقديم طلب الدفع')}
              </button>
            </>
          )}
          {!ctx?.prepaidAvailable && (
            <>
              <label className="ao-field">
                <span>{t('Amount paid', 'المبلغ المدفوع')}</span>
                <input className="ao-input" value={claimAmt} onChange={e => setClaimAmt(e.target.value)} />
              </label>
              <label className="ao-field">
                <span>{t('Transfer reference (required)', 'مرجع التحويل (مطلوب)')}</span>
                <input className="ao-input" value={claimRef} onChange={e => setClaimRef(e.target.value)} placeholder="TXN-2026-..." />
              </label>
              <button
                type="button"
                className="ao-btn ao-btn-primary"
                disabled={busy || !inv || Number.isNaN(minor(claimAmt)) || !claimRef.trim()}
                onClick={() =>
                  void runCommand(
                    'claim',
                    { invoice: inv!.id, amount: minor(claimAmt), reference: claimRef.trim() },
                    () => { setClaimRef(''); setDrawer('none'); },
                  )
                }
              >
                {t('Submit proof for review', 'إرسال الإثبات للمراجعة')}
              </button>
            </>
          )}
        </div>
      </OwnerDrawer>

      {/* Billing Settings Drawer */}
      <OwnerDrawer open={drawer === 'settings'} onClose={() => setDrawer('none')} locale={locale} title={t('Billing settings', 'إعدادات الفوترة')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="ao-field">
            <span>{t('Billing contact name', 'اسم جهة الفوترة')}</span>
            <input className="ao-input" value={billingName} onChange={e => setBillingName(e.target.value)} />
          </label>
          <label className="ao-field">
            <span>{t('Billing email', 'البريد الإلكتروني للفوترة')}</span>
            <input type="email" className="ao-input" value={billingEmail} onChange={e => setBillingEmail(e.target.value)} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input type="checkbox" checked={billingReminders} onChange={e => setBillingReminders(e.target.checked)} />
            <span>{t('Receive renewal & invoice reminders', 'استلام تذكيرات التجديد والفواتير')}</span>
          </label>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || !billingName.trim() || !billingEmail.trim()}
            onClick={() =>
              void runCommand(
                'owner_settings_save',
                {
                  revision: settings?.revision ?? 0,
                  profile: { billingName: billingName.trim(), billingEmail: billingEmail.trim() },
                  preferences: { billingReminders },
                },
                () => setDrawer('none'),
              )
            }
          >
            {t('Save billing settings', 'حفظ إعدادات الفوترة')}
          </button>

          {settings?.cancellation?.canCancel && (
            <div style={{ marginTop: 12, paddingTop: 14, borderTop: '1px solid var(--ao-border)' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                {t('Cancel renewal', 'إلغاء التجديد')}
              </div>
              <p className="ao-subtitle" style={{ marginBottom: 10 }}>
                {t('Your academy remains active through the current paid period.', 'تبقى الأكاديمية نشطة حتى نهاية الفترة المدفوعة الحالية.')}
              </p>
              {!confirmCancel ? (
                <button type="button" className="ao-btn" onClick={() => setConfirmCancel(true)}>
                  {t('Request renewal cancellation', 'طلب إلغاء التجديد')}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="ao-btn ao-btn-primary"
                    disabled={busy}
                    onClick={() =>
                      void runCommand(
                        'owner_cancel_renewal',
                        { revision: settings.revision },
                        () => { setConfirmCancel(false); setDrawer('none'); },
                      )
                    }
                  >
                    {t('Confirm cancellation', 'تأكيد الإلغاء')}
                  </button>
                  <button type="button" className="ao-btn" onClick={() => setConfirmCancel(false)}>
                    {t('Keep renewal', 'إبقاء التجديد')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </OwnerDrawer>

      {/* Export Data Drawer */}
      <OwnerDrawer open={drawer === 'export'} onClose={() => setDrawer('none')} locale={locale} title={t('Request academy data export', 'طلب تصدير بيانات الأكاديمية')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p className="ao-subtitle">{t('Select the data scopes to include in your export package.', 'اختر نطاقات البيانات المراد تضمينها في حزمة التصدير.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {allExportScopes.map(sc => (
              <label key={sc} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={exportScopes.includes(sc)}
                  onChange={e =>
                    setExportScopes(prev =>
                      e.target.checked ? [...prev, sc] : prev.filter(x => x !== sc),
                    )
                  }
                />
                <span style={{ textTransform: 'capitalize' }}>{sc.replace('_', ' ')}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            className="ao-btn ao-btn-primary"
            disabled={busy || exportScopes.length === 0}
            onClick={() => void runCommand('owner_request_export', { scopes: exportScopes })}
          >
            {t('Request export', 'طلب التصدير')}
          </button>

          {exportStatus?.retention && (
            <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: 'var(--ao-bg-subtle)', border: '1px solid var(--ao-border)', fontSize: 12.5 }}>
              <strong>{t('Data retention state', 'حالة الاحتفاظ بالبيانات')}:</strong> {exportStatus.retention.state}
            </div>
          )}

          {(exportStatus?.exports ?? []).length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              <div className="ao-kpi-label">{t('RECENT EXPORTS', 'التصديرات الأخيرة')}</div>
              {(exportStatus?.exports ?? []).map(job => (
                <div key={job.id} style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--ao-border)', fontSize: 12.5 }}>
                  <div style={{ fontWeight: 700 }}>{job.status} · <bdi>{job.createdAt.slice(0, 10)}</bdi></div>
                  <div style={{ color: 'var(--ao-muted)', marginTop: 2 }}>{job.scopes.join(', ')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </OwnerDrawer>
    </div>
  );
}
