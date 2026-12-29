import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import PlatformPortalApp from '@/components/platform/PlatformPortalApp';
import { uuidPattern } from '@/lib/onboarding';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? 'فوترة المنصة · AcademyOS' : 'Platform billing · AcademyOS',
  };
}
export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ academy?: string | string[]; invoice?: string | string[]; from?: string | string[]; view?: string | string[]; catalogKind?: string | string[] }>;
}) {
  const { userId } = await auth.protect();
  const [{ locale }, { academy, invoice, from, view, catalogKind }] = await Promise.all([params, searchParams]);
  if (!['en', 'ar'].includes(locale)) notFound();
  if (academy !== undefined && (typeof academy !== 'string' || !uuidPattern.test(academy))) notFound();
  if (invoice !== undefined && (!academy || typeof invoice !== 'string' || !uuidPattern.test(invoice))) notFound();
  const returnSection = typeof from === 'string' && [
    'overview', 'academies', 'customers', 'payment-review', 'claims', 'invoices', 'finance', 'catalog', 'demos-audit', 'demos', 'audit', 'admission',
  ].includes(from) ? from : undefined;
  const initialSelectedMode = academy
    ? returnSection === 'academies' && view !== 'billing' ? 'summary' : 'billing'
    : undefined;
  const initialCatalogKind = catalogKind === 'addon' || catalogKind === 'plan' ? catalogKind : undefined;
  return <PlatformPortalApp locale={locale} initialAcademy={typeof academy === 'string' ? academy : undefined}
    initialInvoice={typeof invoice === 'string' ? invoice : undefined}
    initialSelectedMode={initialSelectedMode} initialCatalogKind={initialCatalogKind} returnSection={returnSection} serverSubject={userId} />;
}
