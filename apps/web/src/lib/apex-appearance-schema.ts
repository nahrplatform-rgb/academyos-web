export type AppearancePresetKey =
  | 'signature'
  | 'light'
  | 'hybrid'
  | 'midnight'
  | 'pit'
  | 'hours';

export type AppearanceMaterial =
  | 'Titanium'
  | 'Liquid glass'
  | 'Atmospheric'
  | 'Matte';

export type AppearanceContrast = 'Soft' | 'Balanced' | 'Bold';
export type AppearanceRail = 'light' | 'carbon';
export type AppearanceTheme = 'light' | 'dark';
export type AppearanceDensity = 'compact' | 'comfortable';

export const COLOR_SLOTS = [
  ['accent', 'Cobalt', 'Primary actions'],
  ['chart', 'Ultraviolet', 'Analytics'],
  ['highlight', 'Acid lime', 'Highlights'],
  ['signal', 'Signal orange', 'Decorative accent'],
  ['glacier', 'Glacier', 'Scheduling'],
  ['lilac', 'Lilac', 'Finance'],
  ['champagne', 'Champagne', 'Premium metrics'],
] as const;

export type ColorSlotKey = (typeof COLOR_SLOTS)[number][0];

export interface AppearancePreset {
  name: string;
  theme: AppearanceTheme;
  rail: AppearanceRail;
  accent: string;
  chart: string;
  highlight: string;
  glacier: string;
  signal: string;
  glass: number;
  intensity: number;
  contrast: AppearanceContrast;
  material: AppearanceMaterial;
  density?: AppearanceDensity;
}

export interface ApexAppearance {
  key: AppearancePresetKey;
  name: string;
  theme: AppearanceTheme;
  rail: AppearanceRail;
  material: AppearanceMaterial;
  contrast: AppearanceContrast;
  density: AppearanceDensity;
  accent: string;
  chart: string;
  highlight: string;
  glacier: string;
  signal: string;
  lilac: string;
  champagne: string;
  glass: number;
  intensity: number;
  customAccent: boolean;
}

export interface SavedAppearance {
  id: string;
  name: string;
  appearance: ApexAppearance;
}

export const APPEARANCE_STORAGE_KEY = 'academy-apex-signature-v1';
export const PERSONAL_STORAGE_KEY = 'academy-apex-personal-v1';
export const APPEARANCE_CHANGE_EVENT = 'academy-apex-appearance-change';
export const MAX_SAVED_APPEARANCES = 24;

const BASE_DECORATIVE_COLORS = {
  lilac: '#D9C8F2',
  champagne: '#E9D49B',
} as const;

export const PRESETS = {
  light: {
    name: 'Apex Light',
    theme: 'light',
    rail: 'light',
    accent: '#2656E8',
    chart: '#6755C8',
    highlight: '#D9F36B',
    glacier: '#9ECAED',
    signal: '#FF693D',
    glass: 65,
    intensity: 70,
    contrast: 'Balanced',
    material: 'Titanium',
  },
  hybrid: {
    name: 'Apex Hybrid',
    theme: 'light',
    rail: 'carbon',
    accent: '#2656E8',
    chart: '#6755E7',
    highlight: '#D9F36B',
    glacier: '#9ECAED',
    signal: '#FF693D',
    glass: 80,
    intensity: 85,
    contrast: 'Bold',
    material: 'Liquid glass',
  },
  midnight: {
    name: 'Apex Midnight',
    theme: 'dark',
    rail: 'carbon',
    accent: '#8AA4FF',
    chart: '#A594FF',
    highlight: '#D9F36B',
    glacier: '#9ECAED',
    signal: '#FF886B',
    glass: 70,
    intensity: 80,
    contrast: 'Bold',
    material: 'Atmospheric',
  },
  pit: {
    name: 'Pit Lane',
    theme: 'light',
    rail: 'carbon',
    accent: '#2656E8',
    chart: '#2656E8',
    highlight: '#E9D49B',
    glacier: '#C1CEDF',
    signal: '#FF693D',
    glass: 45,
    intensity: 80,
    contrast: 'Bold',
    material: 'Titanium',
  },
  hours: {
    name: 'After Hours',
    theme: 'dark',
    rail: 'carbon',
    accent: '#A596FF',
    chart: '#A596FF',
    highlight: '#D9F36B',
    glacier: '#9ECAED',
    signal: '#FC886B',
    glass: 85,
    intensity: 95,
    contrast: 'Bold',
    material: 'Atmospheric',
  },
} as const satisfies Record<
  Exclude<AppearancePresetKey, 'signature'>,
  AppearancePreset
