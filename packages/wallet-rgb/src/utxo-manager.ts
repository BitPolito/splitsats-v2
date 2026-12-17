/**
 * @splitsats/wallet-rgb — Colored & Vanilla Bitcoin UTXO Manager (Dev 5)
 *
 * rgb-lib keeps two keychains: vanilla UTXOs pay fees and plain BTC sends, colored UTXOs carry
 * RGB allocations. Plain BTC sends only ever spend vanilla funds (rgb-lib enforces this, which is
 * what prevents accidental asset burns); this file only *reads* the split so the wallet can tell
 * the user when a blinded receive needs a free colored UTXO first.
 */

import type { RgbEngineUnspent } from './engine.js';
import { fromEngineAmount } from './amounts.js';

export interface RgbUtxoSummary {
  /** Colorable UTXOs holding no allocation and no pending blinded receive: usable for a blinded invoice. */
  freeColorable: number;
  /** Colorable UTXOs that already carry RGB allocations. */
  occupiedColorable: number;
  /** Sats locked in colored UTXOs (not spendable as plain BTC). */
  coloredSats: bigint;
  /** Sats in vanilla UTXOs (fees and plain BTC sends). */
  vanillaSats: bigint;
}

/** Default UTXO creation: a few small colored outputs, enough for several receives. */
export const DEFAULT_UTXO_PREP = { num: 4, size: 1_000 } as const;

export function summarizeUnspents(unspents: readonly RgbEngineUnspent[]): RgbUtxoSummary {
  let freeColorable = 0;
  let occupiedColorable = 0;
  let coloredSats = 0n;
  let vanillaSats = 0n;
  for (const u of unspents) {
    if (u.utxo.exists === false) continue;
    const sats = fromEngineAmount(u.utxo.btcAmount, 'utxo.btcAmount');
    if (!u.utxo.colorable) {
      vanillaSats += sats;
      continue;
    }
    coloredSats += sats;
    if (u.rgbAllocations.length === 0 && u.pendingBlinded === 0) freeColorable += 1;
    else occupiedColorable += 1;
  }
  return { freeColorable, occupiedColorable, coloredSats, vanillaSats };
}

/** Rough sats needed to create `num` colored UTXOs of `size` sats, fee included. */
export function estimateUtxoPrepCost(num: number, size: number, feeRateSatPerVb: bigint): bigint {
  const n = BigInt(num);
  const vbytes = 11n + 68n + 43n * (n + 1n);
  const rate = feeRateSatPerVb < 1n ? 1n : feeRateSatPerVb;
  return n * BigInt(size) + vbytes * rate;
}
