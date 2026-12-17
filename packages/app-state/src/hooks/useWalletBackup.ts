import { useMemo } from 'react';
import { useSplitSatsStore } from '../context.js';
import { resolveEnabledProtocols, walletHoldsFunds } from '../wallet-selection.js';

/** Seed backup state, recovery words (null until Keyring provides them), Ark VTXO renewal, and endpoints. */
export function useWalletBackup() {
  const { snapshot, markSeedBackedUp, renewArkVtxo } = useSplitSatsStore();

  /** Ark warnings matter while Ark is on, or while it is off but still holds funds that can expire. */
  const arkRelevant = useMemo(() => {
    if (resolveEnabledProtocols(snapshot.walletSelection).includes('ark')) return true;
    return walletHoldsFunds(snapshot.wallets.find((w) => w.protocol === 'ark'));
  }, [snapshot.walletSelection, snapshot.wallets]);

  return {
    seedBackedUp: snapshot.preferences.seedBackedUp,
    recoveryWords: snapshot.recoveryWords,
    vtxoNeedsRefresh: arkRelevant && snapshot.preferences.vtxoNeedsRefresh,
    vtxoRefreshDaysLeft: snapshot.preferences.vtxoRefreshDaysLeft,
    customEndpoints: snapshot.preferences.customEndpoints,
    markSeedBackedUp,
    renewArkVtxo,
  };
}
