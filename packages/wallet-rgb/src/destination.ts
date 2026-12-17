/**
 * @splitsats/wallet-rgb — Send destination parsing.
 *
 * Tells an RGB invoice apart from a plain Bitcoin address (or BIP-21 URI) so the wallet can route
 * a send to `onchainSend` or `sendBtc`. Pure string work; amounts stay bigint.
 */

import type { RgbNetwork } from './engine.js';

export type RgbDestination =
  | { kind: 'rgb-invoice'; invoice: string }
  | { kind: 'btc-address'; address: string; amountSats?: bigint }
  | { kind: 'unknown' };

const ADDRESS_PREFIXES: Record<RgbNetwork, readonly string[]> = {
  mainnet: ['bc1', '1', '3'],
  testnet: ['tb1', 'm', 'n', '2'],
  signet: ['tb1', 'm', 'n', '2'],
  regtest: ['bcrt1', 'm', 'n', '2'],
};

/** BTC decimal string ("0.0005") -> sats, without floating point. */
export function parseBtcDecimalToSats(value: string): bigint | null {
  const match = /^(\d+)(?:\.(\d{0,8}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = BigInt(match[1] ?? '0');
  const frac = BigInt((match[2] ?? '').padEnd(8, '0') || '0');
  return whole * 100_000_000n + frac;
}

function looksLikeAddress(candidate: string, network: RgbNetwork): boolean {
  if (!/^[a-zA-Z0-9]{26,90}$/.test(candidate)) return false;
  const lower = candidate.toLowerCase();
  return ADDRESS_PREFIXES[network].some((p) =>
    p.length > 1 ? lower.startsWith(p) : candidate.startsWith(p)
  );
}

export function parseRgbDestination(raw: string, network: RgbNetwork): RgbDestination {
  const input = raw.trim();
  if (input.length === 0) return { kind: 'unknown' };
  if (input.toLowerCase().startsWith('rgb:')) return { kind: 'rgb-invoice', invoice: input };

  if (input.toLowerCase().startsWith('bitcoin:')) {
    const [path, query] = input.slice('bitcoin:'.length).split('?', 2);
    const address = (path ?? '').trim();
    if (!looksLikeAddress(address, network)) return { kind: 'unknown' };
    const amountParam = new URLSearchParams(query ?? '').get('amount');
    const amountSats = amountParam ? parseBtcDecimalToSats(amountParam) : null;
    return amountSats !== null ? { kind: 'btc-address', address, amountSats } : { kind: 'btc-address', address };
  }

  if (looksLikeAddress(input, network)) return { kind: 'btc-address', address: input };
  return { kind: 'unknown' };
}

/** BIP-21 URI for a BTC receive (amount in sats, rendered as an exact BTC decimal). */
export function formatBip21(address: string, amountSats?: bigint): string {
  if (amountSats === undefined || amountSats <= 0n) return `bitcoin:${address}`;
  const whole = amountSats / 100_000_000n;
  const frac = (amountSats % 100_000_000n).toString().padStart(8, '0').replace(/0+$/, '');
  return `bitcoin:${address}?amount=${frac ? `${whole}.${frac}` : whole.toString()}`;
}
