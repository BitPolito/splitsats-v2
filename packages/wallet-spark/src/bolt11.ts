/**
 * @splitsats/wallet-spark — BOLT11 reading (pure string work).
 *
 * Reads what the send screen and quotes need before anything reaches the SDK: network, amount,
 * expiry, description and payment hash. The bech32 checksum is verified here; the Spark SDK checks
 * the invoice signature itself before paying.
 */

import { bech32 } from '@scure/base';
import { bytesToHex } from '@noble/hashes/utils';
import { msatsToSatsCeil } from './amounts.js';

export type Bolt11Network = 'mainnet' | 'testnet' | 'signet' | 'regtest';

export interface Bolt11Invoice {
  invoice: string;
  network: Bolt11Network;
  /** Null when the payer picks the amount. */
  amountMsats: bigint | null;
  amountSats: bigint | null;
  paymentHash: string;
  description: string | null;
  /** Unix ms. */
  expiresAt: number;
}

const NETWORKS: Record<string, Bolt11Network> = {
  bc: 'mainnet',
  tb: 'testnet',
  tbs: 'signet',
  bcrt: 'regtest',
};

/** Millisats per unit of the amount multiplier; 'p' is tenths of a millisat and handled apart. */
const MSATS_PER_UNIT: Record<string, bigint> = {
  '': 100_000_000_000n,
  m: 100_000_000n,
  u: 100_000n,
  n: 100n,
};

const TIMESTAMP_WORDS = 7;
const SIGNATURE_WORDS = 104;
const DEFAULT_EXPIRY_SECONDS = 3600;

function wordsToNumber(words: readonly number[]): number {
  return words.reduce((acc, w) => acc * 32 + w, 0);
}

function parseAmount(digits: string | undefined, unit: string): bigint | null | undefined {
  if (digits === undefined) return null;
  const value = BigInt(digits);
  if (unit === 'p') return value % 10n === 0n ? value / 10n : undefined;
  const factor = MSATS_PER_UNIT[unit];
  return factor === undefined ? undefined : value * factor;
}

/** Returns null for anything that is not a well-formed BOLT11 invoice. */
export function parseBolt11(raw: string): Bolt11Invoice | null {
  const invoice = raw.trim().replace(/^lightning:/i, '').toLowerCase();
  let prefix: string;
  let words: readonly number[];
  try {
    const decoded = bech32.decode(invoice as `${string}1${string}`, false);
    prefix = decoded.prefix;
    words = decoded.words;
  } catch {
    return null;
  }
  const hrp = /^ln(bcrt|bc|tbs|tb)(?:(\d+)([munp]?))?$/.exec(prefix);
  const network = hrp ? NETWORKS[hrp[1] ?? ''] : undefined;
  if (!hrp || !network || words.length < TIMESTAMP_WORDS + SIGNATURE_WORDS) return null;
  const amountMsats = parseAmount(hrp[2], hrp[3] ?? '');
  if (amountMsats === undefined) return null;

  const timestamp = wordsToNumber(words.slice(0, TIMESTAMP_WORDS));
  const tagged = words.slice(TIMESTAMP_WORDS, words.length - SIGNATURE_WORDS);
  let paymentHash: string | null = null;
  let description: string | null = null;
  let expirySeconds = DEFAULT_EXPIRY_SECONDS;
  for (let i = 0; i + 3 <= tagged.length; ) {
    const tag = tagged[i];
    const length = wordsToNumber(tagged.slice(i + 1, i + 3));
    const data = tagged.slice(i + 3, i + 3 + length);
    if (data.length !== length) return null;
    i += 3 + length;
    if (tag === 1 && length === 52) {
      paymentHash = bytesToHex(wordsToBytes(data));
    } else if (tag === 13) {
      description = new TextDecoder().decode(wordsToBytes(data)).trim() || null;
    } else if (tag === 6) {
      expirySeconds = wordsToNumber(data);
    }
  }
  if (!paymentHash) return null;
  return {
    invoice,
    network,
    amountMsats,
    amountSats: amountMsats === null ? null : msatsToSatsCeil(amountMsats),
    paymentHash,
    description,
    expiresAt: (timestamp + expirySeconds) * 1000,
  };
}

/** 5-bit words -> bytes, dropping the zero padding BOLT11 fields end with. */
function wordsToBytes(words: readonly number[]): Uint8Array {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const word of words) {
    buffer = ((buffer << 5) | word) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}
