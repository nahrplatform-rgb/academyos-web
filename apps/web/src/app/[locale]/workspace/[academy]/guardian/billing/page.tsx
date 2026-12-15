import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
import BillingWorkspace from '@/components/billing-workspace';
export const dynamic = 'force-dynamic';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? 'فواتير الأسرة · AcademyOS' : 'Family billing · AcademyOS',
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; academy: string }>;
}) {
  await auth.protect();
  const p = await params;
  if (!uuidPattern.test(p.academy) || !['en', 'ar'].includes(p.locale))
    notFound();
  return <BillingWorkspace {...p} family />;
}
