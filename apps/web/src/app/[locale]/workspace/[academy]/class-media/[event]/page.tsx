import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import ClassMediaWorkspace from '@/components/class-media-workspace';
import { localClassMediaEnabled, stagingClassMediaAcademy } from '@/lib/class-media-store';
import { uuidPattern } from '@/lib/onboarding';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: {
  params: Promise<{ locale: string; academy: string; event: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === 'ar' ? 'صور الحصة · AcademyOS' : 'Class Media · AcademyOS' };
}

export default async function Page({ params, searchParams }: {
  params: Promise<{ locale: string; academy: string; event: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const props = await params;
  const hosted = stagingClassMediaAcademy() === props.academy;
  if (!localClassMediaEnabled() && !hosted) notFound();
  await auth.protect();
  if (!['en', 'ar'].includes(props.locale) || !uuidPattern.test(props.academy) || !uuidPattern.test(props.event)) notFound();
  return <ClassMediaWorkspace {...props} chunkedUploads={hosted} fromGallery={(await searchParams).from === 'gallery'} />;
}
