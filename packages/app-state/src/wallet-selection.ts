/**
 * @splitsats/app-state — Wallet selection rules (pure, framework-free)
 *
 * Decides which embedded wallets are shown and whether a wallet may be switched off.
 * Rule agreed with the PM: a wallet that still holds any confirmed, pending, or spendable
 * balance (on any of its assets) cannot be disabled; the user must send the funds out first.
 */

import type { ProtocolId } from '@splitsats/wallet-contract';
import type {
  WalletDisableBlockReason,
  WalletProtocolItem,
  WalletSelectionState,
} from './types.js';

/** Protocols the user has enabled that are still available (an unavailable wallet is never shown). */
export function resolveEnabledProtocols(selection: WalletSelectionState): ProtocolId[] {
  const available = new Set(selection.availableProtocols);
  return selection.enabledProtocols.filter((p) => available.has(p));
}

/** Keep only wallet items the user has enabled, preserving their original order. */
export function filterEnabledWallets(
  wallets: readonly WalletProtocolItem[],
  selection: WalletSelectionState
): WalletProtocolItem[] {
  const enabled = new Set(resolveEnabledProtocols(selection));
  return wallets.filter((w) => enabled.has(w.protocol));
}

/** True when the wallet holds any balance, including pending and secondary assets. */
export function walletHoldsFunds(wallet: WalletProtocolItem | undefined): boolean {
  if (!wallet) return false;
  return (
    wallet.primaryConfirmed > 0n ||
    wallet.primaryPending > 0n ||
    wallet.primarySpendable > 0n ||
    (wallet.secondaryConfirmed ?? 0n) > 0n
  );
}

/** Returns why `protocol` cannot be disabled right now, or `null` if disabling is allowed. */
export function getDisableBlockReason(
  protocol: ProtocolId,
  wallets: readonly WalletProtocolItem[],
  selection: WalletSelectionState
): WalletDisableBlockReason | null {
  const enabled = resolveEnabledProtocols(selection);
  if (!enabled.includes(protocol)) return 'not-enabled';
  if (enabled.length <= 1) return 'last-enabled';
  if (walletHoldsFunds(wallets.find((w) => w.protocol === protocol))) return 'holds-funds';
  return null;
}

/** Normalises a first-run pick: drops unknown or unavailable protocols and duplicates. */
export function sanitizeWalletPick(
  picked: readonly ProtocolId[],
  availableProtocols: readonly ProtocolId[]
): ProtocolId[] {
  const available = new Set(availableProtocols);
  return Array.from(new Set(picked)).filter((p) => available.has(p));
}
