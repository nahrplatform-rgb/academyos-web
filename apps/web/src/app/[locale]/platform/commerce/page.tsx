import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import PlatformCommerceWorkspace from '@/components/platform-commerce-workspace';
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
  searchParams: Promise<{ academy?: string | string[]; invoice?: string | string[] }>;
}) {
  const { userId } = await auth.protect();
  const [{ locale }, { academy, invoice }] = await Promise.all([params, searchParams]);
  if (!['en', 'ar'].includes(locale)) notFound();
  if (academy !== undefined && (typeof academy !== 'string' || !uuidPattern.test(academy))) notFound();
  if (invoice !== undefined && (!academy || typeof invoice !== 'string' || !uuidPattern.test(invoice))) notFound();
  return <PlatformCommerceWorkspace locale={locale} view="platform" initialAcademy={academy} initialInvoice={invoice} serverSubject={userId} />;
}
