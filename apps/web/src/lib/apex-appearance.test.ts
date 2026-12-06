import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PRESETS,
  COLOR_SLOTS,
  MAX_SAVED_APPEARANCES,
  PRESETS,
  SIGNATURE_PRESET,
  applyAppearanceToDocument,
  cleanAppearance,
  cleanSavedAppearances,
  colorInk,
  type AppearanceMaterial,
  type AppearancePresetKey,
} from './apex-appearance';

const ORIGINAL_DOCUMENT = globalThis.document;

afterEach(() => {
  if (ORIGINAL_DOCUMENT === undefined) {
    // @ts-expect-error test cleanup when running in Node without DOM
    delete globalThis.document;
  } else {
    globalThis.document = ORIGINAL_DOCUMENT;
  }
});

test('PRESETS, SIGNATURE_PRESET, and ALL_PRESETS expose all 6 curated presets cleanly', () => {
  assert.deepEqual(Object.keys(PRESETS), ['light', 'hybrid', 'midnight', 'pit', 'hours']);
  assert.deepEqual(Object.keys(ALL_PRESETS), [
    'signature',
    'light',
    'hybrid',
    'midnight',
    'pit',
    'hours',
  ]);

  assert.equal(SIGNATURE_PRESET.name, 'Apex Signature');
  assert.equal(SIGNATURE_PRESET.theme, 'light');
  assert.equal(SIGNATURE_PRESET.rail, 'carbon');
  assert.equal(SIGNATURE_PRESET.material, 'Liquid glass');
  assert.equal(SIGNATURE_PRESET.contrast, 'Bold');
  assert.equal(SIGNATURE_PRESET.density, 'compact');
  assert.equal(SIGNATURE_PRESET.glass, 85);
  assert.equal(SIGNATURE_PRESET.intensity, 90);

  for (const key of Object.keys(ALL_PRESETS) as AppearancePresetKey[]) {
    const preset = ALL_PRESETS[key];
    assert.ok(preset.name.length > 0);
    assert.ok(preset.theme === 'light' || preset.theme === 'dark');
    assert.ok(preset.rail === 'light' || preset.rail === 'carbon');
    assert.match(preset.accent, /^#[0-9a-f]{6}$/i);
    assert.match(preset.chart, /^#[0-9a-f]{6}$/i);
    assert.match(preset.highlight, /^#[0-9a-f]{6}$/i);
    assert.match(preset.glacier, /^#[0-9a-f]{6}$/i);
    assert.match(preset.signal, /^#[0-9a-f]{6}$/i);
  }
});

test('COLOR_SLOTS defines all 7 appearance color slots', () => {
  assert.equal(COLOR_SLOTS.length, 7);
  assert.deepEqual(
    COLOR_SLOTS.map(([slot]) => slot),
    ['accent', 'chart', 'highlight', 'signal', 'glacier', 'lilac', 'champagne'],
  );
});

test('cleanAppearance falls back to Signature preset on null, undefined, or non-objects', () => {
  for (const bad of [null, undefined, 42, 'midnight', true, []]) {
    const cleaned = cleanAppearance(bad);
    assert.equal(cleaned.key, 'signature');
    assert.equal(cleaned.name, 'Apex Signature');
    assert.equal(cleaned.theme, 'light');
    assert.equal(cleaned.rail, 'carbon');
    assert.equal(cleaned.material, 'Liquid glass');
    assert.equal(cleaned.contrast, 'Bold');
    assert.equal(cleaned.density, 'compact');
    assert.equal(cleaned.glass, 85);
    assert.equal(cleaned.intensity, 90);
    assert.equal(cleaned.lilac, '#D9C8F2');
    assert.equal(cleaned.champagne, '#E9D49B');
    assert.equal(cleaned.customAccent, false);
  }
});

test('cleanAppearance validates preset keys, materials, enums, hex colors, and numeric clamps', () => {
  const unknownKey = cleanAppearance({ key: 'nonexistent', theme: 'sepia' });
  assert.equal(unknownKey.key, 'signature');
  assert.equal(unknownKey.theme, 'light');

  const protoKey = cleanAppearance({ key: 'toString' });
  assert.equal(protoKey.key, 'signature');

  const midnightFallback = cleanAppearance({
    key: 'midnight',
    theme: 'invalid',
    rail: 'invalid',
    material: 'Glassmorphic',
    contrast: 'Extreme',
    density: 'tiny',
  });
  assert.equal(midnightFallback.key, 'midnight');
  assert.equal(midnightFallback.theme, 'dark');
  assert.equal(midnightFallback.rail, 'carbon');
  assert.equal(midnightFallback.material, 'Atmospheric');
  assert.equal(midnightFallback.contrast, 'Bold');
  assert.equal(midnightFallback.density, 'compact');

  const validMaterials: AppearanceMaterial[] = [
    'Titanium',
    'Liquid glass',
    'Atmospheric',
    'Matte',
  ];
  for (const material of validMaterials) {
    assert.equal(cleanAppearance({ material }).material, material);
  }

  const colorValidated = cleanAppearance({
    key: 'light',
    accent: '#12ab34',
    chart: '#fff',
    highlight: 'yellow',
    glacier: '#12345z',
    signal: 123456,
    lilac: '#ABCDEF',
    champagne: '#000000',
    customAccent: true,
  });
  assert.equal(colorValidated.accent, '#12ab34');
  assert.equal(colorValidated.chart, PRESETS.light.chart);
  assert.equal(colorValidated.highlight, PRESETS.light.highlight);
  assert.equal(colorValidated.glacier, PRESETS.light.glacier);
  assert.equal(colorValidated.signal, PRESETS.light.signal);
  assert.equal(colorValidated.lilac, '#ABCDEF');
  assert.equal(colorValidated.champagne, '#000000');
  assert.equal(colorValidated.customAccent, true);

  assert.equal(cleanAppearance({ customAccent: 'yes' }).customAccent, false);

  assert.equal(cleanAppearance({ glass: -25 }).glass, 0);
  assert.equal(cleanAppearance({ glass: 180 }).glass, 100);
  assert.equal(cleanAppearance({ glass: Number.NaN }).glass, SIGNATURE_PRESET.glass);
  assert.equal(cleanAppearance({ glass: Number.POSITIVE_INFINITY }).glass, SIGNATURE_PRESET.glass);

  assert.equal(cleanAppearance({ intensity: 5 }).intensity, 20);
  assert.equal(cleanAppearance({ intensity: 250 }).intensity, 100);
  assert.equal(
    cleanAppearance({ intensity: Number.NaN }).intensity,
    SIGNATURE_PRESET.intensity,
  );
});

test('colorInk computes WCAG contrast ink for light, dark, and invalid hex colors', () => {
  assert.equal(colorInk('#d9f36b'), '#000000');
  assert.equal(colorInk('#ffffff'), '#000000');
  assert.equal(colorInk('#E9D49B'), '#000000');
  assert.equal(colorInk('#191c26'), '#FFFFFF');
  assert.equal(colorInk('#2656e8'), '#FFFFFF');
  assert.equal(colorInk('#000000'), '#FFFFFF');
  assert.equal(colorInk('not-hex'), '#FFFFFF');
  assert.equal(colorInk('#fff'), '#FFFFFF');
});

test('cleanSavedAppearances filters malformed entries, normalizes appearance, and enforces MAX_SAVED_APPEARANCES', () => {
  assert.deepEqual(cleanSavedAppearances(null), []);
  assert.deepEqual(cleanSavedAppearances({}), []);

  const longId = 'x'.repeat(65);
  const longName = `  ${'A'.repeat(60)}  `;
  const list = cleanSavedAppearances([
    null,
    'bad',
    { id: '', name: 'Empty ID' },
    { id: '   ', name: 'Whitespace ID' },
    { id: longId, name: 'Too long ID' },
    { id: 'no-name', name: '   ' },
    { id: 123, name: 'Numeric ID' },
    {
      id: '  p1  ',
      name: longName,
      appearance: { key: 'pit', glass: 999, accent: '#112233', customAccent: true },
    },
  ]);

  assert.equal(list.length, 1);
  assert.equal(list[0].id, 'p1');
  assert.equal(list[0].name, 'A'.repeat(45));
  assert.equal(list[0].appearance.key, 'pit');
  assert.equal(list[0].appearance.glass, 100);
  assert.equal(list[0].appearance.accent, '#112233');
  assert.equal(list[0].appearance.customAccent, true);

  const overflow = Array.from({ length: MAX_SAVED_APPEARANCES + 6 }, (_, idx) => ({
    id: `id-${idx}`,
    name: `Preset ${idx}`,
    appearance: { key: 'signature' },
  }));
  const capped = cleanSavedAppearances(overflow);
  assert.equal(capped.length, MAX_SAVED_APPEARANCES);
  assert.equal(capped[0].id, 'id-0');
  assert.equal(capped.at(-1)?.id, `id-${MAX_SAVED_APPEARANCES - 1}`);
});

function createMockDocument() {
  const rootProps = new Map<string, string>();
  const bodyClasses = new Set<string>();
  const bodyAttrs = new Set<string>();
  const rootDataset: Record<string, string> = {};
  const bodyDataset: Record<string, string> = {};
  const rootStyle = {
    colorScheme: '',
    setProperty(name: string, value: string) {
      rootProps.set(name, value);
    },
  };

  const doc = {
    documentElement: {
      dataset: rootDataset,
      style: rootStyle,
    },
    body: {
      dataset: bodyDataset,
      classList: {
        toggle(cls: string, force?: boolean) {
          if (force === undefined) {
            if (bodyClasses.has(cls)) bodyClasses.delete(cls);
            else bodyClasses.add(cls);
          } else if (force) {
            bodyClasses.add(cls);
          } else {
            bodyClasses.delete(cls);
          }
        },
      },
      toggleAttribute(attr: string, force?: boolean) {
        if (force === undefined) {
          if (bodyAttrs.has(attr)) bodyAttrs.delete(attr);
          else bodyAttrs.add(attr);
        } else if (force) {
          bodyAttrs.add(attr);
        } else {
          bodyAttrs.delete(attr);
        }
      },
    },
  };

  return { doc, rootProps, bodyClasses, bodyAttrs, rootDataset, bodyDataset, rootStyle };
}

test('applyAppearanceToDocument is a no-op without document and sets tokens/attributes on mock document', () => {
  // @ts-expect-error test no-DOM path explicitly
  delete globalThis.document;
  assert.doesNotThrow(() => applyAppearanceToDocument(cleanAppearance({ key: 'signature' })));

  const mock = createMockDocument();
  globalThis.document = mock.doc as unknown as Document;

  const custom = cleanAppearance({
    key: 'signature',
    theme: 'dark',
    material: 'Matte',
    contrast: 'Soft',
    rail: 'light',
    density: 'comfortable',
    glass: 45,
    intensity: 75,
    chart: '#112233',
    lilac: '#445566',
    customAccent: false,
  });

  applyAppearanceToDocument(custom);

  assert.equal(mock.rootDataset.theme, 'dark');
  assert.equal(mock.rootStyle.colorScheme, 'dark');
  assert.equal(mock.bodyClasses.has('dark'), true);
  assert.equal(mock.bodyClasses.has('comfortable'), true);
  assert.equal(mock.bodyDataset.preset, 'signature');
  assert.equal(mock.bodyDataset.material, 'Matte');
  assert.equal(mock.bodyDataset.contrast, 'Soft');
  assert.equal(mock.bodyDataset.rail, 'light');

  // Non-custom accent in dark mode on a light preset adapts to #8AA4FF.
  assert.equal(mock.rootProps.get('--accent'), '#8AA4FF');
  assert.equal(mock.rootProps.get('--accent-ink'), '#000000');
  assert.equal(mock.rootProps.get('--chart'), '#112233');
  assert.equal(mock.rootProps.get('--highlight'), SIGNATURE_PRESET.highlight);
  assert.equal(mock.rootProps.get('--glacier'), SIGNATURE_PRESET.glacier);
  assert.equal(mock.rootProps.get('--signal'), SIGNATURE_PRESET.signal);
  assert.equal(mock.rootProps.get('--lilac'), '#445566');
  assert.equal(mock.rootProps.get('--champagne'), '#E9D49B');
  assert.equal(mock.rootProps.get('--glass'), '0.45');
  assert.equal(mock.rootProps.get('--intensity'), '75%');

  assert.equal(mock.bodyAttrs.has('data-custom-chart'), true);
  assert.equal(mock.bodyAttrs.has('data-custom-lilac'), true);
  assert.equal(mock.bodyAttrs.has('data-custom-accent'), false);
  assert.equal(mock.bodyAttrs.has('data-custom-highlight'), false);

  // Explicit customAccent overrides dark/light auto-adaptation, and resetting clears custom flags.
  const customMidnight = cleanAppearance({
    key: 'midnight',
    theme: 'light',
    accent: '#2656E8',
    customAccent: true,
  });
  applyAppearanceToDocument(customMidnight);
  assert.equal(mock.rootProps.get('--accent'), '#2656E8');
  assert.equal(mock.rootProps.get('--accent-ink'), '#FFFFFF');
  assert.equal(mock.bodyAttrs.has('data-custom-accent'), true);
  assert.equal(mock.bodyAttrs.has('data-custom-chart'), false);
  assert.equal(mock.bodyClasses.has('dark'), false);
  assert.equal(mock.bodyClasses.has('comfortable'), false);

  const nonCustomMidnightLight = cleanAppearance({
    key: 'midnight',
    theme: 'light',
    customAccent: false,
  });
  applyAppearanceToDocument(nonCustomMidnightLight);
  assert.equal(mock.rootProps.get('--accent'), '#5746C7');
  assert.equal(mock.bodyAttrs.has('data-custom-accent'), false);
});