>;

export const SIGNATURE_PRESET: AppearancePreset = {
  ...PRESETS.hybrid,
  name: 'Apex Signature',
  glass: 85,
  intensity: 90,
  density: 'compact',
};

export const ALL_PRESETS: Record<AppearancePresetKey, AppearancePreset> = {
  signature: SIGNATURE_PRESET,
  ...PRESETS,
};

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const THEME_VALUES: readonly AppearanceTheme[] = ['light', 'dark'];
const RAIL_VALUES: readonly AppearanceRail[] = ['light', 'carbon'];
const MATERIAL_VALUES: readonly AppearanceMaterial[] = [
  'Titanium',
  'Liquid glass',
  'Atmospheric',
  'Matte',
];
const CONTRAST_VALUES: readonly AppearanceContrast[] = [
  'Soft',
  'Balanced',
  'Bold',
];
const DENSITY_VALUES: readonly AppearanceDensity[] = ['compact', 'comfortable'];

export function colorInk(hex: string): '#000000' | '#FFFFFF' {
  if (!HEX_COLOR_RE.test(hex)) return '#FFFFFF';
  const pairs = hex.slice(1).match(/../g);
  if (!pairs) return '#FFFFFF';
  const [r, g, b] = pairs
    .map((x) => parseInt(x, 16) / 255)
    .map((x) =>
      x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
    );
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.179 ? '#000000' : '#FFFFFF';
}

export function cleanAppearance(raw: unknown): ApexAppearance {
  const input =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawKey = typeof input.key === 'string' ? input.key : '';
  const key: AppearancePresetKey = Object.hasOwn(ALL_PRESETS, rawKey)
    ? (rawKey as AppearancePresetKey)
    : 'signature';

  const preset = ALL_PRESETS[key];
  const result: ApexAppearance = {
    key,
    name: preset.name,
    theme: preset.theme,
    rail: preset.rail,
    material: preset.material,
    contrast: preset.contrast,
    density: preset.density ?? 'compact',
    accent: preset.accent,
    chart: preset.chart,
    highlight: preset.highlight,
    glacier: preset.glacier,
    signal: preset.signal,
    lilac: BASE_DECORATIVE_COLORS.lilac,
    champagne: BASE_DECORATIVE_COLORS.champagne,
    glass: preset.glass,
    intensity: preset.intensity,
    customAccent: false,
  };

  for (const [slot] of COLOR_SLOTS) {
    const val = input[slot];
    if (typeof val === 'string' && HEX_COLOR_RE.test(val)) {
      result[slot] = val;
    }
  }

  if (
    typeof input.theme === 'string' &&
    (THEME_VALUES as readonly string[]).includes(input.theme)
  ) {
    result.theme = input.theme as AppearanceTheme;
  }
  if (
    typeof input.rail === 'string' &&
    (RAIL_VALUES as readonly string[]).includes(input.rail)
  ) {
    result.rail = input.rail as AppearanceRail;
  }
  if (
    typeof input.material === 'string' &&
    (MATERIAL_VALUES as readonly string[]).includes(input.material)
  ) {
    result.material = input.material as AppearanceMaterial;
  }
  if (
    typeof input.contrast === 'string' &&
    (CONTRAST_VALUES as readonly string[]).includes(input.contrast)
  ) {
    result.contrast = input.contrast as AppearanceContrast;
  }
  if (
    typeof input.density === 'string' &&
    (DENSITY_VALUES as readonly string[]).includes(input.density)
  ) {
    result.density = input.density as AppearanceDensity;
  }

  if (typeof input.glass === 'number' && Number.isFinite(input.glass)) {
    result.glass = Math.max(0, Math.min(100, input.glass));
  }
  if (
    typeof input.intensity === 'number' &&
    Number.isFinite(input.intensity)
  ) {
    result.intensity = Math.max(20, Math.min(100, input.intensity));
  }

  result.customAccent = input.customAccent === true;
  return result;
}

export function cleanSavedAppearances(raw: unknown): SavedAppearance[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: SavedAppearance[] = [];
  for (const item of raw) {
    if (cleaned.length >= MAX_SAVED_APPEARANCES) break;
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || typeof rec.name !== 'string') continue;
    const id = rec.id.trim();
    const name = rec.name.trim().slice(0, 45);
    if (!id || id.length > 64 || !name) continue;
    cleaned.push({
      id,
      name,
      appearance: cleanAppearance(rec.appearance),
    });
  }
  return cleaned;
}
