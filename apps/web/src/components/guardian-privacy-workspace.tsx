'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from './ui/toast';
import type { PrivacyRequestKind, PrivacySubsystemItem } from '@/lib/reports-privacy';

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
  links: GuardianLinkSummary[];
  subsystems: PrivacySubsystemItem[];
};

type RequestPacket = {
  packetId: string;
  generatedAt: string;
  kind: PrivacyRequestKind;
  verifiedChild: GuardianLinkSummary;
  note: string;
  jurisdictionNotice: string;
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
  const [packet, setPacket] = useState<RequestPacket | null>(null);
  const [packetBusy, setPacketBusy] = useState(false);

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

  const generatePacket = useCallback(async () => {
    if (!selectedLink) return;
    setPacketBusy(true);
    try {
      const res = await fetch('/api/privacy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          action: 'build_request_packet',
          academy,
          link: selectedLink,
          kind,
          note,
          locale: loc,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) throw new Error(json?.error ?? 'unavailable');
      setPacket(json.data as RequestPacket);
      showToast(t('Privacy request packet generated.', 'تم إنشاء حزمة طلب الخصوصية.'), 'success');
    } catch {
      showToast(t('Could not build privacy request packet.', 'تعذر إنشاء حزمة طلب الخصوصية.'), 'error');
    } finally {
      setPacketBusy(false);
    }
  }, [academy, kind, loc, note, selectedLink, showToast, t]);

  return (
    <div style={{ padding: '20px 24px', maxWidth: 1040, margin: '0 auto' }} dir={ar ? 'rtl' : 'ltr'}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
            {t('Family Privacy & Data Requests', 'خصوصية الأسرة وطلبات البيانات')}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.78 }}>
            {t(
              'Inspect your verified authority per child, download scoped records, and prepare privacy requests with transparent subsystem boundaries.',
              'اطّلع على صلاحياتك الموثقة لكل طفل، نزّل سجلاته المسموح بها، وجهّز طلبات الخصوصية بحدود واضحة لكل نظام فرعي.',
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
              {t('Prepare a Privacy Request Packet', 'تجهيز حزمة طلب خصوصية')}
            </h2>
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
              disabled={!selectedLink || packetBusy}
              onClick={() => void generatePacket()}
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
              {packetBusy ? t('Generating…', 'جارٍ الإنشاء…') : t('Generate Verified Request Packet', 'إنشاء حزمة طلب موثقة')}
            </button>

            {packet && (
              <div style={{ marginTop: 14, padding: 12, borderRadius: 8, background: 'rgba(148,163,184,0.08)', fontSize: 12 }}>
                <div>
                  <strong>{t('Packet ID:', 'معرف الحزمة:')}</strong> {packet.packetId} ·{' '}
                  <strong>{t('Child:', 'الطفل:')}</strong> {packet.verifiedChild.playerName}
                </div>
                <div style={{ marginTop: 4 }}>{packet.jurisdictionNotice}</div>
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
