/**
 * Sample receive codes for dev preview builds (EXPO_PUBLIC_PREVIEW_ALL_WALLETS=1), so the Receive
 * flow can be built before the wallet adapters create real codes. The UI marks them as samples.
 */

import type { ReceiveCodeSource } from '@splitsats/app-state';
import type { ReceiveMethod } from '@splitsats/wallet-contract';

const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

function sample(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += BECH32[Math.floor(Math.random() * BECH32.length)];
  return out;
}

const PREFIX: Record<ReceiveMethod, string> = {
  lightning: 'lntbs',
  onchain: 'tb1p',
  spark: 'sparkt1',
  ark: 'tark1',
  liquid: 'tlq1qq',
  rgb: 'rgb:',
};

export function createPreviewReceiveSource(): ReceiveCodeSource {
  return {
    preview: true,
    async createEndpoint(protocol, { method, asset }) {
      const oneTime = method === 'lightning' || method === 'rgb';
      const body = method === 'rgb' ? `~/~/utxob:${sample(40)}` : sample(method === 'lightning' ? 180 : 58);
      return {
        protocol,
        asset,
        method,
        uri: `${PREFIX[method]}${body}`,
        reusable: method === 'spark' || method === 'ark',
        ...(oneTime ? { expiresAt: Date.now() + 60 * 60 * 1000 } : {}),
      };
    },
  };
}
