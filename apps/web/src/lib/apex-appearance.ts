'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  APPEARANCE_CHANGE_EVENT,
  APPEARANCE_STORAGE_KEY,
  COLOR_SLOTS,
  MAX_SAVED_APPEARANCES,
  PERSONAL_STORAGE_KEY,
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
}

const SERVER_SNAPSHOT: AppearanceStoreSnapshot = {
  activeAppearance: cleanAppearance({ key: 'signature' }),
  savedAppearances: [],
  activeSavedId: null,
};

let clientSnapshot: AppearanceStoreSnapshot | null = null;
let localMutationVersion = 0;
let activeSyncCount = 0;
let syncSaveTimer: ReturnType<typeof setTimeout> | null = null;
let isDispatchingInternal = false;
const listeners = new Set<() => void>();

function readBrowserStorage(): AppearanceStoreSnapshot {
  let activeAppearance = cleanAppearance({ key: 'signature' });
  let savedAppearances: SavedAppearance[] = [];
  if (typeof window !== 'undefined') {
    try {
      const savedRaw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (savedRaw) {
        activeAppearance = cleanAppearance(JSON.parse(savedRaw));
      }
    } catch {
      // Ignore storage read errors.
    }
    try {
      const listRaw = window.localStorage.getItem(PERSONAL_STORAGE_KEY);
      if (listRaw) {
        savedAppearances = cleanSavedAppearances(JSON.parse(listRaw));
      }
    } catch {
      // Ignore storage read errors.
    }
  }
  return {
    activeAppearance,
    savedAppearances,
    activeSavedId: null,
  };
}

function getClientSnapshot(): AppearanceStoreSnapshot {
  if (!clientSnapshot) {
    clientSnapshot = readBrowserStorage();
  }
  return clientSnapshot;
}

function getServerSnapshot(): AppearanceStoreSnapshot {
  return SERVER_SNAPSHOT;
}

function notifyListeners(dispatchWindowEvent: boolean): void {
  for (const listener of listeners) {
    listener();
  }
  if (dispatchWindowEvent && typeof window !== 'undefined') {
    isDispatchingInternal = true;
    try {
      window.dispatchEvent(new Event(APPEARANCE_CHANGE_EVENT));
    } finally {
      isDispatchingInternal = false;
    }
  }
}

function persistLocalStorage(snapshot: AppearanceStoreSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify(snapshot.activeAppearance),
    );
  } catch {
    // Ignore storage write errors.
  }
  try {
    window.localStorage.setItem(
      PERSONAL_STORAGE_KEY,
      JSON.stringify(snapshot.savedAppearances),
    );
  } catch {
    // Ignore storage write errors.
  }
}

function scheduleAccountPut(snapshot: AppearanceStoreSnapshot): void {
  if (typeof window === 'undefined' || activeSyncCount <= 0) return;
  if (syncSaveTimer) clearTimeout(syncSaveTimer);
  syncSaveTimer = setTimeout(() => {
    syncSaveTimer = null;
    void fetch('/api/appearance', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activeAppearance: snapshot.activeAppearance,
        savedAppearances: snapshot.savedAppearances,
      }),
    }).catch(() => {
      // Silently tolerate offline / unauthenticated responses.
    });
  }, 400);
}

function commitTransientSnapshot(next: AppearanceStoreSnapshot): void {
  localMutationVersion += 1;
  clientSnapshot = next;
  applyAppearanceToDocument(next.activeAppearance);
  notifyListeners(true);
}

function commitLocalSnapshot(next: AppearanceStoreSnapshot): void {
  localMutationVersion += 1;
  clientSnapshot = next;
  persistLocalStorage(next);
  applyAppearanceToDocument(next.activeAppearance);
  notifyListeners(true);
  scheduleAccountPut(next);
}

function hydrateFromAccountSnapshot(next: AppearanceStoreSnapshot): void {
  clientSnapshot = next;
  persistLocalStorage(next);
  applyAppearanceToDocument(next.activeAppearance);
  notifyListeners(true);
}

function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);

  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (
      event.key !== null &&
      event.key !== APPEARANCE_STORAGE_KEY &&
      event.key !== PERSONAL_STORAGE_KEY
    ) {
      return;
    }
    const prev = getClientSnapshot();
    const fresh = readBrowserStorage();
    clientSnapshot = {
      ...fresh,
      activeSavedId: fresh.savedAppearances.some(
        (x) => x.id === prev.activeSavedId,
      )
        ? prev.activeSavedId
        : null,
    };
    applyAppearanceToDocument(clientSnapshot.activeAppearance);
    notifyListeners(false);
  };

  const onExternalAppearanceEvent = () => {
    if (isDispatchingInternal) return;
    const prev = getClientSnapshot();
    const fresh = readBrowserStorage();
    clientSnapshot = {
      ...fresh,
      activeSavedId: fresh.savedAppearances.some(
        (x) => x.id === prev.activeSavedId,
      )
        ? prev.activeSavedId
        : null,
    };
    applyAppearanceToDocument(clientSnapshot.activeAppearance);
    notifyListeners(false);
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(APPEARANCE_CHANGE_EVENT, onExternalAppearanceEvent);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(
      APPEARANCE_CHANGE_EVENT,
      onExternalAppearanceEvent,
    );
  };
}

