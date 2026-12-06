import ApexCinematicLanding from "@/components/apex/apex-cinematic-landing";
import { authenticationConfigured, offlineRegisterPilotEnabled, ownerWorkspaceEnabled } from "@/lib/config";
import { auth } from '@clerk/nextjs/server';
import WorkspaceLaunch from '@/components/workspace-launch';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ready = authenticationConfigured(process.env);
  const subject = ready ? (await auth()).userId : null;
  return (
    <WorkspaceLaunch
      locale={locale}
      subject={subject}
      enabled={offlineRegisterPilotEnabled(process.env) || ownerWorkspaceEnabled(process.env)}
    >
      <ApexCinematicLanding locale={locale} ready={ready} />
    </WorkspaceLaunch>
  );
}
