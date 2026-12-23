import { describe, expect, it } from 'vitest';
import type { ProtocolId, ReceiveEndpoint } from '@splitsats/wallet-contract';
import { resolveReceiveRoutes } from '@splitsats/core';
import {
  composeReceiveCode,
  parseReceiveAmount,
  planReceiveRequest,
  type ReceiveCodeResult,
} from '../receive.js';

const ALL: ProtocolId[] = ['ark', 'spark', 'lightning', 'liquid', 'rgb'];
const btcRoutes = resolveReceiveRoutes({ assetClass: 'btc', enabled: ALL });

const endpoint = (uri: string, extra: Partial<ReceiveEndpoint> = {}): ReceiveEndpoint => ({
  protocol: 'spark',
  asset: 'BTC',
  uri,
  ...extra,
});

describe('planReceiveRequest', () => {
  it('asks one wallet per method for the unified QR, without Liquid', () => {
    const plan = planReceiveRequest({ assetClass: 'btc', selection: 'all', routes: btcRoutes, amount: null });
    expect(plan.requests.map((r) => [r.method, r.protocol])).toEqual([
      ['lightning', 'spark'],
      ['onchain', 'rgb'],
      ['spark', 'spark'],
      ['ark', 'ark'],
    ]);
    expect(plan.onchainLeftOut).toBe(false);
  });

  it('leaves on-chain out of small unified requests', () => {
    const plan = planReceiveRequest({ assetClass: 'btc', selection: 'all', routes: btcRoutes, amount: 2_000n });
    expect(plan.requests.some((r) => r.method === 'onchain')).toBe(false);
    expect(plan.onchainLeftOut).toBe(true);
  });

  it('applies a one-off override only when that wallet can receive the method', () => {
    const ok = planReceiveRequest({
      assetClass: 'btc',
      selection: 'lightning',
      routes: btcRoutes,
      overrides: { lightning: 'liquid' },
      amount: null,
    });
    expect(ok.requests).toEqual([{ method: 'lightning', protocol: 'liquid', asset: 'BTC' }]);
    const ignored = planReceiveRequest({
      assetClass: 'btc',
      selection: 'lightning',
      routes: btcRoutes,
      overrides: { lightning: 'rgb' },
      amount: null,
    });
    expect(ignored.requests[0]?.protocol).toBe('spark');
  });

  it('has nothing to ask when no wallet offers the method', () => {
    const routes = resolveReceiveRoutes({ assetClass: 'btc', enabled: ['rgb'] });
    expect(planReceiveRequest({ assetClass: 'btc', selection: 'ark', routes, amount: null }).requests).toEqual([]);
  });
});

describe('composeReceiveCode', () => {
  const req = (method: 'lightning' | 'onchain' | 'spark' | 'ark') => ({
    method,
    protocol: 'spark' as const,
    asset: 'BTC' as const,
  });

  it('builds a unified URI and keeps the earliest expiry', () => {
    const results: ReceiveCodeResult[] = [
      { request: req('lightning'), endpoint: endpoint('lnbc1x', { expiresAt: 2000 }) },
      { request: req('onchain'), endpoint: endpoint('bc1qx') },
      { request: req('spark'), endpoint: endpoint('sp1x', { reusable: true, expiresAt: 5000 }) },
      { request: req('ark'), endpoint: null },
    ];
    const code = composeReceiveCode({ selection: 'all', results, amount: 25_000n });
    expect(code?.qrValue).toBe('bitcoin:bc1qx?amount=0.00025&lightning=lnbc1x&spark=sp1x');
    expect(code?.copyValue).toBe(code?.qrValue);
    expect(code?.expiresAt).toBe(2000);
    expect(code?.reusable).toBe(false);
    expect(code?.failed).toEqual(['ark']);
  });

  it('copies the raw code for a single method', () => {
    const ln = composeReceiveCode({
      selection: 'lightning',
      results: [{ request: req('lightning'), endpoint: endpoint('lnbc1x') }],
      amount: null,
    });
    expect(ln).toMatchObject({ qrValue: 'lightning:lnbc1x', copyValue: 'lnbc1x' });
    const chain = composeReceiveCode({
      selection: 'onchain',
      results: [{ request: req('onchain'), endpoint: endpoint('bc1qx') }],
      amount: 50_000n,
    });
    expect(chain).toMatchObject({ qrValue: 'bitcoin:bc1qx?amount=0.0005', copyValue: 'bc1qx' });
  });

  it('is null when every wallet failed', () => {
    expect(
      composeReceiveCode({ selection: 'all', results: [{ request: req('ark'), endpoint: null }], amount: null })
    ).toBeNull();
  });
});

describe('parseReceiveAmount', () => {
  it('reads whole sats for Bitcoin', () => {
    expect(parseReceiveAmount('', 'btc')).toBeNull();
    expect(parseReceiveAmount('25,000', 'btc')).toBe(25_000n);
    expect(parseReceiveAmount('1.5', 'btc')).toBe('invalid');
  });

  it('reads USDT with up to 2 decimals as cents', () => {
    expect(parseReceiveAmount('12', 'usdt')).toBe(1_200n);
    expect(parseReceiveAmount('12.5', 'usdt')).toBe(1_250n);
    expect(parseReceiveAmount('0.07', 'usdt')).toBe(7n);
    expect(parseReceiveAmount('1.234', 'usdt')).toBe('invalid');
  });
});
