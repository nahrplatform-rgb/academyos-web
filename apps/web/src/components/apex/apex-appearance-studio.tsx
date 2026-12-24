'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ALL_PRESETS,
  COLOR_SLOTS,
  type useApexAppearance,
  type AppearanceContrast,
  type AppearanceDensity,
  type AppearanceMaterial,
  type AppearancePreset,
  type AppearancePresetKey,
  type AppearanceRail,
  type AppearanceTheme,
  type ColorSlotKey,
} from '../../lib/apex-appearance';

export interface ApexAppearanceStudioProps {
  locale: string;
  open: boolean;
  onClose: () => void;
  studio: ReturnType<typeof useApexAppearance>;
}

const PRESET_ORDER: readonly AppearancePresetKey[] = [
  'signature',
  'light',
  'hybrid',
  'midnight',
  'pit',
  'hours',
];

const MATERIALS: readonly AppearanceMaterial[] = [
  'Titanium',
  'Liquid glass',
  'Atmospheric',
  'Matte',
];

const CONTRASTS: readonly AppearanceContrast[] = ['Soft', 'Balanced', 'Bold'];
const THEMES: readonly AppearanceTheme[] = ['light', 'dark'];
const DENSITIES: readonly AppearanceDensity[] = ['compact', 'comfortable'];
const RAILS: readonly AppearanceRail[] = ['light', 'carbon'];

function PresetThumb({ preset }: { preset: AppearancePreset }) {
  const style = {
    '--tbg': preset.theme === 'dark' ? '#252a39' : '#e6e9f0',
    '--tpaper': preset.theme === 'dark' ? '#373c4d' : '#fff',
    '--trail': preset.rail === 'carbon' ? '#191c26' : '#fff',
    '--ta': preset.accent,
    '--tc': preset.chart,
    '--th': preset.highlight,
    '--tg': preset.glacier,
  } as CSSProperties;

  return (
    <span className="preset-art" style={style} aria-hidden="true">
      <i className="pa-rail" />
      <i className="pa-top" />
      <i className="pa-hero">
        <b />
        <b />
        <b />
        <b />
      </i>
      <i className="pa-kpi" />
      <i className="pa-table" />
      <i className="pa-side" />
    </span>
  );
}

