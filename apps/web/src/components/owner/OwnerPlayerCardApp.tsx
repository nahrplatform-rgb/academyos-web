'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useWorkspaceSubject } from '../workspace-runtime';
import { useToast } from '../ui/toast';
import { SkeletonPage } from '../ui/skeleton';
import type { QrCard } from '@/lib/qr-attendance';

function generateQrToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const b64 = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `aos:qr:1:${b64}`;
}

async function qrApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
    const code = res.status === 401 ? 'sign_in_required' : res.status === 403 ? 'denied' : typeof json?.error === 'string' ? json.error : 'unavailable';
    throw new Error(code);
  }
  return json.data as T;
}

export default function OwnerPlayerCardApp({
  locale,
  academy,
  player,
}: {
  locale: string;
  academy: string;
  player: string;
}) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const subject = useWorkspaceSubject() ?? 'owner';
  const { showToast } = useToast();
  const base = `/${locale}/workspace/${academy}`;
  const opKey = `academyos:qr-card-op:${subject}:${academy}:${player}`;

  const [card, setCard] = useState<QrCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingOp, setPendingOp] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await qrApi<QrCard>({ action: 'card', academy, player });
      setCard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setLoading(false);
    }
  }, [academy, player]);

  useEffect(() => {
    void load();
    try {
      const saved = sessionStorage.getItem(opKey);
      if (saved) setPendingOp(saved);
    } catch { /* ignore */ }
  }, [load, opKey]);

  const changeCard = async (choice: 'issue' | 'replace' | 'revoke') => {
    if (!card || busy) return;
    const op = crypto.randomUUID();
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(opKey, op);
      setPendingOp(op);
      await qrApi({
        action: 'card_change',
        academy,
        player,
        choice,
        version: card.version,
        code: choice === 'revoke' ? null : generateQrToken(),
        op,
      });
      sessionStorage.removeItem(opKey);
      setPendingOp(null);
      showToast(
        choice === 'revoke'
          ? t('Member QR card revoked.', 'تم إلغاء بطاقة QR.')
          : choice === 'replace'
            ? t('New QR card issued (previous card revoked).', 'تم إصدار بطاقة QR جديدة.')
            : t('Member QR card issued.', 'تم إصدار بطاقة QR للاعب.'),
        'success',
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ao-app">
      <header className="ao-header">
        <div>
          <span className="ao-eyebrow">{card?.branch ?? t('Member QR card', 'بطاقة العضو QR')}</span>
          <h1 className="ao-title"><bdi>{card?.name ?? t('Player QR card', 'بطاقة QR للاعب')}</bdi></h1>
          <p className="ao-subtitle">
            {t('Issue, replace, print, or revoke this player’s attendance QR card.', 'إصدار أو استبدال أو طباعة أو إلغاء بطاقة الحضور QR لهذا اللاعب.')}
          </p>
        </div>
        <div className="ao-actions">
          <Link href={`${base}/players?player=${player}`} className="ao-btn ao-btn--sm">
            {ar ? '→ العودة للاعبين' : '← Back to players'}
          </Link>
          {card?.active && (
            <button type="button" className="ao-btn ao-btn--sm" onClick={() => window.print()}>
              {t('Print card', 'طباعة البطاقة')}
            </button>
          )}
        </div>
      </header>

      {pendingOp && (
        <div className="ao-alert" role="alert">
          <span>{t('An unconfirmed QR card update needs verification.', 'توجد عملية بطاقة QR غير مؤكدة.')}</span>
          <button
            type="button"
            className="ao-btn ao-btn--primary ao-btn--sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await qrApi({ action: 'reconcile', academy, context: `card:${player}`, op: pendingOp });
                sessionStorage.removeItem(opKey);
                setPendingOp(null);
                await load();
              } finally { setBusy(false); }
            }}
          >
            {t('Verify operation', 'التحقق من العملية')}
          </button>
        </div>
      )}

      {error && (
        <div className="ao-alert" role="alert">
          <span>{error === 'denied' ? t('Access unavailable.', 'الوصول غير متاح.') : t('Could not update QR card. Try again.', 'تعذر تحديث بطاقة QR.')}</span>
          <button type="button" className="ao-btn ao-btn--sm" onClick={() => setError('')}>{t('Dismiss', 'إغلاق')}</button>
        </div>
      )}

      {loading && !card ? (
        <SkeletonPage variant="detail" delayMs={100} label={t('Loading member card…', 'جارٍ تحميل بطاقة العضو…')} />
      ) : card && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, maxWidth: 860 }}>
          {/* Printable Member Card Preview */}
          <div className="ao-hero-card" style={{ minHeight: 220 }}>
            <div className="ao-hero-top">
              <span>ACADEMYOS MEMBER PASS</span>
              <span className="ao-hero-badge">{card.active ? t('Active', 'نشطة') : t('No active card', 'غير مفعّلة')}</span>
            </div>
            <div>
              <div className="ao-hero-val"><bdi>{card.name}</bdi></div>
              <div className="ao-hero-meta">{card.branch}</div>
            </div>
            {card.active && card.card ? (
              <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', fontSize: 11.5, wordBreak: 'break-all' }}>
                <div style={{ opacity: 0.7, marginBottom: 4 }}>{t('Attendance QR token', 'رمز الحضور QR')}</div>
                <code><bdi>{card.card}</bdi></code>
              </div>
            ) : (
              <div style={{ fontSize: 12.5, opacity: 0.72 }}>
                {t('Issue a QR card so coaches can check this player in with a single scan.', 'أصدر بطاقة QR ليتمكن المدربون من تسجيل حضور اللاعب بمسحة واحدة.')}
              </div>
            )}
          </div>

          {/* Card Controls */}
          <section className="ao-panel">
            <div className="ao-panel-head">
              <div>
                <h2>{t('Card lifecycle', 'إدارة البطاقة')}</h2>
                <p>{t('Replacing a card immediately invalidates the old QR code.', 'استبدال البطاقة يلغي رمز QR السابق فوراً.')}</p>
              </div>
            </div>
            <div className="ao-panel-body">
              <div className="ao-kv-grid">
                <div className="ao-kv"><div className="ao-kv-k">{t('Status', 'الحالة')}</div><div className="ao-kv-v">{card.active ? t('Active', 'نشطة') : t('Inactive', 'غير نشطة')}</div></div>
                <div className="ao-kv"><div className="ao-kv-k">{t('Card version', 'رقم الإصدار')}</div><div className="ao-kv-v"><bdi>v{card.version}</bdi></div></div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {!card.active ? (
                  <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void changeCard('issue')}>
                    {busy ? <><span className="ao-spin" /> {t('Issuing…', 'جارٍ الإصدار…')}</> : t('Issue QR card', 'إصدار بطاقة QR')}
                  </button>
                ) : (
                  <>
                    <button type="button" className="ao-btn ao-btn--primary" disabled={busy} onClick={() => void changeCard('replace')}>
                      {t('Replace QR card', 'استبدال البطاقة')}
                    </button>
                    <button type="button" className="ao-btn" disabled={busy} onClick={() => void changeCard('revoke')}>
                      {t('Revoke card', 'إلغاء البطاقة')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
