import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_VISIBLE_RESUME_STALE_MS, listenForVisibleResume } from './visible-resume';

function withMockBrowser(run: (ctx: {
  win: EventTarget;
  doc: EventTarget & { visibilityState: string };
  visibility: (state: string) => void;
}) => Promise<void> | void) {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'window', { value: win, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: doc, configurable: true });
  const visibility = (state: string) => { doc.visibilityState = state; doc.dispatchEvent(new Event('visibilitychange')); };
  return Promise.resolve(run({ win, doc, visibility })).finally(() => {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  });
}

test('default 45s freshness lease ignores rapid returns and refreshes once when stale', async () => {
  assert.equal(DEFAULT_VISIBLE_RESUME_STALE_MS, 45_000);
  await withMockBrowser(({ win, visibility }) => {
    let now = 10_000;
    let reads = 0;
    const stop = listenForVisibleResume(() => { reads++; }, { clock: () => now });
    try {
      // Initial blur -> focus within 45s is ignored
      now += 20_000;
      win.dispatchEvent(new Event('blur'));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 0, 'blur->focus under 45s is ignored');

      // hidden -> visible within 45s is ignored
      now += 24_999; // 44_999ms total since mount
      win.dispatchEvent(new Event('blur'));
      visibility('hidden');
      visibility('visible');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 0, 'hidden->visible under 45s is ignored');

      // Crosses 45s boundary on distinct return -> triggers once for paired visible+focus
      now += 1; // 45_000ms total since mount
      win.dispatchEvent(new Event('blur'));
      visibility('hidden');
      visibility('visible');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 1, 'paired visible+focus >= 45s triggers once');

      // Another rapid focus right after is ignored
      now += 5_000;
      win.dispatchEvent(new Event('blur'));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 1, 'return within 45s of last refresh is ignored');

      // Background focus is ignored even when stale
      now += 50_000;
      visibility('hidden');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 1, 'background focus cannot fetch private tasks');

      // Unmount cleanup stops further refreshes
      stop();
      visibility('visible');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 1, 'unmounted listeners cannot refresh');
    } finally {
      stop();
    }
  });
});

test('lastFreshAt option defers resume when caller marks data fresh', async () => {
  await withMockBrowser(({ win }) => {
    let now = 0;
    let freshAt = 0;
    let reads = 0;
    const stop = listenForVisibleResume(() => { reads++; }, { clock: () => now, lastFreshAt: () => freshAt });
    try {
      now = 30_000;
      // Caller just refreshed manually at 30_000
      freshAt = 30_000;
      now = 60_000;
      win.dispatchEvent(new Event('blur'));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 0, 'manual refresh extends freshness lease');

      now = 75_000;
      win.dispatchEvent(new Event('blur'));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 1, 'resumes once 45s elapsed since lastFreshAt');
    } finally {
      stop();
    }
  });
});

test('staleMs: 0 pairs focus/visibility immediately on every distinct return', async () => {
  await withMockBrowser(async ({ win, visibility }) => {
    let reads = 0;
    const stop = listenForVisibleResume(() => { reads++; }, { staleMs: 0 });
    try {
      win.dispatchEvent(new Event('focus'));
      await new Promise(resolve => setTimeout(resolve, 40));
      visibility('visible');
      assert.equal(reads, 1, 'unchanged visibility does not repeat a focus read');
      win.dispatchEvent(new Event('blur'));
      visibility('hidden');
      visibility('visible');
      await new Promise(resolve => setTimeout(resolve, 40));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 2, 'visible then focus is one return even if the first read is fast');
      win.dispatchEvent(new Event('blur'));
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 3, 'distinct window return immediately checks again');
      visibility('hidden');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 3, 'background focus cannot fetch private tasks');
      stop();
      visibility('visible');
      win.dispatchEvent(new Event('focus'));
      assert.equal(reads, 3, 'unmounted listeners cannot refresh');
    } finally {
      stop();
    }
  });
});
