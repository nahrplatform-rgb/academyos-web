"use client";

import Link from "next/link";
import { useLocale } from "@/components/locale-context";

export default function LocaleNotFound() {
  const locale = useLocale();
  const arabic = locale === "ar";

  return (
    <main className="app-scene apex-entry-fallback" lang={locale} dir={arabic ? "rtl" : "ltr"}>
      <section className="apex-focus-card" style={{ width: 'min(540px, 100%)', textAlign: 'center', justifyItems: 'center' }}>
        <div className="apex-brand-mark" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/academy-mark.svg" alt="" width={18} height={18} />
        </div>
        <span className="apex-role-badge">404</span>
        <h1>{arabic ? "الصفحة غير موجودة" : "Page not found"}</h1>
        <p className="apex-lede" style={{ fontSize: '14px', marginBlockEnd: '4px' }}>
          {arabic ? "الصفحة المطلوبة غير متاحة أو تم نقلها." : "The requested workspace page is unavailable or has moved."}
        </p>
        <Link className="button apex-cta" href={`/${locale}`}>
          AcademyOS
        </Link>
      </section>
    </main>
  );
}
