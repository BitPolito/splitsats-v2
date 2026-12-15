/**
 * @splitsats/wallet-lightning (Dev 3)
 *
 * Planned SDKs: Embedded LN / Breez or LDK-RN + optional NWC (NIP-47) remote self-custodial node
 * Responsibilities:
 * - BOLT11 / BOLT12 / LNURL invoice generation & payment
 * - Cryptographic preimage extraction for verifiable Nostr SettlementProofs
 * - Acts as the universal trustless settlement bridge across Ark, Spark, and Liquid
 */

import type { WalletProtocol } from '@splitsats/wallet-contract';

export function createLightningWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-lightning');
}
