'use client';

import { UserButton, useUser } from '@clerk/nextjs';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { combineSignals, timeoutSignal } from '@/lib/abort-signal';
import { useWorkspaceSubject } from './workspace-runtime';
import WorkspaceShell from './workspace-shell';
import { ownerNavigation } from './owner-navigation';
import { Button } from './ui/controls';
import { SkeletonPage } from './ui/skeleton';

type ClassEntry = { id: string; day: string; title: string | null };
type GalleryPage = { role: 'owner' | 'manager'; classes: ClassEntry[]; more: boolean };

export default function ClassMediaGallery(props: { locale: string; academy: string }) {
  const workspaceSubject = useWorkspaceSubject();
  const { isLoaded, user } = useUser();
  const subject = workspaceSubject ?? (isLoaded ? user?.id ?? null : null);
  const ar = props.locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const title = t('Gallery', 'المعرض');
  const nextLocale = ar ? 'en' : 'ar';
  const langHref = `/${nextLocale}/workspace/${props.academy}/gallery`;

  if (!subject && !isLoaded) {
    return (
      <WorkspaceShell
        role="workspace"
        locale={props.locale}
        module="people"
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace/${props.academy}/gallery`}
        languageHref={langHref}
        navigation={ownerNavigation(props.locale, props.academy, 'people')}
        account={<UserButton />}
      >
        <SkeletonPage variant="directory" delayMs={150} label={title} />
      </WorkspaceShell>
    );
  }

  if (!subject) {
    return (
      <WorkspaceShell
        role="workspace"
        locale={props.locale}
        module="people"
        context={t('Academy workspace', 'مساحة الأكاديمية')}
        title={title}
        homeHref={`/${props.locale}/workspace`}
        languageHref={langHref}
        navigation={[{ href: `/${props.locale}/workspace`, label: t('Your workspaces', 'مساحات العمل') }]}
        account={<UserButton />}
      >
        <section className="journey-card apex-focus-card">
          <p role="alert">{t('Sign in to view the gallery.', 'سجّل الدخول لعرض المعرض.')}</p>
          <div className="journey-actions">
            <Link className="button primary" prefetch={false} href={`/${props.locale}/sign-in`}>
              {t('Sign in', 'تسجيل الدخول')}
            </Link>
          </div>
        </section>
      </WorkspaceShell>
    );
  }

  return <Gallery key={`${subject}:${props.academy}`} {...props} />;
}

function Gallery({ locale, academy }: { locale: string; academy: string }) {
  const ar = locale === 'ar';
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const base = `/${locale}/workspace/${academy}`;
  const [data, setData] = useState<GalleryPage | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (after?: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/class-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: combineSignals([controller.signal, timeoutSignal(20000)]),
        body: JSON.stringify({ academy, action: 'gallery', after }),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setData(null);
          setError('denied');
          return;
        }
        throw Error();
      }
      const next: GalleryPage = result.data;
      setData(previous =>
        after && previous?.role === next.role
          ? { ...next, classes: [...previous.classes, ...next.classes] }
          : next,
      );
    } catch {
      if (!controller.signal.aborted) setError('unavailable');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, [academy]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    };
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(initial);
      request.current?.abort();
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  useEffect(() => {
    if (!data) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.focus();
  }, [data]);

  const title = t('Gallery', 'المعرض');
  const initialLoading = busy && !data && !error;
  const navigation =
    data?.role === 'owner'
      ? ownerNavigation(locale, academy, 'people')
      : [{ href: base + '/gallery', label: title, current: true }];

  return (
    <WorkspaceShell
      navigationPending={!data && error !== 'denied'}
      role={data?.role === 'owner' ? 'owner' : 'workspace'}
      locale={locale}
      module="people"
      context={data?.role === 'manager' ? t('Manager workspace', 'مساحة المدير') : t('Academy workspace', 'مساحة الأكاديمية')}
      title={title}
      homeHref={base + '/gallery'}
      languageHref={'/' + (ar ? 'en' : 'ar') + '/workspace/' + academy + '/gallery'}
      navigation={navigation}
      account={<UserButton />}
    >
      {initialLoading ? (
        <SkeletonPage variant="directory" delayMs={150} label={title} />
      ) : (
        <div className="class-gallery-workspace">
          <header className="apex-studio-head">
            <div className="apex-studio-title">
              <span className="apex-role-badge">
                {data?.role === 'manager' ? t('Manager gallery', 'معرض المدير') : t('Private class gallery', 'معرض الحصص الخاص')}
              </span>
              <h1>{title}</h1>
              <p>{t('Private photo albums scoped to your permitted sessions.', 'ألبومات صور خاصة مخصصة للحصص المصرح لك بها.')}</p>
            </div>
          </header>
          {data?.role === 'owner' && (
            <nav className="apex-tabs" aria-label={t('Players views', 'أقسام اللاعبين')}>
              <Link href={`${base}/players`}>{t('Players', 'اللاعبون')}</Link>
              <Link href={`${base}/gallery`} className="btn primary" aria-current="page">
                {t('Gallery', 'المعرض')}
              </Link>
            </nav>
          )}
          <section className="apex-planning-card" aria-busy={busy}>
            {error && (
              <div role="alert" className="apex-recovery-panel">
                <p>
                  {error === 'denied'
                    ? t('Gallery access is unavailable.', 'الوصول إلى المعرض غير متاح.')
                    : t('Could not load classes.', 'تعذر تحميل الحصص.')}
                </p>
                <Button disabled={busy} onClick={() => void load()}>
                  {t('Retry', 'إعادة المحاولة')}
                </Button>
              </div>
            )}
            {data && (
              <>
                {!data.classes.length && <p className="apex-gallery-empty">{t('No classes available.', 'لا توجد حصص متاحة.')}</p>}
                <ul className="journey-list apex-gallery-grid">
                  {data.classes.map(entry => (
                    <li key={entry.id}>
                      <Link
                        id={'class-' + entry.id}
                        className="apex-gallery-card"
                        prefetch={false}
                        href={base + '/class-media/' + entry.id + '?from=gallery'}
                      >
                        <span className="apex-gallery-frame" aria-hidden="true">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="5" width="18" height="14" rx="3" />
                            <circle cx="8.5" cy="10.5" r="1.5" />
                            <path d="M21 15l-4.5-4.5L7 19" />
                          </svg>
                        </span>
                        <span className="apex-gallery-meta">
                          <strong>{entry.title || t('Class photos', 'صور الحصة')}</strong>
                          <span className="apex-gallery-day"><bdi>{entry.day}</bdi></span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {data.more && (
                  <div className="journey-actions">
                    <Button disabled={busy} onClick={() => void load(data.classes.at(-1)?.id)}>
                      {t('More classes', 'المزيد من الحصص')}
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </WorkspaceShell>
  );
}
