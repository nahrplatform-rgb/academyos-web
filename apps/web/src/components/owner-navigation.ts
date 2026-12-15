import type { NavigationItem } from './workspace-shell';

export type OwnerNavigationCurrent =
  | 'home'
  | 'calendar'
  | 'setup'
  | 'people'
  | 'staff'
  | 'training'
  | 'scan'
  | 'settings'
  | 'corrections'
  | 'development'
  | 'billing'
  | 'support';

/** Existing Owner-only callers select this presentation; every destination still checks authority. */
export function ownerNavigation(
  locale: string,
  academy: string,
  current: OwnerNavigationCurrent | undefined,
): NavigationItem[] {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const base = `/${locale}/workspace/${academy}`;
  return [
    {
      href: `${base}/home`,
      label: t('Today', 'اليوم'),
      current: current === 'home',
      group: t('Workspace', 'مساحة العمل'),
      module: 'operations',
    },
    {
      href: `${base}/calendar`,
      label: t('Calendar', 'التقويم'),
      current: current === 'calendar' || current === 'training',
      group: t('Operations', 'العمليات'),
      module: 'training',
    },
    {
      href: `${base}/players`,
      label: t('Players', 'اللاعبون'),
      current: current === 'people',
      group: t('Operations', 'العمليات'),
      module: 'people',
    },
    {
      href: `${base}/attendance/scan`,
      label: t('Attendance', 'الحضور'),
      current: current === 'scan' || current === 'settings' || current === 'corrections',
      group: t('Operations', 'العمليات'),
      module: 'attendance',
    },
    {
      href: `${base}/staff`,
      label: t('Trainers', 'المدربون'),
      current: current === 'staff',
      group: t('Operations', 'العمليات'),
      module: 'people',
    },
    {
      href: `${base}/billing`,
      label: t('Finance', 'المالية'),
      current: current === 'billing',
      group: t('Business', 'الأعمال'),
      module: 'operations',
    },
    {
      href: `${base}/development`,
      label: t('Development', 'التطور'),
      current: current === 'development',
      group: t('Business', 'الأعمال'),
      module: 'development',
    },
    {
      href: `${base}/support`,
      label: t('Settings & Support', 'الإعدادات والدعم'),
      current: current === 'setup' || current === 'support',
      group: t('Business', 'الأعمال'),
      module: 'operations',
    },
  ];
}
