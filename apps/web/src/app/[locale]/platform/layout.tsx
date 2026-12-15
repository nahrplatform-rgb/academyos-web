import { UserButton } from '@clerk/nextjs';
import { notFound } from 'next/navigation';
import { PersistentWorkspaceShell } from '@/components/workspace-shell-context';
import { ConfirmDialogProvider } from '@/components/ui/confirm-dialog';
import { ToastProvider } from '@/components/ui/toast';
import { authenticationConfigured } from '@/lib/config';

export default async function Layout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== 'en' && locale !== 'ar') notFound();

  return (
    <ToastProvider locale={locale}>
      <ConfirmDialogProvider locale={locale}>
        <PersistentWorkspaceShell
          locale={locale}
          portal="platform"
          account={authenticationConfigured(process.env) ? <UserButton /> : null}
        >
          {children}
        </PersistentWorkspaceShell>
      </ConfirmDialogProvider>
    </ToastProvider>
  );
}
