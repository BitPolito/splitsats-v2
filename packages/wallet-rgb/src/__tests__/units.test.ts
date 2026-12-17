import { describe, expect, it } from 'vitest';
import { formatBip21, parseBtcDecimalToSats, parseRgbDestination } from '../destination.js';
import { fromEngineAmount, fromEngineAssignment, toEngineAmount } from '../amounts.js';
import { resolveRgbEndpoints } from '../engine.js';
import { estimateUtxoPrepCost, summarizeUnspents } from '../utxo-manager.js';
import { feeRateToSatPerVb } from '../rgb-wallet.js';

describe('amounts', () => {
  it('round-trips safe values and refuses unsafe ones', () => {
    expect(toEngineAmount(123n)).toBe(123);
    expect(() => toEngineAmount(-1n)).toThrow();
    expect(() => toEngineAmount(2n ** 60n)).toThrow();
    expect(() => fromEngineAmount(1.5)).toThrow();
    expect(fromEngineAssignment({ amount: 1, amountBaseUnits: '9007199254740993' })).toBe(9007199254740993n);
  });
});

describe('destination parsing', () => {
  it('detects invoices, addresses and BIP-21 amounts', () => {
    expect(parseRgbDestination('rgb:abc/10/utxob:x', 'signet').kind).toBe('rgb-invoice');
    expect(parseRgbDestination('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx', 'signet')).toEqual({
      kind: 'btc-address',
      address: 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx',
    });
    expect(
      parseRgbDestination('bitcoin:tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx?amount=0.00012345', 'signet')
    ).toMatchObject({ amountSats: 12_345n });
    expect(parseRgbDestination('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4', 'signet').kind).toBe('unknown');
    expect(parseRgbDestination('', 'signet').kind).toBe('unknown');
  });

  it('converts BTC decimals without floats', () => {
    expect(parseBtcDecimalToSats('1')).toBe(100_000_000n);
    expect(parseBtcDecimalToSats('0.1')).toBe(10_000_000n);
    expect(parseBtcDecimalToSats('0.123456789')).toBeNull();
    expect(formatBip21('tb1qx', 150_000_000n)).toBe('bitcoin:tb1qx?amount=1.5');
    expect(formatBip21('tb1qx')).toBe('bitcoin:tb1qx');
  });
});

describe('endpoints and UTXOs', () => {
  it('reads only user-provided overrides and keeps VSS off by default', () => {
    expect(resolveRgbEndpoints(undefined)).toEqual({});
    expect(resolveRgbEndpoints({ rgbIndexer: ' ssl://e:50002 ', rgbProxy: '' })).toEqual({ indexerUrl: 'ssl://e:50002' });
  });

  it('summarizes colored vs vanilla outputs', () => {
    const utxo = (colorable: boolean, btcAmount: number) => ({ outpoint: { txid: 't', vout: 0 }, btcAmount, colorable, exists: true });
    const s = summarizeUnspents([
      { utxo: utxo(false, 5000), rgbAllocations: [], pendingBlinded: 0 },
      { utxo: utxo(true, 1000), rgbAllocations: [], pendingBlinded: 0 },
      { utxo: utxo(true, 1000), rgbAllocations: [], pendingBlinded: 1 },
      { utxo: utxo(true, 1000), rgbAllocations: [{ assetId: 'a', assignment: { type: 'Fungible', amount: 1 }, settled: true }], pendingBlinded: 0 },
    ]);
    expect(s).toEqual({ freeColorable: 1, occupiedColorable: 2, coloredSats: 3000n, vanillaSats: 5000n });
    expect(estimateUtxoPrepCost(4, 1000, 2n)).toBe(4000n + 2n * (79n + 43n * 5n));
    expect(feeRateToSatPerVb(1.2)).toBe(2n);
    expect(feeRateToSatPerVb(Number.NaN)).toBe(1n);
  });
});
