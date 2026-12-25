'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from './ui/toast';
import type {
  DurablePrivacyRequest,
  PrivacyRequestKind,
  PrivacySubsystemItem,
} from '@/lib/reports-privacy';

type GuardianLinkSummary = {
  linkId: string;
  playerId: string;
  playerName: string;
  trainingVisibilityGranted: boolean;
  developmentVisibilityGranted: boolean;
  payerAuthorityGranted: boolean;
};

type GuardianPrivacyContext = {
  academy: string;
  generatedAt: string;
  policyVersion: string;
  durableEnabled: boolean;
  links: GuardianLinkSummary[];
  requests: DurablePrivacyRequest[];
  subsystems: PrivacySubsystemItem[];
};

const REQUEST_KINDS: Array<{ id: PrivacyRequestKind; en: string; ar: string }> = [
  { id: 'access_export', en: 'Access & Data Export', ar: 'الوصول وتصدير البيانات' },
  { id: 'correction', en: 'Data Correction', ar: 'تصحيح البيانات' },
  { id: 'consent_change', en: 'Consent & Visibility Change', ar: 'تعديل الموافقة والرؤية' },
  { id: 'deletion_anonymization', en: 'Staged Deletion / Anonymization', ar: 'الحذف المرحلي / إخفاء الهوية' },
];

