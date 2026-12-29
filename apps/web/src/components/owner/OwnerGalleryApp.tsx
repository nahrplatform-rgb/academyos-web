'use client';

import { afterCommit } from '../../lib/after-commit';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { combineSignals, timeoutSignal } from '@/lib/abort-signal';

type ClassEntry = { id: string; day: string; title: string | null };
type GalleryPage = { role: 'owner' | 'manager'; classes: ClassEntry[]; more: boolean };

export default function OwnerGalleryApp({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);
  const base = `/${locale}/workspace/${academy}`;

  const [data, setData] = useState<GalleryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestRef = useRef<AbortController | null>(null);

  const load = useCallback(async (after?: string) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/class-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: combineSignals([controller.signal, timeoutSignal(20000)]),
        body: JSON.stringify({ academy, action: 'gallery', ...(after ? { after } : {}) }),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setData(null);
          setError('denied');
          return;
        }
        throw new Error('unavailable');
      }
      const next: GalleryPage = result.data;
      setData(prev =>
        after && prev?.role === next.role
          ? { ...next, classes: [...prev.classes, ...next.classes] }
          : next,
      );
    } catch {
      if (!controller.signal.aborted) setError('unavailable');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [academy]);

  useEffect(() => {
    return afterCommit(() => {
      void load();
      return () => { requestRef.current?.abort(); };
    });
  }, [load]);

  return (
    <>
      <div className="ao-page-head">
        <div>
          <p className="ao-eyebrow">{t('PRIVATE CLASS MEDIA', 'صور الحصص الخاصة')}</p>
          <h1>{t('Gallery', 'المعرض')}</h1>
          <p className="ao-subtitle">
            {t('Private photo albums scoped to your permitted training sessions with guardian consent controls.', 'ألبومات صور خاصة لحصص التدريب مع ضوابط موافقة ولي الأمر.')}
          </p>
        </div>
        <div className="ao-head-actions">
          <Link href={`${base}/players`} className="ao-btn">
            {t('Players', 'اللاعبون')}
          </Link>
          <button type="button" className="ao-btn" onClick={() => void load()} disabled={loading}>
            {t('Refresh', 'تحديث')}
          </button>
        </div>
      </div>

      {error && (
        <div className="ao-alert" role="alert">
          <span>
            {error === 'denied'
              ? t('Gallery access is unavailable.', 'الوصول إلى المعرض غير متاح.')
              : t('Could not load classes.', 'تعذر تحميل الحصص.')}
          </span>
          <button type="button" className="ao-btn" onClick={() => void load()} disabled={loading}>
            {t('Retry', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      <section className="ao-card">
        {loading && !data ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="ao-skel" style={{ height: 184, borderRadius: 16 }} />
            ))}
          </div>
        ) : !data || data.classes.length === 0 ? (
          <div className="ao-empty">{t('No class photo albums available yet.', 'لا توجد ألبومات صور للحصص بعد.')}</div>
        ) : (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: 14,
              }}
            >
              {data.classes.map(entry => (
                <Link
                  key={entry.id}
                  id={`class-${entry.id}`}
                  href={`${base}/class-media/${entry.id}?from=gallery`}
                  prefetch={false}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    padding: 16,
                    borderRadius: 16,
                    border: '1px solid var(--ao-border)',
                    background: 'var(--ao-bg-subtle)',
                    textDecoration: 'none',
                    color: 'inherit',
                  }}
                >
                  <div
                    style={{
                      height: 110,
                      borderRadius: 12,
                      background: 'linear-gradient(135deg, rgba(99,102,241,0.14), rgba(217,243,107,0.18))',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--ao-ink)',
                    }}
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="3" />
                      <circle cx="8.5" cy="10.5" r="1.5" />
                      <path d="M21 15l-4.5-4.5L7 19" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{entry.title || t('Class photos', 'صور الحصة')}</div>
                    <div style={{ fontSize: 12, color: 'var(--ao-muted)', marginTop: 2 }}><bdi>{entry.day}</bdi></div>
                  </div>
                </Link>
              ))}
            </div>
            {data.more && (
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="ao-btn"
                  disabled={loading}
                  onClick={() => void load(data.classes.at(-1)?.id)}
                >
                  {t('Load more classes', 'تحميل المزيد من الحصص')}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
