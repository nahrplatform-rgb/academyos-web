'use client';

import { RegisterAccountControl } from '../register-account-context';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { PersistentWorkspaceShell } from '../workspace-shell-context';
import { OwnerApexShellProvider } from './owner-apex-context';
import './owner-portal.css';

type Props = {
  locale: string;
  academy: string;
  account: ReactNode;
  children: ReactNode;
};

type OwnerNavItem = {
  key: string;
  seg: string;
  labelEn: string;
  labelAr: string;
  group: 'day' | 'people' | 'money' | 'more';
  icon: ReactNode;
};

const OWNER_NAV: OwnerNavItem[] = [
  {
    key: 'home', seg: 'home', labelEn: 'Home', labelAr: 'الرئيسية', group: 'day',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
  },
  {
    key: 'calendar', seg: 'calendar', labelEn: 'Calendar', labelAr: 'التقويم', group: 'day',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>,
  },
  {
    key: 'programs', seg: 'programs', labelEn: 'Programs', labelAr: 'البرامج', group: 'day',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
  },
  {
    key: 'attendance', seg: 'attendance/scan', labelEn: 'Attendance & QR', labelAr: 'الحضور وQR', group: 'day',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>,
  },
  {
    key: 'players', seg: 'players', labelEn: 'Players', labelAr: 'اللاعبون', group: 'people',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  },
  {
    key: 'staff', seg: 'staff', labelEn: 'Staff & Trainers', labelAr: 'الموظفون والمدربون', group: 'people',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  },
  {
    key: 'development', seg: 'development', labelEn: 'Development', labelAr: 'التطوير', group: 'people',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 17l6-6 4 4 8-8" /><path d="M17 7h4v4" /></svg>,
  },
  {
    key: 'billing', seg: 'billing', labelEn: 'Family billing', labelAr: 'فوترة الأسر', group: 'money',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>,
  },
  {
    key: 'trainer-compensation', seg: 'trainer-compensation', labelEn: 'Trainer pay', labelAr: 'مستحقات المدربين', group: 'money',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 7v10M9 10h6M9 14h6" /></svg>,
  },
  {
    key: 'platform-plan', seg: 'platform-plan', labelEn: 'Academy plan', labelAr: 'خطة الأكاديمية', group: 'money',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><circle cx="7" cy="7" r="1" /></svg>,
  },
  {
    key: 'gallery', seg: 'gallery', labelEn: 'Gallery', labelAr: 'المعرض', group: 'more',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></svg>,
  },
  {
    key: 'reports', seg: 'reports', labelEn: 'Reports & Privacy', labelAr: 'التقارير والخصوصية', group: 'more',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M18 20V10M12 20V4M6 20v-6" /></svg>,
  },
  {
    key: 'support', seg: 'support', labelEn: 'Support', labelAr: 'الدعم', group: 'more',
    icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" /></svg>,
  },
];

function isOwnerPortalPath(rest: string, fromParam: string | null): boolean {
  // The live register owns its own responsive panes, save bar and offline controls.
  if (/^attendance\/[0-9a-f-]{36}$/i.test(rest)) return false;
  if (rest === 'trainer' || rest.startsWith('trainer/')) return false;
  if (rest === 'guardian' || rest.startsWith('guardian/')) return false;
  if ((rest === 'attendance' || rest.startsWith('attendance/')) && fromParam?.startsWith('trainer')) {
    return false;
  }
  return true;
}

/**
 * Clean role-aware shell router for /workspace/[academy]/*:
 * - ALL Academy Owner routes & sub-routes mount OwnerApexShell (216px / 64px carbon rail)
 *   and provide OwnerApexShellProvider so legacy nested WorkspaceShell/WorkspacePanes
 *   render frameless + slide-over drawer with zero double sidebars.
 * - Trainer and Guardian routes remain on PersistentWorkspaceShell.
 */
