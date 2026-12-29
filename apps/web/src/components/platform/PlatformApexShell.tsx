'use client';

import { afterCommit } from '../../lib/after-commit';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

type PlatformApexShellProps = {
  locale: string;
  account: ReactNode;
  children: ReactNode;
};

type NavItem = {
  key: string;
  href: string;
  labelEn: string;
  labelAr: string;
  group: 'ops' | 'rev' | 'gov';
  icon: ReactNode;
};

const NAV_ITEMS: NavItem[] = [
  {
    key: 'overview',
    href: '/platform/commerce#commercial-overview',
    labelEn: 'Business overview',
    labelAr: 'نظرة عامة',
    group: 'ops',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
  },
  {
    key: 'admission',
    href: '/platform',
    labelEn: 'Academy admission',
    labelAr: 'قبول الأكاديميات',
    group: 'ops',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></svg>,
  },
  {
    key: 'academies',
    href: '/platform/commerce#commercial-academies',
    labelEn: 'Academies',
    labelAr: 'الأكاديميات',
    group: 'ops',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 11h2M13 11h2M9 15h2M13 15h2" /></svg>,
  },
  {
    key: 'payment-review',
    href: '/platform/commerce#commercial-payment-review',
    labelEn: 'Payment review',
    labelAr: 'مراجعة الدفع',
    group: 'rev',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>,
  },
  {
    key: 'finance',
    href: '/platform/commerce#commercial-finance',
    labelEn: 'Platform finance',
    labelAr: 'مالية المنصة',
    group: 'rev',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 17l6-6 4 4 8-8" /><path d="M17 7h4v4" /></svg>,
  },
  {
    key: 'catalog',
    href: '/platform/commerce#commercial-catalog',
    labelEn: 'Product catalog',
    labelAr: 'كتالوج المنتجات',
    group: 'rev',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><circle cx="7" cy="7" r="1" /></svg>,
  },
  {
    key: 'demos-audit',
    href: '/platform/commerce#commercial-demos-audit',
    labelEn: 'Demos & audit',
    labelAr: 'العروض والسجل',
    group: 'gov',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 8v4l3 3" /><circle cx="12" cy="12" r="9" /></svg>,
  },
];

