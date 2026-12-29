'use client';

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

type PlatformDrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  dir?: 'ltr' | 'rtl';
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * Universal Apex Signature right-side slide-over drawer for Platform Owner.
 * Mirrors automatically in RTL via logical CSS properties (`inset-inline-end`).
 */
export default function PlatformDrawer({
  open,
  onClose,
  title,
  eyebrow,
  subtitle,
  dir = 'ltr',
  closeLabel,
  children,
  footer,
}: PlatformDrawerProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus.current?.isConnected) {
        previousFocus.current.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div className="po-drawer-backdrop" aria-hidden="true" onClick={onClose} />
      <aside className="po-drawer" role="dialog" aria-modal="true" aria-label={title} dir={dir}>
        <header className="po-drawer-head">
          <div style={{ minInlineSize: 0 }}>
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
            {subtitle && <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--po-muted)' }}>{subtitle}</p>}
          </div>
          <button ref={closeRef} type="button" className="po-btn po-btn--ghost po-btn--sm" aria-label={closeLabel} onClick={onClose}>×</button>
        </header>
        <div className="po-drawer-body">{children}</div>
        {footer && <footer className="po-drawer-foot">{footer}</footer>}
      </aside>
    </>
  );
}
