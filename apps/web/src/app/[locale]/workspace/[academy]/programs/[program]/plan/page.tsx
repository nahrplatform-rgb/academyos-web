import type{Metadata}from'next';import{auth}from'@clerk/nextjs/server';import{notFound}from'next/navigation';import ProgramPlanningWorkspace from'@/components/program-planning-workspace';import{uuidPattern}from'@/lib/onboarding';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{locale:string;academy:string;program:string}>}):Promise<Metadata>{const{locale}=await params;return{title:locale==='ar'?'تخطيط البرنامج · AcademyOS':'Program Planning · AcademyOS'};}
export default async function Page({params}:{params:Promise<{locale:string;academy:string;program:string}>}){await auth.protect();const p=await params;if(!uuidPattern.test(p.academy)||!uuidPattern.test(p.program))notFound();return <ProgramPlanningWorkspace {...p}/>;}
