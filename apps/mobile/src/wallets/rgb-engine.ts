/**
 * RGB engine for platforms without the native rgb-lib binding (Expo web, Node tooling).
 *
 * Metro picks `rgb-engine.native.ts` on iOS/Android; everywhere else the RGB wallet runs on the
 * in-memory simulator from @splitsats/wallet-rgb so screens can be built and reviewed. The
 * simulator holds no keys and moves no real funds, and the UI says so.
 */

import {
  createSimulatedRgbEngine,
  SimulatedRgbNetwork,
  type RgbEngine,
  type SimulatedRgbEngine,
} from '@splitsats/wallet-rgb';
import type { PlatformRgbEngineParams } from './rgb-engine-types.js';

export const RGB_ENGINE_SIMULATED = true;

const simNetwork = new SimulatedRgbNetwork('signet', { autoMineMs: 20_000 });
/** A second simulated wallet that pays test funds to the user's wallet. */
const faucetEngine = createSimulatedRgbEngine(simNetwork, 'faucet');
export const SIM_USDT_CONTRACT_ID = 'rgb:sim-usdt-0000';
const engines = new Map<string, SimulatedRgbEngine>();

export async function createPlatformRgbEngine(params: PlatformRgbEngineParams): Promise<RgbEngine> {
  const existing = engines.get(params.walletKey);
  if (existing) return existing;
  const engine = createSimulatedRgbEngine(simNetwork, params.walletKey);
  engines.set(params.walletKey, engine);
  return engine;
}

/** Simulator only: sends 150,000 test sats and 25 test USDT to the wallet, confirmed. */
export async function requestSimulatedTestFunds(engine: RgbEngine): Promise<void> {
  const sim = engine as SimulatedRgbEngine;
  simNetwork.faucet(await sim.getAddress(), 150_000);
  if ((await faucetEngine.listAssets()).nia.length === 0) {
    faucetEngine.issueAsset({
      ticker: 'USDT',
      name: 'Tether USD (simulated)',
      precision: 6,
      amount: 1_000_000_000_000,
      assetId: SIM_USDT_CONTRACT_ID,
    });
    simNetwork.faucet(await faucetEngine.getAddress(), 10_000_000);
  }
  simNetwork.mine();
  const invoice = await sim.witnessReceive({ assetId: SIM_USDT_CONTRACT_ID, amount: 25_000_000 });
  await faucetEngine.onchainSend({ invoice: invoice.invoice, witnessData: { amountSat: 1_000 } });
  simNetwork.mine();
}
