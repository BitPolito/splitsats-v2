/**
 * @splitsats/wallet-lightning (Dev 3)
 *
 * Planned SDKs: Embedded LN / Breez or LDK-RN + optional NWC (NIP-47) remote self-custodial node
 * Responsibilities:
 * - BOLT11 / BOLT12 / LNURL invoice generation & payment
 * - Cryptographic preimage extraction for verifiable Nostr SettlementProofs
 * - Acts as the universal trustless settlement bridge across Ark, Spark, and Liquid
 */

import type { ProtocolId, WalletProtocol } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createLightningWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const lightningWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'lightning',
  ready: false,
};

export function createLightningWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-lightning');
}
