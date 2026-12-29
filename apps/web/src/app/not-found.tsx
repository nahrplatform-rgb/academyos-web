import Link from "next/link";

export default function NotFound() {
  return (
    <main className="app-scene apex-entry-fallback">
      <section className="apex-focus-card" style={{ width: 'min(540px, 100%)', textAlign: 'center', justifyItems: 'center' }}>
        <div className="apex-brand-mark" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/academy-mark.svg" alt="" width={18} height={18} />
        </div>
        <span className="apex-role-badge">404</span>
        <h1>Page not found · الصفحة غير موجودة</h1>
        <p className="apex-lede" style={{ fontSize: '14px', marginBlockEnd: '4px' }}>
          The requested workspace page is unavailable or has moved. · الصفحة المطلوبة غير متاحة أو تم نقلها.
        </p>
        <Link className="button apex-cta" href="/en">
          AcademyOS
        </Link>
      </section>
    </main>
  );
}
