import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import ApexCinematicLanding from "@/components/apex/apex-cinematic-landing";
import { SkeletonPage } from "@/components/ui/skeleton";
import WorkspaceLaunch from "@/components/workspace-launch";
import {
  authenticationConfigured,
  offlineRegisterPilotEnabled,
  ownerWorkspaceEnabled,
} from "@/lib/config";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ready = authenticationConfigured(process.env);
  const subject = ready ? (await auth()).userId : null;
  const launchEnabled =
    offlineRegisterPilotEnabled(process.env) ||
    ownerWorkspaceEnabled(process.env);

  if (ready && subject) {
    if (!launchEnabled) {
      redirect(`/${locale}/workspace`);
    }
    return (
      <WorkspaceLaunch locale={locale} subject={subject} enabled={true}>
        <main
          className="public-task"
          lang={locale}
          dir={locale === "ar" ? "rtl" : "ltr"}
        >
          <SkeletonPage
            variant="today"
            delayMs={150}
            label={
              locale === "ar"
                ? "جارٍ فتح مساحة العمل"
                : "Opening your workspace"
            }
          />
        </main>
      </WorkspaceLaunch>
    );
  }

  return (
    <WorkspaceLaunch
      locale={locale}
      subject={subject}
      enabled={launchEnabled}
    >
      <ApexCinematicLanding locale={locale} ready={ready} />
    </WorkspaceLaunch>
  );
}
