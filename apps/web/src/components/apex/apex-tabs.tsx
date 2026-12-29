'use client';

import Link from 'next/link';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';

export interface ApexTabItem {
  id: string;
  href: string;
  label: string;
  active?: boolean;
}

export interface ApexTabsProps {
  tabs: ApexTabItem[];
  locale: string;
  onSelect?: (href: string, e: MouseEvent<HTMLAnchorElement>) => void;
  onCloseTab?: (id: string) => void;
  extra?: ReactNode;
  prefetch?: false;
}

export function ApexTabs({
  tabs,
  locale,
  onSelect,
  onCloseTab,
  extra,
  prefetch,
}: ApexTabsProps) {
  const ar = locale === 'ar';
  const tabLinks = useRef(new Map<string, HTMLAnchorElement>());
  const activeRef = useRef<HTMLDivElement | null>(null);
  const activeKey = tabs.find((t) => t.active)?.id ?? '';

  useEffect(() => {
    const el = activeRef.current;
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        behavior: 'auto',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeKey, tabs.length]);

  return (
    <nav
      className="tabs"
      aria-label={ar ? 'علامات تبويب مساحة العمل' : 'Workspace tabs'}
    >
      {tabs.map((tab) => (
        <div
          key={tab.id}
          ref={tab.active ? activeRef : undefined}
          className={`tab ${tab.active ? 'active' : ''}`.trim()}
        >
          <Link
            ref={node => {
              if (node) tabLinks.current.set(tab.id, node);
              else tabLinks.current.delete(tab.id);
            }}
            href={tab.href}
            prefetch={prefetch}
            aria-label={ar ? `تبويب ${tab.label}` : `${tab.label} tab`}
            aria-current={tab.active ? 'page' : undefined}
            onClick={(e) => onSelect?.(tab.href, e)}
          >
            {tab.label}
          </Link>
          {onCloseTab && tabs.length > 1 ? (
            <button
              type="button"
              className="iconbtn"
              aria-label={ar ? `إغلاق ${tab.label}` : `Close ${tab.label}`}
              onClick={() => {
                onCloseTab(tab.id);
                if (tab.active) {
                  const destination = tabs.findLast(item => !item.active);
                  if (destination) tabLinks.current.get(destination.id)?.click();
                } else {
                  activeRef.current?.querySelector('a')?.focus({preventScroll: true});
                }
              }}
            >
              <svg
                aria-hidden="true"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          ) : null}
        </div>
      ))}
      {extra}
    </nav>
  );
}

export default ApexTabs;
