'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

// Read recovery records after hydration. Local updates remain authoritative for this mount.
function subscribeRecovery(update: () => void) {
  window.addEventListener('storage', update);
  return () => window.removeEventListener('storage', update);
}
export function useRecoveryState<T>(key: string, parse: (raw: string | null) => T) {
  const read = useCallback(() => {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }, [key]);
  const raw = useSyncExternalStore(subscribeRecovery, read, () => null);
  const [override, setOverride] = useState<{ value: T } | null>(null);
  return [override ? override.value : parse(raw), (value: T) => setOverride({ value })] as const;
}
