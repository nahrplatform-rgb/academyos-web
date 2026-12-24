'use client';

import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react';
import {
  appearanceStorageKey,
  COLOR_SLOTS,
  MAX_SAVED_APPEARANCES,
  cleanAppearance,
  cleanSavedAppearances,
  colorInk,
  type ApexAppearance,
  type AppearancePresetKey,
  type AppearanceTheme,
  type SavedAppearance,
} from './apex-appearance-schema';

export * from './apex-appearance-schema';

function resolveEffectiveAccent(appearance: ApexAppearance): string {
  if (appearance.customAccent) return appearance.accent;
  if (
    appearance.theme === 'dark' &&
    (['signature', 'light', 'hybrid', 'pit'] as AppearancePresetKey[]).includes(
      appearance.key,
    )
  ) {
    return '#8AA4FF';
  }
  if (
    appearance.theme === 'light' &&
    (['midnight', 'hours'] as AppearancePresetKey[]).includes(appearance.key)
  ) {
    return '#5746C7';
  }
  return appearance.accent;
}

export function applyAppearanceToDocument(appearance: ApexAppearance): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const accent = resolveEffectiveAccent(appearance);
  const vars: Record<string, string> = {
    accent,
    'accent-ink': colorInk(accent),
    chart: appearance.chart,
    highlight: appearance.highlight,
    glacier: appearance.glacier,
    signal: appearance.signal,
    lilac: appearance.lilac,
    champagne: appearance.champagne,
    glass: String(appearance.glass / 100),
    intensity: `${appearance.intensity}%`,
  };
  for (const [k, v] of Object.entries(vars)) {
    root.style.setProperty(`--${k}`, v);
  }
  root.dataset.theme = appearance.theme;
  root.style.colorScheme = appearance.theme;

  if (document.body) {
    document.body.classList.toggle('dark', appearance.theme === 'dark');
    document.body.classList.toggle(
      'comfortable',
      appearance.density === 'comfortable',
    );
    document.body.dataset.density = appearance.density;
    document.body.dataset.material = appearance.material;
    document.body.dataset.contrast = appearance.contrast;
    document.body.dataset.rail = appearance.rail;
    document.body.dataset.preset = appearance.key;

    const baseline = cleanAppearance({ key: appearance.key });
    for (const [slot] of COLOR_SLOTS) {
      document.body.toggleAttribute(
        `data-custom-${slot}`,
        appearance[slot].toLowerCase() !== baseline[slot].toLowerCase(),
      );
    }
  }
}

interface AppearanceStoreSnapshot {
  activeAppearance: ApexAppearance;
  savedAppearances: SavedAppearance[];
  activeSavedId: string | null;
  sync: 'local' | 'loading' | 'ready' | 'saving' | 'readFailed' | 'saveFailed';
  storageFailed?: boolean;
}

const SERVER_SNAPSHOT: AppearanceStoreSnapshot = {
  activeAppearance: cleanAppearance({ key: 'signature' }),
  savedAppearances: [],
  activeSavedId: null,
  sync: 'local',
};

