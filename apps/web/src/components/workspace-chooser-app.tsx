'use client';

import { afterCommit } from '../lib/after-commit';
import Link from 'next/link';
import { UserButton } from '@clerk/nextjs';
import { useCallback, useEffect, useState } from 'react';
import { SkeletonPage } from './ui/skeleton';
import './workspace-chooser.css';

type Membership = {
  membership_id: string;
  academy_id: string;
  academy_name: string;
  role: string;
};

type ContextResponse = {
  platform: boolean;
  memberships: Membership[];
  more: boolean;
};

type Props = {
  locale: string;
  serverSubject: string;
  galleryAcademy?: string;
};

export default function WorkspaceChooserApp({ locale, serverSubject, galleryAcademy }: Props) {
  const ar = locale === 'ar';
  const t = useCallback((en: string, arabic: string) => (ar ? arabic : en), [ar]);

  const [context, setContext] = useState<ContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dark, setDark] = useState(false);

  useEffect(() => {
    return afterCommit(() => {
      try {
        const saved = localStorage.getItem('academyos:po-theme');
        const isDark = saved ? saved === 'dark' : document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
        document.body.classList.toggle('dark', isDark);
        setDark(isDark);
      } catch {
        setDark(document.documentElement.dataset.theme === 'dark');
      }
    });
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    const val = next ? 'dark' : 'light';
    document.documentElement.dataset.theme = val;
    document.body.classList.toggle('dark', next);
    try { localStorage.setItem('academyos:po-theme', val); } catch { /* ignore */ }
  };

  const load = useCallback(async (more = false) => {
    setLoading(true);
    setError('');
    try {
      const after = more ? context?.memberships.at(-1)?.membership_id : undefined;
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ action: 'context', ...(after ? { after } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json || typeof json !== 'object' || !('data' in json)) {
        throw new Error(typeof json?.error === 'string' ? json.error : 'unavailable');
      }
      const raw = json.data as Partial<ContextResponse> | null;
      const next: ContextResponse = {
        platform: Boolean(raw?.platform),
        memberships: Array.isArray(raw?.memberships) ? raw.memberships : [],
        more: Boolean(raw?.more),
      };
      setContext(prev => (more && prev ? { ...next, memberships: [...prev.memberships, ...next.memberships] } : next));
    } catch {
      setError('unavailable');
    } finally {
      setLoading(false);
    }
  }, [context]);

  useEffect(() => {
    return afterCommit(() => {
      void load(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roleLabels: Record<string, string> = {
    owner: t('Academy Owner', 'مالك الأكاديمية'),
    manager: t('Manager', 'مدير'),
    trainer: t('Trainer', 'مدرب'),
    guardian: t('Guardian', 'ولي أمر'),
    player: t('Player', 'لاعب'),
  };

  const otherLocale = ar ? 'en' : 'ar';

  return (
    <div className="wc-page">
      <header className="wc-topbar">
        <div className="wc-brand">
          <div className="wc-brand-mark" aria-hidden="true">A</div>
          <span className="wc-brand-name">AcademyOS</span>
        </div>
        <div className="wc-topbar-right">
          <button type="button" className="wc-pill-btn" onClick={toggleTheme} aria-label={t('Toggle theme', 'تبديل المظهر')}>
            {dark ? '☀' : '◐'} {t('Theme', 'المظهر')}
          </button>
          <a className="wc-pill-btn" href={`/${otherLocale}/workspace`}>
            🌐 {ar ? 'EN' : 'عربي'}
          </a>
          <UserButton />
        </div>
      </header>

      <main className="wc-center">
        <div className="wc-grid">
          <aside className="wc-hero" aria-label={t('AcademyOS identity', 'هوية AcademyOS')}>
            <div>
              <span className="wc-eyebrow">APEX SIGNATURE</span>
              <h1>{t('One connected academy.', 'أكاديمية واحدة متصلة.')}</h1>
              <p>{t('Precision in every session, clear commercial control across every workspace.', 'الدقة في كل حصة، وتحكم تجاري واضح عبر كل مساحة عمل.')}</p>
            </div>
            <div className="wc-hero-foot">
              <span className="wc-hero-dot" aria-hidden="true" />
              <span>{t('Staging · Synthetic data only', 'البيئة التجريبية · بيانات افتراضية فقط')}</span>
            </div>
          </aside>

          <section className="wc-card" aria-labelledby="wc-heading">
            <div className="wc-card-head">
              <div>
                <h2 id="wc-heading">{t('Choose your workspace', 'اختر مساحتك')}</h2>
                <p>{t('Access is verified when you enter.', 'يُتحقق من الصلاحية عند الدخول.')}</p>
              </div>
              <button
                type="button"
                className="wc-pill-btn"
                disabled={loading}
                aria-label={t('Refresh workspaces', 'تحديث مساحات العمل')}
                onClick={() => void load(false)}
              >
                ↻
              </button>
            </div>

            {loading && !context && (
              <SkeletonPage variant="directory" delayMs={100} label={t('Loading workspaces…', 'جارٍ تحميل مساحات العمل…')} />
            )}

            {error && (
              <div style={{ padding: 14, borderRadius: 12, background: '#fef4e2', color: '#92400e', fontSize: 13, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span>{t('Could not load your workspaces right now.', 'تعذر تحميل مساحات العمل الآن.')}</span>
                <button type="button" className="wc-pill-btn" onClick={() => void load(false)}>{t('Try again', 'حاول مجدداً')}</button>
              </div>
            )}

            {context && context.memberships.length === 0 && !context.platform && (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--wc-muted)' }}>
                {t('No active academy membership. Use a valid invitation from your academy administrator.', 'لا توجد عضوية أكاديمية نشطة. استخدم دعوة صالحة من مسؤول الأكاديمية.')}
              </p>
            )}

            {context && (context.platform || context.memberships.length > 0) && (
              <ul className="wc-list" aria-label={t('Available workspaces', 'مساحات العمل المتاحة')}>
                {context.platform && (
                  <li className="wc-choice">
                    <div>
                      <div className="wc-choice-title">
                        <strong>{t('Platform workspace', 'مساحة المنصة')}</strong>
                        <span className="wc-role-pill">{t('Platform Owner', 'مالك المنصة')}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--wc-muted)', marginTop: 3 }}>
                        {t('Commercial overview, academies, billing & catalog', 'نظرة الأعمال والأكاديميات والفوترة والكتالوج')}
                      </div>
                    </div>
                    <Link
                      prefetch={false}
                      aria-label={t('Open Platform workspace', 'فتح مساحة المنصة')}
                      className="wc-open-btn"
                      href={`/${locale}/platform/commerce#commercial-overview`}
                    >
                      <span>{t('Open', 'فتح')}</span>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  </li>
                )}

                {context.memberships.map(m => {
                  const roleLabel = roleLabels[m.role] ?? m.role;
                  const galleryAllowed = (m.role === 'owner' || m.role === 'manager') && (galleryAcademy === 'local' || galleryAcademy === m.academy_id);
                  const destination = m.role === 'owner'
                    ? `/${locale}/workspace/${m.academy_id}/home`
                    : m.role === 'guardian'
                      ? `/${locale}/workspace/${m.academy_id}/guardian`
                      : m.role === 'trainer'
                        ? `/${locale}/workspace/${m.academy_id}/trainer/home`
                        : galleryAllowed
                          ? `/${locale}/workspace/${m.academy_id}/gallery`
                          : null;
                  const action = m.role === 'owner'
                    ? t('Open academy', 'فتح الأكاديمية')
                    : m.role === 'guardian'
                      ? t('Open Guardian workspace', 'فتح مساحة ولي الأمر')
                      : m.role === 'trainer'
                        ? t('Open Trainer home', 'فتح الصفحة الرئيسية للمدرب')
                        : galleryAllowed
                          ? t('Open Gallery', 'فتح المعرض')
                          : null;

                  return (
                    <li key={m.membership_id} className="wc-choice">
                      <div>
                        <div className="wc-choice-title">
                          <strong><bdi>{m.academy_name}</bdi></strong>
                          <span className="wc-role-pill">{roleLabel}</span>
                        </div>
                        {!action && (
                          <div style={{ fontSize: 12, color: 'var(--wc-muted)', marginTop: 3 }}>
                            {t('Operational workspace is not available yet.', 'المساحة التشغيلية غير متاحة بعد.')}
                          </div>
                        )}
                      </div>
                      {destination && action && (
                        <Link prefetch={false} aria-label={action} className="wc-open-btn" href={destination}>
                          <span>{t('Open', 'فتح')}</span>
                          <span aria-hidden="true">↗</span>
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {context?.more && (
              <button type="button" className="wc-pill-btn" style={{ alignSelf: 'start' }} onClick={() => void load(true)}>
                {t('More memberships', 'المزيد من العضويات')}
              </button>
            )}

            <details className="wc-support">
              <summary>{t('Account reference for support', 'مرجع الحساب للدعم')}</summary>
              <bdi dir="ltr">{serverSubject}</bdi>
            </details>
          </section>
        </div>
      </main>
    </div>
  );
}
