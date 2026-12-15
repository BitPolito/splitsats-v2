/**
 * @splitsats/wallet-liquid (Dev 5)
 *
 * Planned SDKs: lwk-rn (or @breeztech/breez-sdk-liquid-react-native) + Boltz atomic submarine swaps
 * Responsibilities:
 * - Self-custodial Liquid Network wallet (L-BTC & Liquid USDt)
 * - Confidential Transactions & PSET signing with user-configurable Electrum/Esplora/Waterfalls URL
 * - Trustless Liquid <-> Lightning submarine swaps for cross-protocol settlement
 */

import type { WalletProtocol } from '@splitsats/wallet-contract';

export function createLiquidWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-liquid');
}
