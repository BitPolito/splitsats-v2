import type { StoragePort } from '@splitsats/wallet-contract';
import { createSimulatedSparkEngine, SimulatedSparkNetwork } from '../simulated-engine.js';
import { createSparkWallet, type SparkWallet } from '../spark-wallet.js';

export class MemoryStorage implements StoragePort {
  readonly data = new Map<string, Map<string, string>>();
  async get(ns: string, key: string) {
    return this.data.get(ns)?.get(key) ?? null;
  }
  async set(ns: string, key: string, value: string) {
    if (!this.data.has(ns)) this.data.set(ns, new Map());
    this.data.get(ns)?.set(key, value);
  }
  async delete(ns: string, key: string) {
    this.data.get(ns)?.delete(key);
  }
  async list(ns: string) {
    return Object.fromEntries(this.data.get(ns) ?? []);
  }
}

export const seedOf = (fill: number) => new Uint8Array(64).fill(fill);

export async function openWallet(
  network: SimulatedSparkNetwork,
  fill: number,
  storage: StoragePort = new MemoryStorage()
): Promise<SparkWallet> {
  const wallet = createSparkWallet({
    createEngine: (ctx) => createSimulatedSparkEngine(network, ctx),
    settleTimeoutMs: 60,
    settlePollMs: 5,
  });
  await wallet.init({ network: 'regtest', seed: seedOf(fill), storage });
  return wallet;
}

export async function openFunded(sats: bigint, storage: StoragePort = new MemoryStorage()) {
  const network = new SimulatedSparkNetwork();
  const alice = await openWallet(network, 1, storage);
  const bob = await openWallet(network, 2);
  network.fund((await alice.getOverview()).sparkAddress, sats);
  await alice.sync();
  return { network, alice, bob, storage };
}
