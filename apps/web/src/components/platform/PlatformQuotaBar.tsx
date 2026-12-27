'use client';

type PlatformQuotaBarProps = {
  used: number | null | undefined;
  limit: number | null | undefined;
  label?: string;
  unlimitedLabel?: string;
  noDataLabel?: string;
  overLabel?: (over: number) => string;
};

/**
 * Compact inline quota bar for Platform Owner tables & drawers.
 * Displays true usage percentage and explicit overage count when over cap,
 * while clamping only the visual fill width to 100%.
 */
export default function PlatformQuotaBar({
  used,
  limit,
  label,
  unlimitedLabel = 'No cap',
  noDataLabel = '—',
  overLabel = (over: number) => `+${over} over`,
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
  const rawPct = Math.round((safeUsed / limit) * 100);
  const barWidth = Math.min(100, rawPct);
  const over = Math.max(0, safeUsed - limit);
  const toneClass = rawPct >= 95 ? 'po-quota-fill--bad' : rawPct >= 80 ? 'po-quota-fill--warn' : '';
  return (
    <div
      className="po-quota-cell"
      aria-label={
        label
          ? `${label}: ${safeUsed} / ${limit} (${rawPct}%${over > 0 ? `, ${overLabel(over)}` : ''})`
          : `${safeUsed} / ${limit} (${rawPct}%)`
      }
    >
      <div className="po-quota-top">
        <strong><bdi>{safeUsed}/{limit}</bdi></strong>
        <span style={over > 0 ? { color: 'var(--po-bad, #dc2626)', fontWeight: 700 } : undefined}>
          <bdi>{rawPct}%</bdi>{over > 0 ? ` · ${overLabel(over)}` : ''}
        </span>
      </div>
      <div className="po-quota-track" aria-hidden="true">
        <span className={`po-quota-fill ${toneClass}`} style={{ width: `${barWidth}%` }} />
      </div>
    </div>
  );
}
