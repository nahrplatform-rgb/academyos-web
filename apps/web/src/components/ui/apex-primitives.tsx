'use client';

import {
  useCallback,
  useEffect, useLayoutEffect,
  useId,
  useRef,
  type ComponentProps,
  type ReactNode,
} from 'react';

export type BentoCardTone = 'default' | 'hero' | 'mint' | 'lime' | 'money';

export type BentoCardProps = ComponentProps<'section'> & {
  tone?: BentoCardTone;
};

const TONE_CLASS: Record<BentoCardTone, string> = {
  default: 'card',
  hero: 'hero',
  mint: 'card bento mint',
  lime: 'card bento lime',
  money: 'card moneyhero',
};

export function BentoCard({
  tone = 'default',
  className = '',
  ...props
}: BentoCardProps) {
  return (
    <section
      className={`${TONE_CLASS[tone]} ${className}`.trim()}
      {...props}
    />
  );
}

export interface MetricTileProps {
  eyebrow: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
  tone?: Exclude<BentoCardTone, 'money'>;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function MetricTile({
  eyebrow,
  value,
  detail,
  icon,
  tone = 'default',
  action,
  children,
  className = '',
}: MetricTileProps) {
  return (
    <BentoCard tone={tone} className={className}>
      <div className="between">
        <span className="eyebrow">{eyebrow}</span>
        {icon}
      </div>
      <div className="big">{value}</div>
      {detail ? <small className="muted">{detail}</small> : null}
      {children}
      {action ? <div style={{ marginTop: 10 }}>{action}</div> : null}
    </BentoCard>
  );
}

export interface SectionHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 'h1' | 'h2' | 'h3';
  className?: string;
  id?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  headingLevel = 'h2',
  className = '',
  id,
}: SectionHeaderProps) {
  const Heading = headingLevel;
  const wrapperClass = headingLevel === 'h1' ? 'pagehead' : 'sectionhead';
  return (
    <div className={`${wrapperClass} ${className}`.trim()}>
      <div>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <Heading id={id}>{title}</Heading>
        {subtitle ? <p className="sub">{subtitle}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export interface EmptyStateProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`card empty-state empty ${className}`.trim()}>
      {icon ? <div style={{ marginBottom: 8 }}>{icon}</div> : null}
      {title ? <strong style={{ display: 'block' }}>{title}</strong> : null}
      {description ? (
        <p className="sub" style={{ marginTop: 6 }}>
          {description}
        </p>
      ) : null}
      {action ? <div style={{ marginTop: 12 }}>{action}</div> : null}
    </div>
  );
}

export interface ErrorRecoveryBannerProps {
  title?: ReactNode;
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  actions?: ReactNode;
  className?: string;
}

export function ErrorRecoveryBanner({
  title,
  message,
  onRetry,
  retryLabel = 'Retry',
  actions,
  className = '',
}: ErrorRecoveryBannerProps) {
  return (
    <div role="alert" className={`alert attention ${className}`.trim()}>
      <div className="between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="grow">
          {title ? (
            <strong style={{ display: 'block', marginBottom: 4 }}>
              {title}
            </strong>
          ) : null}
          <span>{message}</span>
        </div>
        <div className="row">
          {onRetry ? (
            <button
              type="button"
              className="btn small"
              onClick={onRetry}
            >
              {retryLabel}
            </button>
          ) : null}
          {actions}
        </div>
      </div>
    </div>
  );
}

export type WorkbenchTableProps = ComponentProps<'table'> & {
  wrapperClassName?: string;
  caption?: ReactNode;
};

export function WorkbenchTable({
  className = '',
  wrapperClassName = '',
  caption,
  children,
  ...props
}: WorkbenchTableProps) {
  return (
    <div className={`tablewrap ${wrapperClassName}`.trim()}>
      <table className={`timetable ${className}`.trim()} {...props}>
        {caption ? <caption>{caption}</caption> : null}
        {children}
      </table>
    </div>
  );
}

export interface FocusModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  closeLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function FocusModal({
  open,
  onClose,
  title,
  eyebrow,
  closeLabel = 'Close dialog',
  children,
  footer,
  className = '',
}: FocusModalProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  const handleClose = useCallback(() => {
    onCloseRef.current();
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const rafId = window.requestAnimationFrame(() => {
      closeRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', onKeyDown, true);
      const target = previousFocusRef.current;
      if (target && target.isConnected) {
        target.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="modalshade"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        className={`modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="between" style={{ marginBottom: 8 }}>
          <small className="eyebrow">{eyebrow ?? 'ACADEMYOS · FOCUS'}</small>
          <button
            ref={closeRef}
            type="button"
            className="iconbtn"
            aria-label={closeLabel}
            onClick={handleClose}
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

        <h2 id={titleId} style={{ marginBottom: 10 }}>
          {title}
        </h2>

        <div>{children}</div>

        {footer ? (
          <div className="between" style={{ marginTop: 16 }}>
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
