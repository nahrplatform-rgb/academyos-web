'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/controls';

export default function WorkspaceRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ locale?: string; academy?: string }>();
  const locale = params?.locale === 'ar' ? 'ar' : 'en';
  const ar = locale === 'ar';
  const academy =
    typeof params?.academy === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
      params.academy,
    )
      ? params.academy
      : null;
  const homeHref = academy
    ? `/${locale}/workspace/${academy}/home`
    : `/${locale}/workspace`;

  return (
    <div className="workspace-panes skeleton-panes">
      <div className="workspace-center">
        <section className="journey-card" role="alert">
          <p className="eyebrow">
            {ar ? 'مساحة العمل' : 'WORKSPACE'}
          </p>
          <h1>
            {ar
              ? 'تعذر تحميل هذا العرض الآن'
              : 'This view could not be loaded right now'}
          </h1>
          <p className="sub">
            {ar
              ? 'لم تتغير أي بيانات محفوظة. أعد المحاولة أو عد إلى صفحة اليوم.'
              : 'No saved data was changed. Try loading this view again or return to Today.'}
          </p>
          <div className="journey-actions">
            <Button type="button" variant="primary" onClick={() => reset()}>
              {ar ? 'إعادة المحاولة' : 'Try again'}
            </Button>
            <Link className="btn" href={homeHref}>
              {ar ? 'العودة إلى اليوم' : 'Back to Today'}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
