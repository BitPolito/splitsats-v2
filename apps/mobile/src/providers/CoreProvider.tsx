import React, { useMemo } from 'react';
import { SplitSatsStateProvider, type AppStateSnapshot } from '@splitsats/app-state';
import { createRecoveryPhraseKeyring } from '@splitsats/core';
import { createSecureSeedPort } from '../adapters/secure-seed.js';
import { resolveAvailableProtocols } from '../wallets/registry.js';
import { createSparkController } from '../wallets/spark.js';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Defaults to clean empty state when no hydrated core snapshot is passed, and injects the
 * wallets whose packages report themselves as implemented, the recovery phrase vault and the
 * live Spark wallet (which opens on that phrase).
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  const availableProtocols = useMemo(() => resolveAvailableProtocols(), []);
  // One phrase for every wallet, kept in the platform vault (Keychain / Keystore).
  const keyring = useMemo(() => createRecoveryPhraseKeyring(createSecureSeedPort()), []);
  const sparkWallet = useMemo(
    () => (availableProtocols.includes('spark') ? createSparkController() : undefined),
    [availableProtocols]
  );
  return (
    <SplitSatsStateProvider
      availableProtocols={availableProtocols}
      keyring={keyring}
      {...(sparkWallet ? { sparkWallet } : {})}
      {...(initialSnapshot ? { initialSnapshot } : {})}
    >
      {children}
    </SplitSatsStateProvider>
  );
}
