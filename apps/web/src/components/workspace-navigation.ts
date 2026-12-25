import { isCivilDay } from '@/lib/experience-format';
import { ownerNavigation } from './owner-navigation';
import type { NavigationItem } from './workspace-shell';

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

function isOwnerHubActive(itemHref: string, base: string, active: string | undefined): boolean {
  if (!active) return false;
  if (active === itemHref) return true;
  if (itemHref === `${base}/calendar`) {
    return (
      active.startsWith(`${base}/calendar/`) ||
      active === `${base}/programs` ||
      active.startsWith(`${base}/programs/`)
    );
  }
  if (itemHref === `${base}/players`) {
    return active.startsWith(`${base}/players/`) || active.startsWith(`${base}/class-media/`);
  }
  if (itemHref === `${base}/attendance/scan`) {
    return active === `${base}/attendance` || active.startsWith(`${base}/attendance/`);
  }
  if (itemHref === `${base}/billing`) {
    return (
      active.startsWith(`${base}/billing/`) ||
      active === `${base}/trainer-compensation` ||
      active.startsWith(`${base}/trainer-compensation/`) ||
      active === `${base}/platform-plan` ||
      active.startsWith(`${base}/platform-plan/`)
    );
  }
  if (itemHref === `${base}/support`) {
    return active === base || active.startsWith(`${base}/support/`);
  }
  return itemHref !== base && active.startsWith(`${itemHref}/`);
}

/** Presentation-only route catalogue. Every destination checks current server authority. */
export function workspaceNavigation(
  locale: string,
  academy: string,
  role: 'owner' | 'trainer' | 'guardian',
  existing: NavigationItem[],
  guardianLink?: string,
): NavigationItem[] {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const base = `/${locale}/workspace/${academy}`;
  const active = existing.find((item) => item.current)?.href.split(/[?#]/)[0];
  const items: NavigationItem[] =
    role === 'owner'
      ? ownerNavigation(locale, academy, undefined)
      : [
          {
            href: `${base}/${role}/home`,
            label: role === 'trainer' ? t('Today', 'اليوم') : t('Home', 'الرئيسية'),
            module: role === 'guardian' ? 'family' : 'operations',
          },
          {
            href: `${base}/${role}/calendar`,
            label: t('Calendar', 'التقويم'),
            module: 'training',
          },
          {
            href: role === 'trainer' ? `${base}/trainer/schedule` : `${base}/guardian/training`,
            label:
              role === 'trainer'
                ? t('My sessions', 'تدريباتي')
                : t('Training & attendance', 'التدريبات والحضور'),
            module: 'attendance',
          },
          ...(role === 'guardian'
            ? [
                {
                  href: `${base}/guardian/billing`,
                  label: t('Billing', 'الفواتير'),
                  module: 'family' as const,
                },
                {
                  href: `${base}/guardian/privacy`,
                  label: t('Privacy & data', 'الخصوصية والبيانات'),
                  module: 'family' as const,
                },
              ]
            : []),
          ...(role === 'trainer'
            ? [
                {
                  href: `${base}/trainer/compensation`,
                  label: t('My earnings', 'مستحقاتي'),
                  module: 'operations' as const,
                },
              ]
            : []),
          {
            href: role === 'trainer' ? `${base}/development` : `${base}/guardian/development`,
            label: t('Development', 'التطور'),
            module: 'development',
          },
        ];
  const gallery = existing.find((item) => item.href === base + '/gallery');
  if (role === 'owner' && gallery) items.push(gallery);
  // Keep routes canonical and carry only the approved navigation hints.
  const calendarPath = `${base}/calendar`;
  const proposed =
    role === 'owner'
      ? existing.find((item) => item.href.startsWith(calendarPath + '?'))?.href
      : undefined;
  const query = new URLSearchParams(proposed?.slice(calendarPath.length + 1).split('#')[0]);
  const anchor = query.getAll('anchor');
  const calendarHref =
    anchor.length === 1 && isCivilDay(anchor[0]) ? `${calendarPath}?anchor=${anchor[0]}` : calendarPath;
  const childQuery =
    role === 'guardian' && guardianLink && uuidPattern.test(guardianLink)
      ? `?link=${guardianLink}`
      : '';
  return items
    .filter((item) => item.href !== `/${locale}/workspace`)
    .map((item) => {
      const current =
        role === 'owner'
          ? isOwnerHubActive(item.href, base, active)
          : active === item.href || Boolean(item.href !== base && active?.startsWith(item.href + '/'));
      return {
        ...item,
        href: item.href === calendarPath ? calendarHref : item.href + childQuery,
        current,
      };
    });
}

export function platformNavigation(locale: string, pathname: string | null): NavigationItem[] {
  const ar = locale === 'ar';
  const base = `/${locale}/platform`;
  const commerce = `${base}/commerce`;
  const workspaceGroup = ar ? 'مساحة العمل' : 'Workspace';
  const businessGroup = ar ? 'الأعمال' : 'Business';
  return [
    { href: base, label: ar ? 'قبول الأكاديمية' : 'Academy admission', group: workspaceGroup, current: pathname === base },
    { href: `${commerce}#commercial-overview`, label: ar ? 'نظرة عامة على الأعمال' : 'Business overview', group: businessGroup, current: pathname === commerce },
    { href: `${commerce}#commercial-academies`, label: ar ? 'الأكاديميات' : 'Academies', group: businessGroup },
    { href: `${commerce}#commercial-payment-review`, label: ar ? 'مراجعة الدفع' : 'Payment review', group: businessGroup },
    { href: `${commerce}#commercial-finance`, label: ar ? 'المالية' : 'Finance', group: businessGroup },
    { href: `${commerce}#commercial-catalog`, label: ar ? 'كتالوج المنتجات' : 'Product catalog', group: businessGroup },
    { href: `${commerce}#commercial-demos-audit`, label: ar ? 'العروض والتدقيق' : 'Demos and audit', group: businessGroup },
  ];
}

/** Shared destinations can resolve the role only after their current access read. */
export function academyNavigationRole(
  pathname: string | null,
  locale: string,
  academy: string,
  reportedRole: NavigationRole | 'workspace' | null,
  previousRole: NavigationRole | null,
): NavigationRole | 'workspace' {
  const base = `/${locale}/workspace/${academy}`;
  if (!pathname?.startsWith(base + '/')) return 'workspace';
  const [section, leaf] = pathname.slice(base.length + 1).split('/');
  if (reportedRole === 'workspace') return reportedRole;
  if (section === 'trainer' || section === 'guardian') return section;
  const media = section === 'gallery' || section === 'class-media';
  const shared = media || section === 'support' || section === 'development' ||
    (section === 'attendance' && leaf !== 'settings');
  if (!shared) return 'owner';
  if (reportedRole) return reportedRole;
  if (media && previousRole !== 'owner') return 'workspace';
  return previousRole ?? 'workspace';
}

type NavigationRole = 'owner' | 'trainer' | 'guardian';
