'use client';

import { createContext, useContext, type ReactNode } from 'react';

const OwnerApexShellContext = createContext(false);

export function OwnerApexShellProvider({ children }: { children: ReactNode }) {
  return (
    <OwnerApexShellContext.Provider value={true}>
      {children}
    </OwnerApexShellContext.Provider>
  );
}

export function useIsInsideOwnerApexShell(): boolean {
  return useContext(OwnerApexShellContext);
}
