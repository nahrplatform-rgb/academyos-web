'use client';

import { afterCommit } from '../lib/after-commit';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { academyNavigationRole, platformNavigation, workspaceNavigation } from './workspace-navigation';
import ThemeToggle from './theme-toggle';
import {
  WorkspaceLayoutProvider,
  navigationMin,
  navigationMax,
  useWorkspaceLayout,
} from './workspace-layout';
import WorkspaceSeparator from './workspace-separator';
import { applyAppearanceToDocument, useApexAppearance, type AppearanceTheme } from '../lib/apex-appearance';
import { RegisterAccountControl, useRegisterAccount, WorkspaceSubjectContext } from './register-account-context';
import WorkspacePanelIcon from './workspace-panel-icon';
import { ApexAppearanceStudio } from './apex/apex-appearance-studio';
import { ApexCommandSearch } from './apex/apex-command-search';
import { ApexTabs, type ApexTabItem } from './apex/apex-tabs';

const TAB_STORAGE_PREFIX = 'academyos:apex-tabs:v1:';
const TAB_EVENT = 'academyos-apex-tabs-change';
const MAX_WORKSPACE_TABS = 8;
const TRANSIENT_THEME_STORAGE_PREFIX = 'academyos:apex-theme:tab:';

function useTransientShellTheme(scope: string | null) {
  const key = `${TRANSIENT_THEME_STORAGE_PREFIX}${scope ?? 'browser'}`;
  const [theme, setTheme] = useState<AppearanceTheme | null>(null);
  useLayoutEffect(() => {
    return afterCommit(() => {
      try {
        const stored = sessionStorage.getItem(key);
        setTheme(stored === 'light' || stored === 'dark' ? stored : null);
      } catch {
        setTheme(null);
      }
    });
  }, [key]);
  const updateTheme = useCallback((next: AppearanceTheme | null) => {
    try {
      if (next) sessionStorage.setItem(key, next);
      else sessionStorage.removeItem(key);
    } catch {
      // The shell state still applies for the current mounted view.
    }
    setTheme(next);
  }, [key]);
  return [theme, updateTheme] as const;
}

const GENERIC_CONTEXTS = new Set([
  'Academy workspace',
  'مساحة الأكاديمية',
  'AcademyOS workspace',
  'مساحة AcademyOS',
]);

function subscribeTabs(listener: () => void) {
  window.addEventListener(TAB_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(TAB_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

function readStoredTabRaw(storageKey: string): string {
  try {
    return window.localStorage.getItem(storageKey) ?? '[]';
  } catch {
    return '[]';
  }
}

function writeStoredTabHrefs(storageKey: string, hrefs: string[]) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(hrefs.slice(-MAX_WORKSPACE_TABS)));
  } catch {
    // Ignore storage unavailability (private browsing / restricted tests).
  }
  window.dispatchEvent(new Event(TAB_EVENT));
}

function parseStoredTabHrefs(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.length > 0)
      .slice(-MAX_WORKSPACE_TABS);
  } catch {
    return [];
  }
}

const preparedOfflineHrefPattern =
  /^\/(?:en|ar)\/workspace\/[a-f0-9-]{36}\/(?:players|calendar|attendance\/[a-f0-9-]{36})(?:\?anchor=\d{4}-\d{2}-\d{2})?$/i;

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

function readOnlineSnapshot() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export type Module =
  | 'training'
  | 'attendance'
  | 'people'
  | 'development'
  | 'family'
  | 'operations';

export type Role = 'owner' | 'trainer' | 'guardian' | 'platform' | 'workspace';

export type NavigationItem = {
  href: string;
  label: string;
  current?: boolean;
  group?: string;
  module?: Module;
};

export type WorkspaceShellProps = {
  locale: string;
  context: string;
  title: string;
  homeHref: string;
  languageHref: string;
  navigation: NavigationItem[];
  onNavigate?: ComponentProps<typeof Link>['onClick'];
  account?: ReactNode;
  children: ReactNode;
  tools?: ReactNode;
  module?: Module;
  role?: Role;
  toolbarMinHeight?: number;
  scopeLabel?: string;
  guardianLink?: string;
  navigationPending?: boolean;
  prefetch?: false;
};

export type WorkspaceShellRouteMeta = {
  locale: string;
  context: string;
  title: string;
  homeHref: string;
  languageHref: string;
  navigation: NavigationItem[];
  module: Module;
  role: Role;
  toolbarMinHeight: number;
  scopeLabel?: string;
  guardianLink?: string;
  navigationPending?: boolean;
  prefetch?: false;
  hasExplicitNullAccount: boolean;
};

function navListsEqual(a: NavigationItem[], b: NavigationItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.href !== y.href ||
      x.label !== y.label ||
      Boolean(x.current) !== Boolean(y.current) ||
      x.group !== y.group ||
      x.module !== y.module
    ) {
      return false;
    }
  }
  return true;
}

