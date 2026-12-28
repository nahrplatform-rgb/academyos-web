'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import PlatformDrawer from './PlatformDrawer';
import { academyInitials } from './types';

type AdmittedAcademy = {
  id: string;
  name: string;
  setup_complete: boolean;
  invitation_id: string;
  generation: number;
  expires_at: string;
  revoked: boolean;
  redeemed_at: string | null;
  delivery: string;
  attempts: number;
};

type Props = {
  locale: string;
  serverSubject: string;
};

type FilterKey = 'all' | 'awaiting' | 'accepted' | 'delivery';

async function onboardingApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/onboarding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    throw new Error(res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable');
  }
  return json.data as T;
}

import { useRecoveryState } from '../owner/use-recovery-state';

export default function PlatformAdmissionApp(props: Props) {
  return <AdmissionSession key={props.serverSubject} {...props} />;
}

function AdmissionSession({ locale, serverSubject }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();
  const storageKey = `academyos:onboarding:${serverSubject}`;

  const [items, setItems] = useState<AdmittedAcademy[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const [pendingOp, setPendingOp] = useRecoveryState<string | null>(storageKey, raw => {
    try {
      const op = JSON.parse(raw ?? 'null')?.op;
      return typeof op === 'string' ? op : null;
    } catch { return null; }
  });
  const [confirmAction, setConfirmAction] = useState<{ kind: 'reissue' | 'revoke' | 'retry'; academy: AdmittedAcademy } | null>(null);

  const load = useCallback(async (after?: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await onboardingApi<{ items: AdmittedAcademy[]; more?: boolean }>({ action: 'platform', ...(after ? { after } : {}) });
      const next = Array.isArray(data.items) ? data.items : [];
      setItems(prev => (after ? [...prev, ...next] : next));
      setMore(Boolean(data.more));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    // Allow hydration of the pending operation before enabling creation.
    queueMicrotask(() => { if (active) void load(); });
    return () => { active = false; };
  }, [load]);

  const reconcileOriginal = async () => {
    if (!pendingOp) return;
    setBusy(true);
    try {
      const r = await onboardingApi<{ found?: boolean }>({ action: 'operation', op: pendingOp });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      if (r.found) {
        showToast(t('The original operation was committed once.', 'حُفظت العملية الأصلية مرة واحدة.'), 'success');
        await load();
      } else {
        showToast(t('No committed receipt found. You may safely retry.', 'لم يُعثر على نتيجة محفوظة. يمكنك إعادة المحاولة بأمان.'), 'info');
      }
    } catch {
      showToast(t('Could not check original operation yet.', 'تعذر التحقق من العملية الأصلية الآن.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async () => {
    setBusy(true);
    const op = crypto.randomUUID();
    const invitation = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await onboardingApi({
        action: 'create',
        name: name.trim(),
        email: email.trim().toLowerCase(),
        invitation,
        op,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setCreateOpen(false);
      setStep(1);
      setName('');
      setEmail('');
      showToast(t('Synthetic academy created and Owner invited.', 'تم إنشاء الأكاديمية الاختبارية ودعوة المالك.'), 'success');
      await load();
    } catch {
      showToast(t('Outcome uncertain — check original operation before creating another.', 'النتيجة غير مؤكدة — تحقق من العملية الأصلية قبل إنشاء أخرى.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const runInviteAction = async () => {
    if (!confirmAction || !confirmAction.academy.invitation_id) return;
    setBusy(true);
    const op = crypto.randomUUID();
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ op }));
      setPendingOp(op);
      await onboardingApi({
        action: confirmAction.kind,
        invitation: confirmAction.academy.invitation_id,
        generation: confirmAction.academy.generation,
        op,
      });
      sessionStorage.removeItem(storageKey);
      setPendingOp(null);
      setConfirmAction(null);
      showToast(t('Invitation updated.', 'تم تحديث الدعوة.'), 'success');
      await load();
    } catch {
      showToast(t('Could not confirm invitation change — check original operation.', 'تعذر تأكيد تغيير الدعوة — تحقق من العملية الأصلية.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const isAccepted = (i: AdmittedAcademy) => Boolean(i.redeemed_at);
  const isAwaiting = (i: AdmittedAcademy) => !i.redeemed_at && !i.revoked;
  const hasDeliveryIssue = (i: AdmittedAcademy) => !i.revoked && ['queued', 'failed', 'blocked', 'sending'].includes(i.delivery);

  const acceptedCount = items.filter(isAccepted).length;
  const awaitingCount = items.filter(isAwaiting).length;
  const deliveryIssueCount = items.filter(hasDeliveryIssue).length;

  const q = query.trim().toLowerCase();
  const visible = items.filter(i => {
    if (q && !i.name.toLowerCase().includes(q)) return false;
    if (filter === 'accepted') return isAccepted(i);
    if (filter === 'awaiting') return isAwaiting(i);
    if (filter === 'delivery') return hasDeliveryIssue(i);
    return true;
  });

  const selected = selectedId ? items.find(i => i.id === selectedId) ?? null : null;

  const onStep1Submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setStep(2);
  };

  return (
    <div className="po-app">
      <header className="po-header">
        <div className="po-header-copy">
          <span className="po-eyebrow">{t('Platform workspace', 'مساحة المنصة')}</span>
          <h1 className="po-title">{t('Academy admission', 'قبول الأكاديميات')}</h1>
          <p className="po-subtitle">
            {t('Appoint Academy Owners, monitor invitation delivery and track initial setup.', 'عيّن مالكي الأكاديميات، راقب تسليم الدعوات وتابع الإعداد الأولي.')}
          </p>
        </div>
        <div className="po-header-actions">
          <button type="button" className="po-btn" onClick={() => void load()} disabled={loading}>
            {t('Refresh', 'تحديث')}
          </button>
          <button
            type="button"
            className="po-btn po-btn--primary"
            disabled={loading || busy || Boolean(pendingOp) || Boolean(error)}
            onClick={() => { setStep(1); setCreateOpen(true); }}
          >
            {t('+ Create synthetic academy', '+ إنشاء أكاديمية اختبار')}
          </button>
        </div>
      </header>

      {pendingOp && (
        <div className="po-recovery" role="alert">
          <div>
            <strong>{t('Check the original operation', 'التحقق من العملية الأصلية')}</strong>
            <div style={{ fontSize: 12.5 }}>
              {t('Do not create a replacement. Original reference:', 'لا تنشئ طلباً بديلاً. المرجع الأصلي:')} <bdi>{pendingOp}</bdi>
            </div>
          </div>
          <button type="button" className="po-btn po-btn--primary po-btn--sm" disabled={busy} onClick={() => void reconcileOriginal()}>
            {t('Check original operation', 'التحقق من العملية الأصلية')}
          </button>
        </div>
      )}

      {error === 'denied' && (
        <div className="po-panel"><div className="po-panel-body"><p role="alert">{t('Platform Owner permission is required.', 'صلاحية مالك المنصة مطلوبة.')}</p></div></div>
      )}

      {error && error !== 'denied' && (
        <div className="po-recovery" role="alert">
          <span>{t('Could not load admitted academies right now.', 'تعذر تحميل دليل الأكاديميات الآن.')}</span>
          <button type="button" className="po-btn po-btn--sm" onClick={() => void load()}>{t('Try again', 'حاول مجدداً')}</button>
        </div>
      )}

      {/* Tinted KPI Strip */}
      <div className="po-hero-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <div className="po-kpi-tile po-kpi-tile--lilac">
          <span className="po-kpi-label">{t('Loaded academies', 'الأكاديميات المحمّلة')}</span>
          <div className="po-kpi-value"><bdi>{items.length}</bdi></div>
          <span className="po-kpi-sub">{t('Current admission directory', 'دليل القبول الحالي')}</span>
        </div>
        <div className="po-kpi-tile po-kpi-tile--mint">
          <span className="po-kpi-label">{t('Owner accepted', 'قبل المالك')}</span>
          <div className="po-kpi-value"><bdi>{acceptedCount}</bdi></div>
          <span className="po-kpi-sub">{items.filter(i => i.setup_complete).length} {t('setup saved', 'تم حفظ الإعداد')}</span>
        </div>
        <div className="po-kpi-tile po-kpi-tile--champagne">
          <span className="po-kpi-label">{t('Awaiting acceptance', 'بانتظار القبول')}</span>
          <div className="po-kpi-value"><bdi>{awaitingCount}</bdi></div>
          <span className="po-kpi-sub">{t('Open invitations', 'دعوات مفتوحة')}</span>
        </div>
        <div className="po-kpi-tile po-kpi-tile--glacier">
          <span className="po-kpi-label">{t('Delivery to review', 'تسليم للمراجعة')}</span>
          <div className="po-kpi-value"><bdi>{deliveryIssueCount}</bdi></div>
          <span className="po-kpi-sub">{deliveryIssueCount === 0 ? t('All clear', 'لا توجد مشاكل') : t('Requires follow-up', 'يتطلب متابعة')}</span>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <SkeletonPage variant="table" delayMs={100} label={t('Loading admission directory…', 'جارٍ تحميل دليل القبول…')} />
      ) : (
        <section className="po-panel">
          <div className="po-panel-head">
            <div>
              <h2>{t('Admitted academies', 'الأكاديميات المقبولة')}</h2>
              <p>{t('Click any row to inspect invitation status, email delivery and actions in the right drawer.', 'انقر على أي صف لمعاينة الدعوة والتسليم والإجراءات في اللوحة الجانبية.')}</p>
            </div>
          </div>

          <div className="po-toolbar">
            <div className="po-filter-pills" role="group" aria-label={t('Filter admitted academies', 'تصفية الأكاديميات')}>
              {([
                ['all', `${t('All', 'الكل')} (${items.length})`],
                ['awaiting', `${t('Awaiting', 'بانتظار القبول')} (${awaitingCount})`],
                ['accepted', `${t('Accepted', 'مقبول')} (${acceptedCount})`],
                ['delivery', `${t('Delivery to review', 'تسليم للمراجعة')} (${deliveryIssueCount})`],
              ] as [FilterKey, string][]).map(([k, lbl]) => (
                <button key={k} type="button" className="po-filter-pill" aria-pressed={filter === k} onClick={() => setFilter(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="search"
              className="po-input"
              style={{ maxInlineSize: 260 }}
              placeholder={t('Search academies…', 'بحث في الأكاديميات…')}
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>

          {visible.length === 0 ? (
            <div className="po-empty">{t('No admitted academies match this filter.', 'لا توجد أكاديميات مطابقة للتصفية.')}</div>
          ) : (
            <div className="po-table-scroll">
              <table className="po-table">
                <thead>
                  <tr>
                    <th>{t('Academy', 'الأكاديمية')}</th>
                    <th>{t('Owner invitation', 'دعوة المالك')}</th>
                    <th>{t('Email delivery', 'تسليم البريد')}</th>
                    <th>{t('Initial setup', 'الإعداد الأولي')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(item => (
                    <tr
                      key={item.id}
                      className={`po-row-clickable${selectedId === item.id ? ' po-row-selected' : ''}`}
                      onClick={() => { setConfirmAction(null); setSelectedId(item.id); }}
                    >
                      <td>
                        <div className="po-academy-cell">
                          <span className="po-avatar" aria-hidden="true">{academyInitials(item.name)}</span>
                          <div className="po-row-title"><bdi>{item.name}</bdi></div>
                        </div>
                      </td>
                      <td>
                        <span className={`po-status-pill po-status-pill--${item.redeemed_at ? 'ok' : item.revoked ? 'bad' : 'warn'}`}>
                          {item.redeemed_at
                            ? t('Owner accepted', 'قبل المالك')
                            : item.revoked
                              ? t('Revoked', 'ملغاة')
                              : t('Awaiting acceptance', 'بانتظار القبول')}
                        </span>
                      </td>
                      <td>
                        <span className={`po-status-pill po-status-pill--${hasDeliveryIssue(item) ? 'warn' : 'neutral'}`}>
                          {item.delivery ? `${t('Provider', 'المزوّد')}: ${item.delivery}` : t('Queued', 'في الانتظار')}
                        </span>
                      </td>
                      <td>
                        <span className={`po-status-pill po-status-pill--${item.setup_complete ? 'info' : 'neutral'}`}>
                          {item.setup_complete ? t('Initial setup saved', 'تم حفظ الإعداد الأولي') : t('Pending setup', 'بانتظار الإعداد')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {more && (
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--po-border)', display: 'flex', justifyContent: 'center' }}>
              <button type="button" className="po-btn po-btn--sm" disabled={loading} onClick={() => void load(items.at(-1)?.id)}>
                {t('Load more academies', 'تحميل المزيد من الأكاديميات')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* RIGHT DRAWER: INSPECT ADMITTED ACADEMY */}
      <PlatformDrawer
        open={Boolean(selected)}
        onClose={() => { setConfirmAction(null); setSelectedId(null); }}
        eyebrow={t('Invitation & initial setup', 'الدعوة والإعداد الأولي')}
        title={selected?.name ?? ''}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close details', 'إغلاق التفاصيل')}
        footer={selected ? (
          <Link className="po-btn po-btn--primary" style={{ width: '100%' }} href={`/${locale}/platform/commerce?academy=${selected.id}&view=billing`}>
            {t('Open commercial billing →', 'فتح الفوترة التجارية ←')}
          </Link>
        ) : undefined}
      >
        {selected && (
          <>
            <div className="po-kv-grid">
              <div className="po-kv">
                <div className="po-kv-label">{t('Owner invitation', 'دعوة المالك')}</div>
                <div className="po-kv-value">
                  {selected.redeemed_at
                    ? t('Owner accepted', 'قبل المالك')
                    : selected.revoked
                      ? t('Revoked', 'ملغاة')
                      : t('Awaiting acceptance', 'بانتظار القبول')}
                </div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Email delivery', 'تسليم البريد')}</div>
                <div className="po-kv-value">{selected.delivery} ({selected.attempts})</div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Invitation expiry', 'انتهاء الدعوة')}</div>
                <div className="po-kv-value"><bdi>{selected.expires_at ? new Date(selected.expires_at).toLocaleDateString() : '—'}</bdi></div>
              </div>
              <div className="po-kv">
                <div className="po-kv-label">{t('Initial setup', 'الإعداد الأولي')}</div>
                <div className="po-kv-value">{selected.setup_complete ? t('Saved', 'محفوظ') : t('Pending', 'معلّق')}</div>
              </div>
            </div>

            <div className="po-kv">
              <div className="po-kv-label">{t('Privacy boundary', 'حدود الخصوصية')}</div>
              <div style={{ fontSize: 12.5, color: 'var(--po-muted)', marginTop: 4 }}>
                {t('The Academy Owner completes setup in their workspace. Platform access does not open private academy records.', 'يكمل مالك الأكاديمية الإعداد داخل مساحته. صلاحية المنصة لا تفتح سجلات الأكاديمية الخاصة.')}
              </div>
            </div>

            {selected.invitation_id && !selected.redeemed_at && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="po-btn po-btn--sm" disabled={busy} onClick={() => setConfirmAction({ kind: 'reissue', academy: selected })}>
                  {t('Reissue invitation', 'إعادة إصدار الدعوة')}
                </button>
                {hasDeliveryIssue(selected) && (
                  <button type="button" className="po-btn po-btn--sm" disabled={busy} onClick={() => setConfirmAction({ kind: 'retry', academy: selected })}>
                    {t('Retry delivery', 'إعادة الإرسال')}
                  </button>
                )}
                {!selected.revoked && (
                  <button type="button" className="po-btn po-btn--danger po-btn--sm" disabled={busy} onClick={() => setConfirmAction({ kind: 'revoke', academy: selected })}>
                    {t('Revoke invitation', 'إلغاء الدعوة')}
                  </button>
                )}
              </div>
            )}

            {confirmAction && (
              <div className="po-recovery" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <strong>{t('Confirm invitation change', 'تأكيد تغيير الدعوة')}</strong>
                <span style={{ fontSize: 12.5 }}>
                  {confirmAction.kind === 'reissue'
                    ? t(`Issue a new Owner invitation for ${confirmAction.academy.name}?`, `إصدار دعوة مالك جديدة لأكاديمية ${confirmAction.academy.name}؟`)
                    : confirmAction.kind === 'retry'
                      ? t(`Retry pending delivery for ${confirmAction.academy.name}?`, `إعادة محاولة الإرسال المعلق لأكاديمية ${confirmAction.academy.name}؟`)
                      : t(`Revoke Owner invitation for ${confirmAction.academy.name}?`, `إلغاء دعوة المالك لأكاديمية ${confirmAction.academy.name}؟`)}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="po-btn po-btn--primary po-btn--sm" disabled={busy} onClick={() => void runInviteAction()}>
                    {t('Confirm', 'تأكيد')}
                  </button>
                  <button type="button" className="po-btn po-btn--sm" onClick={() => setConfirmAction(null)}>
                    {t('Cancel', 'إلغاء')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </PlatformDrawer>

      {/* RIGHT DRAWER: 2-STEP CREATE SYNTHETIC ACADEMY */}
      <PlatformDrawer
        open={createOpen}
        onClose={() => { if (!busy) setCreateOpen(false); }}
        eyebrow={step === 1 ? t('Step 1 of 2 · Academy & Owner', 'الخطوة 1 من 2 · الأكاديمية والمالك') : t('Step 2 of 2 · Review appointment', 'الخطوة 2 من 2 · مراجعة التعيين')}
        title={t('Create a synthetic academy', 'إنشاء أكاديمية اختبار')}
        dir={ar ? 'rtl' : 'ltr'}
        closeLabel={t('Close', 'إغلاق')}
        footer={
          step === 1 ? (
            <>
              <button type="button" className="po-btn" onClick={() => setCreateOpen(false)}>{t('Cancel', 'إلغاء')}</button>
              <button type="submit" form="po-admission-form" className="po-btn po-btn--primary">{t('Review appointment →', 'مراجعة التعيين ←')}</button>
            </>
          ) : (
            <>
              <button type="button" className="po-btn" disabled={busy} onClick={() => setStep(1)}>{t('← Edit', '→ تعديل')}</button>
              <button type="button" className="po-btn po-btn--primary" disabled={busy} onClick={() => void submitCreate()}>
                {t('Confirm appointment', 'تأكيد التعيين')}
              </button>
            </>
          )
        }
      >
        {step === 1 ? (
          <form id="po-admission-form" onSubmit={onStep1Submit} style={{ display: 'grid', gap: 14 }}>
            <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {t('Academy name', 'اسم الأكاديمية')}
              <input className="po-input" required maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Al-Noor Football Academy" />
            </label>
            <label style={{ display: 'grid', gap: 6, fontSize: 12.5, fontWeight: 600 }}>
              {t('Academy Owner email', 'البريد الإلكتروني لمالك الأكاديمية')}
              <input className="po-input" type="email" required maxLength={200} value={email} onChange={e => setEmail(e.target.value)} placeholder="owner@demo.academy" />
            </label>
          </form>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="po-kv-grid">
              <div className="po-kv"><div className="po-kv-label">{t('Academy', 'الأكاديمية')}</div><div className="po-kv-value"><bdi>{name.trim()}</bdi></div></div>
              <div className="po-kv"><div className="po-kv-label">{t('Owner email', 'بريد المالك')}</div><div className="po-kv-value"><bdi>{email.trim().toLowerCase()}</bdi></div></div>
            </div>
            <div className="po-kv" style={{ fontSize: 12.5, color: 'var(--po-muted)' }}>
              {t('Initial setup does not activate scheduling or billing until the Academy Owner accepts this appointment.', 'الإعداد الأولي لا يفعّل الجدولة أو الفوترة حتى يقبل مالك الأكاديمية هذا التعيين.')}
            </div>
          </div>
        )}
      </PlatformDrawer>
    </div>
  );
}
