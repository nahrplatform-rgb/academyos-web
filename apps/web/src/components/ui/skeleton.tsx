"use client";

import { useEffect, useState, type CSSProperties } from "react";

export type SkeletonProps = {
  className?: string;
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  style?: CSSProperties;
};

export function Skeleton({
  className = "",
  width,
  height,
  radius,
  style,
}: SkeletonProps) {
  const mergedStyle: CSSProperties = {
    ...(width !== undefined ? { inlineSize: width } : {}),
    ...(height !== undefined ? { blockSize: height } : {}),
    ...(radius !== undefined ? { borderRadius: radius } : {}),
    ...style,
  };
  return (
    <div
      aria-hidden="true"
      className={`skeleton ${className}`.trim()}
      style={mergedStyle}
    />
  );
}

export type SkeletonPageVariant =
  | "today"
  | "calendar"
  | "directory"
  | "table"
  | "detail";

export type SkeletonPageProps = {
  variant?: SkeletonPageVariant;
  delayMs?: number;
  label?: string;
};

export function SkeletonPage({
  variant = "directory",
  delayMs = 150,
  label,
}: SkeletonPageProps) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) return;
    const timer = window.setTimeout(() => {
      setVisible(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) {
    return (
      <div
        className="skeleton-page skeleton-page-pending"
        aria-busy="true"
        aria-label={label}
      />
    );
  }

  return (
    <div
      className="workspace-panes skeleton-panes"
      aria-busy="true"
      aria-label={label}
    >
      <div className="workspace-center skeleton-page">
        <div className="skeleton-header">
          <div className="skeleton-header-copy">
            <Skeleton width={120} height={12} radius={6} />
            <Skeleton width={240} height={28} radius={9} />
            <Skeleton width={180} height={14} radius={6} />
          </div>
          <div className="skeleton-header-actions">
            <Skeleton width={96} height={36} radius={9} />
            <Skeleton width={96} height={36} radius={9} />
          </div>
        </div>

        {variant === "today" ? (
          <>
            <div className="skeleton-bento-grid">
              <Skeleton className="skeleton-bento-card" height={176} radius={18} />
              <Skeleton className="skeleton-bento-card" height={176} radius={18} />
              <Skeleton className="skeleton-bento-card" height={176} radius={18} />
            </div>
            <div className="skeleton-body-grid">
              <div className="skeleton-card">
                <Skeleton width={150} height={18} radius={6} />
                <Skeleton height={54} radius={12} />
                <Skeleton height={54} radius={12} />
                <Skeleton height={54} radius={12} />
              </div>
              <div className="skeleton-card">
                <Skeleton width={140} height={18} radius={6} />
                <Skeleton height={64} radius={12} />
                <Skeleton height={64} radius={12} />
              </div>
            </div>
          </>
        ) : null}

        {variant === "calendar" ? (
          <div className="skeleton-calendar">
            <div className="skeleton-toolbar">
              <Skeleton width={180} height={36} radius={9} />
              <Skeleton width={130} height={36} radius={9} />
              <Skeleton width={150} height={36} radius={9} />
            </div>
            <div className="skeleton-week-grid">
              {Array.from({ length: 7 }, (_, idx) => (
                <div key={idx} className="skeleton-day-col">
                  <Skeleton height={44} radius={8} />
                  <Skeleton height={76} radius={10} />
                  <Skeleton height={64} radius={10} />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {variant === "directory" ? (
          <>
            <div className="skeleton-toolbar">
              <Skeleton width={240} height={38} radius={9} />
              <Skeleton width={120} height={38} radius={9} />
            </div>
            <div className="skeleton-list">
              {Array.from({ length: 6 }, (_, idx) => (
                <div key={idx} className="skeleton-list-row">
                  <Skeleton width={36} height={36} radius={999} />
                  <div className="skeleton-row-copy">
                    <Skeleton width="42%" height={15} radius={6} />
                    <Skeleton width="66%" height={12} radius={6} />
                  </div>
                  <Skeleton width={76} height={26} radius={999} />
                </div>
              ))}
            </div>
          </>
        ) : null}

        {variant === "table" ? (
          <>
            <div className="skeleton-toolbar">
              <Skeleton width={220} height={38} radius={9} />
              <Skeleton width={140} height={38} radius={9} />
              <Skeleton width={110} height={38} radius={9} />
            </div>
            <div className="skeleton-table">
              <Skeleton height={38} radius={8} />
              {Array.from({ length: 6 }, (_, idx) => (
                <Skeleton key={idx} height={46} radius={10} />
              ))}
            </div>
          </>
        ) : null}

        {variant === "detail" ? (
          <div className="skeleton-body-grid">
            <div className="skeleton-card">
              <Skeleton width={160} height={18} radius={6} />
              <Skeleton height={44} radius={10} />
              <Skeleton height={44} radius={10} />
              <Skeleton height={44} radius={10} />
            </div>
            <div className="skeleton-card">
              <Skeleton width={140} height={18} radius={6} />
              <Skeleton height={132} radius={12} />
              <Skeleton width={120} height={38} radius={9} />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
