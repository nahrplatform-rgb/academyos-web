import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
import TrainerCompensationWorkspace from '@/components/trainer-compensation-workspace';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: locale === 'ar' ? 'مستحقات المدربين · AcademyOS' : 'Trainer earnings · AcademyOS',
  };
}
export default async function Page({ params }: { params: Promise<{ locale: string; academy: string }> }) {
  await auth.protect();
  const props = await params;
  if (!uuidPattern.test(props.academy) || !['en', 'ar'].includes(props.locale)) notFound();
  return <TrainerCompensationWorkspace {...props} />;
}
