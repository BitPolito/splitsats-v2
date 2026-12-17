/**
 * RGB wallet composition (apps/mobile composition root only).
 *
 * Builds the `RgbWalletController` that app-state drives, on top of @splitsats/wallet-rgb and the
 * platform engine (`rgb-engine.native.ts` on devices, the simulator on web).
 *
 * Seed custody: the recovery phrase is held in memory for this app session only, because the
 * SecureSeedPort adapter (expo-secure-store) has not landed yet. Until it does, users restore
 * with their 12 words after a restart; wallet data on disk is keyed by seed and is reused.
 */

import {
  generateMnemonicWords,
  isValidMnemonic,
  mnemonicToRootSeed,
  normalizeMnemonicWords,
} from '@splitsats/core';
import type {
  RgbBitcoinNetwork,
  RgbDestinationPreview,
  RgbWalletController,
} from '@splitsats/app-state';
import type { StoragePort } from '@splitsats/wallet-contract';
import {
  createRgbWallet,
  parseRgbDestination,
  RGB_ENDPOINT_KEYS,
  resolveRgbEndpoints,
  type RgbEngine,
  type RgbKnownAsset,
  type RgbWallet,
} from '@splitsats/wallet-rgb';
import {
  createPlatformRgbEngine,
  requestSimulatedTestFunds,
  RGB_ENGINE_SIMULATED,
  SIM_USDT_CONTRACT_ID,
} from './rgb-engine.js';

declare const process: { env: Record<string, string | undefined> };

const NETWORKS: readonly RgbBitcoinNetwork[] = ['mainnet', 'testnet', 'signet', 'regtest'];

function resolveNetwork(): RgbBitcoinNetwork {
  const raw = process.env.EXPO_PUBLIC_BITCOIN_NETWORK;
  return NETWORKS.find((n) => n === raw) ?? 'signet';
}

/** Endpoint overrides; Settings will write these once the endpoint editor lands. */
function resolveCustomEndpoints(): Record<string, string> {
  const out: Record<string, string> = {};
  const indexer = process.env.EXPO_PUBLIC_RGB_INDEXER;
  const proxy = process.env.EXPO_PUBLIC_RGB_PROXY;
  const vss = process.env.EXPO_PUBLIC_RGB_VSS;
  if (indexer) out[RGB_ENDPOINT_KEYS.indexer] = indexer;
  if (proxy) out[RGB_ENDPOINT_KEYS.proxy] = proxy;
  if (vss) out[RGB_ENDPOINT_KEYS.vss] = vss;
  return out;
}

/**
 * Contracts shown as "USDT". Matched by contract ID only: anyone can issue an asset with the
 * ticker USDT. Configure the real Tether RGB contract per network via EXPO_PUBLIC_RGB_USDT_CONTRACT_ID.
 */
function resolveKnownAssets(): RgbKnownAsset[] {
  const contractId = RGB_ENGINE_SIMULATED
    ? SIM_USDT_CONTRACT_ID
    : process.env.EXPO_PUBLIC_RGB_USDT_CONTRACT_ID;
  return contractId ? [{ id: 'RGB-USDT', contractId, ticker: 'USDT', decimals: 6 }] : [];
}

function createMemoryStorage(): StoragePort {
  const data = new Map<string, Map<string, string>>();
  const ns = (name: string) => {
    let m = data.get(name);
    if (!m) data.set(name, (m = new Map()));
    return m;
  };
  return {
    async get(n, k) {
      return ns(n).get(k) ?? null;
    },
    async set(n, k, v) {
      ns(n).set(k, v);
    },
    async delete(n, k) {
      ns(n).delete(k);
    },
    async list(n) {
      return Object.fromEntries(ns(n));
    },
  };
}

