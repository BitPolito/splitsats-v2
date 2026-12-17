import React, { useMemo } from 'react';
import { SplitSatsStateProvider, type AppStateSnapshot } from '@splitsats/app-state';
import { resolveAvailableProtocols } from '../wallets/registry.js';
import { createSparkController } from '../wallets/spark.js';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Defaults to clean empty state when no hydrated core snapshot is passed, and injects the
 * wallets whose packages report themselves as implemented (plus the live Spark wallet).
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  const availableProtocols = useMemo(() => resolveAvailableProtocols(), []);
  const sparkWallet = useMemo(
    () => (availableProtocols.includes('spark') ? createSparkController() : undefined),
    [availableProtocols]
  );
  return (
    <SplitSatsStateProvider
      availableProtocols={availableProtocols}
      {...(sparkWallet ? { sparkWallet } : {})}
      {...(initialSnapshot ? { initialSnapshot } : {})}
    >
      {children}
    </SplitSatsStateProvider>
  );
}
