/**
 * @splitsats/wallet-ark (Dev 4)
 *
 * Planned SDKs: @arkade-os/sdk + @arkade-os/boltz-swap (Pure TypeScript)
 * Responsibilities:
 * - Self-custodial Ark VTXO wallet with user-selectable ASP endpoint
 * - Background VTXO expiry monitoring & unilateral on-chain exit plan
 * - Native BOLT11 bridging via Boltz swaps for cross-protocol settlement
 */

import type { ProtocolId, WalletProtocol } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createArkWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const arkWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'ark',
  ready: false,
};

export function createArkWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-ark');
}
