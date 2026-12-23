import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProtocolId, ReceiveMethod } from '@splitsats/wallet-contract';
import {
  BTC_RECEIVE_METHODS,
  defaultReceiveCapabilities,
  normalizeReceivePriority,
  resolveReceiveRoutes,
  USDT_RECEIVE_METHODS,
  type ReceiveAssetClass,
  type ReceiveRoute,
} from '@splitsats/core';
import { useSplitSatsStore } from '../context.js';
import { resolveEnabledProtocols } from '../wallet-selection.js';
import {
  composeReceiveCode,
  planReceiveRequest,
  type ComposedReceiveCode,
  type ReceiveCodeResult,
  type ReceiveSelection,
} from '../receive.js';

/** Where each method lands for the user's enabled wallets, and their saved preferences. */
export function useReceiveRoutes() {
  const { snapshot, setReceivePick, setReceivePriority, receiveSource } = useSplitSatsStore();
  const enabled = useMemo(
    () => resolveEnabledProtocols(snapshot.walletSelection),
    [snapshot.walletSelection]
  );
  const picks = snapshot.receive.picks;

  const routesFor = useCallback(
    (assetClass: ReceiveAssetClass) =>
      resolveReceiveRoutes({
        assetClass,
        enabled,
        picks,
        capabilities: (p: ProtocolId) =>
          receiveSource?.receiveMethods?.(p) ?? defaultReceiveCapabilities(p),
      }),
    [enabled, picks, receiveSource]
  );

  const btcRoutes = useMemo(() => routesFor('btc'), [routesFor]);
  const usdtRoutes = useMemo(() => routesFor('usdt'), [routesFor]);

  /** Every method some enabled wallet can receive, in the user's priority order. */
  const priority = useMemo(() => {
    const available: ReceiveMethod[] = [];
    for (const m of [...BTC_RECEIVE_METHODS, ...USDT_RECEIVE_METHODS] as ReceiveMethod[]) {
      const offered = btcRoutes.some((r) => r.method === m) || usdtRoutes.some((r) => r.method === m);
      if (offered && !available.includes(m)) available.push(m);
    }
    return normalizeReceivePriority(snapshot.receive.priority, available);
  }, [btcRoutes, usdtRoutes, snapshot.receive.priority]);

  const movePriority = useCallback(
    (method: ReceiveMethod, delta: -1 | 1) => {
      const i = priority.indexOf(method);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= priority.length) return;
      const next = [...priority];
      next[i] = priority[j] as ReceiveMethod;
      next[j] = method;
      setReceivePriority(next);
    },
    [priority, setReceivePriority]
  );

  return {
    btcRoutes,
    usdtRoutes,
    priority,
    setPick: setReceivePick,
    movePriority,
    /** Codes are samples from a preview build and cannot be paid. */
    preview: receiveSource?.preview === true,
    connected: receiveSource !== null,
  };
}

export type ReceiveCodeStatus = 'no-wallet' | 'not-connected' | 'loading' | 'ready' | 'error';

export interface ReceiveCodeState {
  status: ReceiveCodeStatus;
  code: ComposedReceiveCode | null;
  /** On-chain was left out of the unified QR because the amount is too small. */
  onchainLeftOut: boolean;
  /** Creates fresh codes (after one expired, or after an error). */
  refresh: () => void;
}

/** Asks the wallets for codes for the current selection and combines them for the QR. */
export function useReceiveCode(params: {
  assetClass: ReceiveAssetClass;
  selection: ReceiveSelection;
  routes: readonly ReceiveRoute[];
  overrides: Partial<Record<ReceiveMethod, ProtocolId>>;
  /** `null` for any amount. */
  amount: bigint | null;
}): ReceiveCodeState {
  const { receiveSource } = useSplitSatsStore();
  const plan = useMemo(
    () => planReceiveRequest(params),
    // Listed field by field: callers pass a fresh params object on every render.
    [params.assetClass, params.selection, params.routes, params.overrides, params.amount]
  );
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<{ key: string; code: ComposedReceiveCode | null; error: boolean }>(
    { key: '', code: null, error: false }
  );

  const key = useMemo(
    () =>
      JSON.stringify([
        params.selection,
        params.amount?.toString() ?? null,
        plan.requests.map((r) => [r.method, r.protocol, r.asset]),
        nonce,
      ]),
    [params.selection, params.amount, plan, nonce]
  );

  useEffect(() => {
    if (!receiveSource || plan.requests.length === 0) return;
    let cancelled = false;
    const amount = params.amount !== null && params.amount > 0n ? params.amount : undefined;
    Promise.all(
      plan.requests.map(
        (request): Promise<ReceiveCodeResult> =>
          receiveSource
            .createEndpoint(request.protocol, {
              method: request.method,
              asset: request.asset,
              ...(amount !== undefined ? { amount } : {}),
            })
            .then(
              (endpoint) => ({ request, endpoint }),
              () => ({ request, endpoint: null })
            )
      )
    ).then((results) => {
      if (cancelled) return;
      const code = composeReceiveCode({ selection: params.selection, results, amount: params.amount });
      setState({ key, code, error: code === null });
    });
    return () => {
      cancelled = true;
    };
    // `key` captures everything the request depends on (plan, amount, selection, refresh).
  }, [key, receiveSource]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  let status: ReceiveCodeStatus;
  if (plan.requests.length === 0) status = 'no-wallet';
  else if (!receiveSource) status = 'not-connected';
  else if (state.key !== key) status = 'loading';
  else status = state.error ? 'error' : 'ready';

  return {
    status,
    code: status === 'ready' ? state.code : null,
    onchainLeftOut: plan.onchainLeftOut,
    refresh,
  };
}
