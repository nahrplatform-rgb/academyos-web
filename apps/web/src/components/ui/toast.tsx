"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "success" | "info" | "warning" | "error";

type ToastEntry = {
  id: string;
  message: string;
  tone: ToastTone;
};

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone, options?: { replaceGroup?: string }) => void;
  dismissToast: (id: string) => void;
};

const noopToast: ToastContextValue = {
  showToast: () => {},
  dismissToast: () => {},
};

const ToastContext = createContext<ToastContextValue>(noopToast);

const AUTO_DISMISS_MS = 4000;
const MAX_VISIBLE_TOASTS = 3;

export function ToastProvider({
  children,
  locale = "en",
}: {
  children: ReactNode;
  locale?: string;
}) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const timers = useRef<Map<string, number>>(new Map());
  const groups = useRef<Map<string, string | undefined>>(new Map());
  const counter = useRef(0);
  const ar = locale === "ar";

  const dismissToast = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
    groups.current.delete(id);
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "info", options?: { replaceGroup?: string }) => {
      const trimmed = message.trim();
      if (!trimmed) return;
      const replaceGroup = options?.replaceGroup?.trim() || `${tone}:${trimmed}`;
      for (const [existingId, group] of groups.current) {
        if (group === replaceGroup) dismissToast(existingId);
      }
      counter.current += 1;
      const id = `toast-${counter.current}`;
      groups.current.set(id, replaceGroup);
      setToasts((prev) => [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), { id, message: trimmed, tone }]);
      const timer = window.setTimeout(() => {
        timers.current.delete(id);
        groups.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, AUTO_DISMISS_MS);
      timers.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => window.clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext value={value}>
      {children}
      <div
        className="apex-toast-region"
        aria-live="polite"
        aria-relevant="additions text"
        dir={ar ? "rtl" : "ltr"}
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`toast apex-toast apex-toast-${item.tone}`}
            data-tone={item.tone}
          >
            <span className="apex-toast-dot" aria-hidden="true" />
            <span className="apex-toast-message">{item.message}</span>
            <button
              type="button"
              className="apex-toast-close"
              aria-label={ar ? "إغلاق الإشعار" : "Dismiss notification"}
              onClick={() => dismissToast(item.id)}
            >
              <svg
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
