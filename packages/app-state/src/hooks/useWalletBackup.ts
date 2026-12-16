import { useSplitSatsStore } from '../context.js';

/** Seed backup state, recovery words (null until Keyring provides them), Ark VTXO renewal, and endpoints. */
export function useWalletBackup() {
  const { snapshot, markSeedBackedUp, renewArkVtxo } = useSplitSatsStore();
  return {
    seedBackedUp: snapshot.preferences.seedBackedUp,
    recoveryWords: snapshot.recoveryWords,
    vtxoNeedsRefresh: snapshot.preferences.vtxoNeedsRefresh,
    vtxoRefreshDaysLeft: snapshot.preferences.vtxoRefreshDaysLeft,
    customEndpoints: snapshot.preferences.customEndpoints,
    markSeedBackedUp,
    renewArkVtxo,
  };
}
