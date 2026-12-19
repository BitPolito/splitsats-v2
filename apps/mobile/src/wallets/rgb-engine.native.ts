/**
 * RGB engine on iOS/Android: rgb-lib through @utexo/rgb-sdk-rn.
 *
 * - Wallet data lives in the app's private document directory, one folder per network and seed
 *   (rgb-lib must never share a data directory between wallets).
 * - Indexer and proxy come from the user's overrides, else the SDK's network defaults.
 * - VSS remote backup stays off unless the user configured a server (no third-party backups).
 */

import * as FileSystem from 'expo-file-system';
import { getNetworkDefaults, RgbLibRn } from '@utexo/rgb-sdk-rn';
import type { RgbEngine } from '@splitsats/wallet-rgb';
import type { PlatformRgbEngineParams } from './rgb-engine-types.js';

export const RGB_ENGINE_SIMULATED = false;

function toPath(uri: string): string {
  return decodeURI(uri.replace(/^file:\/\//, ''));
}

export async function createPlatformRgbEngine(params: PlatformRgbEngineParams): Promise<RgbEngine> {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error('No app document directory for RGB wallet data');
  const dirUri = `${base}rgb/${params.network}/${params.walletKey}/`;
  await FileSystem.makeDirectoryAsync(dirUri, { intermediates: true });

  const defaults = getNetworkDefaults(params.network);
  const indexerUrl = params.endpoints.indexerUrl ?? defaults?.indexerUrl;
  const proxyEndpoint = params.endpoints.proxyEndpoint ?? defaults?.proxyEndpoint;

  const engine = new RgbLibRn(
    {
      network: params.network,
      storageDirPath: toPath(dirUri),
      vssUrl: params.endpoints.vssUrl ?? null,
      ...(indexerUrl ? { indexerUrl } : {}),
      ...(proxyEndpoint ? { proxyEndpoint } : {}),
    },
    () => params.readMnemonic()
  );
  // Compile-time check that RgbLibRn satisfies the port wallet-rgb drives.
  const typed: RgbEngine = engine;
  return typed;
}

/** Real networks have no faucet button. */
export async function requestSimulatedTestFunds(): Promise<void> {
  throw new Error('Test funds are only available in the simulated wallet');
}

export const SIM_USDT_CONTRACT_ID = '';
