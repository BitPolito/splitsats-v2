import React from 'react';
import { SplitSatsStateProvider, type AppStateSnapshot } from '@splitsats/app-state';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Defaults to clean empty state when no hydrated core snapshot is passed.
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  return (
    <SplitSatsStateProvider {...(initialSnapshot ? { initialSnapshot } : {})}>
      {children}
    </SplitSatsStateProvider>
  );
}
