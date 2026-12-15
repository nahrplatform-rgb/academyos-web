import type { Metadata } from "next";
import { validateStaging, STAGING_ORIGIN } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? STAGING_ORIGIN),
  title: "AcademyOS · Staging",
  description: "Your academy, connected.",
  robots: { index: false, follow: false },
};

// Pre-paint script applies cached Apex Signature attributes and locale direction cleanly with zero SSR hydration mismatch.
const preHydrationScript = `(function(){try{
var r=document.documentElement;
var lm=/^\\/(ar|en)(?:\\/|$)/.exec(location.pathname);
if(lm){var loc=lm[1];r.lang=loc;r.dir=loc==='ar'?'rtl':'ltr';}
var raw=localStorage.getItem('academy-apex-signature-v1');
var a=raw?JSON.parse(raw):null;
var presets={signature:{theme:'light',rail:'carbon',accent:'#2656E8',chart:'#6755E7',highlight:'#D9F36B',glacier:'#9ECAED',signal:'#FF693D',glass:85,intensity:90,contrast:'Bold',material:'Liquid glass'},light:{theme:'light',rail:'light',accent:'#2656E8',chart:'#6755C8',highlight:'#D9F36B',glacier:'#9ECAED',signal:'#FF693D',glass:65,intensity:70,contrast:'Balanced',material:'Titanium'},hybrid:{theme:'light',rail:'carbon',accent:'#2656E8',chart:'#6755E7',highlight:'#D9F36B',glacier:'#9ECAED',signal:'#FF693D',glass:80,intensity:85,contrast:'Bold',material:'Liquid glass'},midnight:{theme:'dark',rail:'carbon',accent:'#8AA4FF',chart:'#A594FF',highlight:'#D9F36B',glacier:'#9ECAED',signal:'#FF886B',glass:70,intensity:80,contrast:'Bold',material:'Atmospheric'},pit:{theme:'light',rail:'carbon',accent:'#2656E8',chart:'#2656E8',highlight:'#E9D49B',glacier:'#C1CEDF',signal:'#FF693D',glass:45,intensity:80,contrast:'Bold',material:'Titanium'},hours:{theme:'dark',rail:'carbon',accent:'#A596FF',chart:'#A596FF',highlight:'#D9F36B',glacier:'#9ECAED',signal:'#FC886B',glass:85,intensity:95,contrast:'Bold',material:'Atmospheric'}};
var k=a&&Object.prototype.hasOwnProperty.call(presets,a.key)?a.key:'signature';
var base=presets[k];
var theme=a&&(a.theme==='light'||a.theme==='dark')?a.theme:base.theme;
var rail=a&&(a.rail==='light'||a.rail==='carbon')?a.rail:base.rail;
var mat=a&&['Titanium','Liquid glass','Atmospheric','Matte'].indexOf(a.material)>=0?a.material:base.material;
var con=a&&['Soft','Balanced','Bold'].indexOf(a.contrast)>=0?a.contrast:base.contrast;
var den=a&&a.density==='comfortable'?'comfortable':'compact';
r.dataset.theme=theme;
r.style.colorScheme=theme;
var b=document.body;
if(!b)return;
b.dataset.preset=k;b.dataset.material=mat;b.dataset.contrast=con;b.dataset.rail=rail;b.dataset.density=den;
b.classList.toggle('dark',theme==='dark');
b.classList.toggle('comfortable',den==='comfortable');
var hex=/^#[0-9a-f]{6}$/i;
var slots=['accent','chart','highlight','glacier','signal'];
for(var i=0;i<slots.length;i++){var s=slots[i],v=a&&hex.test(a[s]||'')?a[s]:base[s];r.style.setProperty('--'+s,v);if(v.toLowerCase()!==base[s].toLowerCase())b.setAttribute('data-custom-'+s,'');}
if(a&&hex.test(a.lilac||'')){r.style.setProperty('--lilac',a.lilac);if(a.lilac.toLowerCase()!=='#d9c8f2')b.setAttribute('data-custom-lilac','');}
if(a&&hex.test(a.champagne||'')){r.style.setProperty('--champagne',a.champagne);if(a.champagne.toLowerCase()!=='#e9d49b')b.setAttribute('data-custom-champagne','');}
var gl=a&&typeof a.glass==='number'&&isFinite(a.glass)?Math.max(0,Math.min(100,a.glass)):base.glass;
var it=a&&typeof a.intensity==='number'&&isFinite(a.intensity)?Math.max(20,Math.min(100,a.intensity)):base.intensity;
r.style.setProperty('--glass',String(gl/100));
r.style.setProperty('--intensity',it+'%');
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
