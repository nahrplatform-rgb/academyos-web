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
  capacity?: Capacity;
  commercialStatus?: { state: string; accountType: string; setupComplete: boolean; paidThrough: string | null; nextAction: string };
};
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
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.operation) setPendingOp(parsed.operation);
      }
    } catch { /* ignore */ }
    const errText = (code: string) => ({
    sign_in_required: t('Session expired. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Plan settings access is unavailable.', 'الوصول إلى إعدادات الخطة غير متاح.'),
    invalid: t('Check the entered details and try again.', 'تحقق من البيانات المدخلة وحاول مجدداً.'),
    conflict: t('This record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية.'),
  })[code] ?? t('Could not complete the plan request. Try again.', 'تعذر إتمام الطلب. حاول مجدداً.');

  return () => { mounted.current = false; };
  }, [storageKey]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await commerceApi<Context>({ action: 'context', view: 'owner', academy });
      if (!mounted.current) return;
      setCtx(data);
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
    void load();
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
  const resources = ctx?.capacity?.resources;
  const allExportScopes = ['players', 'guardians', 'attendance', 'schedules', 'billing', 'staff', 'notes', 'media_manifest'];

  const errText = (code: string) => ({
    sign_in_required: t('Session expired. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Plan settings access is unavailable.', 'الوصول إلى إعدادات الخطة غير متاح.'),
    invalid: t('Check the entered details and try again.', 'تحقق من البيانات المدخلة وحاول مجدداً.'),
    conflict: t('This record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية.'),
  })[code] ?? t('Could not complete the plan request. Try again.', 'تعذر إتمام الطلب. حاول مجدداً.');

  return (
    <>
      <div className="ao-page-head">
        <div>
          <p className="ao-eyebrow">{t('SUBSCRIPTION & CAPACITY', 'الاشتراك والسعة')}</p>
          <h1>{t('Platform Plan', 'خطة المنصة')}</h1>
          <p className="ao-subtitle">
            {t('Review your AcademyOS subscription, resource quotas, platform invoices, and billing preferences.', 'راجع اشتراك الأكاديمية والحصص المتاحة وفواتير المنصة وإعدادات الفوترة.')}
          </p>
        </div>
        <div className="ao-head-actions">
          <button type="button" className="ao-btn" onClick={() => setDrawer('settings')}>
            {t('Billing settings', 'إعدادات الفوترة')}
          </button>
          <button type="button" className="ao-btn" onClick={() => setDrawer('export')}>
            {t('Export data', 'تصدير البيانات')}
          </button>
          {inv && inv.balance > 0 && (
            <button type="button" className="ao-btn ao-btn-primary" onClick={() => { setClaimAmt(money(inv.balance)); setDrawer('claim'); }}>
              {t('Submit payment proof', 'إرسال إثبات دفع')}
            </button>
          )}
        </div>
      </div>

      {/* KPI Bento */}
      <section className="ao-bento">
        <div className="ao-hero-card">
          <div className="ao-kpi-label" style={{ color: 'rgba(255,255,255,0.68)' }}>{t('SUBSCRIPTION STATUS', 'حالة الاشتراك')}</div>
          <div className="ao-hero-val" style={{ fontSize: 26, textTransform: 'capitalize' }}>
            {sub ? sub.status : t('No active plan', 'لا توجد خطة نشطة')}
          </div>
          <div className="ao-kpi-sub" style={{ color: 'rgba(255,255,255,0.68)' }}>
            {sub ? `${t('Offer v', 'عرض م')}${sub.planVersion} · ${money(sub.price)} / mo` : t('Contact Platform Owner', 'تواصل مع مالك المنصة')}
          </div>
        </div>
        <div className="ao-kpi glacier">
          <div className="ao-kpi-label">{t('CURRENT COVERAGE', 'فترة التغطية')}</div>
          <div className="ao-kpi-val" style={{ fontSize: 18 }}>
            <bdi>{sub ? sub.periodEnd : '—'}</bdi>
          </div>
          <div className="ao-kpi-sub">{sub ? `${t('From', 'من')} ${sub.periodStart}` : t('Not scheduled', 'غير مجدول')}</div>
        </div>
        <div className="ao-kpi champagne">
          <div className="ao-kpi-label">{t('INVOICE BALANCE', 'رصيد الفاتورة')}</div>
          <div className="ao-kpi-val"><bdi>{inv ? money(inv.balance) : '0.00'}</bdi></div>
          <div className="ao-kpi-sub">{inv ? `${t('Due', 'الاستحقاق')} ${inv.due}` : t('All settled', 'مسدد بالكامل')}</div>
        </div>
        <div className="ao-kpi mint">
          <div className="ao-kpi-label">{t('PROGRAMS QUOTA', 'حصة البرامج')}</div>
          <div className="ao-kpi-val">
            <bdi>{sub ? `${sub.programCount} / ${sub.programLimit}` : '—'}</bdi>
          </div>
          <div className="ao-kpi-sub">{t('Active programs vs limit', 'البرامج النشطة مقابل الحد')}</div>
        </div>
      </section>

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

      {loading ? (
        <div className="ao-card" style={{ display: 'grid', gap: 10 }}>
          <div className="ao-skel" style={{ height: 52 }} />
          <div className="ao-skel" style={{ height: 52 }} />
          <div className="ao-skel" style={{ height: 52 }} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          {/* Quotas & Capacity */}
          <section className="ao-card">
            <h2 className="ao-card-title" style={{ marginBottom: 14 }}>{t('Academy quotas & usage', 'حصص الأكاديمية والاستخدام')}</h2>
            {!resources ? (
              <div className="ao-empty">{t('Quota telemetry unavailable.', 'بيانات الحصص غير متاحة.')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(['program', 'player', 'branch', 'staff', 'storage'] as const).map(key => {
                  const res = resources[key];
                  const used = res?.used ?? 0;
                  const eff = res?.effective ?? res?.base ?? 0;
                  const pct = eff > 0 ? Math.min(100, Math.round((used / eff) * 100)) : 0;
                  const isStorage = key === 'storage';
                  const usedLabel = isStorage ? formatBytes(used) : String(used);
                  const effLabel = eff > 0 ? (isStorage ? formatBytes(eff) : String(eff)) : '∞';
                  const errText = (code: string) => ({
    sign_in_required: t('Session expired. Sign in again.', 'انتهت الجلسة. سجّل الدخول مجدداً.'),
    denied: t('Plan settings access is unavailable.', 'الوصول إلى إعدادات الخطة غير متاح.'),
    invalid: t('Check the entered details and try again.', 'تحقق من البيانات المدخلة وحاول مجدداً.'),
    conflict: t('This record changed elsewhere. Refresh and review.', 'تغير السجل في مكان آخر. حدّث للمراجعة.'),
    unknown: t('Outcome unknown. Reconcile the original operation before retrying.', 'النتيجة غير معروفة. طابق العملية الأصلية.'),
  })[code] ?? t('Could not complete the plan request. Try again.', 'تعذر إتمام الطلب. حاول مجدداً.');

  return (
                    <div key={key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                        <span style={{ textTransform: 'capitalize' }}>{key}</span>
                        <span><bdi>{usedLabel} / {effLabel}</bdi></span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: 'var(--ao-bg-subtle)', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            borderRadius: 999,
                            background: pct > 90 ? '#EF4444' : pct > 75 ? '#F59E0B' : '#22C55E',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Payment Claims & Plan Changes */}
          <section className="ao-card">
            <h2 className="ao-card-title" style={{ marginBottom: 14 }}>{t('Payment proofs & plan proposals', 'إثباتات الدفع ومقترحات الخطة')}</h2>
            {planChanges.filter(p => p.status === 'proposed').map(pc => (
              <div key={pc.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--ao-border)', marginBottom: 10 }}>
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

            {(ctx?.claims ?? []).length === 0 ? (
              <div className="ao-empty">{t('No submitted payment proofs.', 'لا توجد إثباتات دفع مرسلة.')}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(ctx?.claims ?? []).map(c => (
                  <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--ao-border)' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}><bdi>{c.reference}</bdi></div>
                      <div style={{ fontSize: 11.5, color: 'var(--ao-muted)' }}><bdi>{c.submittedOn}</bdi> · {c.state}</div>
                    </div>
                    <strong><bdi>{money(c.amount)}</bdi></strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Submit Payment Proof Drawer */}
      <OwnerDrawer open={drawer === 'claim'} onClose={() => setDrawer('none')} locale={locale} title={t('Submit payment proof', 'إرسال إثبات دفع')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
              <strong>{t('Retention state', 'حالة الاحتفاظ')}:</strong> {exportStatus.retention.state}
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
    </>
  );
}
