import { describe, expect, it } from 'vitest';
import {
  applyRgbOverview,
  describeTransferStatus,
  formatRgbAmount,
  parseRgbAmountInput,
  toCentMinor,
  type RgbOverview,
} from '../rgb-wallet.js';
import { createEmptyAppSnapshot } from '../defaults.js';

const zero = { settled: 0n, pending: 0n, spendable: 0n };

describe('rgb amount helpers', () => {
  it('parses decimal input exactly and rejects excess precision', () => {
    expect(parseRgbAmountInput('12.5', 6)).toBe(12_500_000n);
    expect(parseRgbAmountInput('1,000', 0)).toBe(1000n);
    expect(parseRgbAmountInput('0.1234567', 6)).toBeNull();
    expect(parseRgbAmountInput('-1', 6)).toBeNull();
    expect(parseRgbAmountInput('abc', 6)).toBeNull();
  });

  it('formats base units with precision', () => {
    expect(formatRgbAmount(12_500_000n, 6, 'USDT')).toBe('12.50 USDT');
    expect(formatRgbAmount(1_234_567_891n, 6)).toBe('1,234.567891');
    expect(formatRgbAmount(42n, 0, 'PTS')).toBe('42 PTS');
  });

  it('converts to cents by truncation', () => {
    expect(toCentMinor(12_345_678n, 6)).toBe(1234n);
    expect(toCentMinor(5n, 0)).toBe(500n);
  });

  it('describes transfer states from the user side', () => {
    expect(describeTransferStatus({ status: 'WaitingCounterparty', direction: 'incoming' })).toBe('Waiting for payment');
    expect(describeTransferStatus({ status: 'Failed', direction: 'outgoing' })).toBe('Cancelled or expired');
  });
});

describe('applyRgbOverview', () => {
  it('counts only the verified USDT contract and all BTC', () => {
    const item = createEmptyAppSnapshot().wallets.find((w) => w.protocol === 'rgb')!;
    const overview: RgbOverview = {
      network: 'signet',
      btc: { vanilla: { settled: 10_000n, pending: 500n, spendable: 10_000n }, colored: { ...zero, settled: 4_000n } },
      utxos: { freeColorable: 3, occupiedColorable: 1, coloredSats: 4_000n, vanillaSats: 10_000n },
      assets: [
        { asset: 'rgb:fake', contractId: 'rgb:fake', ticker: 'USDT', name: 'Fake', precision: 6, verified: false, settled: 99_000_000n, pending: 0n, spendable: 0n },
        { asset: 'RGB-USDT', contractId: 'rgb:real', ticker: 'USDT', name: 'Tether', precision: 6, verified: true, settled: 2_500_000n, pending: 1_000_000n, spendable: 2_500_000n },
      ],
      transfers: [],
      btcTransactions: [],
      lastSyncedAt: 0,
    };
    const next = applyRgbOverview(item, overview, 'ssl://indexer');
    expect(next.primaryConfirmed).toBe(250n);
    expect(next.primaryPending).toBe(100n);
    expect(next.secondaryAsset).toBe('BTC');
    expect(next.secondaryConfirmed).toBe(14_500n);
    expect(next.endpointUrl).toBe('ssl://indexer');
  });
});

import { isOwnInvoice, openInvoices, sumOutgoingPending, type RgbTransferRow } from '../rgb-wallet.js';

describe('activity helpers', () => {
  const row = (p: Partial<RgbTransferRow>): RgbTransferRow => ({
    id: Math.random().toString(), asset: 'RGB-USDT', contractId: 'rgb:real', direction: 'outgoing',
    status: 'WaitingConfirmations', amount: 1n, txid: 't', createdAt: 0, expiresAt: null, invoice: null, ...p,
  });
  const ov = (transfers: RgbTransferRow[]): RgbOverview => ({
    network: 'signet', btc: { vanilla: zero, colored: zero },
    utxos: { freeColorable: 0, occupiedColorable: 0, coloredSats: 0n, vanillaSats: 0n },
    assets: [], transfers, btcTransactions: [], lastSyncedAt: 0,
  });

  it('sums only open outgoing transfers of the asset', () => {
    const o = ov([row({ amount: 5n }), row({ amount: 7n, status: 'Settled' }), row({ amount: 9n, contractId: 'rgb:other' }), row({ amount: 2n, direction: 'incoming' })]);
    expect(sumOutgoingPending(o, 'rgb:real')).toBe(5n);
    expect(sumOutgoingPending(null, 'rgb:real')).toBe(0n);
  });

  it('finds open and own invoices', () => {
    const o = ov([row({ direction: 'incoming', status: 'WaitingCounterparty', invoice: 'rgb:inv1' }), row({ direction: 'incoming', status: 'Failed', invoice: 'rgb:inv2' })]);
    expect(openInvoices(o)).toHaveLength(1);
    expect(isOwnInvoice(o, 'rgb:inv2')).toBe(true);
    expect(isOwnInvoice(o, 'rgb:nope')).toBe(false);
  });
});
