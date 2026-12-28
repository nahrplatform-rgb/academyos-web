import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
import DevelopmentWorkspace from '@/components/development-workspace';
import OwnerDevelopmentApp from '@/components/owner/OwnerDevelopmentApp';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === 'ar' ? 'التطور · AcademyOS' : 'Development · AcademyOS' };
}
export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string; academy: string }>;
  searchParams: Promise<{ event?: string; player?: string; from?: string }>;
}) {
  await auth.protect();
  const p = await params, q = await searchParams;
  if (!uuidPattern.test(p.academy) || !['en', 'ar'].includes(p.locale) || (q.event !== undefined && !uuidPattern.test(q.event)) || (q.player !== undefined && !uuidPattern.test(q.player)) || Boolean(q.event) !== Boolean(q.player)) notFound();
  // The authorized assessment detail selects Trainer authoring or Owner review.
  if ((q.event && q.player) || q.from === 'trainer') return <DevelopmentWorkspace locale={p.locale} academy={p.academy} initialEvent={q.event} initialPlayer={q.player} />;
  return <OwnerDevelopmentApp locale={p.locale} academy={p.academy} initialEvent={q.event} initialPlayer={q.player} />;
}
