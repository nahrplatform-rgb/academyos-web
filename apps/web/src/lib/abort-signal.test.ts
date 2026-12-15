import { test } from "node:test";
import assert from "node:assert/strict";
import { combineSignals, timeoutSignal } from "./abort-signal";

function withSafari16AbortSignal(fn: () => Promise<void> | void) {
  return async () => {
    const originalAny = AbortSignal.any;
    const originalTimeout = AbortSignal.timeout;
    Object.defineProperty(AbortSignal, "any", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(AbortSignal, "timeout", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      await fn();
    } finally {
      Object.defineProperty(AbortSignal, "any", {
        value: originalAny,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(AbortSignal, "timeout", {
        value: originalTimeout,
        configurable: true,
        writable: true,
      });
    }
  };
}

test("native timeoutSignal aborts with TimeoutError after elapsed ms", async () => {
  const signal = timeoutSignal(20);
  assert.equal(signal.aborted, false);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(signal.aborted, true);
  assert.equal((signal.reason as Error)?.name, "TimeoutError");
});

test("native combineSignals handles empty, undefined, single, and multi-signal abort", () => {
  assert.equal(combineSignals([]).aborted, false);
  assert.equal(combineSignals([undefined]).aborted, false);

  const single = new AbortController();
  assert.equal(combineSignals([undefined, single.signal]), single.signal);

  const a = new AbortController();
  const b = new AbortController();
  const combined = combineSignals([a.signal, undefined, b.signal]);
  assert.equal(combined.aborted, false);
  b.abort("stop_b");
  assert.equal(combined.aborted, true);
  assert.equal(combined.reason, "stop_b");
});

test(
  "Safari 16 fallback timeoutSignal aborts with TimeoutError",
  withSafari16AbortSignal(async () => {
    assert.equal(AbortSignal.timeout, undefined);
    const signal = timeoutSignal(20);
    assert.equal(signal.aborted, false);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(signal.aborted, true);
    assert.equal((signal.reason as Error)?.name, "TimeoutError");
  }),
);

test(
  "Safari 16 fallback combineSignals handles pre-aborted signals and preserves reason",
  withSafari16AbortSignal(() => {
    assert.equal(AbortSignal.any, undefined);
    const a = new AbortController();
    const b = new AbortController();
    a.abort("pre_aborted");

    const combined = combineSignals([a.signal, b.signal]);
    assert.equal(combined.aborted, true);
    assert.equal(combined.reason, "pre_aborted");
  }),
);

test(
  "Safari 16 fallback combineSignals aborts once and cleans up remaining listeners",
  withSafari16AbortSignal(() => {
    assert.equal(AbortSignal.any, undefined);
    const a = new AbortController();
    const b = new AbortController();

    let removedOnB = 0;
    const origRemoveB = b.signal.removeEventListener.bind(b.signal);
    b.signal.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => {
      if (type === "abort") removedOnB++;
      return origRemoveB(type, listener, options);
    }) as typeof b.signal.removeEventListener;

    const combined = combineSignals([a.signal, b.signal]);
    let abortEvents = 0;
    combined.addEventListener("abort", () => {
      abortEvents++;
    });

    a.abort("first_reason");
    assert.equal(combined.aborted, true);
    assert.equal(combined.reason, "first_reason");
    assert.equal(removedOnB, 1);

    b.abort("second_reason");
    assert.equal(abortEvents, 1);
    assert.equal(combined.reason, "first_reason");
  }),
);

test(
  "Safari 16 fallback combineSignals handles empty and single-signal inputs",
  withSafari16AbortSignal(() => {
    const empty = combineSignals([undefined]);
    assert.equal(empty.aborted, false);

    const single = new AbortController();
    assert.equal(combineSignals([single.signal, undefined]), single.signal);
  }),
);
