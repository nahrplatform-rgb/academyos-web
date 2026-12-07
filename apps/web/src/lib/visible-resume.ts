export const DEFAULT_VISIBLE_RESUME_STALE_MS = 45_000;

export type VisibleResumeOptions = {
  staleMs?: number;
  clock?: () => number;
  lastFreshAt?: () => number;
};

/** Pair browser visibility/focus signals with a bounded freshness lease. */
export function listenForVisibleResume(resume: () => void, options?: VisibleResumeOptions) {
  const clock = options?.clock ?? Date.now;
  const staleMs = options?.staleMs ?? DEFAULT_VISIBLE_RESUME_STALE_MS;
  let lastFresh = options?.lastFreshAt?.() ?? clock();
  let hidden = document.visibilityState === 'hidden';
  let visibilityCoveredFocus = false;
  const triggerIfStale = () => {
    const now = clock();
    const freshAt = options?.lastFreshAt?.() ?? lastFresh;
    if (now - freshAt < staleMs) return;
    lastFresh = now;
    resume();
  };
  const focus = () => {
    if (document.visibilityState !== 'visible') return;
    if (visibilityCoveredFocus) {
      visibilityCoveredFocus = false;
      return;
    }
    triggerIfStale();
  };
  const visibility = () => {
    if (document.visibilityState !== 'visible') {
      hidden = true;
      visibilityCoveredFocus = false;
      return;
    }
    if (!hidden) return;
    hidden = false;
    // The following focus belongs to this same visible return, even if a fast
    // read finishes before it arrives. A later blur starts a distinct return.
    visibilityCoveredFocus = true;
    triggerIfStale();
  };
  const blur = () => { visibilityCoveredFocus = false; };
  window.addEventListener('focus', focus);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    window.removeEventListener('focus', focus);
    window.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', visibility);
  };
}
