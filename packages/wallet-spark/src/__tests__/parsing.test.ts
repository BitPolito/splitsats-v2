import { describe, expect, it } from 'vitest';
import { fromSdkCurrencyAmount, fromSdkSats, toSdkSats } from '../amounts.js';
import { parseBolt11 } from '../bolt11.js';
import { parseBtcAmount, parseSparkDestination } from '../destination.js';
import { resolveSparkEndpoints } from '../engine.js';
import { SimulatedSparkNetwork } from '../simulated-engine.js';
import { seedOf } from './helpers.js';

// From the BOLT11 specification's examples.
const SPEC_COFFEE =
  'lnbc2500u1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpu9qrsgquk0rl77nj30yxdy8j9vdx85fkpmdla2087ne0xh8nhedh8w27kyke0lp53ut353s06fv3qfegext0eh0ymjpf39tuven09sam30g4vgpfna3rh';

describe('amounts', () => {
  it('refuses anything that is not a whole, safe amount', () => {
    expect(() => toSdkSats(-1n)).toThrow();
    expect(() => toSdkSats(2n ** 53n)).toThrow();
    expect(() => fromSdkSats(1.5)).toThrow();
    expect(fromSdkSats(21)).toBe(21n);
  });
  it('rounds millisat fees up', () => {
    expect(fromSdkCurrencyAmount({ originalValue: 1001, originalUnit: 'MILLISATOSHI' })).toBe(2n);
    expect(fromSdkCurrencyAmount({ originalValue: 7, originalUnit: 'SATOSHI' })).toBe(7n);
    expect(() => fromSdkCurrencyAmount({ originalValue: 7, originalUnit: 'USD' })).toThrow();
  });
});

describe('parseBolt11', () => {
  it('reads the specification example', () => {
    const invoice = parseBolt11(SPEC_COFFEE);
    expect(invoice).toMatchObject({
      network: 'mainnet',
      amountSats: 250_000n,
      description: '1 cup coffee',
      paymentHash: '0001020304050607080900010203040506070809000102030405060708090102',
      expiresAt: (1496314658 + 60) * 1000,
    });
  });
  it('rejects a broken checksum', () => {
    expect(parseBolt11(`${SPEC_COFFEE.slice(0, -1)}q`)).toBeNull();
  });
});

describe('parseSparkDestination', () => {
  const network = new SimulatedSparkNetwork();
  const account = network.accountFor(seedOf(1));
  const invoice = network.createOutsideInvoice(500n);

  it('tells the three kinds apart', () => {
    expect(parseSparkDestination(account.address, 'regtest').kind).toBe('spark');
    expect(parseSparkDestination(`lightning:${invoice}`, 'regtest')).toMatchObject({
      kind: 'lightning',
      invoice: { amountSats: 500n },
    });
    expect(parseSparkDestination(account.depositAddress, 'regtest').kind).toBe('bitcoin');
  });
  it('names a wrong network', () => {
    for (const d of [account.address, invoice, account.depositAddress]) {
      expect(parseSparkDestination(d, 'mainnet')).toEqual({ kind: 'unknown', reason: 'wrong-network' });
    }
  });
  it('reads BIP-21 amounts and prefers a Lightning invoice inside', () => {
    expect(parseSparkDestination(`bitcoin:${account.depositAddress}?amount=0.0005`, 'regtest')).toEqual({
      kind: 'bitcoin',
      address: account.depositAddress,
      amountSats: 50_000n,
    });
    expect(
      parseSparkDestination(`bitcoin:${account.depositAddress}?lightning=${invoice}`, 'regtest').kind
    ).toBe('lightning');
  });
  it('does not accept text or a typo', () => {
    for (const d of ['', 'hello', `${account.depositAddress.slice(0, -1)}x`]) {
      expect(parseSparkDestination(d, 'regtest')).toEqual({ kind: 'unknown', reason: 'unrecognized' });
    }
  });
  it('parses BTC decimals without floating point', () => {
    expect(parseBtcAmount('0.00000001')).toBe(1n);
    expect(parseBtcAmount('1.123456789')).toBeNull();
  });
});

describe('resolveSparkEndpoints', () => {
  it('passes user overrides through and needs the key with the URL', () => {
    expect(resolveSparkEndpoints(undefined)).toEqual({});
    expect(resolveSparkEndpoints({ sparkElectrs: ' https://esplora.example ' })).toEqual({
      electrsUrl: 'https://esplora.example',
    });
    expect(() => resolveSparkEndpoints({ sparkSsp: 'https://ssp.example' })).toThrow();
  });
});
