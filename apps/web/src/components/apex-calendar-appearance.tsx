'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

type Theme = 'light' | 'dark';
type Settings = { key: keyof typeof presets; theme: Theme; rail: 'light' | 'carbon'; material: string; contrast: string; density: 'compact' | 'comfortable'; glass: number; intensity: number; accent: string; chart: string; highlight: string; glacier: string; signal: string; lilac: string; champagne: string };
const presets = {
  signature: { name: 'Apex Signature', theme: 'light', rail: 'carbon', accent: '#2656E8', chart: '#6755E7', highlight: '#D9F36B', glacier: '#9ECAED', signal: '#FF693D', glass: 85, intensity: 90, contrast: 'Bold', material: 'Liquid glass' },
  light: { name: 'Apex Light', theme: 'light', rail: 'light', accent: '#2656E8', chart: '#6755C8', highlight: '#D9F36B', glacier: '#9ECAED', signal: '#FF693D', glass: 65, intensity: 70, contrast: 'Balanced', material: 'Titanium' },
  hybrid: { name: 'Apex Hybrid', theme: 'light', rail: 'carbon', accent: '#2656E8', chart: '#6755E7', highlight: '#D9F36B', glacier: '#9ECAED', signal: '#FF693D', glass: 80, intensity: 85, contrast: 'Bold', material: 'Liquid glass' },
  midnight: { name: 'Apex Midnight', theme: 'dark', rail: 'carbon', accent: '#8AA4FF', chart: '#A594FF', highlight: '#D9F36B', glacier: '#9ECAED', signal: '#FF886B', glass: 70, intensity: 80, contrast: 'Bold', material: 'Atmospheric' },
  pit: { name: 'Pit Lane', theme: 'light', rail: 'carbon', accent: '#2656E8', chart: '#2656E8', highlight: '#E9D49B', glacier: '#C1CEDF', signal: '#FF693D', glass: 45, intensity: 80, contrast: 'Bold', material: 'Titanium' },
  hours: { name: 'After Hours', theme: 'dark', rail: 'carbon', accent: '#A596FF', chart: '#A596FF', highlight: '#D9F36B', glacier: '#9ECAED', signal: '#FC886B', glass: 85, intensity: 95, contrast: 'Bold', material: 'Atmospheric' },
} as const;
type Color = 'accent' | 'chart' | 'highlight' | 'signal' | 'glacier' | 'lilac' | 'champagne';
const colors: [Color, string, string][] = [['accent', 'Cobalt', 'كوبالت'], ['chart', 'Ultraviolet', 'بنفسجي'], ['highlight', 'Acid lime', 'ليموني'], ['signal', 'Signal orange', 'برتقالي'], ['glacier', 'Glacier', 'جليدي'], ['lilac', 'Lilac', 'ليلكي'], ['champagne', 'Champagne', 'شمبانيا']];
const defaults = (key: keyof typeof presets): Settings => ({ ...presets[key], key, density: 'compact', lilac: '#D9C8F2', champagne: '#E9D49B' });
function clean(value: unknown): Settings {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const key = typeof raw.key === 'string' && Object.prototype.hasOwnProperty.call(presets, raw.key) ? raw.key as keyof typeof presets : 'signature';
  const result = defaults(key);
  for(const [color] of colors) if(typeof raw[color] === 'string' && /^#[\da-f]{6}$/i.test(raw[color] as string)) result[color] = raw[color] as string;
  if(raw.theme === 'light' || raw.theme === 'dark') result.theme = raw.theme;
  if(raw.rail === 'light' || raw.rail === 'carbon') result.rail = raw.rail;
  if(raw.density === 'compact' || raw.density === 'comfortable') result.density = raw.density;
  if(typeof raw.material === 'string' && ['Titanium', 'Liquid glass', 'Atmospheric', 'Matte'].includes(raw.material)) result.material = raw.material;
  if(typeof raw.contrast === 'string' && ['Soft', 'Balanced', 'Bold'].includes(raw.contrast)) result.contrast = raw.contrast;
  for(const field of ['glass', 'intensity'] as const) if(typeof raw[field] === 'number' && Number.isFinite(raw[field])) result[field] = Math.max(field === 'glass' ? 0 : 20, Math.min(100, raw[field] as number));
  return result;
}
type Personal = { id: string; name: string; settings: Settings };
export function useApexAppearance(scope: string, active: boolean) {
  const [settings, setSettings] = useState<Settings>(() => defaults('signature'));
  const [personal, setPersonal] = useState<Personal[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [readyScope, setReadyScope] = useState('');
  const [storageError, setStorageError] = useState(false);
  // Hydrate browser-only storage after mount and whenever the identity scope changes.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setReadyScope(''); setSelected(null); setStorageError(false);
    if(!active || !scope) { setSettings(defaults('signature')); setPersonal([]); return; }
    try {
      const raw = JSON.parse(sessionStorage.getItem(`apex-appearance:${scope}`) || '{}');
      setSettings(clean(raw.settings));
      setPersonal(Array.isArray(raw.personal) ? raw.personal.filter((p: Personal) => p && typeof p.id === 'string' && typeof p.name === 'string').slice(0, 24).map((p: Personal) => ({ id: p.id, name: p.name.slice(0, 45), settings: clean(p.settings) })) : []);
    } catch { setSettings(defaults('signature')); setPersonal([]); setStorageError(true); }
    setReadyScope(scope);
  }, [scope, active]);
  useEffect(() => {
    if(!active || !scope || readyScope !== scope) return;
    try { sessionStorage.setItem(`apex-appearance:${scope}`, JSON.stringify({ settings, personal })); setStorageError(false); } catch { setStorageError(true); }
  }, [settings, personal, scope, active, readyScope]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const presentation = { 'data-ax-theme': settings.theme, 'data-ax-density': settings.density, 'data-ax-rail': settings.rail, 'data-ax-material': settings.material, 'data-ax-contrast': settings.contrast, style: { '--ax-accent': settings.accent, '--ax-chart': settings.chart, '--ax-highlight': settings.highlight, '--ax-glacier': settings.glacier, '--ax-signal': settings.signal, '--ax-lilac': settings.lilac, '--ax-champagne': settings.champagne, '--ax-glass-strength': settings.glass / 100, '--ax-accent-intensity': `${settings.intensity}%` } as CSSProperties };
  return { settings, theme: settings.theme, toggleTheme: () => setSettings(s => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' })), presentation, setSettings, personal, setPersonal, selected, setSelected, storageError };
}
type Appearance = ReturnType<typeof useApexAppearance>;
export function ApexAppearanceStudio({ locale, appearance }: { locale: string; appearance: Appearance }) {
  const ar = locale.toLowerCase().startsWith('ar');
  const t = (en: string, arabic: string) => ar ? arabic : en;
  const { settings: s, setSettings, personal, setPersonal, selected, setSelected } = appearance;
  const [open, setOpen] = useState(false); const [name, setName] = useState(''); const [notice, setNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null); const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { const el = dialog.current; if(!el) return; if(open && !el.open) el.showModal(); else if(!open && el.open) el.close(); }, [open]);
  const patch = (change: Partial<Settings>) => setSettings(previous => ({ ...previous, ...change }));
  const choose = (label: string, options: [string, string][], value: string, action: (v: string) => void) => <div>
    <label>
      {label}
    </label>
    <div className="ax-appearance-choice">
      {options.map(([v, l]) => <button type="button" key={v} aria-pressed={value === v} onClick={() => action(v)}>
        {l}
      </button>)}
    </div>
  </div>;
  const save = () => { const trimmed = name.trim(); if(!trimmed) { setNotice(t('Enter a name for this appearance.', 'أدخل اسماً للمظهر.')); return; } if(personal.length >= 24) { setNotice(t('Maximum 24 appearances.', 'الحد الأقصى ٢٤ مظهراً.')); return; } const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`; setPersonal([...personal, { id, name: trimmed, settings: { ...s } }]); setSelected(id); setName(''); setNotice(t('Appearance saved.', 'تم حفظ المظهر.')); };
  return <>
    <button ref={trigger} type="button" className="ax-appearance-trigger" onClick={() => setOpen(true)} aria-label={t('Appearance studio', 'استوديو المظهر')} title={t('Appearance studio', 'استوديو المظهر')}>☼</button>
    <dialog ref={dialog} className="ax-appearance-dialog" aria-labelledby="ax-appearance-heading" dir={ar ? 'rtl' : 'ltr'} onCancel={() => setOpen(false)} onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      <header className="ax-appearance-head">
        <div>
          <div className="ax-appearance-kicker">● &nbsp;APEX / {t('PERSONALIZE', 'تخصيص')}
          </div>
          <h2 id="ax-appearance-heading">
            {t('Appearance studio', 'استوديو المظهر')}
          </h2>
          <p>
            {t('Make the workspace yours.', 'اجعل مساحة العمل بطابعك.')}
          </p>
        </div>
        <button type="button" className="ax-appearance-close" onClick={() => setOpen(false)} aria-label={t('Close appearance', 'إغلاق المظهر')}>×</button>
      </header>
      <div className="ax-appearance-body">
        <div className="ax-appearance-preview">
          <div>
            <small>
              {t('LIVE APPEARANCE', 'المظهر المباشر')}
            </small>
            <strong>
              {presets[s.key].name}
            </strong>
            <span>
              {s.theme === 'dark' ? t('Midnight', 'داكن') : t('Light', 'فاتح')} · {s.material} · {s.contrast}
            </span>
            <div className="ax-appearance-swatches">
              {colors.map(([c]) => <i key={c} style={{ background: s[c] }} />)}
            </div>
          </div>
          <div className="ax-appearance-demo">
            <b>••• &nbsp; AcademyOS</b>
            <div>
              <aside>▰<br />▪<br />▪<br />▪</aside>
              <article>
                <small>Sessions</small>
                <strong>24</strong>
                <span>▂ ▄ ▃ ▆ ▇</span>
              </article>
              <article>
                <small>Attendance</small>
                <strong>92%</strong>
              </article>
            </div>
          </div>
        </div>
        <section>
          <div className="ax-appearance-title">
            <h3>
              {t('Presets', 'الإعدادات الجاهزة')}
            </h3>
            <span>
              {t('6 curated appearances', '٦ مظاهر مختارة')}
            </span>
          </div>
          <div className="ax-appearance-presets">
            {(Object.keys(presets) as (keyof typeof presets)[]).map((key, i) => {
              const p = presets[key]; return <button type="button" aria-pressed={s.key === key} key={key} onClick={() => { setSettings(defaults(key)); setSelected(null); }}>
                <div className="ax-appearance-art" style={{ background: p.theme === 'dark' ? '#252a3b' : '#e8ebf1' }}>
                  <i style={{ background: p.rail === 'carbon' ? '#202332' : '#fff' }} />
                  <i style={{ background: p.accent }} />
                  <i style={{ background: p.highlight }} />
                  <i style={{ background: p.chart }} />
                </div>
                <b>
                  {p.name} {s.key === key ? '✓' : ''}
                </b>
                <small>
                  {[t('Your benchmark', 'مرجعك'), t('Clean & quiet', 'هادئ'), t('Mixed contrast', 'تباين مختلط'), t('Cinematic', 'سينمائي'), t('Industrial', 'صناعي'), t('Electric', 'حيوي')][i]}
                </small>
              </button>;
            })}

          </div>
        </section>
        <section>
          <div className="ax-appearance-title">
            <h3>
              {t('Materials & contrast', 'الخامات والتباين')}
            </h3>
            <span>
              {t('Live on your workspace', 'مباشر على مساحة العمل')}
            </span>
          </div>
          <div className="ax-appearance-materials">
            {['Titanium', 'Liquid glass', 'Atmospheric', 'Matte'].map((m, i) => <button type="button" key={m} aria-pressed={s.material === m} onClick={() => patch({ material: m })}>
              <i data-material={m} />
              {ar ? ['تيتانيوم', 'زجاج سائل', 'أجواء', 'مطفي'][i] : m}
            </button>)}
          </div>
          <div className="ax-appearance-pair">
            {choose(t('Appearance', 'المظهر'), [['light', t('Light', 'فاتح')], ['dark', t('Dark', 'داكن')]], s.theme, v => patch({ theme: v as Theme }))}{choose(t('Contrast', 'التباين'), [['Soft', t('Soft', 'ناعم')], ['Balanced', t('Balanced', 'متوازن')], ['Bold', t('Bold', 'قوي')]], s.contrast, v => patch({ contrast: v }))}
          </div>
          {(['glass', 'intensity'] as const).map(field => <div className="ax-appearance-range" key={field}>
            <label htmlFor={`ax-${field}`}>
              {field === 'glass' ? t('Glass strength', 'قوة الزجاج') : t('Accent intensity', 'شدة اللون')} <strong>
                {s[field]}%</strong>
            </label>
            <input id={`ax-${field}`} type="range" min={field === 'glass' ? 0 : 20} max="100" step="5" value={s[field]} onChange={e => patch({ [field]: Number(e.target.value) })} />
            <div>
              <span>
                {field === 'glass' ? t('Solid', 'صلب') : t('Restrained', 'هادئ')}
              </span>
              <span>
                {field === 'glass' ? t('Translucent', 'شفاف') : t('Expressive', 'حيوي')}
              </span>
            </div>
          </div>)}
        </section>
        <section>
          <div className="ax-appearance-title">
            <h3>
              {t('Color lab', 'مختبر الألوان')}
            </h3>
            <button type="button" className="ax-appearance-link" onClick={() => { const d = defaults(s.key); setSettings(prev => ({ ...prev, ...Object.fromEntries(colors.map(([c]) => [c, d[c]])) })); }}>
              {t('Reset colors', 'إعادة الألوان')}
            </button>
          </div>
          <p className="ax-appearance-note">
            {t('Select a swatch to edit its color. Error, warning and success states stay unchanged.', 'اختر لوناً لتعديله. تبقى ألوان الخطأ والتحذير والنجاح كما هي.')}
          </p>
          <div className="ax-appearance-colors">
            {colors.map(([c, en, arabic]) => <label key={c}>
              <span style={{ background: s[c] }}>
                <input type="color" value={s[c]} aria-label={t(en, arabic)} onChange={e => patch({ [c]: e.target.value })} />
              </span>
              <b>
                {t(en, arabic)}
              </b>
              <small>
                {s[c].toUpperCase()}
              </small>
            </label>)}
          </div>
        </section>
        <section>
          <div className="ax-appearance-title">
            <h3>
              {t('Workspace feel', 'طابع مساحة العمل')}
            </h3>
          </div>
          <div className="ax-appearance-pair">
            {choose(t('Density', 'الكثافة'), [['compact', t('Compact', 'مضغوط')], ['comfortable', t('Comfortable', 'مريح')]], s.density, v => patch({ density: v as Settings['density'] }))}{choose(t('Navigation', 'التنقل'), [['light', t('Light', 'فاتح')], ['carbon', t('Carbon', 'كربون')]], s.rail, v => patch({ rail: v as Settings['rail'] }))}
          </div>
        </section>
        <section>
          <div className="ax-appearance-title">
            <h3>
              {t('My appearances', 'مظاهري')}
            </h3>
            <span>
              {t('In this session', 'في هذه الجلسة')}
            </span>
          </div>
          <div className="ax-appearance-personal">
            {personal.length ? personal.map(p => <div key={p.id} data-selected={p.id === selected}>
              <button type="button" onClick={() => { setSettings(clean(p.settings)); setSelected(p.id); }}>
                <i style={{ background: p.settings.accent }} />
                <span>
                  <b>
                    {p.name}
                  </b>
                  <small>
                    {presets[p.settings.key].name} · {p.settings.material}
                  </small>
                </span>
              </button>
              <button type="button" aria-label={`${t('Delete', 'حذف')} ${p.name}`} onClick={() => { setPersonal(personal.filter(x => x.id !== p.id)); if(selected === p.id) setSelected(null); }}>×</button>
            </div>) : <p>
              {t('No personal appearances yet. Save your favorite combination below.', 'لا توجد مظاهر محفوظة بعد. احفظ مجموعتك المفضلة أدناه.')}
            </p>}
          </div>
          <div className="ax-appearance-save">
            <input value={name} maxLength={45} aria-label={t('Appearance name', 'اسم المظهر')} placeholder={t('Name your appearance', 'اسم المظهر')} onChange={e => setName(e.target.value)} />
            <button type="button" onClick={save}>
              {t('Save new', 'حفظ جديد')}
            </button>
          </div>
          {selected && <button type="button" className="ax-appearance-link" onClick={() => { setPersonal(personal.map(p => p.id === selected ? { ...p, settings: { ...s } } : p)); setNotice(t('Appearance updated.', 'تم تحديث المظهر.')); }}>
            {t('Update selected appearance', 'تحديث المظهر المحدد')}
          </button>}<p className="ax-appearance-note" role="status">
            {appearance.storageError ? t('Browser storage unavailable.', 'التخزين غير متاح في المتصفح.') : notice}
          </p>
        </section>
      </div>
      <footer className="ax-appearance-footer">
        <button type="button" className="ax-appearance-link" onClick={() => { setSettings(defaults('signature')); setSelected(null); setNotice(t('Signature restored.', 'تمت استعادة المظهر الأصلي.')); }}>
          {t('Reset to Signature', 'استعادة Signature')}
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          {t('Done', 'تم')}
        </button>
      </footer>
    </dialog>
  </>;
}
