import { useMemo } from 'react';
import { useSplitSatsStore } from '../context.js';

/** Aggregated self-custodial balances across all 5 embedded protocols (exact bigint reconciliation). */
export function useBalances() {
  const { snapshot } = useSplitSatsStore();

  const totals = useMemo(() => {
    let totalBtcSats = 0n;
    let totalUsdtMinor = 0n;

    for (const w of snapshot.wallets) {
      if (w.primaryAsset === 'BTC' || w.primaryAsset === 'L-BTC') {
        totalBtcSats += w.primaryConfirmed;
      } else {
        totalUsdtMinor += w.primaryConfirmed;
      }
      if (w.secondaryAsset === 'L-BTC' && w.secondaryConfirmed !== undefined) {
        totalBtcSats += w.secondaryConfirmed;
      }
    }

    return { totalBtcSats, totalUsdtMinor };
  }, [snapshot.wallets]);

  return {
    wallets: snapshot.wallets,
    totals,
  };
}
