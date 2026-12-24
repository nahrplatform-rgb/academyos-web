'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';

export interface ApexCommandNavItem {
  href: string;
  label: string;
  group?: string;
}

export interface ApexCommandSearchProps {
  locale: string;
  navigation: ApexCommandNavItem[];
  onNavigate?: ComponentProps<'a'>['onClick'];
  switcherHref?: string;
  prefetch?: false;
}

export function ApexCommandSearch({
  locale,
  navigation,
  onNavigate,
  switcherHref,
  prefetch,
}: ApexCommandSearchProps) {
  const ar = locale === 'ar';
  const dialogId = useId();
  const titleId = useId();
  const listboxId = useId();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const wasOpenRef = useRef(false);

  const items = useMemo(() => {
    const base = [...navigation];
    if (switcherHref && !base.some((item) => item.href === switcherHref)) {
      base.push({
        href: switcherHref,
        label: ar ? 'تبديل مساحة العمل' : 'Switch workspace',
        group: ar ? 'مساحة العمل' : 'Workspace',
      });
    }
    return base;
  }, [navigation, switcherHref, ar]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.group?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

  const clampedIndex = results.length
    ? Math.min(activeIndex, results.length - 1)
    : -1;

  const openDialog = useCallback(() => {
    setQuery('');
    setActiveIndex(0);
    setOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey) return;
      if (!open && event.target instanceof HTMLElement && (
        event.target.isContentEditable || event.target.closest('input, textarea, select, [role=dialog], dialog')
      )) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((prev) => {
          if (prev) return false;
          setQuery('');
          setActiveIndex(0);
          return true;
        });
      }
    };
    document.addEventListener('keydown', onGlobalKeyDown);
    return () => document.removeEventListener('keydown', onGlobalKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && clampedIndex >= 0) {
      linkRefs.current[clampedIndex]?.scrollIntoView({block: 'nearest'});
    }
  }, [open, clampedIndex]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      wasOpenRef.current = true;
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
      window.requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
      return;
    }
    if (!results.length || event.target !== inputRef.current || event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      const activeEl =
        clampedIndex >= 0 ? linkRefs.current[clampedIndex] : null;
      if (activeEl) {
        event.preventDefault();
        activeEl.click();
      }
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="search"
        aria-haspopup="dialog"
        aria-controls={open ? dialogId : undefined}
        aria-expanded={open}
        aria-label={ar ? 'ابحث عن أي شيء' : 'Find anything'}
        aria-keyshortcuts="Meta+K Control+K"
        onClick={openDialog}
      >
        <svg
          aria-hidden="true"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 5 5" />
        </svg>
        <span>{ar ? 'ابحث عن أي شيء' : 'Find anything'}</span>
        <span className="kbd" aria-hidden="true" data-kbd="⌘ K" />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        className="modal cmd"
        aria-labelledby={titleId}
        dir={ar ? 'rtl' : 'ltr'}
        onCancel={(e) => {
          e.preventDefault();
          closeDialog();
        }}
        onClose={() => {
          if (open && !dialogRef.current?.open) closeDialog();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeDialog();
          }
        }}
        onKeyDown={handleDialogKeyDown}
      >
        {open ? (
          <>
            <div className="between" style={{ marginBottom: 8 }}>
          <small className="eyebrow">
            {ar ? 'ACADEMYOS · مساحة العمل' : 'ACADEMYOS · WORKSPACE'}
          </small>
          <button
            type="button"
            className="iconbtn"
            aria-label={ar ? 'إغلاق البحث' : 'Close search'}
            onClick={closeDialog}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <h2 id={titleId}>{ar ? 'ابحث عن أي شيء' : 'Find anything'}</h2>

        <input
          ref={inputRef}
          type="search"
          className="field"
          style={{ width: '100%', margin: '15px 0' }}
          placeholder={
            ar
              ? 'ابحث في وجهات مساحة العمل المصرح بها…'
              : 'Search authorized workspaces…'
          }
          aria-label={ar ? 'بحث الأوامر' : 'Command search'}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={
            clampedIndex >= 0 ? `${listboxId}-opt-${clampedIndex}` : undefined
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
        />

        <div
          id={listboxId}
          role="listbox"
          aria-label={ar ? 'وجهات التنقل' : 'Navigation destinations'}
        >
          {results.length ? (
            results.map((item, index) => {
              const isActive = index === clampedIndex;
              return (
                <Link
                  key={item.href}
                  ref={(el) => {
                    linkRefs.current[index] = el;
                  }}
                  id={`${listboxId}-opt-${index}`}
                  role="option"
                  aria-selected={isActive}
                  href={item.href}
                  prefetch={prefetch}
                  className={`panelrow ${isActive ? 'selected' : ''}`.trim()}
                  style={
                    isActive
                      ? {
                          background: 'var(--accent-soft, #7991c118)',
                          borderRadius: 8,
                          paddingInline: 8,
                        }
                      : undefined
                  }
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={(e) => {
                    // The destination may take over navigation to ask about a draft.
                    // Dismiss this modal even when its handler calls preventDefault.
                    closeDialog();
                    onNavigate?.(e);
                  }}
                >
                  <div className="grow">
                    <strong>{item.label}</strong>
                    {item.group ? <small>{item.group}</small> : null}
                  </div>
                  <span className="chev" aria-hidden="true">
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={ar ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
                    </svg>
                  </span>
                </Link>
              );
            })
          ) : (
            <div className="empty">
              {ar ? 'لا توجد نتائج مطابقة.' : 'No matching destinations.'}
            </div>
          )}
        </div>
          </>
        ) : null}
      </dialog>
    </>
  );
}

export default ApexCommandSearch;
