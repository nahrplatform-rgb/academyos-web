import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import PlatformAdmissionApp from "@/components/platform/PlatformAdmissionApp";
export const dynamic="force-dynamic";
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='ar'?'قبول الأكاديمية · AcademyOS':'Academy admission · AcademyOS'};
}
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {userId}=await auth.protect();const {locale}=await params;
 return <PlatformAdmissionApp locale={locale} serverSubject={userId}/>;
}
