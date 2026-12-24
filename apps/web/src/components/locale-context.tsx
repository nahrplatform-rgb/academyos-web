"use client";

import { createContext, useContext, type ReactNode } from "react";

type Locale = "en" | "ar";

const LocaleContext = createContext<Locale>("en");

export default function LocaleProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