export function createRgbController(): RgbWalletController {
  const network = resolveNetwork();
  const customEndpoints = resolveCustomEndpoints();
  const endpoints = resolveRgbEndpoints(customEndpoints);
  const storage = createMemoryStorage();
  let mnemonic: string | null = null;
  let wallet: RgbWallet | null = null;
  let engine: RgbEngine | null = null;

  const open = async (words: readonly string[]) => {
    const phrase = normalizeMnemonicWords(words).join(' ');
    const seed = await mnemonicToRootSeed(phrase);
    if (wallet) await wallet.dispose();
    mnemonic = phrase;
    const next = createRgbWallet({
      knownAssets: resolveKnownAssets(),
      createEngine: async (ctx) => {
        engine = await createPlatformRgbEngine({
          network: ctx.network,
          walletKey: ctx.walletKey,
          endpoints: ctx.endpoints,
          readMnemonic: () => mnemonic,
        });
        return engine;
      },
    });
    await next.init({ seed, network, storage, customEndpoints });
    seed.fill(0);
    wallet = next;
  };

  const requireWallet = (): RgbWallet => {
    if (!wallet) throw new Error('Create or restore your RGB wallet first');
    return wallet;
  };

  const controller: RgbWalletController = {
    network,
    simulated: RGB_ENGINE_SIMULATED,
    endpoints: {
      indexer: endpoints.indexerUrl ?? `${network} default`,
      proxy: endpoints.proxyEndpoint ?? `${network} default`,
    },
    async hasWallet() {
      return wallet !== null;
    },
    async createWallet() {
      if (mnemonic) throw new Error('This device already has a recovery phrase');
      const words = generateMnemonicWords();
      await open(words);
      return words;
    },
    async restoreWallet(words) {
      if (mnemonic) throw new Error('This device already has a recovery phrase');
      if (!isValidMnemonic(words)) throw new Error('That recovery phrase is not valid');
      await open(words);
    },
    isValidRecoveryPhrase(words) {
      return isValidMnemonic(words);
    },
    async getRecoveryWords() {
      return mnemonic ? mnemonic.split(' ') : null;
    },
    async getOverview(options) {
      return requireWallet().getOverview(options);
    },
    async getBtcAddress() {
      return requireWallet().getBtcAddress();
    },
    async createAssetInvoice({ contractId, amount }) {
      return requireWallet().createAssetInvoice({
        ...(contractId ? { contractId } : {}),
        ...(amount !== undefined ? { amount } : {}),
      });
    },
    async previewDestination(destination): Promise<RgbDestinationPreview> {
      const w = requireWallet();
      const parsed = parseRgbDestination(destination, network);
      if (parsed.kind === 'btc-address') {
        return { kind: 'btc-address', address: parsed.address, amountSats: parsed.amountSats ?? null };
      }
      if (parsed.kind === 'rgb-invoice') {
        try {
          return { kind: 'rgb-invoice', invoice: await w.decodeInvoice(parsed.invoice) };
        } catch {
          return { kind: 'unknown', reason: 'This RGB invoice could not be read. It may be for another network.' };
        }
      }
      return {
        kind: 'unknown',
        reason: `Paste an RGB invoice (rgb:…) or a ${network} Bitcoin address.`,
      };
    },
    async prepareUtxos() {
      return requireWallet().prepareUtxos();
    },
    async estimateSend({ destination, amount, contractId }) {
      const w = requireWallet();
      const e = await w.estimateSend({
        destination,
        ...(amount !== undefined ? { amount } : {}),
        ...(contractId ? { asset: w.assetIdFor(contractId) } : {}),
      });
      return {
        kind: e.kind,
        amount: e.amount,
        feeSats: e.feeSats,
        witnessSats: e.witnessSats,
        btcRequired: e.btcRequired,
        btcAvailable: e.btcAvailable,
        enoughBtc: e.enoughBtc,
        enoughAsset: e.enoughAsset,
      };
    },
    async send({ destination, amount, contractId }) {
      const w = requireWallet();
      const result = await w.send({
        destination,
        ...(amount !== undefined ? { amount } : {}),
        ...(contractId ? { asset: w.assetIdFor(contractId) } : {}),
      });
      return { kind: result.kind, txid: result.txid };
    },
    async cancelTransfer(transferId) {
      const batch = Number(transferId.split(':')[0]);
      if (!Number.isInteger(batch)) throw new Error('Unknown transfer');
      await requireWallet().cancelTransfer(batch);
    },
    ...(RGB_ENGINE_SIMULATED
      ? {
          async requestTestFunds() {
            requireWallet();
            if (!engine) throw new Error('Wallet engine not ready');
            await requestSimulatedTestFunds(engine);
          },
        }
      : {}),
  };
  return controller;
}