export default function OwnerApexShell({ locale, academy, account, children }: Props) {
  const pathname = usePathname() ?? `/${locale}/workspace/${academy}/home`;
  const searchParams = useSearchParams();
  const base = `/${locale}/workspace/${academy}`;
  const rest = pathname.slice(base.length).replace(/^\//, '');
  const sharedAssessment = rest === 'development' && (searchParams.get('from') === 'trainer' || (searchParams.has('event') && searchParams.has('player')));
  const sharedCorrection = rest === 'attendance/corrections' && searchParams.has('event');
  const isOwnerRoute = !sharedCorrection && !sharedAssessment && isOwnerPortalPath(rest, searchParams.get('from'));

  if (!isOwnerRoute) {
    return (
      <PersistentWorkspaceShell locale={locale} academy={academy} account={account}>
        {children}
      </PersistentWorkspaceShell>
    );
  }

  return (
    <OwnerApexShellProvider>
      <OwnerShellChrome key={academy} locale={locale} academy={academy} pathname={pathname} account={account}>
        {children}
      </OwnerShellChrome>
    </OwnerApexShellProvider>
  );
}

function subscribeShellLocation(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}
function readHash() { return window.location.hash || ''; }
function emptyHash() { return ''; }
function subscribeShellPreferences(update: () => void) {
  window.addEventListener('storage', update);
  return () => window.removeEventListener('storage', update);
}
function readDark() {
  try {
    const saved = localStorage.getItem('academyos:po-theme');
    return saved ? saved === 'dark' : document.documentElement.dataset.theme === 'dark';
  } catch { return document.documentElement.dataset.theme === 'dark'; }
}
function readCollapsed() {
  try { return localStorage.getItem('academyos:po-rail-collapsed') === '1'; } catch { return false; }
}
function serverFalse() { return false; }
function subscribeNothing() { return () => {}; }
function clientTrue() { return true; }

function OwnerShellChrome({ locale, academy, pathname, account, children }: Props & { pathname: string }) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const base = `/${locale}/workspace/${academy}`;

  const [receivedName, setReceivedName] = useState<string | null>(null);
  const readName = () => {
    try { return sessionStorage.getItem(`academyos:ao-name:${academy}`); } catch { return null; }
  };
  const cachedName = useSyncExternalStore(subscribeShellPreferences, readName, () => null);
  const academyName = receivedName ?? cachedName ?? t('Academy workspace', 'مساحة الأكاديمية');
  const searchParams = useSearchParams();
  const hash = useSyncExternalStore(subscribeShellLocation, readHash, emptyHash);
  const searchAndHash = `${searchParams.size ? '?' + searchParams.toString() : ''}${hash}`;
  const hydrated = useSyncExternalStore(subscribeNothing, clientTrue, serverFalse);
  const storedDark = useSyncExternalStore(subscribeShellPreferences, readDark, serverFalse);
  const storedCollapsed = useSyncExternalStore(subscribeShellPreferences, readCollapsed, serverFalse);
  const [darkOverride, setDark] = useState<boolean | null>(null);
  const [collapsedOverride, setCollapsed] = useState<boolean | null>(null);
  const dark = darkOverride ?? storedDark;
  const collapsed = collapsedOverride ?? storedCollapsed;
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const onName = (e: Event) => {
      const name = (e as CustomEvent<string>).detail;
      if (typeof name === 'string' && name.trim()) {
        const clean = name.trim();
        setReceivedName(clean);
        try { sessionStorage.setItem(`academyos:ao-name:${academy}`, clean); } catch { /* ignore */ }
      }
    };
    window.addEventListener('academyos:ao-name', onName);
    return () => window.removeEventListener('academyos:ao-name', onName);
  }, [academy]);
  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.body.classList.toggle('dark', dark);
  }, [dark, hydrated]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    try { localStorage.setItem('academyos:po-theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem('academyos:po-rail-collapsed', next ? '1' : '0'); } catch { /* ignore */ }
  };

  const rest = pathname.slice(base.length).replace(/^\//, '');
  const activeKey =
    OWNER_NAV.find(i => rest === i.seg || rest.startsWith(`${i.seg}/`) || (i.key === 'attendance' && (rest === 'attendance' || rest.startsWith('attendance/'))))?.key ??
    (rest.startsWith('class-media') ? 'gallery' : rest.startsWith('commercial') ? 'platform-plan' : 'home');
  const activeItem = OWNER_NAV.find(i => i.key === activeKey) ?? OWNER_NAV[0];

  // Derive 3rd-level breadcrumb & back link for nested sub-routes
  const subCrumb = (() => {
    if (/^programs\/[^/]+\/publish$/.test(rest)) return { label: t('Publish dates', 'نشر التواريخ'), backHref: `${base}/programs` };
    if (/^programs\/[^/]+\/plan$/.test(rest)) return { label: t('Plan roster', 'تخطيط القائمة'), backHref: `${base}/programs` };
    if (/^programs\/([^/]+)\/[^/]+\/change$/.test(rest)) {
      const progId = rest.split('/')[1];
      return { label: t('Session change', 'تغيير الحصة'), backHref: `${base}/programs/${progId}` };
    }
    if (/^programs\/([^/]+)\/[^/]+$/.test(rest)) {
      const progId = rest.split('/')[1];
      return { label: t('Date plan', 'تخطيط اليوم'), backHref: `${base}/programs/${progId}` };
    }
    if (/^programs\/[^/]+$/.test(rest)) return { label: t('Program details', 'تفاصيل البرنامج'), backHref: `${base}/programs` };
    if (/^players\/[^/]+\/guardians$/.test(rest)) return { label: t('Guardians & visibility', 'أولياء الأمور والصلاحيات'), backHref: `${base}/players` };
    if (/^players\/[^/]+\/card$/.test(rest)) return { label: t('Member card', 'بطاقة العضو'), backHref: `${base}/players` };
    if (/^players\/[^/]+$/.test(rest)) return { label: t('Player profile', 'ملف اللاعب'), backHref: `${base}/players` };
    if (rest === 'attendance/corrections') return { label: t('Corrections', 'التصحيحات'), backHref: `${base}/attendance/scan` };
    if (rest === 'attendance/settings') return { label: t('Settings', 'الإعدادات'), backHref: `${base}/attendance/scan` };
    if (/^attendance\/[^/]+$/.test(rest) && rest !== 'attendance/scan') return { label: t('Live register', 'سجل الحضور'), backHref: `${base}/calendar` };
    if (/^class-media\/[^/]+$/.test(rest)) return { label: t('Class album', 'ألبوم الحصة'), backHref: `${base}/gallery` };
    return null;
  })();
  const otherLocale = ar ? 'en' : 'ar';
  const languageHref = `${pathname.replace(new RegExp(`^/${locale}`), `/${otherLocale}`)}${searchAndHash}`;

  const renderItem = (item: OwnerNavItem) => (
    <Link
      key={item.key}
      href={`${base}/${item.seg}`}
      className="ao-nav-item"
      title={collapsed ? t(item.labelEn, item.labelAr) : undefined}
      aria-current={activeKey === item.key ? 'page' : undefined}
      onClick={() => setMoreOpen(false)}
    >
      {item.icon}
      <span className="ao-nav-label">{t(item.labelEn, item.labelAr)}</span>
    </Link>
  );

  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className={`ao-shell${collapsed ? ' ao-shell--collapsed' : ''}`}>
      <aside className="ao-sidebar" aria-label={t('Academy navigation', 'تنقل الأكاديمية')}>
        <div className="ao-brand">
          <div className="ao-brand-mark" aria-hidden="true">A</div>
          <div className="ao-brand-copy">
            <div className="ao-brand-name">AcademyOS</div>
            <div className="ao-brand-sub">{t('Academy Owner', 'مالك الأكاديمية')}</div>
          </div>
          <button
            type="button"
            className="ao-collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t('Expand sidebar', 'توسيع القائمة') : t('Collapse sidebar', 'طي القائمة')}
          >
            {ar ? (collapsed ? '«' : '»') : (collapsed ? '»' : '«')}
          </button>
        </div>

        <div className="ao-scope-card">
          <div className="ao-scope-top">
            <span>{t('Active academy', 'الأكاديمية')}</span>
            <span className="ao-scope-live"><span className="ao-scope-dot" aria-hidden="true" />{t('Live', 'متصل')}</span>
          </div>
          <strong><bdi>{academyName}</bdi></strong>
          <Link href={`/${locale}/workspace`} className="ao-scope-switch">
            {t('Switch workspace →', 'تبديل المساحة ←')}
          </Link>
        </div>

        <nav className="ao-nav-scroll">
          <div className="ao-nav-group-day">
            <div className="ao-nav-group">{t('Working day', 'يوم العمل')}</div>
            <div className="ao-nav-list">{OWNER_NAV.filter(i => i.group === 'day').map(renderItem)}</div>
          </div>
          <div className="ao-nav-group-people">
            <div className="ao-nav-group">{t('People', 'الأفراد')}</div>
            <div className="ao-nav-list">{OWNER_NAV.filter(i => i.group === 'people').map(renderItem)}</div>
          </div>
          <div className="ao-nav-group-money">
            <div className="ao-nav-group">{t('Money', 'المالية')}</div>
            <div className="ao-nav-list">{OWNER_NAV.filter(i => i.group === 'money').map(renderItem)}</div>
          </div>
          <div className="ao-nav-group-more">
            <div className="ao-nav-group">{t('Operations', 'العمليات')}</div>
            <div className="ao-nav-list">{OWNER_NAV.filter(i => i.group === 'more').map(renderItem)}</div>
          </div>
        </nav>

        <div className="ao-rail-footer">
          {account && <div className="ao-rail-account"><RegisterAccountControl locale={locale}>{account}</RegisterAccountControl></div>}
        </div>
      </aside>

      <div className="ao-main">
        <header className="ao-topbar">
          <div className="ao-topbar-left">
            {subCrumb && (
              <Link href={subCrumb.backHref} className="ao-top-pill" style={{ paddingInline: 9 }}>
                {ar ? '→' : '←'}
              </Link>
            )}
            <span className="ao-crumb"><bdi>{academyName}</bdi> /</span>
            {subCrumb ? (
              <>
                <Link href={subCrumb.backHref} className="ao-crumb" style={{ textDecoration: 'none' }}>
                  {t(activeItem.labelEn, activeItem.labelAr)} /
                </Link>
                <span className="ao-topbar-title">{subCrumb.label}</span>
              </>
            ) : (
              <span className="ao-topbar-title">{t(activeItem.labelEn, activeItem.labelAr)}</span>
            )}
          </div>
          <div className="ao-topbar-right">
            <button type="button" className="ao-top-pill" onClick={toggleTheme} aria-label={t('Toggle theme', 'تبديل المظهر')}>
              {dark ? '☀' : '◐'}
            </button>
            <a className="ao-top-pill" href={languageHref}>{ar ? 'EN' : 'عربي'}</a>
            <div className="ao-mobile-account"><RegisterAccountControl locale={locale}>{account}</RegisterAccountControl></div>
          </div>
        </header>

        <main className="ao-canvas">{children}</main>
      </div>

      {/* SINGLE-ROW MOBILE BOTTOM DOCK (<=64px) */}
      <nav className="ao-mobile-dock workspace-dock" aria-label={t('Mobile navigation', 'تنقل الجوال')}>
        {OWNER_NAV.filter(i => ['home', 'calendar', 'players', 'billing'].includes(i.key)).map(item => (
          <Link
            key={item.key}
            href={`${base}/${item.seg}`}
            className="ao-dock-btn"
            aria-current={activeKey === item.key ? 'page' : undefined}
          >
            {item.icon}
            <span>{t(item.labelEn.split(' ')[0], item.labelAr.split(' ')[0])}</span>
          </Link>
        ))}
        <button type="button" className="ao-dock-btn" onClick={() => setMoreOpen(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="12" cy="12" r="1.4" /><circle cx="5" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>
          <span>{t('More', 'المزيد')}</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="ao-mobile-drawer-backdrop" onClick={e => { if (e.target === e.currentTarget) setMoreOpen(false); }}>
          <div className="ao-mobile-drawer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{t('More workspaces', 'أقسام أخرى')}</strong>
              <button type="button" className="ao-btn ao-btn--ghost ao-btn--sm" onClick={() => setMoreOpen(false)}>×</button>
            </div>
            {OWNER_NAV.filter(i => !['home', 'calendar', 'players', 'billing'].includes(i.key)).map(renderItem)}
            <Link href={`/${locale}/workspace`} className="ao-btn" onClick={() => setMoreOpen(false)}>
              {t('Switch workspace', 'تبديل المساحة')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