export default function PlatformApexShell({ locale, account, children }: PlatformApexShellProps) {
  const pathname = usePathname() ?? `/${locale}/platform`;
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);

  const [hash, setHash] = useState('');
  const [search, setSearch] = useState('');
  const [hasAcademyQuery, setHasAcademyQuery] = useState(false);
  const [dark, setDark] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pendingBadge, setPendingBadge] = useState(0);

  useEffect(() => {
    return afterCommit(() => {
      const syncHash = () => {
        setHash(window.location.hash || '');
        setSearch(window.location.search || '');
        setHasAcademyQuery(new URLSearchParams(window.location.search).has('academy'));
      };
      const onBadge = (e: Event) => {
        const count = (e as CustomEvent<number>).detail;
        if (typeof count === 'number' && Number.isFinite(count)) setPendingBadge(Math.max(0, count));
      };
      syncHash();
      window.addEventListener('hashchange', syncHash);
      window.addEventListener('popstate', syncHash);
      window.addEventListener('academyos:po-badge', onBadge);
      try {
        const saved = localStorage.getItem('academyos:po-theme');
        const isDark = saved ? saved === 'dark' : document.documentElement.dataset.theme === 'dark';
        document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
        document.body.classList.toggle('dark', isDark);
        setDark(isDark);
        setCollapsed(localStorage.getItem('academyos:po-rail-collapsed') === '1');
      } catch {
        setDark(document.documentElement.dataset.theme === 'dark');
      }
      return () => {
        window.removeEventListener('hashchange', syncHash);
        window.removeEventListener('popstate', syncHash);
        window.removeEventListener('academyos:po-badge', onBadge);
      };
    });
  }, [pathname]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    const val = next ? 'dark' : 'light';
    document.documentElement.dataset.theme = val;
    document.body.classList.toggle('dark', next);
    try { localStorage.setItem('academyos:po-theme', val); } catch { /* ignore */ }
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem('academyos:po-rail-collapsed', next ? '1' : '0'); } catch { /* ignore */ }
  };

  const isAdmission = pathname === `/${locale}/platform` || pathname === `/${locale}/platform/`;
  const activeKey = isAdmission
    ? 'admission'
    : hasAcademyQuery
      ? 'academies'
      : hash === '#commercial-academies' || hash === '#commercial-customers'
        ? 'academies'
      : hash === '#commercial-payment-review' || hash === '#commercial-claims' || hash === '#commercial-invoices'
        ? 'payment-review'
        : hash === '#commercial-finance'
          ? 'finance'
          : hash === '#commercial-catalog'
            ? 'catalog'
            : hash === '#commercial-demos-audit' || hash === '#commercial-demos' || hash === '#commercial-audit'
              ? 'demos-audit'
              : 'overview';

  const activeItem = NAV_ITEMS.find(i => i.key === activeKey) ?? NAV_ITEMS[0];
  const otherLocale = ar ? 'en' : 'ar';
  const languageHref = `${pathname.replace(new RegExp(`^/${locale}`), `/${otherLocale}`)}${search}${hash}`;

  const renderLink = (item: NavItem) => {
    const fullHref = `/${locale}${item.href}`;
    const isCurrent = activeKey === item.key;
    const isHashOnCommerce = !isAdmission && item.href.startsWith('/platform/commerce#');
    if (isHashOnCommerce) {
      const targetHash = item.href.slice(item.href.indexOf('#'));
      return (
        <a
          key={item.key}
          href={fullHref}
          className="po-nav-item"
          title={collapsed ? t(item.labelEn, item.labelAr) : undefined}
          aria-current={isCurrent ? 'page' : undefined}
          onClick={event => {
            event.preventDefault();
            window.history.pushState(null, '', fullHref);
            setHash(targetHash);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
            setMoreOpen(false);
          }}
        >
          {item.icon}
          <span className="po-nav-label">{t(item.labelEn, item.labelAr)}</span>
          {item.key === 'payment-review' && pendingBadge > 0 && (
            <span className="po-nav-badge"><bdi>{pendingBadge}</bdi></span>
          )}
        </a>
      );
    }
    return (
      <Link
        key={item.key}
        href={fullHref}
        className="po-nav-item"
        title={collapsed ? t(item.labelEn, item.labelAr) : undefined}
        aria-current={isCurrent ? 'page' : undefined}
        onClick={() => setMoreOpen(false)}
      >
        {item.icon}
        <span className="po-nav-label">{t(item.labelEn, item.labelAr)}</span>
        {item.key === 'payment-review' && pendingBadge > 0 && (
          <span className="po-nav-badge"><bdi>{pendingBadge}</bdi></span>
        )}
      </Link>
    );
  };

  return (
    <div className={`po-shell${collapsed ? ' po-shell--collapsed' : ''}`}>
      {/* DEEP CARBON APEX SIDEBAR */}
      <aside className="po-sidebar" aria-label={t('Platform navigation', 'تنقل المنصة')}>
        <div className="po-brand">
          <div className="po-brand-mark" aria-hidden="true">A</div>
          <div className="po-brand-copy">
            <div className="po-brand-name">AcademyOS</div>
            <div className="po-brand-sub">{t('Platform Console', 'لوحة المنصة')}</div>
          </div>
          <button
            type="button"
            className="po-collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('Expand sidebar', 'توسيع القائمة') : t('Collapse sidebar', 'طي القائمة')}
            title={collapsed ? t('Expand sidebar', 'توسيع القائمة') : t('Collapse sidebar', 'طي القائمة')}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>

        <div className="po-scope-card">
          <div className="po-scope-top">
            <span>{t('Workspace', 'مساحة العمل')}</span>
            <span className="po-scope-live">
              <span className="po-scope-dot" aria-hidden="true" />
              {t('Synthetic', 'اختباري')}
            </span>
          </div>
          <strong>{t('Platform Owner', 'مالك المنصة')}</strong>
          <Link href={`/${locale}/workspace`} className="po-scope-switch">
            {t('Switch workspace →', 'تبديل المساحة ←')}
          </Link>
        </div>

        <nav className="po-nav-scroll">
          <div>
            <div className="po-nav-group">{t('Operations', 'العمليات')}</div>
            <div className="po-nav-list">{NAV_ITEMS.filter(i => i.group === 'ops').map(renderLink)}</div>
          </div>
          <div>
            <div className="po-nav-group">{t('Revenue', 'الإيرادات')}</div>
            <div className="po-nav-list">{NAV_ITEMS.filter(i => i.group === 'rev').map(renderLink)}</div>
          </div>
          <div>
            <div className="po-nav-group">{t('Governance', 'الحوكمة')}</div>
            <div className="po-nav-list">{NAV_ITEMS.filter(i => i.group === 'gov').map(renderLink)}</div>
          </div>
        </nav>

        <div className="po-rail-footer">
          <div className="po-rail-utils">
            <button type="button" className="po-rail-btn" onClick={toggleTheme}>
              {dark ? '☀' : '◐'} {t('Theme', 'المظهر')}
            </button>
            <a className="po-rail-btn" href={languageHref}>
              🌐 {ar ? 'EN' : 'عربي'}
            </a>
          </div>
          {account && <div className="po-rail-account">{account}</div>}
        </div>
      </aside>

      {/* MAIN CANVAS */}
      <div className="po-main">
        <header className="po-topbar">
          <div className="po-topbar-left">
            <span className="po-crumb">{t('Platform /', 'المنصة /')}</span>
            <span className="po-topbar-title">{t(activeItem.labelEn, activeItem.labelAr)}</span>
          </div>
          <div className="po-topbar-right">
            <button type="button" className="po-top-pill" onClick={toggleTheme} aria-label={t('Toggle theme', 'تبديل المظهر')}>
              {dark ? '☀' : '◐'}
            </button>
            <a className="po-top-pill" href={languageHref}>
              {ar ? 'EN' : 'عربي'}
            </a>
            <div className="po-mobile-account">{account}</div>
          </div>
        </header>

        <main className="po-canvas">{children}</main>
      </div>

      {/* SINGLE-ROW MOBILE BOTTOM DOCK (<=64px) */}
      <nav className="po-mobile-dock workspace-dock" aria-label={t('Mobile navigation', 'تنقل الجوال')}>
        {NAV_ITEMS.filter(i => ['overview', 'academies', 'payment-review', 'catalog'].includes(i.key)).map(item => {
          const isCurrent = activeKey === item.key;
          return (
            <Link
              key={item.key}
              href={`/${locale}${item.href}`}
              className="po-dock-btn"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={event => {
                if (!isAdmission && item.href.includes('#')) {
                  event.preventDefault();
                  const full = `/${locale}${item.href}`;
                  const h = item.href.slice(item.href.indexOf('#'));
                  window.history.pushState(null, '', full);
                  setHash(h);
                  window.dispatchEvent(new HashChangeEvent('hashchange'));
                }
              }}
            >
              {item.icon}
              <span>{t(item.labelEn.split(' ')[0], item.labelAr.split(' ')[0])}</span>
            </Link>
          );
        })}
        <button type="button" className="po-dock-btn" onClick={() => setMoreOpen(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="1.4" /><circle cx="5" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>
          <span>{t('More', 'المزيد')}</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="po-mobile-drawer-backdrop" onClick={e => { if (e.target === e.currentTarget) setMoreOpen(false); }}>
          <div className="po-mobile-drawer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{t('More workspaces', 'مساحات أخرى')}</strong>
              <button type="button" className="po-btn po-btn--ghost" onClick={() => setMoreOpen(false)}>×</button>
            </div>
            {NAV_ITEMS.filter(i => ['admission', 'finance', 'demos-audit'].includes(i.key)).map(renderLink)}
            <Link href={`/${locale}/workspace`} className="po-btn" onClick={() => setMoreOpen(false)}>
              {t('Switch workspace', 'تبديل المساحة')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
