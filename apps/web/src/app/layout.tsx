import type { Metadata } from "next";
import { validateStaging, STAGING_ORIGIN } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? STAGING_ORIGIN),
  title: "AcademyOS · Staging",
  description: "Your academy, connected.",
  robots: { index: false, follow: false },
};

// Locale is public. Only the scoped workspace may paint account preferences.
const preHydrationScript = `(function(){try{
var r=document.documentElement;
var lm=/^\\/(ar|en)(?:\\/|$)/.exec(location.pathname);
if(lm){var loc=lm[1];r.lang=loc;r.dir=loc==='ar'?'rtl':'ltr';}
var pt=localStorage.getItem('academyos:ao-theme')||localStorage.getItem('academyos:po-theme');
if(pt==='dark'||pt==='light'){r.dataset.theme=pt;r.style.colorScheme=pt;}
}catch(e){}})();`;

export default function Layout({ children }: { children: React.ReactNode }) {
  validateStaging({
    ...process.env,
    APP_ENV: process.env.APP_ENV ?? "staging",
  });
  return (
    <html lang="en" suppressHydrationWarning>
      <body data-preset="signature" data-material="Liquid glass" data-contrast="Bold" data-rail="carbon" data-density="compact" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: preHydrationScript }} />
        {children}
      </body>
    </html>
  );
}
