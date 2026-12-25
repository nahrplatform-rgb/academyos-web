'use client';

import { useEffect, useRef, type ReactNode } from 'react';

type OwnerDrawerProps = {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  closeLabel?: string;
  dirty?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

export default function OwnerDrawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  locale,
  dir,
  closeLabel,
  dirty = false,
  children,
  footer,
}: OwnerDrawerProps) {
  const resolvedDir = dir ?? (locale === 'ar' ? 'rtl' : 'ltr');
  const resolvedCloseLabel = closeLabel ?? (locale === 'ar' ? 'إغلاق' : 'Close');
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    prevFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocus.current?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div className="ao-drawer-backdrop" aria-hidden="true" onClick={() => { if (!dirty) onClose(); }} />
      <aside className="ao-drawer" role="dialog" aria-modal="true" aria-label={title} dir={resolvedDir}>
        <header className="ao-drawer-head">
          <div style={{ minInlineSize: 0 }}>
            {eyebrow && <span className="ao-eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
            {subtitle && <div className="ao-row-sub">{subtitle}</div>}
          </div>
          <button ref={closeRef} type="button" className="ao-btn ao-btn--ghost ao-btn--sm" aria-label={resolvedCloseLabel} onClick={onClose}>×</button>
        </header>
        <div className="ao-drawer-body">{children}</div>
        {footer && <footer className="ao-drawer-foot">{footer}</footer>}
      </aside>
    </>
  );
}
