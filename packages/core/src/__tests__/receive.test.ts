import { describe, expect, it } from 'vitest';
import type { ProtocolId } from '@splitsats/wallet-contract';
import {
  BTC_RECEIVE_METHODS,
  buildUnifiedUri,
  formatBtcAmount,
  normalizeReceivePriority,
  onchainSuitsAmount,
  receiveCandidates,
  resolveReceiveRoutes,
} from '../receive/index.js';

const ALL: ProtocolId[] = ['ark', 'spark', 'lightning', 'liquid', 'rgb'];

describe('resolveReceiveRoutes', () => {
  it('gives every Bitcoin method exactly one wallet', () => {
    const routes = resolveReceiveRoutes({ assetClass: 'btc', enabled: ALL });
    expect(routes.map((r) => r.method)).toEqual([...BTC_RECEIVE_METHODS]);
    expect(new Set(routes.map((r) => r.method)).size).toBe(routes.length);
  });

  it('uses the default order when nothing is picked', () => {
    const routes = resolveReceiveRoutes({ assetClass: 'btc', enabled: ALL });
    const byMethod = Object.fromEntries(routes.map((r) => [r.method, r]));
    expect(byMethod.lightning?.protocol).toBe('spark');
    expect(byMethod.onchain?.protocol).toBe('rgb');
    expect(byMethod.liquid?.asset).toBe('L-BTC');
    expect(routes.every((r) => !r.chosen)).toBe(true);
  });

  it('honours a pick that is still enabled and able', () => {
    const routes = resolveReceiveRoutes({
      assetClass: 'btc',
      enabled: ALL,
      picks: { lightning: 'ark' },
    });
    const ln = routes.find((r) => r.method === 'lightning');
    expect(ln?.protocol).toBe('ark');
    expect(ln?.chosen).toBe(true);
    expect(ln?.info.route).toBe('swap');
  });

  it('falls back when the picked wallet is turned off or cannot receive the method', () => {
    const off = resolveReceiveRoutes({
      assetClass: 'btc',
      enabled: ['spark', 'liquid'],
      picks: { lightning: 'ark', onchain: 'liquid' },
    });
    expect(off.find((r) => r.method === 'lightning')?.protocol).toBe('spark');
    expect(off.find((r) => r.method === 'onchain')?.protocol).toBe('spark');
    expect(off.find((r) => r.method === 'onchain')?.chosen).toBe(false);
  });

  it('leaves out methods no enabled wallet offers', () => {
    const routes = resolveReceiveRoutes({ assetClass: 'btc', enabled: ['rgb'] });
    expect(routes.map((r) => r.method)).toEqual(['onchain']);
  });

  it('maps stablecoin networks to their own wallet and asset', () => {
    const routes = resolveReceiveRoutes({ assetClass: 'usdt', enabled: ALL });
    expect(routes.map((r) => [r.method, r.protocol, r.asset])).toEqual([
      ['liquid', 'liquid', 'L-USDT'],
      ['rgb', 'rgb', 'RGB-USDT'],
    ]);
  });

  it('prefers what a wallet reports over the built-in table', () => {
    const candidates = receiveCandidates('lightning', 'btc', ['spark', 'ark'], (p) =>
      p === 'spark' ? [] : [{ method: 'lightning', assets: ['BTC'], route: 'swap', arrival: 'instant', reusable: false }]
    );
    expect(candidates.map((c) => c.protocol)).toEqual(['ark']);
  });
});

describe('normalizeReceivePriority', () => {
  it('drops unavailable and duplicate methods and appends missing ones', () => {
    expect(
      normalizeReceivePriority(['ark', 'rgb', 'ark', 'lightning'], ['lightning', 'onchain', 'ark'])
    ).toEqual(['ark', 'lightning', 'onchain']);
  });
});

describe('BIP-321', () => {
  it('formats BTC amounts exactly', () => {
    expect(formatBtcAmount(25_000n)).toBe('0.00025');
    expect(formatBtcAmount(100_000_000n)).toBe('1');
    expect(formatBtcAmount(2_100_000_000_000_001n)).toBe('21000000.00000001');
    expect(() => formatBtcAmount(-1n)).toThrow(RangeError);
  });

  it('leaves on-chain out of small requests', () => {
    expect(onchainSuitsAmount(undefined)).toBe(true);
    expect(onchainSuitsAmount(9_999n)).toBe(false);
    expect(onchainSuitsAmount(10_000n)).toBe(true);
  });

  it('builds a unified URI with only the parts given', () => {
    expect(
      buildUnifiedUri({
        onchain: 'tb1pexample',
        lightning: 'lntbs1example',
        ark: 'tark1example',
        spark: 'sprt1example',
        amountSats: 25_000n,
      })
    ).toBe(
      'bitcoin:tb1pexample?amount=0.00025&lightning=lntbs1example&ark=tark1example&spark=sprt1example'
    );
    expect(buildUnifiedUri({ lightning: 'lnbc1x' })).toBe('bitcoin:?lightning=lnbc1x');
    expect(buildUnifiedUri({ onchain: 'bc1qx' })).toBe('bitcoin:bc1qx');
    expect(buildUnifiedUri({ amountSats: 5n })).toBeNull();
  });

  it('percent-encodes values', () => {
    expect(buildUnifiedUri({ onchain: 'bc1qx', label: 'Pizza & beer' })).toBe(
      'bitcoin:bc1qx?label=Pizza%20%26%20beer'
    );
  });
});
