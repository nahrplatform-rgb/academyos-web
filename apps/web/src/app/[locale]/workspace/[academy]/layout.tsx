import { auth } from '@clerk/nextjs/server';
import { UserButton } from '@clerk/nextjs';
import { notFound } from 'next/navigation';
import WorkspaceRuntime from '@/components/workspace-runtime';
import { ToastProvider } from '@/components/ui/toast';
import { ConfirmDialogProvider } from '@/components/ui/confirm-dialog';
import { PersistentWorkspaceShell } from '@/components/workspace-shell-context';
import { authenticationConfigured } from '@/lib/config';
import { uuidPattern } from '@/lib/onboarding';

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string; academy: string }>;
}) {
  const { locale, academy } = await params;
  if (!['en', 'ar'].includes(locale) || !uuidPattern.test(academy)) {
    notFound();
  }
  const { userId } = await auth.protect();
  const hasAuth = authenticationConfigured(process.env);
  return (
    <WorkspaceRuntime academy={academy} serverSubject={userId} locale={locale}>
      <ToastProvider locale={locale}>
        <ConfirmDialogProvider locale={locale}>
          <PersistentWorkspaceShell
            locale={locale}
            academy={academy}
            account={hasAuth ? <UserButton /> : null}
          >
            {children}
          </PersistentWorkspaceShell>
        </ConfirmDialogProvider>
      </ToastProvider>
    </WorkspaceRuntime>
  );
}
