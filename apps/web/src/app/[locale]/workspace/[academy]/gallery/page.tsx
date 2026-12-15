import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import ClassMediaGallery from '@/components/class-media-gallery';
import { localClassMediaEnabled, stagingClassMediaAcademy } from '@/lib/class-media-store';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; academy: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === 'ar' ? 'المعرض · AcademyOS' : 'Gallery · AcademyOS' };
}

export default async function Page({ params }: { params: Promise<{ locale: string; academy: string }> }) {
  const props = await params;
  if (!['en', 'ar'].includes(props.locale) ||
      (!localClassMediaEnabled() && stagingClassMediaAcademy() !== props.academy)) notFound();
  await auth.protect();
  return <ClassMediaGallery {...props} />;
}
