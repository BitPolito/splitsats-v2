import { describe, expect, it } from 'vitest';
import { createEmptyAppSnapshot } from '../defaults.js';
import {
  applySparkOverview,
  describeSparkTransfer,
  formatSatsInput,
  formatSparkTokenAmount,
  formatTimeLeft,
  isHighFee,
  isUnresolvedSendError,
  parseSatsInput,
  shortenMiddle,
  type SparkOverview,
  type SparkTransferRow,
} from '../spark-wallet.js';

describe('spark view helpers', () => {
  it('parses whole sats only', () => {
    expect(parseSatsInput('1,000')).toBe(1000n);
    expect(parseSatsInput(' 21 ')).toBe(21n);
    for (const bad of ['', '0', '1.5', '-1', '1,00', 'abc']) expect(parseSatsInput(bad)).toBeNull();
  });

  it('groups digits while typing and flags high fees', () => {
    expect(formatSatsInput('1234')).toBe('1,234');
    expect(formatSatsInput('1,23')).toBe('123');
    expect(formatSatsInput('12a')).toBe('12a');
    expect(formatSatsInput('')).toBe('');
    expect(isHighFee({ amountSats: 5_000n, feeSats: 500n })).toBe(true);
    expect(isHighFee({ amountSats: 10_000n, feeSats: 500n })).toBe(false);
  });

  it('describes transfers from the user side', () => {
    const row: SparkTransferRow = {
      id: 't',
      kind: 'lightning',
      direction: 'outgoing',
      status: 'failed',
      amountSats: 1n,
      feeSats: 0n,
      createdAt: 0,
      txid: null,
    };
    expect(describeSparkTransfer(row)).toEqual({ title: 'Sent with Lightning', status: 'Failed, refunded' });
    expect(describeSparkTransfer({ ...row, kind: 'withdrawal', status: 'pending' }).status).toBe(
      'Confirming on Bitcoin'
    );
  });

  it('formats tokens, time left and long strings', () => {
    expect(formatSparkTokenAmount({ owned: 1_234_500_000n, decimals: 6, ticker: 'USDB' })).toBe('1,234.5 USDB');
    expect(formatSparkTokenAmount({ owned: 7n, decimals: 0, ticker: 'PTS' })).toBe('7 PTS');
    expect(formatTimeLeft(null)).toBeNull();
    expect(formatTimeLeft(0, 1)).toBe('Expired');
    expect(formatTimeLeft(2 * 3_600_000, 0)).toBe('Expires in 2 h');
    expect(shortenMiddle('abcdefghij', 2, 2)).toBe('ab…ij');
  });

  it('knows which send errors may still have moved money', () => {
    expect(isUnresolvedSendError(Object.assign(new Error('x'), { code: 'outcome-unknown' }))).toBe(true);
    expect(isUnresolvedSendError(Object.assign(new Error('x'), { code: 'rejected' }))).toBe(false);
    expect(isUnresolvedSendError(null)).toBe(false);
  });

  it('projects an overview onto the wallet row', () => {
    const item = createEmptyAppSnapshot().wallets.find((w) => w.protocol === 'spark')!;
    const overview: SparkOverview = {
      network: 'regtest',
      sparkAddress: 'sparkrt1x',
      btc: { available: 900n, owned: 1_000n, incoming: 50n },
      tokens: [],
      transfers: [],
      deposits: [],
      openPayments: [],
      exitKitSavedAt: 1,
      lastSyncedAt: 1,
    };
    expect(applySparkOverview(item, overview, 'Spark default')).toMatchObject({
      primaryConfirmed: 1_000n,
      primaryPending: 50n,
      primarySpendable: 900n,
      receiveAddress: 'sparkrt1x',
      endpointUrl: 'Spark default',
    });
  });
});
