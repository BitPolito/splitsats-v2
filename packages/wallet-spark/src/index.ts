/**
 * @splitsats/wallet-spark (Dev 4)
 *
 * Planned SDK: @buildonspark/spark-sdk (TypeScript + RN crypto polyfills)
 * Responsibilities:
 * - Self-custodial Spark statechain leaf UTXO wallet (BTC + Spark native tokens/USDB)
 * - Async offline receiving & instant 0-conf Spark-to-Spark settlement
 * - Native Lightning BOLT11 interop & unilateral CSV timelock exit plan
 */

import type { WalletProtocol } from '@splitsats/wallet-contract';

export function createSparkWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-spark');
}
