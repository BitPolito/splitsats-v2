/**
 * @splitsats/wallet-ark (Dev 4)
 *
 * Planned SDKs: @arkade-os/sdk + @arkade-os/boltz-swap (Pure TypeScript)
 * Responsibilities:
 * - Self-custodial Ark VTXO wallet with user-selectable ASP endpoint
 * - Background VTXO expiry monitoring & unilateral on-chain exit plan
 * - Native BOLT11 bridging via Boltz swaps for cross-protocol settlement
 */

import type { WalletProtocol } from '@splitsats/wallet-contract';

export function createArkWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-ark');
}
