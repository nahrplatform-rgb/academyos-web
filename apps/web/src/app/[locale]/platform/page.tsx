import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import OnboardingWorkspace from "@/components/onboarding-workspace";
import { ToastProvider } from "@/components/ui/toast";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='ar'?'قبول الأكاديمية · AcademyOS':'Academy admission · AcademyOS'};
}
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {userId}=await auth.protect();const {locale}=await params;
 return (
  <ToastProvider locale={locale}>
   <ConfirmDialogProvider locale={locale}>
    <OnboardingWorkspace locale={locale} mode="platform" serverSubject={userId}/>
   </ConfirmDialogProvider>
  </ToastProvider>
 );
}
