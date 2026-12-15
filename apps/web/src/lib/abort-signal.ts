/**
 * Safari <17.4 compatibility helpers for AbortSignal.timeout and AbortSignal.any.
 */

export function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => {
    const reason =
      typeof DOMException !== "undefined"
        ? new DOMException("The operation was aborted due to timeout", "TimeoutError")
        : Object.assign(new Error("The operation was aborted due to timeout"), {
            name: "TimeoutError",
          });
    controller.abort(reason);
  }, ms);
  if (
    typeof timer === "object" &&
    timer !== null &&
    "unref" in timer &&
    typeof (timer as { unref?: () => void }).unref === "function"
  ) {
    (timer as { unref: () => void }).unref();
  }
  return controller.signal;
}

export function combineSignals(signals: Array<AbortSignal | undefined>): AbortSignal {
  const active = signals.filter((signal): signal is AbortSignal => signal !== undefined);
  if (active.length === 0) {
    return new AbortController().signal;
  }
  if (active.length === 1) {
    return active[0];
  }
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any === "function") {
    return AbortSignal.any(active);
  }

  const already = active.find((signal) => signal.aborted);
  if (already) {
    const controller = new AbortController();
    controller.abort(already.reason);
    return controller.signal;
  }

  const controller = new AbortController();
  const entries: Array<{ signal: AbortSignal; onAbort: () => void }> = [];
  const cleanup = () => {
    for (const entry of entries) {
      entry.signal.removeEventListener("abort", entry.onAbort);
    }
    entries.length = 0;
  };

  for (const signal of active) {
    const onAbort = () => {
      cleanup();
      controller.abort(signal.reason);
    };
    entries.push({ signal, onAbort });
    signal.addEventListener("abort", onAbort, { once: true });
  }

  return controller.signal;
}
