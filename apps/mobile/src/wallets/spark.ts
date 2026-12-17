/**
 * Spark wallet composition (apps/mobile composition root only).
 *
 * Builds the `SparkWalletController` that app-state drives, on top of @splitsats/wallet-spark and
 * the platform engine (`spark-engine.native.ts` on devices, the simulator on web).
 */

import { generateMnemonicWords, isValidMnemonic } from '@splitsats/core';
import type { SparkDestinationPreview, SparkWalletController } from '@splitsats/app-state';
import type { StoragePort } from '@splitsats/wallet-contract';
import {
  createSparkWallet,
  SPARK_ENDPOINT_KEYS,
  type SparkDestination,
  type SparkNetwork,
  type SparkWallet,
} from '@splitsats/wallet-spark';
import { openWithWords, readSessionWords } from './session-seed.js';
import { createPlatformSparkEngine, requestSimulatedTestFunds, SPARK_ENGINE_SIMULATED } from './spark-engine.js';

declare const process: { env: Record<string, string | undefined> };

/** Test network unless the build says otherwise. Spark runs on mainnet and its own regtest only. */
function resolveNetwork(): SparkNetwork {
  if (SPARK_ENGINE_SIMULATED) return 'regtest';
  return process.env.EXPO_PUBLIC_SPARK_NETWORK === 'mainnet' ? 'mainnet' : 'regtest';
}

/** Endpoint overrides; Settings will write these once the endpoint editor lands. */
function resolveCustomEndpoints(): Record<string, string> {
  const overrides: Record<string, string | undefined> = {
    [SPARK_ENDPOINT_KEYS.electrs]: process.env.EXPO_PUBLIC_SPARK_ELECTRS,
    [SPARK_ENDPOINT_KEYS.ssp]: process.env.EXPO_PUBLIC_SPARK_SSP,
    [SPARK_ENDPOINT_KEYS.sspIdentityKey]: process.env.EXPO_PUBLIC_SPARK_SSP_IDENTITY_KEY,
  };
  return Object.fromEntries(
    Object.entries(overrides).filter((entry): entry is [string, string] => Boolean(entry[1]))
  );
}

/** Lasts for this app session; the persistent adapter (expo-sqlite) has not landed yet. */
function createMemoryStorage(): StoragePort {
  const data = new Map<string, Map<string, string>>();
  const space = (name: string): Map<string, string> => {
    const existing = data.get(name) ?? new Map<string, string>();
    data.set(name, existing);
    return existing;
  };
  return {
    get: async (ns, key) => space(ns).get(key) ?? null,
    set: async (ns, key, value) => void space(ns).set(key, value),
    delete: async (ns, key) => void space(ns).delete(key),
    list: async (ns) => Object.fromEntries(space(ns)),
  };
}

function describeUnknown(reason: string, network: SparkNetwork): string {
  if (reason === 'wrong-network') return `This is for a different network. Your wallet is on ${network}.`;
  if (reason === 'token-invoice') return 'This invoice asks for a Spark token. Only Bitcoin can be sent for now.';
  return 'Paste a Spark address, a Lightning invoice or a Bitcoin address.';
}

async function toPreview(
  wallet: SparkWallet,
  destination: SparkDestination,
  network: SparkNetwork
): Promise<SparkDestinationPreview> {
  if (destination.kind === 'unknown') {
    return { kind: 'unknown', reason: describeUnknown(destination.reason, network) };
  }
  const isOwn = await wallet.isOwnDestination(destination);
  const open = { fixedAmountSats: null, suggestedAmountSats: null, memo: null, expiresAt: null };
  switch (destination.kind) {
    case 'spark-address':
      return { kind: 'payable', rail: 'spark', ...open, isOwn };
    case 'bitcoin':
      return { kind: 'payable', rail: 'bitcoin', ...open, suggestedAmountSats: destination.amountSats, isOwn };
    default:
      return {
        kind: 'payable',
        rail: destination.kind === 'lightning' ? 'lightning' : 'spark',
        ...open,
        fixedAmountSats: destination.amountSats,
        memo: destination.memo,
        expiresAt: destination.expiresAt,
        isOwn,
      };
  }
}

export function createSparkController(): SparkWalletController {
  const network = resolveNetwork();
  const customEndpoints = resolveCustomEndpoints();
  const storage = createMemoryStorage();
  let wallet: SparkWallet | null = null;

  const openWallet = (words: readonly string[]) =>
    openWithWords(words, async (seed) => {
      if (wallet) return;
      const next = createSparkWallet({ createEngine: createPlatformSparkEngine });
      await next.init({ seed, network, storage, customEndpoints });
      wallet = next;
    });
  const need = (): SparkWallet => {
    if (!wallet) throw new Error('Set up your Spark wallet first');
    return wallet;
  };

  return {
    network,
    simulated: SPARK_ENGINE_SIMULATED,
    endpoint: SPARK_ENGINE_SIMULATED
      ? 'Simulated'
      : (customEndpoints[SPARK_ENDPOINT_KEYS.ssp] ?? 'Spark default servers'),
    hasWallet: async () => wallet !== null,
    async createWallet() {
      const existing = readSessionWords();
      const words = existing ?? generateMnemonicWords();
      await openWallet(words);
      return existing ? [] : words;
    },
    async restoreWallet(words) {
      if (!isValidMnemonic(words)) throw new Error('That recovery phrase is not valid');
      await openWallet(words);
    },
    isValidRecoveryPhrase: (words) => isValidMnemonic(words),
    getRecoveryWords: async () => readSessionWords(),
    getOverview: (options) => need().getOverview(options),
    async createSparkRequest({ amountSats, memo }) {
      const endpoint = await need().createReceiveEndpoint({
        asset: 'BTC',
        ...(amountSats !== undefined ? { amount: amountSats } : {}),
        ...(memo ? { memo } : {}),
      });
      return { uri: endpoint.uri, amountSats: amountSats ?? null, expiresAt: endpoint.expiresAt ?? null };
    },
    async createLightningRequest({ amountSats, memo }) {
      const invoice = await need().createLightningInvoice({ amountSats, ...(memo ? { memo } : {}) });
      return { uri: invoice.invoice, amountSats, expiresAt: invoice.expiresAt };
    },
    getDepositAddress: () => need().getDepositAddress(),
    quoteDeposit: (deposit) => need().quoteDeposit(deposit),
    claimDeposit: (offer) => need().claimDeposit(offer),
    async previewDestination(destination) {
      return toPreview(need(), need().inspectDestination(destination), network);
    },
    estimateSend: (params) => need().estimateSend(params),
    estimateMax: (destination) => need().estimateMax({ destination }),
    send: (params) => need().send(params),
    async retryPayment(id) {
      await need().retryPayment(id);
    },
    dismissPayment: (id) => need().dismissPayment(id),
    ...(SPARK_ENGINE_SIMULATED
      ? {
          async requestTestFunds() {
            await requestSimulatedTestFunds((await need().createReceiveEndpoint({ asset: 'BTC' })).uri);
          },
        }
      : {}),
  };
}
