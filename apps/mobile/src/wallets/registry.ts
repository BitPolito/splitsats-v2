/**
 * Wallet availability registry (composition root only).
 *
 * Collects each wallet package's `{ id, ready }` manifest and resolves which wallets the app may
 * offer during onboarding and in Settings. Wallet owners flip `ready` inside their own package;
 * nothing here should change when a wallet ships.
 *
 * Dev preview: set EXPO_PUBLIC_PREVIEW_ALL_WALLETS=1 in a development build to offer every
 * wallet regardless of its manifest, so onboarding and Settings can be built before adapters land.
 */

import type { ProtocolId } from '@splitsats/wallet-contract';
import { arkWalletManifest } from '@splitsats/wallet-ark';
import { lightningWalletManifest } from '@splitsats/wallet-lightning';
import { liquidWalletManifest } from '@splitsats/wallet-liquid';
import { rgbWalletManifest } from '@splitsats/wallet-rgb';
import { sparkWalletManifest } from '@splitsats/wallet-spark';

const WALLET_MANIFESTS = [
  arkWalletManifest,
  sparkWalletManifest,
  lightningWalletManifest,
  liquidWalletManifest,
  rgbWalletManifest,
] as const;

declare const process: { env: Record<string, string | undefined> };

export function isPreviewAllWalletsEnabled(): boolean {
  return __DEV__ && process.env.EXPO_PUBLIC_PREVIEW_ALL_WALLETS === '1';
}

/** Protocols the app may offer to the user, in display order. */
export function resolveAvailableProtocols(): ProtocolId[] {
  const previewAll = isPreviewAllWalletsEnabled();
  return WALLET_MANIFESTS.filter((m) => previewAll || m.ready).map((m) => m.id);
}