function routeMetaEqual(
  a: WorkspaceShellRouteMeta | null,
  b: WorkspaceShellRouteMeta,
): boolean {
  if (!a) return false;
  return (
    a.locale === b.locale &&
    a.context === b.context &&
    a.title === b.title &&
    a.homeHref === b.homeHref &&
    a.languageHref === b.languageHref &&
    a.module === b.module &&
    a.role === b.role &&
    a.toolbarMinHeight === b.toolbarMinHeight &&
    a.scopeLabel === b.scopeLabel &&
    a.guardianLink === b.guardianLink &&
    a.navigationPending === b.navigationPending &&
    a.prefetch === b.prefetch &&
    a.hasExplicitNullAccount === b.hasExplicitNullAccount &&
    navListsEqual(a.navigation, b.navigation)
  );
}

type NavigateHandler = ComponentProps<typeof Link>['onClick'];

export type WorkspaceShellBridge = {
  toolsSlot: HTMLDivElement | null;
  syncRoute: (id: string, meta: WorkspaceShellRouteMeta, onNavigate?: NavigateHandler) => void;
  clearRoute: (id: string) => void;
};

const WorkspaceShellBridgeContext = createContext<WorkspaceShellBridge | null>(null);

export function useIsInsidePersistentShell(): boolean {
  return useContext(WorkspaceShellBridgeContext) !== null;
}

export function useWorkspaceShellBridge(): WorkspaceShellBridge | null {
  return useContext(WorkspaceShellBridgeContext);
}

