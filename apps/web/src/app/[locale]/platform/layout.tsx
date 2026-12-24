import { UserButton } from '@clerk/nextjs';
import { notFound } from 'next/navigation';
import PlatformApexShell from '@/components/platform/PlatformApexShell';
import { ConfirmDialogProvider } from '@/components/ui/confirm-dialog';
import { ToastProvider } from '@/components/ui/toast';
import { authenticationConfigured } from '@/lib/config';
import '@/components/platform/platform-portal.css';

export default async function Layout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== 'en' && locale !== 'ar') notFound();

  return (
    <ToastProvider locale={locale}>
      <ConfirmDialogProvider locale={locale}>
        <PlatformApexShell
          locale={locale}
          account={authenticationConfigured(process.env) ? <UserButton /> : null}
        >
          {children}
        </PlatformApexShell>
      </ConfirmDialogProvider>
    </ToastProvider>
  );
}
