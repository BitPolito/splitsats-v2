/**
 * @splitsats/wallet-spark — Send destination parsing.
 *
 * Tells Spark addresses, BOLT11 invoices and Bitcoin addresses (or BIP-21 URIs) apart and checks
 * they belong to the wallet's network. Pure string work; amounts stay bigint. A Spark address can
 * carry an invoice inside it: the engine decodes that part, because it is a protobuf payload.
 */

import { bech32, bech32m } from '@scure/base';
import { parseBolt11, type Bolt11Invoice } from './bolt11.js';
import type { SparkNetwork } from './engine.js';

export type ParsedSparkDestination =
  | { kind: 'spark'; address: string }
  | { kind: 'lightning'; invoice: Bolt11Invoice }
  | { kind: 'bitcoin'; address: string; amountSats?: bigint }
  | { kind: 'unknown'; reason: 'unrecognized' | 'wrong-network' };

const UNRECOGNIZED = { kind: 'unknown', reason: 'unrecognized' } as const;
const WRONG_NETWORK = { kind: 'unknown', reason: 'wrong-network' } as const;

/** Spark addresses can embed an invoice, so they run longer than a plain bech32 string. */
const SPARK_ADDRESS_LIMIT = 1024;

const SPARK_PREFIX_NETWORKS: Record<string, SparkNetwork | 'other'> = {
  spark: 'mainnet',
  sp: 'mainnet',
  sparkrt: 'regtest',
  sprt: 'regtest',
  sparkt: 'other',
  spt: 'other',
  sparks: 'other',
  sps: 'other',
  sparkl: 'other',
  spl: 'other',
};

const SEGWIT_PREFIX_NETWORKS: Record<string, SparkNetwork | 'other'> = {
  bc: 'mainnet',
  bcrt: 'regtest',
  tb: 'other',
};

/** BTC decimal string ("0.0005") -> sats, without floating point. */
export function parseBtcAmount(value: string): bigint | null {
  const match = /^(\d+)(?:\.(\d{0,8}))?$/.exec(value.trim());
  if (!match) return null;
  return BigInt(match[1] ?? '0') * 100_000_000n + BigInt((match[2] ?? '').padEnd(8, '0'));
}

function bech32Prefix(value: string, codec: typeof bech32 | typeof bech32m, limit: number): string | null {
  try {
    return codec.decode(value as `${string}1${string}`, limit).prefix;
  } catch {
    return null;
  }
}

function bitcoinNetworkOf(address: string): SparkNetwork | 'other' | null {
  const lower = address.toLowerCase();
  // Witness v0 uses bech32, v1 and later bech32m; a valid checksum in the wrong codec is a typo.
  const codec = /^(bc|bcrt|tb)1q/.test(lower) ? bech32 : bech32m;
  const segwit = SEGWIT_PREFIX_NETWORKS[bech32Prefix(address, codec, 90) ?? ''];
  if (segwit) return segwit;
  if (!/^[1-9A-HJ-NP-Za-km-z]{26,35}$/.test(address)) return null;
  if (/^[13]/.test(address)) return 'mainnet';
  // Testnet, signet and regtest share these base58 prefixes.
  return /^[mn2]/.test(address) ? 'regtest' : null;
}

export function parseSparkDestination(raw: string, network: SparkNetwork): ParsedSparkDestination {
  const input = raw.trim();
  if (input.length === 0) return UNRECOGNIZED;

  if (/^bitcoin:/i.test(input)) {
    const [path = '', query = ''] = input.slice('bitcoin:'.length).split('?', 2);
    const params = new URLSearchParams(query);
    // A unified URI offers a Lightning invoice next to the address: it is faster and cheaper.
    const lightning = params.get('lightning') ?? params.get('LIGHTNING');
    if (lightning) {
      const viaLightning = parseSparkDestination(lightning, network);
      if (viaLightning.kind === 'lightning') return viaLightning;
    }
    const bitcoin = parseBitcoin(path.trim(), network);
    const amount = params.get('amount');
    if (bitcoin.kind !== 'bitcoin' || amount === null) return bitcoin;
    const amountSats = parseBtcAmount(amount);
    return amountSats === null ? UNRECOGNIZED : { ...bitcoin, amountSats };
  }

  const bolt11 = parseBolt11(input);
  if (bolt11) return bolt11.network === network ? { kind: 'lightning', invoice: bolt11 } : WRONG_NETWORK;

  const address = input.replace(/^spark:/i, '');
  const sparkNetwork = SPARK_PREFIX_NETWORKS[bech32Prefix(address, bech32m, SPARK_ADDRESS_LIMIT) ?? ''];
  if (sparkNetwork) {
    return sparkNetwork === network ? { kind: 'spark', address: address.toLowerCase() } : WRONG_NETWORK;
  }
  return parseBitcoin(input, network);
}

function parseBitcoin(address: string, network: SparkNetwork): ParsedSparkDestination {
  const found = bitcoinNetworkOf(address);
  if (found === null) return UNRECOGNIZED;
  return found === network ? { kind: 'bitcoin', address } : WRONG_NETWORK;
}
