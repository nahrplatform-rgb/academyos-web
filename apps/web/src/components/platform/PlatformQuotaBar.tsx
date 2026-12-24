'use client';

type PlatformQuotaBarProps = {
  used: number | null | undefined;
  limit: number | null | undefined;
  label?: string;
  unlimitedLabel?: string;
  noDataLabel?: string;
};

/**
 * Compact inline quota bar for Platform Owner tables & drawers.
 * Shows honest empty state when quota metrics are not yet loaded.
 */
export default function PlatformQuotaBar({
  used,
  limit,
  label,
  unlimitedLabel = 'No cap',
  noDataLabel = '—',
}: PlatformQuotaBarProps) {
  if (used == null && limit == null) {
    return <span style={{ color: 'var(--po-muted)', fontSize: '0.82rem' }}>{noDataLabel}</span>;
  }
  if (limit == null || limit <= 0) {
    return (
      <span style={{ color: 'var(--po-muted)', fontSize: '0.82rem', fontVariantNumeric: 'tabular-nums' }}>
        <bdi>{used ?? 0}</bdi> · {unlimitedLabel}
      </span>
    );
  }
  const safeUsed = Math.max(0, used ?? 0);
  const pct = Math.min(100, Math.round((safeUsed / limit) * 100));
  const toneClass = pct >= 95 ? 'po-quota-fill--bad' : pct >= 80 ? 'po-quota-fill--warn' : '';
  return (
    <div className="po-quota-cell" aria-label={label ? `${label}: ${safeUsed} / ${limit}` : `${safeUsed} / ${limit}`}>
      <div className="po-quota-top">
        <strong><bdi>{safeUsed}/{limit}</bdi></strong>
        <span><bdi>{pct}%</bdi></span>
      </div>
      <div className="po-quota-track" aria-hidden="true">
        <span className={`po-quota-fill ${toneClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
