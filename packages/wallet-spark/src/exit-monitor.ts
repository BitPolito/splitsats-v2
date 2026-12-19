/**
 * @splitsats/wallet-spark — Unilateral exit kit (Dev 4)
 *
 * Every Spark leaf comes with pre-signed Bitcoin transactions that move it back on-chain without
 * the operators. They are only useful if the wallet still has them when the operators are gone, so
 * the kit is saved to StoragePort whenever the set of leaves changes, not fetched on demand.
 *
 * The kit holds no keys: refunds pay the wallet's own key, which the recovery phrase restores.
 */

import type { StoragePort } from '@splitsats/wallet-contract';
import type { SparkEngine, SparkNetwork } from './engine.js';

const EXIT_KIT_NS = 'spark:exit-kit';
const EXIT_KIT_KEY = 'latest';

interface StoredExitKit {
  v: 1;
  network: SparkNetwork;
  savedAt: number;
  leaves: { leafId: string; valueSats: string; nodeTxs: string[]; refundTx: string }[];
}

export interface ExitKitSummary {
  savedAt: number;
  leafCount: number;
  valueSats: bigint;
  /** Serialized kit: what a user needs to broadcast to exit. */
  payload: string;
}

async function readKit(storage: StoragePort): Promise<{ kit: StoredExitKit; payload: string } | null> {
  const payload = await storage.get(EXIT_KIT_NS, EXIT_KIT_KEY);
  if (payload === null) return null;
  try {
    const kit = JSON.parse(payload) as StoredExitKit;
    return kit.v === 1 && Array.isArray(kit.leaves) ? { kit, payload } : null;
  } catch {
    return null;
  }
}

export async function loadExitKit(storage: StoragePort): Promise<ExitKitSummary | null> {
  const stored = await readKit(storage);
  if (!stored) return null;
  return {
    savedAt: stored.kit.savedAt,
    leafCount: stored.kit.leaves.length,
    valueSats: stored.kit.leaves.reduce((sum, l) => sum + BigInt(l.valueSats), 0n),
    payload: stored.payload,
  };
}

/** Saves a new kit when the wallet's leaves changed since the last one. */
export async function refreshExitKit(
  engine: SparkEngine,
  storage: StoragePort,
  network: SparkNetwork,
  now: number
): Promise<void> {
  const held = [...(await engine.listLeafIds())].sort();
  const stored = await readKit(storage);
  const saved = stored?.kit.leaves.map((l) => l.leafId).sort() ?? [];
  if (stored && stored.kit.network === network && saved.join() === held.join()) return;
  const leaves = held.length > 0 ? await engine.listExitLeaves() : [];
  const kit: StoredExitKit = {
    v: 1,
    network,
    savedAt: now,
    leaves: leaves.map((l) => ({ ...l, valueSats: l.valueSats.toString() })),
  };
  await storage.set(EXIT_KIT_NS, EXIT_KIT_KEY, JSON.stringify(kit));
}