function NavIcon({ href }: { href: string }) {
  const commercialKey = href.includes('/platform/commerce#') ? href.split('#')[1] : '';
  const commercialIcon: Record<string, string> = {
    'commercial-overview': 'M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z',
    'commercial-academies': 'M3 20h18 M5 20V8l7-4 7 4v12 M9 20v-6h6v6',
    'commercial-payment-review': 'M3 5h18v14H3z M3 9h18 M7 14h4',
    'commercial-finance': 'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',
    'commercial-catalog': 'M4 5h7v6H4z M13 5h7v6h-7z M4 13h7v6H4z M13 13h7v6h-7z',
    'commercial-demos-audit': 'M4 4h16v16H4z M7 8h10 M7 12h10 M7 16h6',
  };
  const path = commercialIcon[commercialKey] ?? (
    href.includes('attendance') || href.includes('register')
      ? 'M4 4h16v16H4z M7 12l3 3 7-7'
      : href.includes('program') || href.includes('schedule') || href.includes('calendar')
        ? 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4'
        : href.includes('players') ||
            href.includes('guardian') ||
            href.includes('staff') ||
            href.includes('trainer')
          ? 'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8'
          : href.includes('billing') || href.includes('/platform/commerce') || href.includes('compensation') || href.includes('platform-plan')
            ? 'M3 6h18v12H3z M3 10h18 M7 15h4'
            : href.includes('development')
              ? 'M20 4c-12-2-18 7-12 12s16-2 12-12 M5 21L17 9'
              : href.includes('support')
                ? 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'
                : 'M3 10l9-7 9 7v11H3z M9 21v-8h6v8'
  );
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

function subscribeConnection(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

const WORKSPACE_PHONE_QUERY = '(max-width: 767px)';

function subscribeWorkspacePhone(listener: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(WORKSPACE_PHONE_QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function getWorkspacePhoneSnapshot(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(WORKSPACE_PHONE_QUERY).matches
    : false;
}

function WorkspaceConnection({
  arabic,
  children,
  toolsSlotRef,
}: {
  arabic: boolean;
  children?: ReactNode;
  toolsSlotRef?: (node: HTMLDivElement | null) => void;
}) {
  const online = useSyncExternalStore(
    subscribeConnection,
    () => navigator.onLine,
    () => null,
  );
  const label =
    online === null
      ? arabic
        ? 'الاتصال'
        : 'Connection'
      : online
        ? arabic
          ? 'متصل'
          : 'Online'
        : arabic
          ? 'غير متصل'
          : 'Offline';
  return (
    <div className="workspace-connection">
      <span
        className="workspace-connection-basic"
        data-connection={online === null ? 'checking' : online ? 'online' : 'offline'}
        aria-live="polite"
      >
        {label}
      </span>
      <div ref={toolsSlotRef} className="workspace-connection-tools">
        {children}
      </div>
    </div>
  );
}

type FrameProps = WorkspaceShellProps & {
  academyScope?: string;
  toolsSlotRef?: (node: HTMLDivElement | null) => void;
};

/** Presentation metadata never resolves membership or grants authority. Links remain domain-owned. */
export function WorkspaceShellFrame({
  locale,
  context,
  title,
  homeHref,
  languageHref,
  navigation,
  onNavigate,
  account,
  children,
  tools,
  module = 'operations',
  role = 'workspace',
  toolbarMinHeight = 0,
  scopeLabel,
  guardianLink,
  prefetch,
  toolsSlotRef,
  academyScope,
}: FrameProps) {
  const { preferences, update, reset } = useWorkspaceLayout();
  const navigationId = useId();
  const drawerId = useId();
  const phone = useSyncExternalStore(
    subscribeWorkspacePhone,
    getWorkspacePhoneSnapshot,
    () => false,
  );
  const shell = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const accountContext = useRegisterAccount();
  const workspaceSubject = useContext(WorkspaceSubjectContext);
  const appearanceSubject = account ? accountContext?.subject ?? workspaceSubject : null;
  // Theme is presentation-only and belongs to this workspace tab, not the
  // account preference. A tab-scoped value survives App Router shell remounts.
  const [effectiveTransientTheme, changeTransientTheme] = useTransientShellTheme(role);
  const studio = useApexAppearance(appearanceSubject, studioOpen);
  const effectiveAppearance = useMemo(
    () => effectiveTransientTheme ? { ...studio.appearance, theme: effectiveTransientTheme } : studio.appearance,
    [studio.appearance, effectiveTransientTheme],
  );
  const studioForDialog = useMemo(() => {
    const commitEffectiveAppearance = (
      updater: Parameters<typeof studio.setAppearance>[0],
    ) => {
      const current = effectiveAppearance;
      const next = typeof updater === 'function' ? updater(current) : updater;
      studio.setAppearance(next);
      changeTransientTheme(null);
    };
    const persistTransientTheme = () => {
      if (!effectiveTransientTheme) return;
      studio.setAppearance(effectiveAppearance);
      changeTransientTheme(null);
    };
    return {
      ...studio,
      appearance: effectiveAppearance,
      setAppearance: commitEffectiveAppearance,
      selectPreset: (key: Parameters<typeof studio.selectPreset>[0], keepDensity?: boolean) => {
        changeTransientTheme(null);
        studio.selectPreset(key, keepDensity);
      },
      resetPreset: () => { changeTransientTheme(null); studio.resetPreset(); },
      restoreSignature: () => { changeTransientTheme(null); studio.restoreSignature(); },
      resetColors: () => {
        persistTransientTheme();
        studio.resetColors();
      },
      loadSavedAppearance: (id: string) => {
        changeTransientTheme(null);
        return studio.loadSavedAppearance(id);
      },
      saveNewAppearance: (name: string) => {
        persistTransientTheme();
        return studio.saveNewAppearance(name);
      },
      updateSavedAppearance: (id: string, name: string) => {
        persistTransientTheme();
        return studio.updateSavedAppearance(id, name);
      },
    };
  }, [changeTransientTheme, effectiveAppearance, effectiveTransientTheme, studio]);

  useLayoutEffect(() => {
    applyAppearanceToDocument(effectiveAppearance);
  }, [effectiveAppearance]);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const enforceCurrentTheme = () => {
      const expectedDark = effectiveAppearance.theme === 'dark';
      if (root.dataset.theme !== effectiveAppearance.theme || body.classList.contains('dark') !== expectedDark) {
        applyAppearanceToDocument(effectiveAppearance);
      }
    };
    // The App Router may repaint root theme attributes while this shell stays
    // mounted. Reapply the effective session choice without changing the saved
    // account appearance record.
    const observer = new MutationObserver(enforceCurrentTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    observer.observe(body, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, [effectiveAppearance]);

  const closeStudio = useCallback(() => setStudioOpen(false), []);

  useEffect(() => {
    const arDoc = locale === 'ar';
    if (document.documentElement.lang !== locale) {
      document.documentElement.lang = locale;
    }
    const nextDir = arDoc ? 'rtl' : 'ltr';
    if (document.documentElement.dir !== nextDir) {
      document.documentElement.dir = nextDir;
    }
  }, [locale]);

  useEffect(() => {
    const root = shell.current;
    if (!root) return;
    const openMenus = () =>
      root.querySelectorAll<HTMLDetailsElement>('details.layout-menu[open]');
    const outside = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      for (const menu of openMenus()) {
        if (!menu.contains(event.target)) menu.open = false;
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const menus = [...openMenus()];
      if (!menus.length) return;
      event.preventDefault();
      event.stopPropagation();
      menus.forEach((menu) => {
        menu.open = false;
      });
      menus.at(-1)?.querySelector('summary')?.focus({ preventScroll: true });
    };
    root.addEventListener('pointerdown', outside, true);
    root.addEventListener('focusin', outside, true);
    root.addEventListener('keydown', escape, true);
    return () => {
      root.removeEventListener('pointerdown', outside, true);
      root.removeEventListener('focusin', outside, true);
      root.removeEventListener('keydown', escape, true);
    };
  }, []);

  useLayoutEffect(() => {
    const root = shell.current;
    const footer = dock.current;
    if (!root || !footer) return;
    // Reserve the footer on the first layout so returning tasks can restore their full scroll range.
    const measure = () =>
      root.style.setProperty('--workspace-dock-size', `${footer.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const ar = locale === 'ar';
  const drawer = useRef<HTMLDialogElement>(null);
  const isOnline = useSyncExternalStore(subscribeOnline, readOnlineSnapshot, () => true);
  const effectivePrefetch = isOnline ? prefetch : false;
  const handleShellNavigate = useCallback(
    (
      e: React.MouseEvent<HTMLAnchorElement>,
      href: string,
      closeDrawer = false,
    ) => {
      onNavigate?.(e);
      if (e.defaultPrevented) {
        if (closeDrawer) drawer.current?.close();
        return;
      }
      const target = new URL(href, window.location.href);
      if (
        target.pathname === window.location.pathname &&
        target.search === window.location.search &&
        target.hash &&
        e.button === 0 &&
        !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
      ) {
        if (closeDrawer) drawer.current?.close();
        e.preventDefault();
        if (window.location.hash !== target.hash) window.location.hash = target.hash;
        return;
      }
      if (closeDrawer) drawer.current?.close();
      if (
        !isOnline &&
        e.button === 0 &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey &&
        preparedOfflineHrefPattern.test(href)
      ) {
        e.preventDefault();
        window.location.assign(href);
      }
    },
    [isOnline, onNavigate],
  );
  const opener = useRef<HTMLButtonElement>(null);
  const academy = academyScope ?? navigation
    .map(
      (item) =>
        item.href.match(/^\/(?:en|ar)\/workspace\/([a-f0-9-]{36})(?:\/|$)/i)?.[1],
    )
    .find(Boolean);
  const scopedRole =
    role === 'owner' || role === 'trainer' || role === 'guardian' ? role : null;
  const menu = useMemo(
    () =>
      academy && scopedRole
        ? workspaceNavigation(locale, academy, scopedRole, navigation, guardianLink)
        : navigation.filter((item) => item.href !== `/${locale}/workspace`),
    [academy, scopedRole, locale, navigation, guardianLink],
  );
  const defaultHome =
    academy && scopedRole
      ? `/${locale}/workspace/${academy}/${scopedRole === 'owner' ? 'home' : `${scopedRole}/home`}`
      : homeHref;
  const workspaceHome =
    scopedRole === 'guardian'
      ? menu.find((item) => item.href.split('?')[0] === defaultHome)?.href ?? defaultHome
      : defaultHome;
  const roleLabel = {
    owner: ar ? 'مالك الأكاديمية' : 'Academy Owner',
    trainer: ar ? 'مدرب' : 'Trainer',
    guardian: ar ? 'ولي أمر' : 'Guardian',
    platform: ar ? 'مالك المنصة' : 'Platform Owner',
    workspace: ar ? 'اختيار مساحة العمل' : 'Choose workspace',
  }[role];
  const switcher = (
    <Link
      prefetch={effectivePrefetch}
      className="workspace-switch"
      href={`/${locale}/workspace`}
      onClick={(e) => handleShellNavigate(e, `/${locale}/workspace`, true)}
    >
      {ar ? 'تبديل مساحة العمل' : 'Switch workspace'}
    </Link>
  );
  const homeLabel = ar ? 'AcademyOS — رئيسية مساحة العمل' : 'AcademyOS workspace home';
  const brand = (
    <Link
      prefetch={effectivePrefetch}
      onClick={(e) => handleShellNavigate(e, workspaceHome, false)}
      className="brand"
      href={workspaceHome}
      aria-label={homeLabel}
    >
      <span className="mark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/academy-mark.svg" alt="" width={18} height={18} />
      </span>
      <span>AcademyOS</span>
    </Link>
  );
  const tabScopeKey = `${TAB_STORAGE_PREFIX}${appearanceSubject ?? 'browser'}:${academy ?? role}:${role}`;
  const storedTabsRaw = useSyncExternalStore(
    subscribeTabs,
    () => readStoredTabRaw(tabScopeKey),
    () => '[]',
  );
  const activeNav = useMemo(
    () => menu.find((item) => item.current) ?? menu[0],
    [menu],
  );
  const activeHref = activeNav?.href ?? '';
  const closing = useRef<{key: string; from: string; to: string} | null>(null);

  useEffect(() => {
    // A cancelled or refused route leaves no work for a later navigation.
    const clear = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.confirm-dialog')) return;
      closing.current = null;
    };
    window.addEventListener('pointerdown', clear, true);
    window.addEventListener('keydown', clear, true);
    window.addEventListener('popstate', clear);
    return () => {
      window.removeEventListener('pointerdown', clear, true);
      window.removeEventListener('keydown', clear, true);
      window.removeEventListener('popstate', clear);
    };
  }, []);

  useEffect(() => {
    if (!activeHref) return;
    const existing = parseStoredTabHrefs(readStoredTabRaw(tabScopeKey)).filter((href) =>
      menu.some((item) => item.href === href),
    );
    const request = closing.current;
    if (request && request.key === tabScopeKey && request.to === activeHref) {
      closing.current = null;
      writeStoredTabHrefs(tabScopeKey, existing.filter(href => href !== request.from));
      return;
    }
    if (!existing.includes(activeHref)) {
      writeStoredTabHrefs(
        tabScopeKey,
        [...existing, activeHref].slice(-MAX_WORKSPACE_TABS),
      );
    }
  }, [tabScopeKey, activeHref, menu]);

  const openTabs: ApexTabItem[] = useMemo(() => {
    const menuByHref = new Map(menu.map((item) => [item.href, item]));
    const validHrefs = parseStoredTabHrefs(storedTabsRaw).filter((href) =>
      menuByHref.has(href),
    );
    if (activeHref && !validHrefs.includes(activeHref)) {
      validHrefs.push(activeHref);
    }
    const trimmed = validHrefs.slice(-MAX_WORKSPACE_TABS);
    if (trimmed.length === 0) {
      return [{ id: workspaceHome, href: workspaceHome, label: title, active: true }];
    }
    return trimmed.map((href) => {
      const item = menuByHref.get(href);
      return {
        id: href,
        href,
        label: item?.label ?? title,
        active: href === activeHref,
      };
    });
  }, [storedTabsRaw, menu, activeHref, workspaceHome, title]);

  const closeTab = useCallback(
    (id: string) => {
      const current = parseStoredTabHrefs(readStoredTabRaw(tabScopeKey)).filter((href) =>
        menu.some((item) => item.href === href),
      );
      const ensured =
        activeHref && !current.includes(activeHref) ? [...current, activeHref] : current;
      const next = ensured.filter((href) => href !== id);
      if (next.length === 0 || next.length === ensured.length) return;
      if (id === activeHref) {
        // Only remove the current tab after its existing guarded link arrives.
        closing.current = {key: tabScopeKey, from: id, to: next[next.length - 1]};
        return;
      }
      writeStoredTabHrefs(tabScopeKey, next);
    },
    [tabScopeKey, menu, activeHref],
  );

  const identity = (
    <div className="workspace-identity">
      <p className="sidebar-context">{context}</p>
      <strong>{roleLabel}</strong>
      {scopeLabel && <span className="workspace-scope">{scopeLabel}</span>}
      {switcher}
    </div>
  );
  const environment = ar
    ? 'بيئة اختبار · بيانات اصطناعية فقط'
    : 'Staging · Synthetic data only';
  const navLabel = preferences.navigationHidden
    ? ar
      ? 'إظهار التنقل'
      : 'Show navigation'
    : ar
      ? 'إخفاء التنقل'
      : 'Hide navigation';
  const layoutLabel = ar ? 'التخطيط' : 'Layout';
  const language = ar ? 'English' : 'العربية';
  const hasBottomNav = role === 'owner' || role === 'trainer' || role === 'guardian' || (role === 'platform' && menu.length > 0);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1280px)');
    const resize = () => {
      if (media.matches) drawer.current?.close();
    };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);

  function close() {
    drawer.current?.close();
    opener.current?.focus();
  }

  const bottomItems = useMemo(() => {
    if (role === 'owner') {
      return menu.filter((item) => ['/home', '/calendar', '/players', '/staff'].some((suffix) => item.href.split('?')[0].endsWith(suffix)));
    }
    if (role === 'platform' && menu.length > 4) {
      return menu.slice(0, 4);
    }
    return menu;
  }, [menu, role]);
  const showBottomMore = role === 'owner' || (role === 'platform' && menu.length > 4);

  function onMenuClick(event: React.MouseEvent<HTMLAnchorElement>) {
    handleShellNavigate(event, event.currentTarget.href, true);
  }

  const links = (bottom = false) => (
    <nav
      className={bottom ? 'workspace-bottom-nav' : 'workspace-navigation'}
      aria-label={bottom ? (ar ? 'التنقل الرئيسي في مساحة العمل' : 'Primary workspace navigation') : (ar ? 'التنقل في مساحة العمل' : 'Workspace navigation')}
    >
      {(bottom ? bottomItems : menu).map((item, i) => (
        <div key={item.href} className="nav-entry" data-module={item.module}>
          {!bottom && item.group && menu[i - 1]?.group !== item.group && (
            <p className="nav-group">{item.group}</p>
          )}
          <Link
            prefetch={effectivePrefetch}
            href={item.href}
            onClick={onMenuClick}
            aria-label={item.label}
            title={item.label}
            className={item.current ? 'selected' : undefined}
            aria-current={item.current ? 'page' : undefined}
          >
            <NavIcon href={item.href} />
            <span>{item.label}</span>
          </Link>
        </div>
      ))}
      {bottom && showBottomMore && <div className="nav-entry">
        <button
          type="button"
          className="workspace-nav-more"
          aria-haspopup="dialog"
          aria-controls={drawerId}
          aria-expanded={drawerOpen}
          onClick={(event) => {
            opener.current = event.currentTarget;
            drawer.current?.showModal();
            setDrawerOpen(true);
          }}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" />
          </svg>
          <span>{ar ? 'المزيد' : 'More'}</span>
        </button>
      </div>}
    </nav>
  );

  const languageControl = (
    <Link
      className="workspace-icon-button"
      prefetch={effectivePrefetch}
      onClick={(e) => handleShellNavigate(e, languageHref, true)}
      href={languageHref}
      hrefLang={ar ? 'en' : 'ar'}
      aria-label={language}
      title={language}
    >
      <span aria-hidden="true">{ar ? 'EN' : 'ع'}</span>
    </Link>
  );

  const themeControl = (
    <ThemeToggle
      arabic={ar}
      studio={studio}
      themeOverride={effectiveTransientTheme}
      onToggle={changeTransientTheme}
    />
  );

  const layoutControl = (
    <details className="layout-menu">
      <summary
        className="workspace-icon-button"
        aria-label={layoutLabel}
        title={layoutLabel}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        >
          <path d="M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-6 1v4" />
        </svg>
      </summary>
      <div>
        <button
          className="layout-desktop-control"
          type="button"
          onClick={() =>
            update({ compact: !preferences.compact, navigationHidden: false })
          }
        >
          {preferences.compact
            ? ar
              ? 'توسيع التنقل'
              : 'Expand navigation'
            : ar
              ? 'تصغير التنقل'
              : 'Compact navigation'}
        </button>
        <button type="button" onClick={reset}>
          {ar ? 'إعادة ضبط التخطيط' : 'Reset layout'}
        </button>
      </div>
    </details>
  );

  const accountControl = account ? (
    <RegisterAccountControl locale={locale}>{account}</RegisterAccountControl>
  ) : null;

  const connectionControl = (
    <WorkspaceConnection arabic={ar} toolsSlotRef={toolsSlotRef}>
      {tools}
    </WorkspaceConnection>
  );

  const utilities = (
    <div className="workspace-utilities">
      {connectionControl}
      <div className="workspace-utility-actions">
        {languageControl}
        {themeControl}
        {layoutControl}
        {accountControl}
      </div>
    </div>
  );
  return (
    <div
      ref={shell}
      className="app-scene"
      lang={locale}
      dir={ar ? 'rtl' : 'ltr'}
      data-module={module}
      data-workspace-role={role}
      data-navigation={
        preferences.navigationHidden
          ? 'closed'
          : preferences.compact
            ? 'compact'
            : 'expanded'
      }
      style={{ '--navigation-width': `${preferences.navigationWidth}px` } as CSSProperties}
    >
      <a className="skip-link" href="#main">
        {ar ? 'انتقل إلى المحتوى' : 'Skip to content'}
      </a>
      <div className="workspace-window">
        <header
          className="window-toolbar"
          style={{ minHeight: toolbarMinHeight > 0 ? toolbarMinHeight : undefined }}
        >
          <div className="window-toolbar-start">
            <button
              type="button"
              ref={opener}
              className="navigation-toggle workspace-icon-button"
              aria-haspopup="dialog"
              aria-controls={drawerId}
              aria-expanded={drawerOpen}
              aria-label={ar ? 'القائمة' : 'Menu'}
              onClick={() => {
                drawer.current?.showModal();
                setDrawerOpen(true);
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {brand}
          </div>
          {phone && (
            <div className="window-toolbar-actions">
              {connectionControl}
              {languageControl}
              {themeControl}
              {accountControl}
            </div>
          )}
        </header>
        <div className="shell">
          <aside className="workspace-sidebar">
            <div className="workspace-sidebar-head">
              {brand}
              <button
                type="button"
                className="workspace-icon-button desktop-navigation-toggle"
                aria-label={navLabel}
                title={navLabel}
                aria-controls={navigationId}
                aria-expanded={!preferences.navigationHidden}
                onClick={() =>
                  update({ navigationHidden: !preferences.navigationHidden })
                }
              >
                <WorkspacePanelIcon
                  side="start"
                  expanded={!preferences.navigationHidden}
                  arabic={ar}
                />
              </button>
            </div>
            <div
              className="workspace-nav-body"
              id={navigationId}
              hidden={preferences.navigationHidden}
            >
              {identity}
              {links()}
            </div>
            <div
              ref={dock}
              className="workspace-dock"
              hidden={phone && !hasBottomNav}
            >
              {hasBottomNav && links(true)}
              {!phone && utilities}
              <p className="sidebar-note">{environment}</p>
            </div>
          </aside>
          <WorkspaceSeparator
            pane="navigation"
            label={ar ? 'تغيير عرض التنقل' : 'Resize navigation'}
            controls={navigationId}
            width={preferences.navigationWidth}
            minimum={navigationMin}
            maximum={navigationMax}
            arabic={ar}
            hidden={preferences.compact || preferences.navigationHidden}
            onResize={(navigationWidth) => update({ navigationWidth })}
          />
          <div className="main">
            <div className="apex-topbar">
              <ApexTabs
                tabs={openTabs}
                locale={locale}
                prefetch={effectivePrefetch}
                onSelect={(href, e) => handleShellNavigate(e, href, false)}
                onCloseTab={closeTab}
              />
              <ApexCommandSearch
                locale={locale}
                navigation={menu}
                prefetch={effectivePrefetch}
                onNavigate={onNavigate}
                switcherHref={scopedRole ? `/${locale}/workspace` : undefined}
              />
              <button
                type="button"
                className="btn ghost apex-appearance-btn"
                aria-label={ar ? 'السمة والمظهر' : 'Appearance'}
                title={ar ? 'السمة والمظهر' : 'Appearance'}
                aria-haspopup="dialog"
                aria-expanded={studioOpen}
                onClick={() => setStudioOpen(true)}
              >
                <span className="apex-appearance-swatch" aria-hidden="true" />
                <span>{ar ? 'المظهر' : 'Appearance'}</span>
              </button>
            </div>
            <main id="main" aria-label={title} tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
        <dialog
          ref={drawer}
          id={drawerId}
          className="workspace-drawer"
          aria-labelledby={`${drawerId}-title`}
          onClose={() => setDrawerOpen(false)}
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <header>
            <h2 id={`${drawerId}-title`}>{ar ? 'مساحة العمل' : 'Workspace'}</h2>
            <button type="button" onClick={close}>
              {ar ? 'إغلاق' : 'Close'}
            </button>
          </header>
          <div className="workspace-drawer-body">
            {identity}
            {phone && <section className="workspace-drawer-utilities" aria-labelledby={`${drawerId}-tools-title`}>
              <h3 id={`${drawerId}-tools-title`}>{ar ? 'إعدادات مساحة العمل' : 'Workspace tools'}</h3>
              <div className="workspace-utilities">
                <div className="workspace-utility-actions">
                  {layoutControl}
                </div>
              </div>
            </section>}
            {links()}
          </div>
          <p className="sidebar-note">{environment}</p>
        </dialog>
        <ApexAppearanceStudio
          locale={locale}
          open={studioOpen}
          key={appearanceSubject ?? 'browser'}
          onClose={closeStudio}
          studio={studioForDialog}
        />
      </div>
    </div>
  );
}

function inferModuleFromPath(pathname: string | null): Module {
  if (!pathname) return 'operations';
  if (pathname.includes('/calendar') || pathname.includes('/programs')) return 'training';
  if (pathname.includes('/attendance')) return 'attendance';
  if (pathname.includes('/players') || pathname.includes('/staff') || pathname.includes('/class-media')) {
    return 'people';
  }
  if (pathname.includes('/development')) return 'development';
  if (pathname.includes('/guardian')) return 'family';
  return 'operations';
}

export function PersistentWorkspaceShell({
  locale,
  academy = undefined,
  portal = undefined,
  account,
  children,
}: {
  locale: string;
  account?: ReactNode;
  children: ReactNode;
} & ({ academy: string; portal?: never } | { portal: 'platform'; academy?: never })) {
  const pathname = usePathname();
  const [routeMeta, setRouteMeta] = useState<WorkspaceShellRouteMeta | null>(null);
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  const [academyNames, setAcademyNames] = useState<Record<string, string>>({});
  const [lastRole, setLastRole] = useState<'owner' | 'trainer' | 'guardian' | null>(null);
  const [lastPlatformCommercialNav, setLastPlatformCommercialNav] = useState<NavigationItem[] | null>(null);
  const [toolsSlot, setToolsSlot] = useState<HTMLDivElement | null>(null);

  const activeIdRef = useRef<string | null>(null);
  const routeMetaRef = useRef<WorkspaceShellRouteMeta | null>(null);
  const onNavigateRef = useRef<NavigateHandler | undefined>(undefined);

  const syncRoute = useCallback(
    (id: string, meta: WorkspaceShellRouteMeta, onNavigate?: NavigateHandler) => {
      const scope = academy ?? portal ?? 'platform';
      activeIdRef.current = id;
      onNavigateRef.current = onNavigate;
      if (academy && !meta.navigationPending) {
        setLastRole(meta.role === 'workspace' || meta.role === 'platform' ? null : meta.role);
      }
      if (!academy) {
        if (meta.role === 'platform' && meta.navigation.some(item => item.href.includes('#commercial-'))) {
          setLastPlatformCommercialNav(prev => (prev && navListsEqual(prev, meta.navigation) ? prev : meta.navigation));
        } else if (meta.role && meta.role !== 'platform' && meta.role !== 'workspace') {
          setLastPlatformCommercialNav(null);
        }
      }
      setActiveRouteId((prev) => (prev === id ? prev : id));

      if (meta.context && !GENERIC_CONTEXTS.has(meta.context)) {
        setAcademyNames((prev) =>
          prev[scope] === meta.context ? prev : { ...prev, [scope]: meta.context },
        );
      }

      if (!routeMetaEqual(routeMetaRef.current, meta)) {
        routeMetaRef.current = meta;
        setRouteMeta(meta);
      }
    },
    [academy, portal],
  );

  const clearRoute = useCallback((id: string) => {
    if (activeIdRef.current === id) {
      activeIdRef.current = null;
      onNavigateRef.current = undefined;
      setActiveRouteId(null);
    }
  }, []);

  const forwardedOnNavigate = useCallback<NonNullable<NavigateHandler>>((event) => {
    onNavigateRef.current?.(event);
  }, []);

  const toolsSlotRef = useCallback((node: HTMLDivElement | null) => {
    setToolsSlot((prev) => (prev === node ? prev : node));
  }, []);

  const bridge = useMemo<WorkspaceShellBridge>(
    () => ({
      toolsSlot,
      syncRoute,
      clearRoute,
    }),
    [toolsSlot, syncRoute, clearRoute],
  );

  const ar = locale === 'ar';
  const hasMountedRouteShell = activeRouteId !== null && routeMeta !== null;
  const effectiveLocale = hasMountedRouteShell ? routeMeta.locale : locale;
  const reportedRole = hasMountedRouteShell && !routeMeta.navigationPending && routeMeta.role !== 'platform'
    ? routeMeta.role
    : null;
  const effectiveRole = academy
    ? academyNavigationRole(pathname, locale, academy, reportedRole, lastRole)
    : 'platform';
  const effectiveModule = hasMountedRouteShell ? routeMeta.module : inferModuleFromPath(pathname);
  const defaultContext = academy
    ? ar ? 'مساحة الأكاديمية' : 'Academy workspace'
    : ar ? 'مساحة المنصة' : 'Platform workspace';
  const effectiveContext =
    hasMountedRouteShell && routeMeta.context && !GENERIC_CONTEXTS.has(routeMeta.context)
      ? routeMeta.context
      : academyNames[academy ?? portal ?? 'platform'] ?? defaultContext;
  const effectiveTitle = hasMountedRouteShell ? routeMeta.title : defaultContext;
  const effectiveHomeHref = hasMountedRouteShell
    ? routeMeta.homeHref
    : academy ? `/${locale}/workspace` : `/${locale}/platform`;
  const switchedLocalePath = pathname
    ? pathname.replace(/^\/(en|ar)(?=\/|$)/, `/${ar ? 'en' : 'ar'}`)
    : effectiveHomeHref.replace(/^\/(en|ar)(?=\/|$)/, `/${ar ? 'en' : 'ar'}`);
  const effectiveLanguageHref = hasMountedRouteShell ? routeMeta.languageHref : switchedLocalePath;
  const guardianLink = hasMountedRouteShell && effectiveRole === 'guardian' && routeMeta.role === 'guardian'
    ? routeMeta.guardianLink
    : undefined;
  const mediaPath = academy && (pathname === `/${locale}/workspace/${academy}/gallery` ||
    pathname?.startsWith(`/${locale}/workspace/${academy}/class-media/`));
  const navigationHints = hasMountedRouteShell ? routeMeta.navigation : [];
  const platformCommercePath = !academy && (pathname === `/${effectiveLocale}/platform` || pathname === `/${effectiveLocale}/platform/commerce`);
  const platformCommercialNavigation = hasMountedRouteShell && routeMeta.role === 'platform' &&
    platformCommercePath &&
    navigationHints.some(item => item.href.includes('#commercial-'));
  const retainedPlatformCommercialNav = platformCommercePath &&
    (!hasMountedRouteShell || routeMeta.role === 'platform' || routeMeta.role === 'workspace') &&
    lastPlatformCommercialNav
    ? lastPlatformCommercialNav
    : null;
  const activeHints = [
    ...navigationHints.map(item => ({ ...item, current: false })),
    ...(pathname ? [{ href: pathname, label: '', current: true }] : []),
  ];
  const effectiveNavigation = platformCommercialNavigation
    ? navigationHints
    : retainedPlatformCommercialNav
      ? retainedPlatformCommercialNav
      : !academy
        ? platformNavigation(locale, pathname)
    : effectiveRole !== 'workspace'
      ? activeHints
      : mediaPath && (!hasMountedRouteShell || routeMeta.navigationPending)
        ? [{ href: `/${locale}/workspace/${academy}/gallery`, label: ar ? 'المعرض' : 'Gallery', current: true }]
        : navigationHints;
  const effectiveAccount =
    hasMountedRouteShell && routeMeta.hasExplicitNullAccount ? null : account;

  return (
    <WorkspaceShellBridgeContext value={bridge}>
      <WorkspaceLayoutProvider>
        <WorkspaceShellFrame
          locale={effectiveLocale}
          context={effectiveContext}
          title={effectiveTitle}
          homeHref={effectiveHomeHref}
          languageHref={effectiveLanguageHref}
          navigation={effectiveNavigation}
          onNavigate={forwardedOnNavigate}
          account={effectiveAccount}
          module={effectiveModule}
          role={effectiveRole}
          toolbarMinHeight={hasMountedRouteShell ? routeMeta.toolbarMinHeight : 0}
          scopeLabel={hasMountedRouteShell ? routeMeta.scopeLabel : undefined}
          guardianLink={guardianLink}
          prefetch={hasMountedRouteShell ? routeMeta.prefetch : undefined}
          academyScope={academy}
          toolsSlotRef={toolsSlotRef}
        >
          {children}
        </WorkspaceShellFrame>
      </WorkspaceLayoutProvider>
    </WorkspaceShellBridgeContext>
  );
}
