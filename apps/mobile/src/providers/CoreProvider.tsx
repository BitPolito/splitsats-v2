import React, { useMemo } from 'react';
import { SplitSatsStateProvider, type AppStateSnapshot } from '@splitsats/app-state';
import { createRecoveryPhraseKeyring } from '@splitsats/core';
import { createSecureSeedPort } from '../adapters/secure-seed.js';
import { resolveAvailableProtocols } from '../wallets/registry.js';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Defaults to clean empty state when no hydrated core snapshot is passed, and injects the
 * wallets whose packages report themselves as implemented, plus the recovery phrase vault.
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  const availableProtocols = useMemo(() => resolveAvailableProtocols(), []);
  // One phrase for every wallet, kept in the platform vault (Keychain / Keystore).
  const keyring = useMemo(() => createRecoveryPhraseKeyring(createSecureSeedPort()), []);
  return (
    <SplitSatsStateProvider
      availableProtocols={availableProtocols}
      keyring={keyring}
      {...(initialSnapshot ? { initialSnapshot } : {})}
    >
      {children}
    </SplitSatsStateProvider>
  );
}
