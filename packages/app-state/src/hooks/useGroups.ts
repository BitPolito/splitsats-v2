import { useMemo } from 'react';
import { useSplitSatsStore } from '../context.js';
import { satsToEurMinor } from '../formatting.js';

/** Group list, reconciled per-asset net position, and expense creation action. */
export function useGroups() {
  const { snapshot, createGroup, addExpense } = useSplitSatsStore();

  const netSummary = useMemo(() => {
    let btcNetSats = 0n;
    let usdtNetMinor = 0n;
    let owingGroupCount = 0;

    for (const g of snapshot.groups) {
      if (g.netAmount < 0n) owingGroupCount += 1;
      if (g.netAsset === 'BTC' || g.netAsset === 'L-BTC') {
        btcNetSats += g.netAmount;
      } else {
        usdtNetMinor += g.netAmount;
      }
    }

    return {
      btcNetSats,
      btcNetEurMinor: satsToEurMinor(btcNetSats),
      usdtNetMinor,
      owingGroupCount,
    };
  }, [snapshot.groups]);

  return {
    groups: snapshot.groups,
    netSummary,
    createGroup,
    addExpense,
  };
}
