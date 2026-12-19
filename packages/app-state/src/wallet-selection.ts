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

/**
 * Normalises a first-run pick and force-includes every available wallet that already holds funds
 * (e.g. after a seed restore), so onboarding can never hide money.
 */
export function resolveOnboardingPick(
  picked: readonly ProtocolId[],
  wallets: readonly WalletProtocolItem[],
  availableProtocols: readonly ProtocolId[]
): ProtocolId[] {
  const funded = wallets.filter((w) => walletHoldsFunds(w)).map((w) => w.protocol);
  return sanitizeWalletPick([...picked, ...funded], availableProtocols);
}

/**
 * A low-friction first-run default: funded wallets stay visible; otherwise recommend Lightning,
 * falling back to the first implemented wallet in builds without it.
 */
export function getDefaultOnboardingPick(
  wallets: readonly WalletProtocolItem[]
): ProtocolId[] {
  const funded = wallets.filter(walletHoldsFunds).map((w) => w.protocol);
  if (funded.length > 0) return funded;
  const recommended = wallets.find((w) => w.protocol === 'lightning') ?? wallets[0];
  return recommended ? [recommended.protocol] : [];
}

/** Reconciles a draft when wallet availability changes without erasing an intentional empty pick. */
export function reconcileOnboardingDraftPick(
  picked: readonly ProtocolId[],
  wallets: readonly WalletProtocolItem[],
  previousAvailable: readonly ProtocolId[],
  nextAvailable: readonly ProtocolId[]
): ProtocolId[] {
  const nextWallets = wallets.filter((w) => nextAvailable.includes(w.protocol));
  const sanitized = sanitizeWalletPick(picked, nextAvailable);
  if (nextWallets.length === 0) return sanitized;
  const availabilityArrived = previousAvailable.length === 0 && picked.length === 0;
  const selectionDisappeared = picked.length > 0 && sanitized.length === 0;
  return availabilityArrived || selectionDisappeared
    ? getDefaultOnboardingPick(nextWallets)
    : sanitized;
}

/** Toggles a draft wallet choice without allowing unavailable or funded wallets to be changed. */
export function toggleOnboardingDraftPick<T extends readonly ProtocolId[]>(
  picked: T,
  protocol: ProtocolId,
  wallets: readonly WalletProtocolItem[],
  availableProtocols: readonly ProtocolId[]
): T | ProtocolId[] {
  if (!availableProtocols.includes(protocol)) return picked;
  if (walletHoldsFunds(wallets.find((w) => w.protocol === protocol))) return picked;
  return picked.includes(protocol)
    ? picked.filter((p) => p !== protocol)
    : [...picked, protocol];
}

/**
 * Wallets that are switched off (or unavailable) but still hold funds — e.g. a payment that arrived
 * at an old address after the wallet was disabled. The UI must surface these, never hide them.
 */
export function findHiddenFundedWallets(
  wallets: readonly WalletProtocolItem[],
  selection: WalletSelectionState
): WalletProtocolItem[] {
  const enabled = new Set(resolveEnabledProtocols(selection));
  return wallets.filter((w) => !enabled.has(w.protocol) && walletHoldsFunds(w));
}
