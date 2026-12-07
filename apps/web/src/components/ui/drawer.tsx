"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { Button } from "./controls";

export type DrawerProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  arabic?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  description?: string;
  className?: string;
};

export function Drawer({
  open,
  title,
  onClose,
  arabic = false,
  children,
  footer,
  description,
  className = "",
}: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!wasOpenRef.current) {
        openerRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      }
      wasOpenRef.current = true;
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      const raf = window.requestAnimationFrame(() => {
        closeRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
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
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`apex-drawer ${className}`.trim()}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      dir={arabic ? "rtl" : "ltr"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      {open ? (
        <div className="apex-drawer-surface">
          <header className="apex-drawer-head">
            <div className="apex-drawer-title-group">
              <h2 id={titleId}>{title}</h2>
              {description ? (
                <p id={descriptionId} className="apex-drawer-description">
                  {description}
                </p>
              ) : null}
            </div>
            <Button
              ref={closeRef}
              type="button"
              className="workspace-icon-button apex-drawer-close"
              aria-label={arabic ? "إغلاق" : "Close"}
              onClick={onClose}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </Button>
          </header>
          <div className="apex-drawer-body">{children}</div>
          {footer ? <footer className="apex-drawer-foot">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}
