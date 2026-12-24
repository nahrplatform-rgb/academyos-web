"use client";

import type { AppearanceTheme, useApexAppearance } from "../lib/apex-appearance";
import { Button } from "./ui/controls";

/** Presentation preference only, retained during navigation; no account or private data. */
export default function ThemeToggle({
  arabic,
  studio,
  themeOverride,
  onToggle,
}: {
  arabic: boolean;
  studio: ReturnType<typeof useApexAppearance>;
  themeOverride?: AppearanceTheme | null;
  onToggle?: (nextTheme: AppearanceTheme) => void;
}) {
  const { appearance, toggleTheme } = studio;
  const theme = themeOverride ?? appearance.theme;
  const dark = theme === "dark";
  const label = arabic
    ? dark
      ? "الوضع الفاتح"
      : "الوضع الداكن"
    : dark
      ? "Light mode"
      : "Dark mode";

  return (
    <Button
      type="button"
      className="theme-toggle workspace-icon-button iconbtn"
      aria-label={label}
      title={label}
      onClick={() => {
        toggleTheme(false);
        onToggle?.(dark ? "light" : "dark");
      }}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19" />
          </>
        ) : (
          <path d="M20.6 14A8.8 8.8 0 0 1 10 3.4 8.8 8.8 0 1 0 20.6 14Z" />
        )}
      </svg>
    </Button>
  );
}
