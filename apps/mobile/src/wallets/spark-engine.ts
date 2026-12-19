/**
 * Spark engine for the web preview: the in-memory simulator from @splitsats/wallet-spark.
 *
 * Metro picks `spark-engine.native.ts` on iOS/Android. The simulator holds no keys and moves no
 * real funds, and the UI says so.
 */

import {
  createSimulatedSparkEngine,
  SimulatedSparkNetwork,
  type SparkEngine,
  type SparkEngineContext,
} from '@splitsats/wallet-spark';

export const SPARK_ENGINE_SIMULATED = true;

const network = new SimulatedSparkNetwork();

export function createPlatformSparkEngine(ctx: SparkEngineContext): SparkEngine {
  return createSimulatedSparkEngine(network, ctx);
}

/** Credits 50,000 test sats and puts a claimable Bitcoin deposit on the wallet. */
export async function requestSimulatedTestFunds(sparkAddress: string): Promise<void> {
  network.fund(sparkAddress, 50_000n);
  const account = network.accounts.get(sparkAddress);
  if (account) network.deposit(account.depositAddress, 20_000n);
}
