import React, { useMemo } from 'react';
import { SplitSatsStateProvider, type AppStateSnapshot } from '@splitsats/app-state';
import { resolveAvailableProtocols } from '../wallets/registry.js';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Defaults to clean empty state when no hydrated core snapshot is passed, and injects the
 * wallets whose packages report themselves as implemented.
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  const availableProtocols = useMemo(() => resolveAvailableProtocols(), []);
  return (
    <SplitSatsStateProvider
      availableProtocols={availableProtocols}
      {...(initialSnapshot ? { initialSnapshot } : {})}
    >
      {children}
    </SplitSatsStateProvider>
  );
}