// Each mounted shell owns its own transport. The server compares the expected
// subject with the authenticated session before either RPC. Never claim an
// unscoped legacy list for the next person who opens this browser.
function createAppearanceStore(subject: string | null) {
  const key = appearanceStorageKey(subject);
  const headers: Record<string, string> = subject ? { 'x-academyos-original-subject': subject } : {};
  let pending: 'active' | 'library' | null = null;
  let loaded = !subject;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let reading: AbortController | undefined;
  let writing: AbortController | undefined;
  let version = 0;
  const listeners = new Set<() => void>();

  function readLocal(): AppearanceStoreSnapshot {
    const fallback: AppearanceStoreSnapshot = { ...SERVER_SNAPSHOT, sync: subject ? 'loading' : 'local' };
    if (typeof window === 'undefined') return fallback;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const data = JSON.parse(raw);
      if (subject && (data.pending === 'library' || data.pending === 'active')) pending = data.pending;
      return { ...fallback, activeAppearance: cleanAppearance(data.activeAppearance),
        savedAppearances: cleanSavedAppearances(data.savedAppearances) };
    } catch {
      return { ...fallback, storageFailed: true };
    }
  }

  let snapshot = readLocal();
  function persist(next: AppearanceStoreSnapshot, dirty: typeof pending) {
    try {
      const raw = JSON.stringify({activeAppearance: next.activeAppearance,
        savedAppearances: next.savedAppearances, pending: dirty});
      localStorage.setItem(key, raw);
      return localStorage.getItem(key) === raw;
    } catch {
      return false;
    }
  }

  function publish(next: AppearanceStoreSnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function schedule() {
    if (!subject || !loaded || !pending || writing || !listeners.size) return;
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  }

  async function save() {
    const request = new AbortController();
    writing = request;
    const sentVersion = version;
    const {activeAppearance, savedAppearances} = snapshot;
    try {
      const response = await fetch('/api/appearance', {
        method: 'PUT', signal: request.signal,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({activeAppearance, savedAppearances}),
      });
      if (!response.ok) throw new Error('appearance_save');
      const {data} = await response.json();
      if (!data?.activeAppearance || !Array.isArray(data.savedAppearances)) throw new Error('appearance_reply');
      if (request.signal.aborted || sentVersion !== version) return;
      pending = null;
      const stored = persist({...snapshot, activeAppearance}, null);
      publish({...snapshot, sync: 'ready', storageFailed: !stored});
    } catch {
      if (!request.signal.aborted && sentVersion === version) publish({...snapshot, sync: 'saveFailed'});
    } finally {
      if (writing === request) {
        writing = undefined;
        if (sentVersion !== version) schedule();
      }
    }
  }

  async function readAccount() {
    if (!subject || reading || writing) return;
    if (loaded && pending) {
      if (snapshot.sync === 'saveFailed') schedule();
      return;
    }
    const request = new AbortController();
    reading = request;
    loaded = false;
    publish({...snapshot, sync:'loading'});
    try {
      const response = await fetch('/api/appearance', {headers, signal:request.signal});
      if (!response.ok) throw new Error('appearance_read');
      const {data} = await response.json();
      if (request.signal.aborted) return;
      if (data !== null && (!data?.activeAppearance || !Array.isArray(data.savedAppearances))) {
        throw new Error('appearance_reply');
      }
      // The active preview and the named library are independent. A choice made
      // during GET wins, but its subsequent PUT must carry the loaded library.
      const saved = pending === 'library' ? snapshot.savedAppearances : cleanSavedAppearances(data?.savedAppearances);
      const next: AppearanceStoreSnapshot = {
        activeAppearance: pending ? snapshot.activeAppearance : cleanAppearance(data?.activeAppearance),
        savedAppearances: saved,
        activeSavedId: saved.some(item => item.id === snapshot.activeSavedId) ? snapshot.activeSavedId : null,
        sync: pending ? 'saving' : 'ready',
      };
      loaded = true;
      publish({...next, storageFailed: !persist(next, pending)});
      schedule();
    } catch {
      if (!request.signal.aborted) publish({...snapshot, sync:'readFailed'});
    } finally {
      if (reading === request) reading = undefined;
    }
  }

  function commit(next: AppearanceStoreSnapshot) {
    const editingList = next.savedAppearances !== snapshot.savedAppearances;
    if (editingList && !loaded) return false;
    const dirty = subject ? (editingList || pending === 'library' ? 'library' : 'active') : null;
    const stored = persist(next, dirty);
    if (!stored && editingList) return false;
    pending = dirty;
    version++;
    publish({...next, sync: subject && loaded && next.sync !== 'saveFailed' ? 'saving' : next.sync, storageFailed: !stored});
    schedule();
    return true;
  }

  function cancel() {
    clearTimeout(timer);
    reading?.abort();
    writing?.abort();
    reading = writing = undefined;
  }

  function onStorage(event: StorageEvent) {
    if (event.storageArea !== localStorage || (event.key !== null && event.key !== key)) return;
    // Only the editing tab sends the change. Ignore unrelated accounts and
    // cancel any stale local debounce before rendering the latest snapshot.
    cancel();
    pending = null;
    const fresh = readLocal();
    loaded = !subject || !pending;
    publish({...fresh, sync: !subject ? 'local' : pending ? 'loading' : 'ready',
      activeSavedId: fresh.savedAppearances.some(item=>item.id === snapshot.activeSavedId) ? snapshot.activeSavedId : null});
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) {
        cancel();
        window.removeEventListener('storage', onStorage);
      }
    };
  }

  return { subscribe, getSnapshot: () => snapshot, commit, preview: publish, readAccount };
}

export interface SaveAppearanceResult {
  ok: boolean;
  reason?: 'empty' | 'limit' | 'duplicate' | 'storage';
  id?: string;
}

