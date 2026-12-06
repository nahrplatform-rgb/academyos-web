import OnboardingWorkspace from "@/components/onboarding-workspace";
import { authenticationConfigured } from "@/lib/config";
export const dynamic="force-dynamic";
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;
 if(!authenticationConfigured(process.env)){
  return (
   <main className="app-scene apex-entry-fallback" lang={locale} dir={locale==='ar'?'rtl':'ltr'}>
    <section className="apex-focus-card">
     <h1>{locale==='ar'?'الدعوات غير متاحة حالياً':'Invitations are currently unavailable'}</h1>
    </section>
   </main>
  );
 }
 return <OnboardingWorkspace locale={locale} mode="invitation"/>;
}
