'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useUser } from '@clerk/nextjs';
import { WorkspaceReadOwner } from '@/lib/workspace-read-owner';

const RuntimeContext = createContext<WorkspaceReadOwner | null>(null);
const SubjectContext = createContext<string | null>(null);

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

  if (serverSubject) {
    const accountMismatch =
      session.isLoaded && (!session.user || session.user.id !== serverSubject);
    if (accountMismatch) {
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
                    <Link className="button primary" href={`/${resolvedLocale}/sign-in`}>
                      {ar ? 'تسجيل الدخول' : 'Sign in'}
                    </Link>
                  </div>
                </section>
              </main>
            </div>
          </RuntimeContext>
        </SubjectContext>
      );
    }

    return (
      <SubjectContext value={serverSubject}>
        <ScopedRuntime
          key={`${serverSubject}:${academy}`}
          subject={serverSubject}
          academy={academy}
        >
          {children}
        </ScopedRuntime>
      </SubjectContext>
    );
  }

  if (!session.isLoaded || !session.user) {
    return (
      <SubjectContext value={null}>
        <RuntimeContext value={null}>{children}</RuntimeContext>
      </SubjectContext>
    );
  }

  return (
    <SubjectContext value={session.user.id}>
      <ScopedRuntime
        key={`${session.user.id}:${academy}`}
        subject={session.user.id}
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
