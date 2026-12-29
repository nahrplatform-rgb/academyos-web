import type { Metadata } from 'next';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import OwnerProgramsApp from '@/components/owner/OwnerProgramsApp';
import { uuidPattern } from '@/lib/onboarding';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: { params: Promise<{ locale: string; academy: string }> }): Promise<Metadata> {
    const { locale } = await params;
    return { title: locale === 'ar' ? 'البرامج · AcademyOS' : 'Programs · AcademyOS' };
}
export default async function Page({ params }: { params: Promise<{ locale: string; academy: string }> }) {
    await auth.protect();
    const { locale, academy } = await params;
    if (!uuidPattern.test(academy)) notFound();
    return <OwnerProgramsApp locale={locale} academy={academy} />;
}
