import { ClerkProvider } from "@clerk/nextjs";
import { arSA } from "@clerk/localizations";
import RegisterAccountBoundary from "@/components/register-account-boundary";
import LocaleProvider from "@/components/locale-context";
import {
  authenticationConfigured,
  offlineRegisterPilotEnabled,
  ownerWorkspaceEnabled,
} from "@/lib/config";
import { notFound } from "next/navigation";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!["en", "ar"].includes(locale)) notFound();
  const dir = locale === "ar" ? "rtl" : "ltr";
  const content = (
    <LocaleProvider locale={locale as "en" | "ar"}>
      <div lang={locale} dir={dir}>{children}</div>
    </LocaleProvider>
  );
  if (!authenticationConfigured(process.env)) return content;
  const localization = locale === "ar"
    ? {
        ...arSA,
        formFieldInputPlaceholder__emailAddress: "أدخل عنوان بريدك الإلكتروني",
        formFieldInputPlaceholder__emailAddress_username: "أدخل بريدك الإلكتروني أو اسم المستخدم",
        formFieldInputPlaceholder__password: "أدخل كلمة المرور",
      }
    : undefined;
  return (
    <ClerkProvider
      localization={localization}
      appearance={{
        variables: {
          colorPrimary: "var(--primary)",
          colorPrimaryForeground: "var(--primary-ink)",
          colorBackground: "var(--surface)",
          colorForeground: "var(--ink)",
          colorInput: "var(--canvas)",
          colorInputForeground: "var(--ink)",
          colorMutedForeground: "var(--muted)",
          colorDanger: "var(--error)",
          borderRadius: "7px",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, Tahoma, sans-serif',
          fontSize: "15px",
        },
      }}
    >
      <RegisterAccountBoundary
        locale={locale}
        enabled={offlineRegisterPilotEnabled(process.env)}
        workspaceEnabled={ownerWorkspaceEnabled(process.env)}
      >
        {content}
      </RegisterAccountBoundary>
    </ClerkProvider>
  );
}
