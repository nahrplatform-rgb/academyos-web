import { auth } from '@clerk/nextjs/server';
import { UserButton } from '@clerk/nextjs';
import { notFound } from 'next/navigation';
import WorkspaceRuntime from '@/components/workspace-runtime';
import { AppearancePaint } from '@/components/apex/appearance-paint';
import { ToastProvider } from '@/components/ui/toast';
import { ConfirmDialogProvider } from '@/components/ui/confirm-dialog';
import OwnerApexShell from '@/components/owner/OwnerApexShell';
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
    <>
      {userId && <AppearancePaint subject={userId} />}
      <WorkspaceRuntime academy={academy} serverSubject={userId} locale={locale}>
        <ToastProvider locale={locale}>
          <ConfirmDialogProvider locale={locale}>
            <OwnerApexShell
              locale={locale}
              academy={academy}
              account={hasAuth ? <UserButton /> : null}
            >
              {children}
            </OwnerApexShell>
          </ConfirmDialogProvider>
        </ToastProvider>
      </WorkspaceRuntime>
    </>
  );
}