export function useApexAppearance(subject: string | null, open: boolean) {
  const store = useMemo(() => createAppearanceStore(subject), [subject]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);
  const {getSnapshot: getClientSnapshot, commit: commitLocalSnapshot, preview: commitTransientSnapshot} = store;

  useLayoutEffect(() => {
    applyAppearanceToDocument(store.getSnapshot().activeAppearance);
  }, [store, snapshot.activeAppearance]);

  useEffect(() => {
    if (open) void store.readAccount();
  }, [open, store]);

  const setAppearance = (
      updater:
        | ApexAppearance
        | ((prev: ApexAppearance) => ApexAppearance),
    ) => {
      const current = getClientSnapshot();
      const nextRaw =
        typeof updater === 'function'
          ? updater(current.activeAppearance)
          : updater;
      commitLocalSnapshot({
        ...current,
        activeAppearance: cleanAppearance(nextRaw),
      });
    };

  const selectPreset = (key: AppearancePresetKey, keepDensity = true) => {
      const current = getClientSnapshot();
      const next = cleanAppearance({
        key,
        density: keepDensity ? current.activeAppearance.density : 'compact',
      });
      commitLocalSnapshot({
        ...current,
        activeAppearance: next,
        activeSavedId: null,
      });
    };

  const resetPreset = () => {
    const current = getClientSnapshot();
    const next = cleanAppearance({
      key: current.activeAppearance.key,
      density: current.activeAppearance.density,
    });
    commitLocalSnapshot({
      ...current,
      activeAppearance: next,
      activeSavedId: null,
    });
  };

  const restoreSignature = () => {
    const current = getClientSnapshot();
    commitLocalSnapshot({
      ...current,
      activeAppearance: cleanAppearance({ key: 'signature' }),
      activeSavedId: null,
    });
  };

  const resetColors = () => {
    const current = getClientSnapshot();
    const baseline = cleanAppearance({ key: current.activeAppearance.key });
    const next: ApexAppearance = {
      ...current.activeAppearance,
      accent: baseline.accent,
      chart: baseline.chart,
      highlight: baseline.highlight,
      signal: baseline.signal,
      glacier: baseline.glacier,
      lilac: baseline.lilac,
      champagne: baseline.champagne,
      customAccent: false,
    };
    commitLocalSnapshot({
      ...current,
      activeAppearance: next,
    });
  };

  const toggleTheme = (persist = true) => {
    const current = getClientSnapshot();
    const nextTheme: AppearanceTheme =
      current.activeAppearance.theme === 'dark' ? 'light' : 'dark';
    const nextSnapshot: AppearanceStoreSnapshot = {
      ...current,
      activeAppearance: cleanAppearance({
        ...current.activeAppearance,
        theme: nextTheme,
      }),
    };
    if (persist) {
      commitLocalSnapshot(nextSnapshot);
    } else {
      commitTransientSnapshot(nextSnapshot);
    }
  };

  const loadSavedAppearance = (id: string): SavedAppearance | null => {
    const current = getClientSnapshot();
    const found = current.savedAppearances.find((x) => x.id === id);
    if (!found) return null;
    commitLocalSnapshot({
      ...current,
      activeAppearance: cleanAppearance(found.appearance),
      activeSavedId: found.id,
    });
    return found;
  };

  const saveNewAppearance = (rawName: string): SaveAppearanceResult => {
    const current = getClientSnapshot();
    const name = rawName.trim().slice(0, 45);
    if (!name) return { ok: false, reason: 'empty' };
    if (current.savedAppearances.length >= MAX_SAVED_APPEARANCES) {
      return { ok: false, reason: 'limit' };
    }
    if (
      current.savedAppearances.some(
        (x) => x.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return { ok: false, reason: 'duplicate' };
    }
    const id = `p${Date.now()}`;
    const entry: SavedAppearance = {
      id,
      name,
      appearance: cleanAppearance(current.activeAppearance),
    };
    const saved = commitLocalSnapshot({
      ...current,
      savedAppearances: [...current.savedAppearances, entry],
      activeSavedId: id,
    });
    return saved ? { ok: true, id } : { ok: false, reason: 'storage' };
  };

  const updateSavedAppearance = (id: string, rawName: string): SaveAppearanceResult => {
      const current = getClientSnapshot();
      const name = rawName.trim().slice(0, 45);
      if (!name) return { ok: false, reason: 'empty' };
      if (
        current.savedAppearances.some(
          (x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        return { ok: false, reason: 'duplicate' };
      }
      const updated = current.savedAppearances.map((x) =>
        x.id === id
          ? {
              id,
              name,
              appearance: cleanAppearance(current.activeAppearance),
            }
          : x,
      );
      const saved = commitLocalSnapshot({
        ...current,
        savedAppearances: updated,
        activeSavedId: id,
      });
      return saved ? { ok: true, id } : { ok: false, reason: 'storage' };
    };

  const deleteSavedAppearance = (id: string): boolean => {
    const current = getClientSnapshot();
    if (!current.savedAppearances.some((x) => x.id === id)) return false;
    return commitLocalSnapshot({
      ...current,
      savedAppearances: current.savedAppearances.filter((x) => x.id !== id),
      activeSavedId: current.activeSavedId === id ? null : current.activeSavedId,
    });
  };

  return {
    appearance: getClientSnapshot().activeAppearance,
    sync: snapshot.sync,
    storageFailed: snapshot.storageFailed,
    retryAccount: store.readAccount,
    savedAppearances: snapshot.savedAppearances,
    activeSavedId: snapshot.activeSavedId,
    setAppearance,
    selectPreset,
    resetPreset,
    restoreSignature,
    resetColors,
    toggleTheme,
    loadSavedAppearance,
    saveNewAppearance,
    updateSavedAppearance,
    deleteSavedAppearance,
  };
}
