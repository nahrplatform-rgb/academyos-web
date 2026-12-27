'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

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
  const ar = resolvedDir === 'rtl';
  const resolvedCloseLabel = closeLabel ?? (ar ? 'إغلاق' : 'Close');
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const attemptClose = useCallback(() => {
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  }, [dirty, onClose]);

  const attemptCloseRef = useRef(attemptClose);
  useEffect(() => {
    attemptCloseRef.current = attemptClose;
  }, [attemptClose]);

  useEffect(() => {
    if (!open) return;
    prevFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        attemptCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prevFocus.current?.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || !dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [open, dirty]);

  if (!open) return null;

  const showDiscardBar = dirty && confirmDiscard;

  return (
    <>
      <div className="ao-drawer-backdrop" aria-hidden="true" onClick={attemptClose} />
      <aside className="ao-drawer" role="dialog" aria-modal="true" aria-label={title} dir={resolvedDir}>
        <header className="ao-drawer-head">
          <div style={{ minInlineSize: 0 }}>
            {eyebrow && <span className="ao-eyebrow">{eyebrow}</span>}
            <h2>{title}</h2>
            {subtitle && <div className="ao-row-sub">{subtitle}</div>}
          </div>
          <button ref={closeRef} type="button" className="ao-btn ao-btn--ghost ao-btn--sm" aria-label={resolvedCloseLabel} onClick={attemptClose}>×</button>
        </header>
        {showDiscardBar && (
          <div
            role="alert"
            style={{
              padding: '10px 18px',
              background: 'rgba(217, 119, 6, 0.14)',
              borderBottom: '1px solid var(--ao-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              fontSize: 12.5,
            }}
          >
            <strong>{ar ? 'لديك تعديلات غير محفوظة' : 'You have unsaved changes'}</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="ao-btn ao-btn--sm" onClick={() => setConfirmDiscard(false)}>
                {ar ? 'متابعة التعديل' : 'Keep editing'}
              </button>
              <button
                type="button"
                className="ao-btn ao-btn--sm"
                style={{ borderColor: '#dc2626', color: '#dc2626' }}
                onClick={() => {
                  setConfirmDiscard(false);
                  onClose();
                }}
              >
                {ar ? 'تجاهل التعديلات' : 'Discard changes'}
              </button>
            </div>
          </div>
        )}
        <div className="ao-drawer-body">{children}</div>
        {footer && <footer className="ao-drawer-foot">{footer}</footer>}
      </aside>
    </>
  );
}
