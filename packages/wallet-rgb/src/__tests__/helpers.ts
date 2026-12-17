import type { PeerTransportPort, StoragePort, WalletProtocolInitContext } from '@splitsats/wallet-contract';
import { createSimulatedRgbEngine, SimulatedRgbNetwork, type SimulatedRgbEngine } from '../simulated-engine.js';
import { createRgbWallet, type RgbWallet } from '../rgb-wallet.js';

export function memoryStorage(): StoragePort & { dump(): Map<string, string> } {
  const data = new Map<string, string>();
  return {
    async get(ns, key) {
      return data.get(`${ns}/${key}`) ?? null;
    },
    async set(ns, key, value) {
      data.set(`${ns}/${key}`, value);
    },
    async delete(ns, key) {
      data.delete(`${ns}/${key}`);
    },
    async list(ns) {
      const out: Record<string, string> = {};
      for (const [k, v] of data) if (k.startsWith(`${ns}/`)) out[k.slice(ns.length + 1)] = v;
      return out;
    },
    dump: () => data,
  };
}

/** Loopback transport: every wallet sharing the hub receives what is sent to its pubkey. */
export class TransportHub {
  private readonly subs = new Map<string, ((sender: string, payload: Uint8Array) => Promise<void>)[]>();
  readonly sent: { from: string; to: string; kind: string }[] = [];
  port(pubkey: string): PeerTransportPort {
    return {
      sendEncryptedPayload: async (to, kind, payload) => {
        this.sent.push({ from: pubkey, to, kind });
        for (const cb of this.subs.get(`${to}/${kind}`) ?? []) await cb(pubkey, payload);
        return `evt-${this.sent.length}`;
      },
      subscribeEncryptedPayloads: (kind, cb) => {
        const key = `${pubkey}/${kind}`;
        this.subs.set(key, [...(this.subs.get(key) ?? []), cb]);
        return () => this.subs.set(key, (this.subs.get(key) ?? []).filter((c) => c !== cb));
      },
    };
  }
}

export const USDT_CONTRACT = 'rgb:sim-usdt-contract';

export async function setupWallet(
  network: SimulatedRgbNetwork,
  label: string,
  hub?: TransportHub
): Promise<{ wallet: RgbWallet; engine: SimulatedRgbEngine; storage: ReturnType<typeof memoryStorage> }> {
  const engine = createSimulatedRgbEngine(network, label);
  const storage = memoryStorage();
  const wallet = createRgbWallet({
    createEngine: () => engine,
    knownAssets: [{ id: 'RGB-USDT', contractId: USDT_CONTRACT, ticker: 'USDT', decimals: 6 }],
  });
  const ctx: WalletProtocolInitContext = {
    seed: new Uint8Array(64),
    network: 'regtest',
    storage,
    ...(hub ? { transport: hub.port(label) } : {}),
  };
  await wallet.init(ctx);
  return { wallet, engine, storage };
}

export async function fund(network: SimulatedRgbNetwork, wallet: RgbWallet, sats: number): Promise<void> {
  network.faucet(await wallet.getBtcAddress(), sats);
  network.mine();
}
