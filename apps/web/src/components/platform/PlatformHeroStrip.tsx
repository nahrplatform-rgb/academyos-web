'use client';

import type { ReactNode } from 'react';

export type PlatformKpiTone = 'lilac' | 'champagne' | 'glacier' | 'mint';

export type PlatformKpiItem = {
  key: string;
  label: string;
  value: ReactNode;
  sublabel?: string;
  tone: PlatformKpiTone;
  href?: string;
};

type PlatformHeroStripProps = {
  heroLabel: string;
  heroBadge?: string;
  heroValue: ReactNode;
  heroMeta?: string;
  kpis: PlatformKpiItem[];
};

/**
 * Apex Signature executive strip for Platform Owner overview:
 * one dark carbon hero card with lime sparkline + tinted pastel KPI tiles.
 */
export default function PlatformHeroStrip({
  heroLabel,
  heroBadge,
  heroValue,
  heroMeta,
  kpis,
}: PlatformHeroStripProps) {
  return (
    <div className="po-hero-grid">
      <div className="po-hero-card">
        <div className="po-hero-top">
          <span>{heroLabel}</span>
          {heroBadge && <span className="po-hero-badge">{heroBadge}</span>}
        </div>
        <div>
          <div className="po-hero-value"><bdi>{heroValue}</bdi></div>
          {heroMeta && <div className="po-hero-meta">{heroMeta}</div>}
        </div>
        <svg className="po-hero-spark" viewBox="0 0 260 40" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="poApexLimeFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d9f36b" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#d9f36b" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0,33 L40,29 L82,31 L126,22 L168,24 L212,13 L260,6 L260,40 L0,40 Z" fill="url(#poApexLimeFill)" />
          <polyline points="0,33 40,29 82,31 126,22 168,24 212,13 260,6" fill="none" stroke="#d9f36b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {kpis.map(item => {
        const content = (
          <>
            <span className="po-kpi-label">{item.label}</span>
            <div className="po-kpi-value"><bdi>{item.value}</bdi></div>
            {item.sublabel && <span className="po-kpi-sub">{item.sublabel}</span>}
          </>
        );
        return item.href ? (
          <a key={item.key} href={item.href} className={`po-kpi-tile po-kpi-tile--${item.tone}`}>
            {content}
          </a>
        ) : (
          <div key={item.key} className={`po-kpi-tile po-kpi-tile--${item.tone}`}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
