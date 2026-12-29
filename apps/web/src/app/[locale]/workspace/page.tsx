import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import WorkspaceChooserApp from "@/components/workspace-chooser-app";
import { ToastProvider } from "@/components/ui/toast";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import { localClassMediaEnabled, stagingClassMediaAcademy } from "@/lib/class-media-store";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === 'ar' ? 'مساحات العمل · AcademyOS' : 'Your workspaces · AcademyOS' };
}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { userId } = await auth.protect();
  const { locale } = await params;
  return (
    <ToastProvider locale={locale}>
      <ConfirmDialogProvider locale={locale}>
        <WorkspaceChooserApp
          locale={locale}
          serverSubject={userId}
          galleryAcademy={stagingClassMediaAcademy() ?? (localClassMediaEnabled() ? 'local' : undefined)}
        />
      </ConfirmDialogProvider>
    </ToastProvider>
  );
}
