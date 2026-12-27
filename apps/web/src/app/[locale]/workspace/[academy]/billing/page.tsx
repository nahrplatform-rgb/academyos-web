import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
import OwnerBillingApp from '@/components/owner/OwnerBillingApp';
export const dynamic = 'force-dynamic';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? 'فواتير الأكاديمية · AcademyOS' : 'Academy billing · AcademyOS',
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; academy: string }>;
  searchParams: Promise<{ player?: string; section?: string }>;
}) {
  await auth.protect();
  const p = await params;
  const query = await searchParams;
  if (!uuidPattern.test(p.academy) || !['en', 'ar'].includes(p.locale))
    notFound();
  const section = ['fees', 'bills', 'receipts', 'corrections', 'reconcile'].includes(query.section ?? '')
    ? (query.section as 'fees' | 'bills' | 'receipts' | 'corrections' | 'reconcile')
    : 'fees';
  return <OwnerBillingApp {...p} initialPlayer={query.player && uuidPattern.test(query.player) ? query.player : undefined} section={section} />;
}
