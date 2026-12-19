import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createEmptyAppSnapshot,
  SplitSatsStateProvider,
  type AppStateSnapshot,
  type PersistedWalletSelection,
  type WalletSelectionState,
} from '@splitsats/app-state';
import { createRecoveryPhraseKeyring } from '@splitsats/core';
import { createSecureSeedPort } from '../adapters/secure-seed.js';
import {
  readWalletSelection,
  writeWalletSelection,
} from '../adapters/wallet-selection-store.js';
import { resolveAvailableProtocols } from '../wallets/registry.js';

export interface CoreProviderProps {
  initialSnapshot?: AppStateSnapshot;
  children: React.ReactNode;
}

/**
 * Composition root wiring headless @splitsats/app-state.
 * Hydrates non-sensitive wallet selection before navigation renders, and injects the current
 * build's available wallets plus the recovery phrase vault. Fixtures bypass device persistence.
 */
export function CoreProvider({ initialSnapshot, children }: CoreProviderProps) {
  const availableProtocols = useMemo(() => resolveAvailableProtocols(), []);
  // One phrase for every wallet, kept in the platform vault (Keychain / Keystore).
  const keyring = useMemo(() => createRecoveryPhraseKeyring(createSecureSeedPort()), []);
  // Undefined means the device read is still in flight; null means no valid saved selection.
  const [storedSelection, setStoredSelection] = useState<
    PersistedWalletSelection | null | undefined
  >(undefined);

  useEffect(() => {
    if (initialSnapshot) return;
    let cancelled = false;
    readWalletSelection().then(
      (selection) => {
        if (!cancelled) setStoredSelection(selection);
      },
      () => {
        if (!cancelled) setStoredSelection(null);
        console.warn('Could not read the saved wallet selection on this device');
      }
    );
    return () => {
      cancelled = true;
    };
  }, [initialSnapshot]);

  const hydratedSnapshot = useMemo<AppStateSnapshot>(() => {
    if (initialSnapshot) return initialSnapshot;
    const base = createEmptyAppSnapshot();
    return {
      ...base,
      walletSelection: {
        ...base.walletSelection,
        ...storedSelection,
        availableProtocols,
      },
    };
  }, [availableProtocols, initialSnapshot, storedSelection]);

  const persistSelection = useCallback((selection: WalletSelectionState) => {
    writeWalletSelection(selection).catch(() => {
      console.warn('Could not save the wallet selection on this device');
    });
  }, []);

  if (!initialSnapshot && storedSelection === undefined) return null;

  return (
    <SplitSatsStateProvider
      initialSnapshot={hydratedSnapshot}
      availableProtocols={availableProtocols}
      keyring={keyring}
      {...(!initialSnapshot ? { onWalletSelectionChange: persistSelection } : {})}
    >
      {children}
    </SplitSatsStateProvider>
  );
}
