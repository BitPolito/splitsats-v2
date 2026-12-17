/**
 * @splitsats/wallet-spark (Dev 4)
 *
 * SDK: @buildonspark/spark-sdk, injected by apps/mobile through `createSdkSparkEngine()`.
 * Responsibilities:
 * - Self-custodial Spark statechain leaf wallet (BTC; Spark native token balances)
 * - Offline receiving & instant Spark-to-Spark settlement
 * - Lightning BOLT11 interop, Bitcoin deposits and withdrawals, unilateral exit kit
 */

import type { ProtocolId } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createSparkWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const sparkWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'spark',
  ready: true,
};

export * from './engine.js';
export * from './sdk-engine.js';
export * from './simulated-engine.js';
export * from './spark-wallet.js';
export type { SparkRail } from './payment-intents.js';
export type { SparkKnownToken, SparkTokenView } from './tokens.js';
