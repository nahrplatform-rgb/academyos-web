import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import ExperienceWorkspace from '@/components/experience-workspace';
import { uuidPattern } from '@/lib/onboarding';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='ar'?'تقويم المدرب · AcademyOS':'Trainer calendar · AcademyOS'};
}
export default async function Page({params}:{params:Promise<{locale:string;academy:string}>}){
 await auth.protect();const {locale,academy}=await params;if(!uuidPattern.test(academy))notFound();
 return <ExperienceWorkspace locale={locale} academy={academy} role="trainer" calendar/>;
}
