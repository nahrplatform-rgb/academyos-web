import { authenticationConfigured } from '@/lib/config';
import TrainerWorkspace from '@/components/trainer-workspace';
import { notFound } from 'next/navigation';
import { uuidPattern } from '@/lib/onboarding';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        academy?: string;
    }>;
}) {
    const p = await params;
    if (!authenticationConfigured(process.env)) {
        return (
            <main className="app-scene apex-entry-fallback" lang={p.locale} dir={p.locale === 'ar' ? 'rtl' : 'ltr'}>
                <section className="apex-focus-card">
                    <h1>{p.locale === 'ar' ? 'الدعوات غير متاحة حالياً' : 'Invitations are currently unavailable'}</h1>
                </section>
            </main>
        );
    }
    if ((p.academy && !uuidPattern.test(p.academy)))
        notFound();
    return <TrainerWorkspace {...p} mode='invitation'/>;
}
