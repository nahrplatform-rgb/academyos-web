import type {Metadata} from 'next';
import {auth}from'@clerk/nextjs/server';
import {notFound}from'next/navigation';
import CorrectionWorkspace from '@/components/correction-workspace';
import OwnerAttendanceHubApp from'@/components/owner/OwnerAttendanceHubApp';
import {uuidPattern}from'@/lib/onboarding';
export const dynamic='force-dynamic';
export async function generateMetadata({params}:{params:Promise<{locale:string;academy:string}>}):Promise<Metadata>{
 const {locale}=await params;
 return {title:locale==='ar'?'تصحيحات الحضور · AcademyOS':'Attendance Corrections · AcademyOS'};
}
export default async function Page({params,searchParams}:{params:Promise<{locale:string;academy:string}>;searchParams:Promise<{event?:string;player?:string;request?:string}>}){
 await auth.protect();
 const p=await params,q=await searchParams;
 const valid=(value:unknown)=>typeof value==='string'&&uuidPattern.test(value);
 if(!valid(p.academy)||q.event!==undefined&&!valid(q.event)
   ||q.player!==undefined&&(!q.event||!valid(q.player))
   ||q.request!==undefined&&(!q.event||q.player!==undefined||!valid(q.request)))notFound();
 if(q.event) return <CorrectionWorkspace locale={p.locale} academy={p.academy} event={q.event} player={q.player} initialRequest={q.request}/>;
 return <OwnerAttendanceHubApp locale={p.locale} academy={p.academy} initialTab="corrections"/>;
}
