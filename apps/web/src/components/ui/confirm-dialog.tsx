"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "./controls";

export type ConfirmDialogOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "destructive";
};

export type ConfirmFn = (options: ConfirmDialogOptions) => Promise<boolean>;

export type ConfirmDialogHandle = ConfirmFn & {
  confirm: ConfirmFn;
};

type PendingConfirm = {
  options: ConfirmDialogOptions;
  resolve: (confirmed: boolean) => void;
};

function fallbackConfirm(options: ConfirmDialogOptions): Promise<boolean> {
  if (typeof window !== "undefined" && typeof window.confirm === "function") {
    const promptText = options.description
      ? `${options.title}\n\n${options.description}`
      : options.title;
    return Promise.resolve(window.confirm(promptText));
  }
  return Promise.resolve(false);
}

const fallbackHandle: ConfirmDialogHandle = Object.assign(
  (options: ConfirmDialogOptions) => fallbackConfirm(options),
  { confirm: fallbackConfirm },
);

const ConfirmDialogContext = createContext<ConfirmDialogHandle>(fallbackHandle);

export function ConfirmDialogProvider({
  children,
  locale = "en",
}: {
  children: ReactNode;
  locale?: string;
}) {
  const [queue, setQueue] = useState<PendingConfirm[]>([]);
  const active = queue[0] ?? null;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const queueRef = useRef<PendingConfirm[]>([]);
  const titleId = useId();
  const descriptionId = useId();
  const ar = locale === "ar";

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  const settle = useCallback((result: boolean) => {
    setQueue((prev) => {
      const [current, ...rest] = prev;
      if (current) {
        queueMicrotask(() => current.resolve(result));
      }
      return rest;
    });
  }, []);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      setQueue((prev) => [...prev, { options, resolve }]);
    });
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (active) {
      if (!dialog.open) {
        if (
          typeof document !== "undefined" &&
          document.activeElement instanceof HTMLElement
        ) {
          openerRef.current = document.activeElement;
        }
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      const raf = window.requestAnimationFrame(() => {
        cancelButtonRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (dialog.open && typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener && opener.isConnected) {
      window.requestAnimationFrame(() => {
        opener.focus({ preventScroll: true });
      });
    }
  }, [active]);

  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        item.resolve(false);
      }
    };
  }, []);

  const handle = useMemo<ConfirmDialogHandle>(
    () =>
      Object.assign((options: ConfirmDialogOptions) => confirm(options), {
        confirm,
      }),
    [confirm],
  );

  const tone = active?.options.tone ?? "primary";
  const confirmLabel =
    active?.options.confirmLabel ?? (ar ? "تأكيد" : "Confirm");
  const cancelLabel =
    active?.options.cancelLabel ?? (ar ? "إلغاء" : "Cancel");

  return (
    <ConfirmDialogContext value={handle}>
      {children}
      <dialog
        ref={dialogRef}
        className="modal confirm-dialog"
        aria-labelledby={titleId}
        aria-describedby={active?.options.description ? descriptionId : undefined}
        dir={ar ? "rtl" : "ltr"}
        onCancel={(event) => {
          event.preventDefault();
          settle(false);
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            settle(false);
          }
        }}
      >
        {active ? (
          <div className="confirm-dialog-body">
            <h2 id={titleId} className="confirm-dialog-title">
              {active.options.title}
            </h2>
            {active.options.description ? (
              <p id={descriptionId} className="confirm-dialog-description">
                {active.options.description}
              </p>
            ) : null}
            <div className="confirm-dialog-actions">
              <Button
                ref={cancelButtonRef}
                type="button"
                onClick={() => settle(false)}
              >
                {cancelLabel}
              </Button>
              <Button
                type="button"
                variant={tone === "primary" ? "primary" : "default"}
                className={
                  tone === "destructive" ? "confirm-destructive" : undefined
                }
                onClick={() => settle(true)}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </ConfirmDialogContext>
  );
}

export function useConfirmDialog(): ConfirmDialogHandle {
  return useContext(ConfirmDialogContext);
}