export function ApexAppearanceStudio({
  locale,
  open,
  onClose,
  studio,
}: ApexAppearanceStudioProps) {
  const ar = locale === 'ar';
  const titleId = useId();
  const glassId = useId();
  const intensityId = useId();
  const studioRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const {
    appearance,
    sync,
    retryAccount,
    storageFailed,
    savedAppearances,
    activeSavedId,
    setAppearance,
    selectPreset,
    resetPreset,
    restoreSignature,
    resetColors,
    loadSavedAppearance,
    saveNewAppearance,
    updateSavedAppearance,
    deleteSavedAppearance,
  } = studio;

  const [draftName, setDraftName] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleClose = useCallback(() => {
    setConfirmDeleteId(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        handleClose();
        return;
      }
      if (event.key === 'Tab' && studioRef.current) {
        const focusable = Array.from(
          studioRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', onKeyDown, true);
      const target = previousFocusRef.current;
      if (target && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    };
  }, [open, handleClose]);

  if (!open) return null;

  const presetInfo: Record<
    AppearancePresetKey,
    { name: string; subtitle: string }
  > = {
    signature: {
      name: 'Apex Signature',
      subtitle: ar ? 'معيارك الأساسي' : 'Your benchmark',
    },
    light: {
      name: ar ? 'Apex الفاتح' : 'Apex Light',
      subtitle: ar ? 'نقي وهادئ' : 'Clean & quiet',
    },
    hybrid: {
      name: ar ? 'Apex الهجين' : 'Apex Hybrid',
      subtitle: ar ? 'تباين متوازن' : 'Mixed contrast',
    },
    midnight: {
      name: ar ? 'Apex الليلي' : 'Apex Midnight',
      subtitle: ar ? 'سينمائي' : 'Cinematic',
    },
    pit: {
      name: 'Pit Lane',
      subtitle: ar ? 'صناعي' : 'Industrial',
    },
    hours: {
      name: 'After Hours',
      subtitle: ar ? 'إضاءة ليلية' : 'Electric',
    },
  };

  const materialLabels: Record<AppearanceMaterial, string> = {
    Titanium: ar ? 'تيتانيوم' : 'Titanium',
    'Liquid glass': ar ? 'زجاج سائل' : 'Liquid glass',
    Atmospheric: ar ? 'جوي' : 'Atmospheric',
    Matte: ar ? 'مطفي' : 'Matte',
  };

  const contrastLabels: Record<AppearanceContrast, string> = {
    Soft: ar ? 'ناعم' : 'Soft',
    Balanced: ar ? 'متوازن' : 'Balanced',
    Bold: ar ? 'قوي' : 'Bold',
  };

  const themeLabels: Record<AppearanceTheme, string> = {
    light: ar ? 'فاتح' : 'Light',
    dark: ar ? 'داكن' : 'Dark',
  };

  const densityLabels: Record<AppearanceDensity, string> = {
    compact: ar ? 'مكثف' : 'Compact',
    comfortable: ar ? 'مريح' : 'Comfortable',
  };

  const railLabels: Record<AppearanceRail, string> = {
    light: ar ? 'فاتح' : 'Light',
    carbon: ar ? 'كربوني' : 'Carbon',
  };

  const slotCopy: Record<ColorSlotKey, { label: string; desc: string }> = {
    accent: {
      label: ar ? 'كوبالت' : 'Cobalt',
      desc: ar ? 'الإجراءات الأساسية' : 'Primary actions',
    },
    chart: {
      label: ar ? 'بنفسجي' : 'Ultraviolet',
      desc: ar ? 'التحليلات' : 'Analytics',
    },
    highlight: {
      label: ar ? 'ليموني' : 'Acid lime',
      desc: ar ? 'الإبراز' : 'Highlights',
    },
    signal: {
      label: ar ? 'برتقالي إشاري' : 'Signal orange',
      desc: ar ? 'لون زخرفي' : 'Decorative accent',
    },
    glacier: {
      label: ar ? 'جليدي' : 'Glacier',
      desc: ar ? 'الجدولة' : 'Scheduling',
    },
    lilac: {
      label: ar ? 'ليلكي' : 'Lilac',
      desc: ar ? 'المالية' : 'Finance',
    },
    champagne: {
      label: ar ? 'شامبانيا' : 'Champagne',
      desc: ar ? 'مؤشرات مميزة' : 'Premium metrics',
    },
  };

  const currentPreset = presetInfo[appearance.key];
  const storageFailure = ar
    ? 'تعذّر حفظ التغيير في هذا المتصفح. تحقّق من مساحة التخزين وحاول مجدداً.'
    : 'Could not save the change on this browser. Check browser storage and try again.';

  function handleSaveNew() {
    const res = saveNewAppearance(draftName);
    if (res.reason === 'storage') return setNotice(storageFailure);
    if (res.ok) {
      setNotice(ar ? 'تم الحفظ في هذا المتصفح.' : 'Saved on this browser.');
      return;
    }
    if (res.reason === 'empty') {
      setNotice(ar ? 'أدخل اسمًا للمظهر.' : 'Enter a name for your appearance.');
    } else if (res.reason === 'limit') {
      setNotice(
        ar
          ? 'الحد الأقصى 24 مظهرًا. احذف مظهرًا قبل الحفظ.'
          : '24 appearance limit. Delete one before saving.',
      );
    } else if (res.reason === 'duplicate') {
      setNotice(ar ? 'هذا الاسم مستخدم بالفعل.' : 'That name is already in use.');
    }
  }

  function handleUpdateSelected() {
    if (!activeSavedId) return;
    const res = updateSavedAppearance(activeSavedId, draftName);
    if (res.reason === 'storage') return setNotice(storageFailure);
    if (res.ok) {
      setNotice(ar ? 'تم تحديث المظهر المحدد.' : 'Saved on this browser.');
      return;
    }
    if (res.reason === 'empty') {
      setNotice(ar ? 'أدخل اسمًا للمظهر.' : 'Enter a name for your appearance.');
    } else if (res.reason === 'duplicate') {
      setNotice(ar ? 'هذا الاسم مستخدم بالفعل.' : 'That name is already in use.');
    }
  }

  return (
    <div
      ref={studioRef}
      className="menu apex-menu signature-studio"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={ar ? 'rtl' : 'ltr'}
    >
      <header className="studio-head">
        <div>
          <div className="studio-kicker">
            <span aria-hidden="true" />
            {ar ? 'APEX / التخصيص' : 'APEX / PERSONALIZE'}
          </div>
          <h2 id={titleId}>{ar ? 'استوديو المظهر' : 'Appearance studio'}</h2>
          <p>{ar ? 'اجعل مساحة العمل على ذوقك.' : 'Make the workspace yours.'}</p>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          className="iconbtn"
          onClick={handleClose}
          aria-label={ar ? 'إغلاق المظهر' : 'Close appearance'}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      {(sync === 'readFailed' || sync === 'saveFailed') && (
        <div className="studio-sync" role="alert">
          <span>{sync === 'readFailed'
            ? ar ? 'تعذّر تحميل مظاهر حسابك. يمكنك معاينة التغييرات.' : 'Could not load your appearances. You can still preview changes.'
            : ar ? 'تعذّر تأكيد المظهر في حسابك. قد يختلف المظهر على الأجهزة الأخرى.' : 'Account sync could not be confirmed. Other devices may show a different appearance.'}</span>
          <button type="button" className="btn small" onClick={retryAccount}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
        </div>
      )}
      {storageFailed && <p className="studio-sync" role="status">{storageFailure}</p>}
      <div className="studio-body">
        <div className="studio-preview">
          <div className="sp-copy">
            <small>{ar ? 'المظهر المباشر' : 'LIVE APPEARANCE'}</small>
            <strong>{currentPreset.name}</strong>
            <span>
              {appearance.theme === 'dark'
                ? ar
                  ? 'ليلي'
                  : 'Midnight'
                : ar
                  ? 'فاتح'
                  : 'Light'}{' '}
              · {materialLabels[appearance.material]} ·{' '}
              {contrastLabels[appearance.contrast]}
            </span>
            <div className="sp-swatches" aria-hidden="true">
              {COLOR_SLOTS.map(([slot]) => (
                <i
                  key={slot}
                  data-preview-color={slot}
                  style={{ background: `var(--${slot})` }}
                />
              ))}
            </div>
          </div>

          <div className="sp-demo" aria-hidden="true">
            <div className="sp-top">
              <i />
              <i />
              <i />
              <b>AcademyOS</b>
            </div>
            <div className="sp-main">
              <div className="sp-rail">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="sp-cards">
                <div className="sp-hero">
                  <small>{ar ? 'الجلسات' : 'Sessions'}</small>
                  <strong>24</strong>
                  <div>
                    {[12, 20, 16, 28, 32].map((height, index) => (
                      <i
                        key={height}
                        style={{
                          height: `${height}px`,
                          background: `var(--${index === 4 ? 'highlight' : 'glacier'})`,
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="sp-mini">
                  <small>{ar ? 'الحضور' : 'Attendance'}</small>
                  <strong>92%</strong>
                </div>
                <div className="sp-lines">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            </div>
          </div>
        </div>

        <section className="studio-section">
          <div className="studio-title">
            <h3>{ar ? 'القوالب الجاهزة' : 'Presets'}</h3>
            <span>{ar ? '6 مظاهر منسقة' : '6 curated appearances'}</span>
          </div>
          <div className="preset-grid">
            {PRESET_ORDER.map((key) => {
              const preset = ALL_PRESETS[key];
              const chosen = appearance.key === key;
              return (
                <button
                  key={key}
                  type="button"
                  className={`preset-tile ${chosen ? 'chosen' : ''}`.trim()}
                  aria-pressed={chosen}
                  onClick={() => {
                    selectPreset(key, true);
                    setNotice('');
                  }}
                >
                  <PresetThumb preset={preset} />
                  <span className="preset-title">
                    {presetInfo[key].name}
                    {chosen ? (
                      <i className="studio-check" aria-hidden="true">
                        ✓
                      </i>
                    ) : null}
                  </span>
                  <small>{presetInfo[key].subtitle}</small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="studio-section">
          <div className="studio-title">
            <h3>{ar ? 'الخامات والتباين' : 'Materials & contrast'}</h3>
            <span>{ar ? 'مباشر على مساحة العمل' : 'Live on your workspace'}</span>
          </div>
          <div className="material-grid">
            {MATERIALS.map((mat) => {
              const chosen = appearance.material === mat;
              return (
                <button
                  key={mat}
                  type="button"
                  className={`material-tile ${chosen ? 'chosen' : ''}`.trim()}
                  aria-pressed={chosen}
                  onClick={() =>
                    setAppearance((prev) => ({ ...prev, material: mat }))
                  }
                >
                  <span className="mat-sample" data-mat={mat} aria-hidden="true">
                    <i />
                    <i />
                  </span>
                  <span>{materialLabels[mat]}</span>
                </button>
              );
            })}
          </div>

          <div className="studio-pair">
            <div>
              <label>{ar ? 'المظهر' : 'Appearance'}</label>
              <div className="studio-choice">
                {THEMES.map((mode) => {
                  const chosen = appearance.theme === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={chosen}
                      className={chosen ? 'chosen' : undefined}
                      onClick={() =>
                        setAppearance((prev) => ({ ...prev, theme: mode }))
                      }
                    >
                      {themeLabels[mode]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label>{ar ? 'التباين' : 'Contrast'}</label>
              <div className="studio-choice">
                {CONTRASTS.map((level) => {
                  const chosen = appearance.contrast === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={chosen}
                      className={chosen ? 'chosen' : undefined}
                      onClick={() =>
                        setAppearance((prev) => ({ ...prev, contrast: level }))
                      }
                    >
                      {contrastLabels[level]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="studio-range">
            <label htmlFor={glassId}>
              <span>{ar ? 'قوة الزجاج' : 'Glass strength'}</span>
              <strong>{appearance.glass}%</strong>
            </label>
            <input
              id={glassId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={appearance.glass}
              onChange={(e) => {
                const value = Number(e.target.value);
                setAppearance((prev) => ({ ...prev, glass: value }));
              }}
            />
            <div className="range-ends">
              <span>{ar ? 'صلب' : 'Solid'}</span>
              <span>{ar ? 'شفاف' : 'Translucent'}</span>
            </div>
          </div>

          <div className="studio-range">
            <label htmlFor={intensityId}>
              <span>{ar ? 'شدة اللون المميز' : 'Accent intensity'}</span>
              <strong>{appearance.intensity}%</strong>
            </label>
            <input
              id={intensityId}
              type="range"
              min={20}
              max={100}
              step={5}
              value={appearance.intensity}
              onChange={(e) => {
                const value = Number(e.target.value);
                setAppearance((prev) => ({ ...prev, intensity: value }));
              }}
            />
            <div className="range-ends">
              <span>{ar ? 'هادئ' : 'Restrained'}</span>
              <span>{ar ? 'معبّر' : 'Expressive'}</span>
            </div>
          </div>
        </section>

        <section className="studio-section">
          <div className="studio-title">
            <h3>{ar ? 'مختبر الألوان' : 'Color lab'}</h3>
            <button
              type="button"
              className="studio-link"
              onClick={() => {
                resetColors();
                setNotice(ar ? 'تمت إعادة ضبط الألوان.' : 'Colors reset.');
              }}
            >
              {ar ? 'إعادة ضبط الألوان' : 'Reset colors'}
            </button>
          </div>
          <p className="studio-note">
            {ar
              ? 'اختر عينة لتعديل لونها. تبقى حالات الخطأ والتحذير والنجاح كما هي.'
              : 'Select a swatch to edit its color. Error, warning and success states stay unchanged.'}
          </p>
          <div className="color-grid">
            {COLOR_SLOTS.map(([slot]) => {
              const info = slotCopy[slot];
              const hex = appearance[slot];
              return (
                <label key={slot} className="color-tile" title={info.desc}>
                  <span className="color-chip" style={{ background: hex }}>
                    <input
                      type="color"
                      value={hex}
                      aria-label={info.label}
                      onChange={(e) => {
                        const value = e.target.value;
                        setAppearance((prev) => ({
                          ...prev,
                          [slot]: value,
                          customAccent:
                            slot === 'accent' ? true : prev.customAccent,
                        }));
                      }}
                    />
                  </span>
                  <b>{info.label}</b>
                  <small>{hex.toUpperCase()}</small>
                </label>
              );
            })}
          </div>
        </section>

        <section className="studio-section">
          <div className="studio-title">
            <h3>{ar ? 'إحساس مساحة العمل' : 'Workspace feel'}</h3>
          </div>
          <div className="studio-pair">
            <div>
              <label>{ar ? 'الكثافة' : 'Density'}</label>
              <div className="studio-choice">
                {DENSITIES.map((d) => {
                  const chosen = appearance.density === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={chosen}
                      className={chosen ? 'chosen' : undefined}
                      onClick={() =>
                        setAppearance((prev) => ({ ...prev, density: d }))
                      }
                    >
                      {densityLabels[d]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label>{ar ? 'شريط التنقل' : 'Navigation'}</label>
              <div className="studio-choice">
                {RAILS.map((r) => {
                  const chosen = appearance.rail === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={chosen}
                      className={chosen ? 'chosen' : undefined}
                      onClick={() =>
                        setAppearance((prev) => ({ ...prev, rail: r }))
                      }
                    >
                      {railLabels[r]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="studio-section">
          <div className="studio-title">
            <h3>{ar ? 'مظاهري المحفوظة' : 'My appearances'}</h3>
            <span>{ar ? 'على هذا المتصفح' : 'On this browser'}</span>
          </div>

          <fieldset className="studio-library" disabled={sync === 'loading' || sync === 'readFailed'}>
          <div className="personal-list">
            {savedAppearances.length ? (
              savedAppearances.map((item) => {
                const selected = activeSavedId === item.id;
                const confirming = confirmDeleteId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`personal-row ${selected ? 'selected' : ''}`.trim()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const loaded = loadSavedAppearance(item.id);
                        if (loaded) {
                          setDraftName(loaded.name);
                          setConfirmDeleteId(null);
                          setNotice(
                            ar ? 'تم تحميل المظهر.' : 'Appearance loaded.',
                          );
                        }
                      }}
                    >
                      <span
                        className="personal-dot"
                        style={{ background: item.appearance.accent }}
                        aria-hidden="true"
                      />
                      <span>
                        <b>{item.name}</b>
                        <small>
                          {presetInfo[item.appearance.key].name} ·{' '}
                          {materialLabels[item.appearance.material]}
                        </small>
                      </span>
                    </button>

                    {confirming ? (
                      <div className="row" role="group" aria-label={ar ? 'تأكيد الحذف' : 'Confirm deletion'}>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => {
                            if (!deleteSavedAppearance(item.id)) {
                              setNotice(storageFailure);
                              return;
                            }
                            setConfirmDeleteId(null);
                            setNotice(
                              ar
                                ? 'تم حذف المظهر المحفوظ.'
                                : 'Saved appearance deleted.',
                            );
                          }}
                        >
                          {ar ? 'حذف' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          className="studio-link"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          {ar ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="iconbtn"
                        aria-label={ar ? `حذف ${item.name}` : `Delete ${item.name}`}
                        onClick={() => setConfirmDeleteId(item.id)}
                      >
                        <svg
                          aria-hidden="true"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.65"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })
            ) : sync === 'loading' ? (
              <div role="status">{ar ? 'جارٍ تحميل المظاهر…' : 'Loading appearances…'}</div>
            ) : sync === 'readFailed' ? null : (
              <div className="personal-empty">
                {ar
                  ? 'لا توجد مظاهر محفوظة بعد. احفظ تشكيلتك المفضلة أدناه.'
                  : 'No personal appearances yet. Save your favorite combination below.'}
              </div>
            )}
          </div>

          <div className="personal-save">
            <input
              type="text"
              className="field"
              maxLength={45}
              placeholder={ar ? 'سمِّ مظهرك' : 'Name your appearance'}
              aria-label={ar ? 'اسم المظهر' : 'Appearance name'}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
            />
            <button
              type="button"
              className="btn primary"
              onClick={handleSaveNew}
            >
              {ar ? 'حفظ جديد' : 'Save new'}
            </button>
          </div>

          {activeSavedId ? (
            <button
              type="button"
              className="btn full"
              style={{ marginTop: 8 }}
              onClick={handleUpdateSelected}
            >
              {ar ? 'تحديث المظهر المحدد' : 'Update selected appearance'}
            </button>
          ) : null}

          </fieldset>
          <p className="studio-notice" role="status">
            {notice}
          </p>
        </section>
      </div>

      <footer className="studio-footer">
        <div>
          <button
            type="button"
            className="studio-link"
            onClick={() => {
              resetPreset();
              setNotice(ar ? 'تمت استعادة القالب.' : 'Preset restored.');
            }}
          >
            {ar ? 'إعادة ضبط القالب' : 'Reset preset'}
          </button>
          <button
            type="button"
            className="studio-link"
            onClick={() => {
              restoreSignature();
              setNotice(ar ? 'تمت استعادة Signature.' : 'Signature restored.');
            }}
          >
            {ar ? 'استعادة Signature' : 'Restore Signature'}
          </button>
        </div>
        <button type="button" className="btn primary" onClick={handleClose}>
          {ar ? 'تم' : 'Done'}
        </button>
      </footer>
    </div>
  );
}
export default ApexAppearanceStudio;
