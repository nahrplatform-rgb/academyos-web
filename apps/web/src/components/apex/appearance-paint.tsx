import { ALL_PRESETS, appearanceStorageKey } from '../../lib/apex-appearance-schema';

// Only the static preset table enters executable text. The authenticated
// layout supplies the lookup key as a React-escaped attribute.
const paint = `(function(){try{
var r=document.documentElement;
var raw=localStorage.getItem(document.currentScript.dataset.appearanceKey);
var a=raw?JSON.parse(raw).activeAppearance:null;
var presets=${JSON.stringify(ALL_PRESETS)};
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
var accent=r.style.getPropertyValue('--accent');
if(!a||!a.customAccent){
  if(theme==='dark'&&['signature','light','hybrid','pit'].includes(k))accent='#8AA4FF';
  if(theme==='light'&&['midnight','hours'].includes(k))accent='#5746C7';
}
r.style.setProperty('--accent',accent);
var rgb=accent.slice(1).match(/../g).map(function(pair){var n=parseInt(pair,16)/255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4)});
r.style.setProperty('--accent-ink',rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#000000':'#FFFFFF');
var gl=a&&typeof a.glass==='number'&&isFinite(a.glass)?Math.max(0,Math.min(100,a.glass)):base.glass;
var it=a&&typeof a.intensity==='number'&&isFinite(a.intensity)?Math.max(20,Math.min(100,a.intensity)):base.intensity;
r.style.setProperty('--glass',String(gl/100));
r.style.setProperty('--intensity',it+'%');
}catch(e){}})();`;

export function AppearancePaint({ subject }: { subject: string }) {
  return <script data-appearance-key={appearanceStorageKey(subject)} dangerouslySetInnerHTML={{ __html: paint }} />;
}
