import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import WorkspaceShell from "@/components/workspace-shell";
import { authenticationConfigured } from "@/lib/config";

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";
  return (
    <WorkspaceShell
      locale={locale}
      context={ar ? "حساب AcademyOS" : "AcademyOS account"}
      title={ar ? "تسجيل الدخول" : "Sign in"}
      homeHref={`/${locale}`}
      languageHref={`/${ar ? "en" : "ar"}/sign-in`}
      navigation={[{ href: `/${locale}`, label: ar ? "البداية" : "Overview" }]}
    >
      <section className="auth apex-auth-grid">
        <div className="apex-auth-hero">
          <div className="apex-auth-brand">
            <span className="apex-brand-mark" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/academy-mark.svg" alt="" width={20} height={20} />
            </span>
            <span>
              AcademyOS <small>APEX</small>
            </span>
          </div>
          <p className="apex-eyebrow">
            {ar ? "بوابة الدخول الموثقة" : "Verified entry"}
          </p>
          <h1>{ar ? "مرحباً بعودتك إلى مساحتك." : "Sign in to your academy."}</h1>
          <p>
            {ar
              ? "يتم منح الوصول إلى الأكاديمية والمساحات التشغيلية بعد التحقق من عضويتك ودورك المعتمد."
              : "Academy and workspace access is granted strictly through a verified membership and role."}
          </p>
          <ul className="apex-auth-points">
            <li>{ar ? "فصل كامل لصلاحيات المالك والمدرب وولي الأمر" : "Role-scoped access for owners, coaches, and guardians"}</li>
            <li>{ar ? "حماية سجل الحضور والعمليات الحساسة" : "Protected operational writes and audited membership"}</li>
          </ul>
          <Link className="apex-auth-back" href={`/${locale}`}>
            <span>{ar ? "→" : "←"}</span>
            <span>{ar ? "العودة إلى البداية" : "Back to Overview"}</span>
          </Link>
        </div>

        <div className="apex-focus-card">
          {authenticationConfigured(process.env) ? (
            <SignIn
              routing="path"
              path={`/${locale}/sign-in`}
              forceRedirectUrl={`/${locale}/workspace`}
            />
          ) : (
            <p className="notice">
              {ar ? "تسجيل الدخول غير متاح حالياً." : "Sign-in is not configured yet."}
            </p>
          )}
        </div>
      </section>
    </WorkspaceShell>
  );
}
