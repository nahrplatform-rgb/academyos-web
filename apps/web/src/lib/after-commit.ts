// Coalesce initial reads and storage hydration. An effect torn down in the
// same turn must never start a request or hydrate the next account's state.
export function afterCommit(start: () => void | (() => void)) {
  let cancelled = false;
  let dispose: void | (() => void);
  queueMicrotask(() => {
    if (!cancelled) dispose = start();
  });
  return () => {
    cancelled = true;
    if (typeof dispose === 'function') dispose();
  };
}
