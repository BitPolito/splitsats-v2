import { useCallback, useMemo } from 'react';
import type { ProtocolId } from '@splitsats/wallet-contract';
import { useSplitSatsStore } from '../context.js';
import type { WalletDisableBlockReason, WalletProtocolItem } from '../types.js';
import { getDisableBlockReason, resolveEnabledProtocols } from '../wallet-selection.js';

export interface WalletSelectionOption {
  wallet: WalletProtocolItem;
  enabled: boolean;
  /** Why the wallet cannot be switched off right now (`null` when it can, or when it is already off). */
  disableBlockedReason: Exclude<WalletDisableBlockReason, 'not-enabled'> | null;
}

/** First-run wallet picker and Settings enable/disable toggles. */
export function useWalletSelection() {
  const { snapshot, completeWalletOnboarding, setWalletEnabled } = useSplitSatsStore();
  const selection = snapshot.walletSelection;

  const enabledProtocols = useMemo(() => resolveEnabledProtocols(selection), [selection]);

  const options = useMemo<WalletSelectionOption[]>(() => {
    const available = new Set(selection.availableProtocols);
    return snapshot.wallets
      .filter((w) => available.has(w.protocol))
      .map((wallet) => {
        const reason = getDisableBlockReason(wallet.protocol, snapshot.wallets, selection);
        return {
          wallet,
          enabled: enabledProtocols.includes(wallet.protocol),
          disableBlockedReason: reason === 'not-enabled' ? null : reason,
        };
      });
  }, [snapshot.wallets, selection, enabledProtocols]);

  const toggleWallet = useCallback(
    (protocol: ProtocolId) => setWalletEnabled(protocol, !enabledProtocols.includes(protocol)),
    [setWalletEnabled, enabledProtocols]
  );

  return {
    onboardingComplete: selection.onboardingComplete,
    options,
    enabledProtocols,
    completeWalletOnboarding,
    setWalletEnabled,
    toggleWallet,
  };
}