export interface SaveAppearanceResult {
  ok: boolean;
  reason?: 'empty' | 'limit' | 'duplicate';
  id?: string;
}

export function useApexAppearance(options?: {
  syncAccount?: boolean;
  hydrateAccount?: boolean;
}) {
  const syncAccount = options?.syncAccount === true;
  const hydrateAccount = options?.hydrateAccount === true;
  const snapshot = useSyncExternalStore(
    subscribeStore,
    getClientSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    applyAppearanceToDocument(snapshot.activeAppearance);
  }, [snapshot.activeAppearance]);

  useEffect(() => {
    if (!syncAccount || typeof window === 'undefined') return;
    activeSyncCount += 1;
    return () => {
      activeSyncCount = Math.max(0, activeSyncCount - 1);
    };
  }, [syncAccount]);

  useEffect(() => {
    if (!hydrateAccount || typeof window === 'undefined') return;
    const controller = new AbortController();
    const versionAtStart = localMutationVersion;

    void fetch('/api/appearance', {
      method: 'GET',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          void res.body?.cancel();
          return;
        }
        const json = (await res.json()) as Record<string, unknown> | null;
        if (!json || typeof json !== 'object') return;
        if ('data' in json && (!json.data || typeof json.data !== 'object')) {
          return;
        }
        const payload =
          'data' in json
            ? (json.data as Record<string, unknown>)
            : json;
        // Never overwrite an explicit local change made while initial GET was in-flight.
        if (localMutationVersion !== versionAtStart) return;

        const current = getClientSnapshot();
        const rawActive = payload.activeAppearance ?? payload.appearance;
        const nextActive = rawActive
          ? cleanAppearance(rawActive)
          : current.activeAppearance;
        const nextSaved = Array.isArray(payload.savedAppearances)
          ? cleanSavedAppearances(payload.savedAppearances)
          : current.savedAppearances;

        hydrateFromAccountSnapshot({
          activeAppearance: nextActive,
          savedAppearances: nextSaved,
          activeSavedId: nextSaved.some((x) => x.id === current.activeSavedId)
            ? current.activeSavedId
            : null,
        });
      })
      .catch(() => {
        // Silently fall back to localStorage when offline / unauthenticated / aborted.
      });

    return () => {
      controller.abort();
    };
  }, [hydrateAccount]);

  const setAppearance = useCallback(
    (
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
    },
    [],
  );

  const selectPreset = useCallback(
    (key: AppearancePresetKey, keepDensity = true) => {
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
    },
    [],
  );

  const resetPreset = useCallback(() => {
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
  }, []);

  const restoreSignature = useCallback(() => {
    const current = getClientSnapshot();
    commitLocalSnapshot({
      ...current,
      activeAppearance: cleanAppearance({ key: 'signature' }),
      activeSavedId: null,
    });
  }, []);

  const resetColors = useCallback(() => {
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
  }, []);

  const toggleTheme = useCallback((persist = true) => {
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
  }, []);

  const loadSavedAppearance = useCallback((id: string): SavedAppearance | null => {
    const current = getClientSnapshot();
    const found = current.savedAppearances.find((x) => x.id === id);
    if (!found) return null;
    commitLocalSnapshot({
      ...current,
      activeAppearance: cleanAppearance(found.appearance),
      activeSavedId: found.id,
    });
    return found;
  }, []);

  const saveNewAppearance = useCallback((rawName: string): SaveAppearanceResult => {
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
    commitLocalSnapshot({
      ...current,
      savedAppearances: [...current.savedAppearances, entry],
      activeSavedId: id,
    });
    return { ok: true, id };
  }, []);

  const updateSavedAppearance = useCallback(
    (id: string, rawName: string): SaveAppearanceResult => {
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
      commitLocalSnapshot({
        ...current,
        savedAppearances: updated,
        activeSavedId: id,
      });
      return { ok: true, id };
    },
    [],
  );

  const deleteSavedAppearance = useCallback((id: string): boolean => {
    const current = getClientSnapshot();
    if (!current.savedAppearances.some((x) => x.id === id)) return false;
    commitLocalSnapshot({
      ...current,
      savedAppearances: current.savedAppearances.filter((x) => x.id !== id),
      activeSavedId: current.activeSavedId === id ? null : current.activeSavedId,
    });
    return true;
  }, []);

  return {
    appearance: snapshot.activeAppearance,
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
