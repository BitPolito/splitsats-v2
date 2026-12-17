/**
 * @splitsats/wallet-liquid (Dev 5)
 *
 * Planned SDKs: lwk-rn (or @breeztech/breez-sdk-liquid-react-native) + Boltz atomic submarine swaps
 * Responsibilities:
 * - Self-custodial Liquid Network wallet (L-BTC & Liquid USDt)
 * - Confidential Transactions & PSET signing with user-configurable Electrum/Esplora/Waterfalls URL
 * - Trustless Liquid <-> Lightning submarine swaps for cross-protocol settlement
 */

import type { ProtocolId, WalletProtocol } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createLiquidWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const liquidWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'liquid',
  ready: false,
};

export function createLiquidWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-liquid');
}
