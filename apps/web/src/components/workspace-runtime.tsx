'use client';

import Link from 'next/link';
import { AppearancePaint } from './apex/appearance-paint';
import { WorkspaceSubjectContext as SubjectContext } from './register-account-context';
import { useParams } from 'next/navigation';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useUser } from '@clerk/nextjs';
import { WorkspaceReadOwner } from '@/lib/workspace-read-owner';

const RuntimeContext = createContext<WorkspaceReadOwner | null>(null);
const subscribeToNothing = () => () => {};


function ScopedRuntime({
  subject,
  academy,
  children,
}: {
  subject: string;
  academy: string;
  children: ReactNode;
}) {
  const owner = useMemo(() => new WorkspaceReadOwner(subject, academy), [subject, academy]);
  useEffect(() => () => owner.cancelAll(), [owner]);
  return <RuntimeContext value={owner}>{children}</RuntimeContext>;
}

/** Layout lifetime, not membership authority. Existing protected pages/API checks remain. */
export default function WorkspaceRuntime({
  academy,
  serverSubject,
  locale,
  children,
}: {
  academy: string;
  serverSubject?: string;
  locale?: string;
  children: ReactNode;
}) {
  const session = useUser();
  const params = useParams<{ locale?: string }>();
  const resolvedLocale =
    locale === 'ar' || locale === 'en'
      ? locale
      : params?.locale === 'ar'
        ? 'ar'
        : 'en';
  const ar = resolvedLocale === 'ar';

  const [sawLoaded, setSawLoaded] = useState(session.isLoaded);
  if (session.isLoaded && !sawLoaded) {
    setSawLoaded(true);
  }
  const activeSubject = session.isLoaded
    ? (session.user?.id ?? null)
    : sawLoaded
      ? null
      : (serverSubject ?? null);

  // Server output belongs to the principal that requested it. Compare only once
  // this document is interactive: before hydration the client identity store
  // may still report the provider's initial value, and re-deciding the first
  // paint from it would replace the server's authorised output mid-hydration.
  // The store never changes; React re-reads the client snapshot after hydration.
  const interactive = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const sessionChanged =
    Boolean(serverSubject) && interactive && activeSubject !== serverSubject;

  if (sessionChanged) {
    return (
      <SubjectContext value={null}>
        <RuntimeContext value={null}>
          <div className="app-scene" lang={resolvedLocale} dir={ar ? 'rtl' : 'ltr'}>
            <main id="main" className="public-task">
              <section className="journey-card">
                <h1>{ar ? 'تغيّرت جلسة الحساب' : 'Account session changed'}</h1>
                <p role="alert">
                  {ar
                    ? 'تم تسجيل الخروج أو تبديل الحساب في نافذة أخرى. سجّل الدخول مجددًا للمتابعة بأمان.'
                    : 'You signed out or switched accounts in another tab. Sign in again to continue safely.'}
                </p>
                <div className="journey-actions">
                  {activeSubject ? (
                    // A known different account is signed in here. Re-render the
                    // document for that session instead of reusing another
                    // principal's server output; the server still decides access.
                    <button
                      className="button primary"
                      type="button"
                      onClick={() => window.location.reload()}
                    >
                      {ar ? 'إعادة تحميل مساحة العمل' : 'Reload workspace'}
                    </button>
                  ) : (
                    <Link className="button primary" href={`/${resolvedLocale}/sign-in`}>
                      {ar ? 'تسجيل الدخول' : 'Sign in'}
                    </Link>
                  )}
                </div>
              </section>
            </main>
          </div>
        </RuntimeContext>
      </SubjectContext>
    );
  }

  if (!activeSubject) {
    return (
      <SubjectContext value={null}>
        <RuntimeContext value={null}>{children}</RuntimeContext>
      </SubjectContext>
    );
  }

  return (
    <SubjectContext value={activeSubject}>
      {serverSubject && <AppearancePaint subject={serverSubject} />}
      <ScopedRuntime
        key={`${activeSubject}:${academy}`}
        subject={activeSubject}
        academy={academy}
      >
        {children}
      </ScopedRuntime>
    </SubjectContext>
  );
}

export function useWorkspaceSubject(): string | null {
  return useContext(SubjectContext);
}

export function useWorkspaceReadOwner(subject: string, academy: string) {
  const shared = useContext(RuntimeContext);
  // Actual-component isolated rendering and unmigrated embedding retain the same
  // online contract without borrowing an incompatible workspace's owner.
  const local = useMemo(
    () => (shared?.matches(subject, academy) ? null : new WorkspaceReadOwner(subject, academy)),
    [shared, subject, academy],
  );
  useEffect(() => () => local?.cancelAll(), [local]);
  return local ?? shared!;
}