export default function GuardianPrivacyWorkspace({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const loc: 'en' | 'ar' = ar ? 'ar' : 'en';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const { showToast } = useToast();

  const [ctx, setCtx] = useState<GuardianPrivacyContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyLink, setBusyLink] = useState<string | null>(null);

  const [selectedLink, setSelectedLink] = useState('');
  const [kind, setKind] = useState<PrivacyRequestKind>('access_export');
  const [note, setNote] = useState('');
  const [submitBusy, setSubmitBusy] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const ac = new AbortController();
    fetch('/api/privacy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      signal: ac.signal,
      body: JSON.stringify({ action: 'guardian_context', academy }),
    })
      .then(async res => {
        const json = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok || !json?.data) {
          setError(json?.error ?? 'unavailable');
        } else {
          const data = json.data as GuardianPrivacyContext;
          setCtx(data);
          if (data.links.length > 0) {
            setSelectedLink(prev => prev || data.links[0].linkId);
          }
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
  }, [academy]);

  const refreshRequests = useCallback(async () => {
    try {
      const res = await fetch('/api/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ action: 'guardian_list_requests', academy }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.data?.items)) {
        setCtx(prev => (prev ? { ...prev, requests: json.data.items as DurablePrivacyRequest[] } : prev));
      }
    } catch {
      // Keep current list on transient refresh failure.
    }
  }, [academy]);

  const downloadChildExport = useCallback(
    async (linkId: string, format: 'json' | 'csv') => {
      setBusyLink(`${linkId}:${format}`);
      try {
        const res = await fetch('/api/privacy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify({ action: 'guardian_export', academy, link: linkId, format, locale: loc }),
        });
        if (!res.ok) throw new Error('export_failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `guardian-privacy-export.${format}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(
          t(`Child-scoped ${format.toUpperCase()} export downloaded.`, `تم تنزيل التصدير المخصص للطفل بصيغة ${format.toUpperCase()}.`),
          'success',
        );
      } catch {
        showToast(t('Could not download child export.', 'تعذر تنزيل تصدير بيانات الطفل.'), 'error');
      } finally {
        setBusyLink(null);
      }
    },
    [academy, loc, showToast, t],
  );

  const submitPrivacyRequest = useCallback(async () => {
    if (!selectedLink) return;
    setSubmitBusy(true);
    try {
      const res = await fetch('/api/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          action: 'guardian_submit_request',
          academy,
          operation: crypto.randomUUID(),
          link: selectedLink,
          kind,
          note,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) throw new Error(json?.error ?? 'unavailable');
      const created = json.data as DurablePrivacyRequest;
      setCtx(prev => (prev ? { ...prev, requests: [created, ...prev.requests] } : prev));
      setNote('');
      showToast(t('Privacy request submitted to academy owner.', 'تم إرسال طلب الخصوصية إلى مالك الأكاديمية.'), 'success');
    } catch {
      showToast(t('Could not submit privacy request. Try again.', 'تعذر إرسال طلب الخصوصية. حاول مجدداً.'), 'error');
    } finally {
      setSubmitBusy(false);
    }
  }, [academy, kind, note, selectedLink, showToast, t]);

  const withdrawRequest = useCallback(
    async (req: DurablePrivacyRequest) => {
      setWithdrawingId(req.id);
      try {
        const res = await fetch('/api/privacy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20000),
          body: JSON.stringify({
            action: 'guardian_withdraw_request',
            academy,
            operation: crypto.randomUUID(),
            requestId: req.id,
            version: req.version,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.data) {
          if (res.status === 409) {
            await refreshRequests();
            showToast(t('Request changed elsewhere. Reloaded latest state.', 'تغير الطلب في مكان آخر. تم تحديث الحالة.'), 'info');
            return;
          }
          throw new Error(json?.error ?? 'unavailable');
        }
        const updated = json.data as DurablePrivacyRequest;
        setCtx(prev =>
          prev ? { ...prev, requests: prev.requests.map(r => (r.id === updated.id ? updated : r)) } : prev,
        );
        showToast(t('Privacy request withdrawn.', 'تم سحب طلب الخصوصية.'), 'success');
      } catch {
        showToast(t('Could not withdraw request.', 'تعذر سحب الطلب.'), 'error');
      } finally {
        setWithdrawingId(null);
      }
    },
    [academy, refreshRequests, showToast, t],
  );

  return (
    <div style={{ padding: '20px 24px', maxWidth: 1040, margin: '0 auto' }} dir={ar ? 'rtl' : 'ltr'}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
            {t('Family Privacy & Data Requests', 'خصوصية الأسرة وطلبات البيانات')}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            {t(
              'Inspect your verified authority per child, download scoped records, and submit tracked privacy requests with per-subsystem verification.',
              'اطّلع على صلاحياتك الموثقة لكل طفل، نزّل سجلاته المسموح بها، وقدّم طلبات خصوصية متتابعة بتحقق لكل نظام فرعي.',
            )}
          </p>
        </div>
        <Link href={`/${locale}/workspace/${academy}/guardian/home`} style={{ fontSize: 13, textDecoration: 'underline' }}>
          {t('← Back to Guardian Home', 'العودة إلى رئيسية ولي الأمر →')}
        </Link>
      </header>

      {error && (
        <div style={{ padding: 14, borderRadius: 8, border: '1px solid #ef4444', marginBottom: 16 }}>
          {t('Unable to load your guardian privacy workspace.', 'تعذر تحميل مساحة خصوصية ولي الأمر.')}
        </div>
      )}

      {loading ? (
        <p style={{ opacity: 0.75 }}>{t('Verifying guardian links…', 'جارٍ التحقق من روابط ولي الأمر…')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>
              {t('Verified Linked Children & Scoped Access Exports', 'الأبناء الموثقون وتصديرات الوصول المحددة')}
            </h2>
            {(ctx?.links ?? []).length === 0 ? (
              <p style={{ opacity: 0.75 }}>{t('No active guardian links in this academy.', 'لا توجد روابط ولي أمر نشطة في هذه الأكاديمية.')}</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                {(ctx?.links ?? []).map(link => (
                  <article
                    key={link.linkId}
                    style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border, rgba(148,163,184,0.25))' }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{link.playerName}</div>
                    <ul style={{ fontSize: 12, margin: '8px 0 12px', paddingInlineStart: 18, opacity: 0.85 }}>
                      <li>
                        {t('Training & Attendance (C2):', 'التدريب والحضور (C2):')}{' '}
                        <strong>{link.trainingVisibilityGranted ? t('Granted', 'ممنوح') : t('Not granted', 'غير ممنوح')}</strong>
                      </li>
                      <li>
                        {t('Published Evaluations (C4):', 'التقييمات المنشورة (C4):')}{' '}
                        <strong>{link.developmentVisibilityGranted ? t('Granted', 'ممنوح') : t('Not granted', 'غير ممنوح')}</strong>
                      </li>
                      <li>
                        {t('Family Billing Payer Authority:', 'صلاحية الدفع والفوترة:')}{' '}
                        <strong>{link.payerAuthorityGranted ? t('Granted', 'ممنوح') : t('Not granted', 'غير ممنوح')}</strong>
                      </li>
                    </ul>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={busyLink !== null}
                        onClick={() => void downloadChildExport(link.linkId, 'json')}
                        style={{ padding: '6px 12px', borderRadius: 7, fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
                      >
                        {busyLink === `${link.linkId}:json` ? t('Preparing…', 'جارٍ التجهيز…') : t('Download JSON', 'تنزيل JSON')}
                      </button>
                      <button
                        type="button"
                        disabled={busyLink !== null}
                        onClick={() => void downloadChildExport(link.linkId, 'csv')}
                        style={{ padding: '6px 12px', borderRadius: 7, fontSize: 12, cursor: 'pointer' }}
                      >
                        {busyLink === `${link.linkId}:csv` ? t('Preparing…', 'جارٍ التجهيز…') : t('Download CSV', 'تنزيل CSV')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>
              {t('Submit a Privacy Request', 'تقديم طلب خصوصية')}
            </h2>
            {!ctx?.durableEnabled && (
              <p style={{ fontSize: 12, color: '#f59e0b', margin: '0 0 10px' }}>
                {t(
                  'Durable privacy request storage is pending database migration on this environment.',
                  'تخزين طلبات الخصوصية الدائم بانتظار تطبيق ترحيل قاعدة البيانات في هذه البيئة.',
                )}
              </p>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                <span>{t('Child', 'الطفل')}</span>
                <select
                  value={selectedLink}
                  onChange={e => setSelectedLink(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border, #475569)' }}
                >
                  {(ctx?.links ?? []).map(l => (
                    <option key={l.linkId} value={l.linkId}>
                      {l.playerName}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                <span>{t('Request type', 'نوع الطلب')}</span>
                <select
                  value={kind}
                  onChange={e => setKind(e.target.value as PrivacyRequestKind)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border, #475569)' }}
                >
                  {REQUEST_KINDS.map(k => (
                    <option key={k.id} value={k.id}>
                      {ar ? k.ar : k.en}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, marginBottom: 10 }}>
              <span>{t('Details / scope note (optional)', 'تفاصيل أو نطاق الطلب (اختياري)')}</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={note}
                onChange={e => setNote(e.target.value)}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border, #475569)' }}
              />
            </label>
            <button
              type="button"
              disabled={!selectedLink || submitBusy || !ctx?.durableEnabled}
              onClick={() => void submitPrivacyRequest()}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                background: 'var(--accent, #1B5E3F)',
                color: '#fff',
                border: 'none',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {submitBusy ? t('Submitting…', 'جارٍ الإرسال…') : t('Submit Privacy Request', 'إرسال طلب الخصوصية')}
            </button>
          </section>

          <section style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                {t('My Submitted Privacy Requests', 'طلبات الخصوصية المقدمة مني')}
              </h2>
              <button
                type="button"
                onClick={() => void refreshRequests()}
                style={{ padding: '4px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
              >
                {t('Refresh', 'تحديث')}
              </button>
            </div>
            {(ctx?.requests ?? []).length === 0 ? (
              <p style={{ opacity: 0.75, fontSize: 13 }}>
                {t('No privacy requests submitted yet.', 'لم يتم تقديم أي طلبات خصوصية بعد.')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {(ctx?.requests ?? []).map(req => (
                  <article
                    key={req.id}
                    style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border, rgba(148,163,184,0.25))' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{req.playerName}</strong> · <span>{req.kind}</span>
                        <div style={{ fontSize: 11, opacity: 0.72 }}>
                          {req.createdAt.slice(0, 19).replace('T', ' ')} · v{req.version}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontSize: 11,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: 'rgba(27,94,63,0.16)',
                            fontWeight: 600,
                          }}
                        >
                          {req.status}
                        </span>
                        {(req.status === 'submitted' || req.status === 'in_review') && (
                          <button
                            type="button"
                            disabled={withdrawingId === req.id}
                            onClick={() => void withdrawRequest(req)}
                            style={{ padding: '4px 10px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
                          >
                            {withdrawingId === req.id ? t('Withdrawing…', 'جارٍ السحب…') : t('Withdraw', 'سحب')}
                          </button>
                        )}
                      </div>
                    </div>
                    {req.note && <p style={{ fontSize: 12, margin: '6px 0 0' }}>{req.note}</p>}
                    {req.decisionNote && (
                      <p style={{ fontSize: 12, margin: '6px 0 0', opacity: 0.85 }}>
                        <strong>{t('Academy response:', 'رد الأكاديمية:')}</strong> {req.decisionNote}
                      </p>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {req.subsystems.map(sub => (
                        <span
                          key={sub.subsystem}
                          style={{
                            fontSize: 11,
                            padding: '2px 7px',
                            borderRadius: 6,
                            border: '1px solid rgba(148,163,184,0.3)',
                          }}
                        >
                          {sub.subsystem}: <strong>{sub.status}</strong>
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border, rgba(148,163,184,0.28))' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 10px' }}>
              {t('Where Your Data Lives (6-Subsystem Disclosure)', 'أين تُحفظ بياناتك (إفصاح الأنظمة الستة)')}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 10 }}>
              {(ctx?.subsystems ?? []).map(s => (
                <div key={s.id} style={{ padding: 10, borderRadius: 8, border: '1px solid var(--border, rgba(148,163,184,0.22))', fontSize: 12 }}>
                  <div style={{ fontWeight: 700 }}>{ar ? s.label.ar : s.label.en}</div>
                  <div style={{ opacity: 0.8, marginTop: 3 }}>{ar ? s.erasureBoundary.ar : s.erasureBoundary.en}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
