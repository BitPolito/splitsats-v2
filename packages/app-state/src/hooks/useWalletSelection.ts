import { useCallback, useMemo } from 'react';
import type { ProtocolId } from '@splitsats/wallet-contract';
import { useSplitSatsStore } from '../context.js';
import type { WalletDisableBlockReason, WalletProtocolItem } from '../types.js';
import {
  findHiddenFundedWallets,
  getDisableBlockReason,
  resolveEnabledProtocols,
  walletHoldsFunds,
} from '../wallet-selection.js';

export interface WalletSelectionOption {
  wallet: WalletProtocolItem;
  enabled: boolean;
  /** Wallet holds a balance, so it must stay on (onboarding locks it, Settings refuses to disable it). */
  holdsFunds: boolean;
  /** Why the wallet cannot be switched off right now (`null` when it can, or when it is already off). */
  disableBlockedReason: Exclude<WalletDisableBlockReason, 'not-enabled'> | null;
}

/** First-run wallet picker and Settings enable/disable toggles. */
export function useWalletSelection() {
  const {
    snapshot,
    completeWalletOnboarding,
    walletSelectionDraft,
    toggleWalletSelectionDraft,
    setWalletEnabled,
  } = useSplitSatsStore();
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
          holdsFunds: walletHoldsFunds(wallet),
          disableBlockedReason: reason === 'not-enabled' ? null : reason,
        };
      });
  }, [snapshot.wallets, selection, enabledProtocols]);

  const hiddenFundedWallets = useMemo(
    () => findHiddenFundedWallets(snapshot.wallets, selection),
    [snapshot.wallets, selection]
  );

  const toggleWallet = useCallback(
    (protocol: ProtocolId) => setWalletEnabled(protocol, !enabledProtocols.includes(protocol)),
    [setWalletEnabled, enabledProtocols]
  );

  return {
    onboardingComplete: selection.onboardingComplete,
    /** True when at least one wallet is implemented in this build. */
    hasAvailableWallets: selection.availableProtocols.length > 0,
    options,
    hiddenFundedWallets,
    enabledProtocols,
    walletSelectionDraft,
    toggleWalletSelectionDraft,
    completeWalletOnboarding,
    setWalletEnabled,
    toggleWallet,
  };
}
