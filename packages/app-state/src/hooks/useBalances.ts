import { useMemo } from 'react';
import { useSplitSatsStore } from '../context.js';
import { filterEnabledWallets } from '../wallet-selection.js';

/** Aggregated self-custodial balances across the user's enabled wallets (exact bigint reconciliation). */
export function useBalances() {
  const { snapshot } = useSplitSatsStore();

  const wallets = useMemo(
    () => filterEnabledWallets(snapshot.wallets, snapshot.walletSelection),
    [snapshot.wallets, snapshot.walletSelection]
  );

  const totals = useMemo(() => {
    let totalBtcSats = 0n;
    let totalUsdtMinor = 0n;

    for (const w of wallets) {
      if (w.primaryAsset === 'BTC' || w.primaryAsset === 'L-BTC') {
        totalBtcSats += w.primaryConfirmed;
      } else {
        totalUsdtMinor += w.primaryConfirmed;
      }
      if ((w.secondaryAsset === 'L-BTC' || w.secondaryAsset === 'BTC') && w.secondaryConfirmed !== undefined) {
        totalBtcSats += w.secondaryConfirmed;
      }
    }

    return { totalBtcSats, totalUsdtMinor };
  }, [wallets]);

  return {
    wallets,
    totals,
  };
}
