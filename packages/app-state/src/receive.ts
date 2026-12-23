/**
 * Receive flow logic: which codes to ask the wallets for, and how to combine them into what the
 * Receive screen shows. Pure functions, no React.
 */

import type {
  AssetId,
  ProtocolId,
  ReceiveEndpoint,
  ReceiveMethod,
  ReceiveMethodInfo,
} from '@splitsats/wallet-contract';
import {
  buildUnifiedUri,
  onchainSuitsAmount,
  type ReceiveAssetClass,
  type ReceiveRoute,
} from '@splitsats/core';

export type { ProtocolId, ReceiveMethod, ReceiveMethodInfo } from '@splitsats/wallet-contract';

/** Creates receive codes from the running wallets. Supplied by the app's composition root. */
export interface ReceiveCodeSource {
  /** True when the codes are samples (dev preview builds): the UI must say they can't be paid. */
  readonly preview?: boolean;
  /** What a wallet reports it can receive; `undefined` uses the built-in table. */
  receiveMethods?(protocol: ProtocolId): readonly ReceiveMethodInfo[] | undefined;
  createEndpoint(
    protocol: ProtocolId,
    params: { method: ReceiveMethod; asset: AssetId; amount?: bigint }
  ): Promise<ReceiveEndpoint>;
}

/** `all` is the unified Bitcoin QR; otherwise one method's own code. */
export type ReceiveSelection = ReceiveMethod | 'all';

/** Methods that go into the unified Bitcoin QR (Liquid has no BIP-321 parameter). */
const UNIFIED_METHODS: readonly ReceiveMethod[] = ['lightning', 'onchain', 'ark', 'spark'];

export interface ReceiveRequest {
  method: ReceiveMethod;
  protocol: ProtocolId;
  asset: AssetId;
}

export interface ReceivePlan {
  requests: ReceiveRequest[];
  /** On-chain was left out of the unified QR because the amount is too small. */
  onchainLeftOut: boolean;
}

/** Which codes to create for the current selection, honouring one-off wallet overrides. */
export function planReceiveRequest(params: {
  assetClass: ReceiveAssetClass;
  selection: ReceiveSelection;
  routes: readonly ReceiveRoute[];
  overrides?: Partial<Record<ReceiveMethod, ProtocolId>>;
  amount: bigint | null;
}): ReceivePlan {
  const pick = (route: ReceiveRoute): ReceiveRequest => {
    const override = params.overrides?.[route.method];
    const protocol =
      override && route.candidates.some((c) => c.protocol === override) ? override : route.protocol;
    return { method: route.method, protocol, asset: route.asset };
  };
  if (params.selection !== 'all') {
    const route = params.routes.find((r) => r.method === params.selection);
    return { requests: route ? [pick(route)] : [], onchainLeftOut: false };
  }
  if (params.assetClass !== 'btc') return { requests: [], onchainLeftOut: false };
  const smallAmount = !onchainSuitsAmount(params.amount);
  const requests: ReceiveRequest[] = [];
  let onchainLeftOut = false;
  for (const route of params.routes) {
    if (!UNIFIED_METHODS.includes(route.method)) continue;
    if (route.method === 'onchain' && smallAmount) {
      onchainLeftOut = true;
      continue;
    }
    requests.push(pick(route));
  }
  return { requests, onchainLeftOut };
}

export interface ReceiveCodeResult {
  request: ReceiveRequest;
  endpoint: ReceiveEndpoint | null;
}

export interface ComposedReceiveCode {
  /** What the QR encodes. */
  qrValue: string;
  /** What Copy puts on the clipboard: the raw code for one method, the URI for the unified QR. */
  copyValue: string;
  /** Earliest expiry among the codes used, if any expires. */
  expiresAt: number | null;
  /** Every code used can be shown again. */
  reusable: boolean;
  /** Methods whose wallet could not create a code. */
  failed: ReceiveMethod[];
}

/** Combines the wallets' codes into one QR. Null when no code came back. */
export function composeReceiveCode(params: {
  selection: ReceiveSelection;
  results: readonly ReceiveCodeResult[];
  amount: bigint | null;
}): ComposedReceiveCode | null {
  const ok = params.results.filter(
    (r): r is ReceiveCodeResult & { endpoint: ReceiveEndpoint } => r.endpoint !== null
  );
  const failed = params.results.filter((r) => r.endpoint === null).map((r) => r.request.method);
  if (ok.length === 0) return null;
  const expiries = ok.map((r) => r.endpoint.expiresAt).filter((e): e is number => e !== undefined);
  const expiresAt = expiries.length > 0 ? Math.min(...expiries) : null;
  const reusable = ok.every((r) => r.endpoint.reusable === true);
  const amountSats = params.amount !== null && params.amount > 0n ? params.amount : null;

  if (params.selection === 'all') {
    const uriFor = (m: ReceiveMethod) => ok.find((r) => r.request.method === m)?.endpoint.uri ?? null;
    const uri = buildUnifiedUri({
      onchain: uriFor('onchain'),
      lightning: uriFor('lightning'),
      ark: uriFor('ark'),
      spark: uriFor('spark'),
      amountSats: uriFor('onchain') ? amountSats : null,
    });
    if (!uri) return null;
    return { qrValue: uri, copyValue: uri, expiresAt, reusable, failed };
  }

  const only = ok[0] as ReceiveCodeResult & { endpoint: ReceiveEndpoint };
  const raw = only.endpoint.uri;
  const qrValue =
    only.request.method === 'onchain'
      ? (buildUnifiedUri({ onchain: raw, amountSats }) ?? raw)
      : only.request.method === 'lightning'
        ? raw.toUpperCase().startsWith('LIGHTNING:')
          ? raw
          : `lightning:${raw}`
        : raw;
  return { qrValue, copyValue: raw, expiresAt, reusable, failed };
}

/**
 * Parses what the user typed as an amount: whole sats for Bitcoin, up to 2 decimals for USDT
 * (returned in cents). Empty means "any amount" (null); anything else unparseable is 'invalid'.
 */
export function parseReceiveAmount(
  text: string,
  assetClass: ReceiveAssetClass
): bigint | null | 'invalid' {
  const t = text.replace(/[\s,_]/g, '');
  if (t === '') return null;
  if (assetClass === 'btc') return /^\d{1,16}$/.test(t) ? BigInt(t) : 'invalid';
  const m = /^(\d{1,13})(?:\.(\d{0,2}))?$/.exec(t);
  if (!m) return 'invalid';
  return BigInt(m[1] as string) * 100n + BigInt((m[2] ?? '').padEnd(2, '0') || '0');
}
