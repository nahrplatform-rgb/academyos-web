import {localClassMediaEnabled,stagingClassMediaAcademy} from '@/lib/class-media-store';
import {offlineRegisterPilotEnabled,ownerWorkspaceEnabled} from '@/lib/config';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import ExperienceWorkspace from '@/components/experience-workspace';
import { isCivilDay } from '@/lib/experience-format';
import { uuidPattern } from '@/lib/onboarding';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{locale:string;academy:string}>;searchParams:Promise<{anchor?:string|string[];design?:string|string[]}>}){
 const verified=await auth.protect();const {locale,academy}=await params;if(!uuidPattern.test(academy))notFound();
 const {anchor,design}=await searchParams;
 return <ExperienceWorkspace prepared={ownerWorkspaceEnabled(process.env)} locale={locale} academy={academy} role="owner" calendar apex={design==='apex'} classMedia={localClassMediaEnabled()||stagingClassMediaAcademy()===academy}
  registerDeviceSubject={offlineRegisterPilotEnabled(process.env)?verified.userId:undefined} anchor={isCivilDay(anchor)?anchor:undefined}/>;
}
