import type { Metadata } from 'next';
import GuardianWorkspace from '@/components/guardian-workspace';
import { auth } from '@clerk/nextjs/server';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }: {
    params: Promise<{ locale: string; academy?: string; player?: string }>;
}): Promise<Metadata> {
    const { locale } = await params;
    return { title: locale === 'ar' ? 'أولياء أمور اللاعب · AcademyOS' : 'Player Guardians · AcademyOS' };
}
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        academy?: string;
        player?: string;
    }>;
}) {
    await auth.protect();
    const p = await params;
    if ((p.academy && !uuidPattern.test(p.academy)) || (p.player && !uuidPattern.test(p.player)))
        notFound();
    return <GuardianWorkspace {...p} mode='owner'/>;
}
