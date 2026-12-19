/**
 * @splitsats/wallet-spark (Dev 4)
 *
 * Planned SDK: @buildonspark/spark-sdk (TypeScript + RN crypto polyfills)
 * Responsibilities:
 * - Self-custodial Spark statechain leaf UTXO wallet (BTC + Spark native tokens/USDB)
 * - Async offline receiving & instant 0-conf Spark-to-Spark settlement
 * - Native Lightning BOLT11 interop & unilateral CSV timelock exit plan
 */

import type { ProtocolId, WalletProtocol } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createSparkWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const sparkWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'spark',
  ready: false,
};

export function createSparkWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-spark');
}
