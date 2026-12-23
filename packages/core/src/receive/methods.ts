/**
 * @splitsats/core/receive — which wallet each receive method lands in.
 *
 * Several wallets can hand out the same kind of code (a Lightning invoice from Spark, Ark or
 * Liquid; an on-chain address from RGB, Ark or Spark). The app shows exactly one wallet per
 * method, chosen by the user's preference or, when they have none, by the default order below.
 */

import type {
  AssetId,
  ProtocolId,
  ReceiveMethod,
  ReceiveMethodInfo,
} from '@splitsats/wallet-contract';

/** What the user is asking to be paid in. */
export type ReceiveAssetClass = 'btc' | 'usdt';

/** Methods offered on the Bitcoin tab, in display order. */
export const BTC_RECEIVE_METHODS = ['lightning', 'onchain', 'spark', 'ark', 'liquid'] as const;
export type BtcReceiveMethod = (typeof BTC_RECEIVE_METHODS)[number];

/** Stablecoin networks, in display order. Each one is a single wallet. */
export const USDT_RECEIVE_METHODS = ['liquid', 'rgb'] as const;
export type UsdtReceiveMethod = (typeof USDT_RECEIVE_METHODS)[number];

/**
 * Built-in receive capabilities per protocol, used when a wallet does not report its own through
 * `WalletProtocol.getReceiveMethods()`.
 */
export const DEFAULT_RECEIVE_METHODS: Readonly<Record<ProtocolId, readonly ReceiveMethodInfo[]>> = {
  spark: [
    { method: 'spark', assets: ['BTC'], route: 'native', arrival: 'instant', reusable: true },
    { method: 'lightning', assets: ['BTC'], route: 'native', arrival: 'instant', reusable: false },
    { method: 'onchain', assets: ['BTC'], route: 'native', arrival: 'claim', reusable: true },
  ],
  ark: [
    { method: 'ark', assets: ['BTC'], route: 'native', arrival: 'instant', reusable: true },
    { method: 'lightning', assets: ['BTC'], route: 'swap', arrival: 'instant', reusable: false },
    { method: 'onchain', assets: ['BTC'], route: 'native', arrival: 'next-round', reusable: false },
  ],
  lightning: [
    { method: 'lightning', assets: ['BTC'], route: 'native', arrival: 'instant', reusable: false },
    { method: 'onchain', assets: ['BTC'], route: 'native', arrival: 'confirmations', reusable: false },
  ],
  liquid: [
    {
      method: 'liquid',
      assets: ['L-BTC', 'L-USDT'],
      route: 'native',
      arrival: 'confirmations',
      reusable: false,
    },
    { method: 'lightning', assets: ['BTC'], route: 'swap', arrival: 'instant', reusable: false },
  ],
  rgb: [
    { method: 'rgb', assets: ['RGB-USDT'], route: 'native', arrival: 'confirmations', reusable: false },
    { method: 'onchain', assets: ['BTC'], route: 'native', arrival: 'confirmations', reusable: false },
  ],
};

/**
 * Default wallet order per method when the user has not picked one. Lightning prefers Spark
 * (native, needs no inbound channel capacity) over the Lightning node, then the swap-based wallets.
 * On-chain prefers wallets where coins are spendable after confirming, before those that need a
 * follow-up step (Ark boarding round, Spark deposit claim).
 */
export const DEFAULT_ROUTE_ORDER: Readonly<Record<ReceiveMethod, readonly ProtocolId[]>> = {
  lightning: ['spark', 'lightning', 'ark', 'liquid'],
  onchain: ['rgb', 'lightning', 'ark', 'spark'],
  spark: ['spark'],
  ark: ['ark'],
  liquid: ['liquid'],
  rgb: ['rgb'],
};

/** The asset a method receives for an asset class, or null when it can't receive that class. */
export function receiveAssetFor(
  method: ReceiveMethod,
  assetClass: ReceiveAssetClass
): AssetId | null {
  if (assetClass === 'usdt') {
    if (method === 'liquid') return 'L-USDT';
    if (method === 'rgb') return 'RGB-USDT';
    return null;
  }
  if (method === 'liquid') return 'L-BTC';
  if (method === 'rgb') return null;
  return 'BTC';
}

export type ReceiveCapabilities = (protocol: ProtocolId) => readonly ReceiveMethodInfo[];

/** Capabilities from the wallet when it reports them, else the built-in table. */
export function defaultReceiveCapabilities(protocol: ProtocolId): readonly ReceiveMethodInfo[] {
  return DEFAULT_RECEIVE_METHODS[protocol];
}

export interface ReceiveRouteCandidate {
  protocol: ProtocolId;
  info: ReceiveMethodInfo;
}

export interface ReceiveRoute {
  method: ReceiveMethod;
  asset: AssetId;
  /** The wallet this method lands in. */
  protocol: ProtocolId;
  info: ReceiveMethodInfo;
  /** True when it came from the user's saved pick rather than the default order. */
  chosen: boolean;
  /** Every enabled wallet that can receive this method, in default order. */
  candidates: readonly ReceiveRouteCandidate[];
}

/** Enabled wallets that can receive `method` for `assetClass`, in default order. */
export function receiveCandidates(
  method: ReceiveMethod,
  assetClass: ReceiveAssetClass,
  enabled: readonly ProtocolId[],
  capabilities: ReceiveCapabilities = defaultReceiveCapabilities
): ReceiveRouteCandidate[] {
  const asset = receiveAssetFor(method, assetClass);
  if (!asset) return [];
  const out: ReceiveRouteCandidate[] = [];
  for (const protocol of DEFAULT_ROUTE_ORDER[method]) {
    if (!enabled.includes(protocol)) continue;
    const info = capabilities(protocol).find(
      (m) => m.method === method && m.assets.includes(asset)
    );
    if (info) out.push({ protocol, info });
  }
  return out;
}

/**
 * One route per method that some enabled wallet can receive: the user's pick when it is still
 * enabled and able, else the first candidate in default order.
 */
export function resolveReceiveRoutes(params: {
  assetClass: ReceiveAssetClass;
  enabled: readonly ProtocolId[];
  picks?: Partial<Record<ReceiveMethod, ProtocolId>>;
  capabilities?: ReceiveCapabilities;
}): ReceiveRoute[] {
  const methods: readonly ReceiveMethod[] =
    params.assetClass === 'btc' ? BTC_RECEIVE_METHODS : USDT_RECEIVE_METHODS;
  const routes: ReceiveRoute[] = [];
  for (const method of methods) {
    const candidates = receiveCandidates(
      method,
      params.assetClass,
      params.enabled,
      params.capabilities
    );
    const first = candidates[0];
    if (!first) continue;
    const picked = params.picks?.[method];
    const chosenCandidate = picked ? candidates.find((c) => c.protocol === picked) : undefined;
    const use = chosenCandidate ?? first;
    routes.push({
      method,
      asset: receiveAssetFor(method, params.assetClass) as AssetId,
      protocol: use.protocol,
      info: use.info,
      chosen: chosenCandidate !== undefined,
      candidates,
    });
  }
  return routes;
}

/**
 * The user's payment-priority list, cleaned up: unknown or unavailable methods dropped,
 * duplicates removed, and available methods the list doesn't name appended in display order.
 */
export function normalizeReceivePriority(
  priority: readonly ReceiveMethod[],
  available: readonly ReceiveMethod[]
): ReceiveMethod[] {
  const out: ReceiveMethod[] = [];
  for (const m of priority) if (available.includes(m) && !out.includes(m)) out.push(m);
  for (const m of available) if (!out.includes(m)) out.push(m);
  return out;
}
