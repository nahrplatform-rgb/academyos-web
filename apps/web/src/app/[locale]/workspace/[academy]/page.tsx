import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import OnboardingWorkspace from "@/components/onboarding-workspace";
import { uuidPattern } from "@/lib/onboarding";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='ar'?'إعداد مساحة العمل · AcademyOS':'Workspace setup · AcademyOS'};
}
export default async function Page({params}:{params:Promise<{locale:string;academy:string}>}){
 await auth.protect();const {locale,academy}=await params;if(!uuidPattern.test(academy))notFound();
 return <OnboardingWorkspace key={academy} locale={locale} mode="setup" academy={academy}/>;
}
