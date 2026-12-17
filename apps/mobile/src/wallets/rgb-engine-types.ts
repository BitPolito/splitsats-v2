import type { RgbEngineEndpoints, RgbNetwork } from '@splitsats/wallet-rgb';

export interface PlatformRgbEngineParams {
  network: RgbNetwork;
  walletKey: string;
  endpoints: RgbEngineEndpoints;
  /** Reads the recovery phrase for each native session; never cached by the engine. */
  readMnemonic: () => string | null;
}
