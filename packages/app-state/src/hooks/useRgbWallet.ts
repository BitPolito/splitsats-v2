import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSplitSatsStore } from '../context.js';
import type { RecoveryPhraseStatus } from '../types.js';
import {
  findUsdtAsset,
  isOpenTransfer,
  isOwnInvoice,
  openInvoices,
  sumOutgoingPending,
  type RgbDestinationPreview,
  type RgbInvoice,
  type RgbOverview,
  type RgbSendEstimate,
  type RgbSendOutcome,
  type RgbWalletController,
} from '../rgb-wallet.js';

export type RgbWalletPhase = 'unavailable' | 'needs-phrase' | 'loading' | 'ready' | 'error';

export interface RgbRuntimeState {
  phase: RgbWalletPhase;
  overview: RgbOverview | null;
  refreshing: boolean;
  error: string | null;
}

export interface RgbRuntime extends RgbRuntimeState {
  controller: RgbWalletController | null;
  refresh: () => Promise<void>;
  prepareUtxos: () => Promise<number>;
  createAssetInvoice: (params: { contractId: string | null; amount?: bigint }) => Promise<RgbInvoice>;
  getBtcAddress: () => Promise<string>;
  previewDestination: (destination: string) => Promise<RgbDestinationPreview>;
  estimateSend: (params: { destination: string; amount?: bigint; contractId?: string }) => Promise<RgbSendEstimate>;
  send: (params: { destination: string; amount?: bigint; contractId?: string }) => Promise<RgbSendOutcome>;
  cancelTransfer: (transferId: string) => Promise<void>;
  requestTestFunds: (() => Promise<void>) | null;
}

const POLL_MS = 15_000;

function message(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong';
}

/**
 * Internal: owns the RGB wallet lifecycle for <SplitSatsStateProvider>. Screens read it through
 * `useRgbWallet()`.
 */
export function useRgbRuntime(
  controller: RgbWalletController | undefined,
  /** The app's recovery phrase; the wallet opens on it once it is `ready`. */
  phraseStatus: RecoveryPhraseStatus,
  hooks: {
    onOverview: (overview: RgbOverview) => void;
  }
): RgbRuntime {
  const [state, setState] = useState<RgbRuntimeState>(() => ({
    phase: !controller ? 'unavailable' : phraseStatus === 'ready' || phraseStatus === 'loading' ? 'loading' : 'needs-phrase',
    overview: null,
    refreshing: false,
    error: null,
  }));
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    []
  );

  const load = useCallback(
    async (skipSync: boolean) => {
      if (!controller) return;
      setState((s) => ({ ...s, refreshing: true }));
      try {
        // No-op once open; lets "Try Again" recover from a failed first open.
        await controller.open();
        const overview = await controller.getOverview({ skipSync });
        if (!mounted.current) return;
        hooksRef.current.onOverview(overview);
        setState((s) => ({ ...s, phase: 'ready', overview, refreshing: false, error: null }));
      } catch (err) {
        if (!mounted.current) return;
        setState((s) => ({
          ...s,
          refreshing: false,
          // Keep showing the last good overview; surface the error next to it.
          phase: s.overview ? 'ready' : 'error',
          error: message(err),
        }));
      }
    },
    [controller]
  );

  useEffect(() => {
    if (!controller) return;
    if (phraseStatus === 'loading') return;
    if (phraseStatus !== 'ready') {
      setState((s) => ({ ...s, phase: 'needs-phrase' }));
      return;
    }
    let cancelled = false;
    setState((s) => (s.phase === 'ready' ? s : { ...s, phase: 'loading', error: null }));
    void (async () => {
      try {
        await load(true);
        if (cancelled) return;
        await load(false);
      } catch (err) {
        if (!cancelled) setState((s) => ({ ...s, phase: 'error', error: message(err) }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller, phraseStatus, load]);

  const hasOpen = state.overview?.transfers.some((t) => isOpenTransfer(t.status)) ?? false;
  useEffect(() => {
    if (!controller || state.phase !== 'ready' || !hasOpen) return;
    const timer = setInterval(() => void load(false), POLL_MS);
    return () => clearInterval(timer);
  }, [controller, state.phase, hasOpen, load]);

  const require = useCallback((): RgbWalletController => {
    if (!controller) throw new Error('RGB wallet is not available in this build');
    return controller;
  }, [controller]);

  const refresh = useCallback(() => load(false), [load]);

  const withRefresh = useCallback(
    <T,>(run: () => Promise<T>) =>
      async (): Promise<T> => {
        const result = await run();
        void load(true);
        return result;
      },
    [load]
  );

  const prepareUtxos = useCallback(
    () => withRefresh(() => require().prepareUtxos())(),
    [withRefresh, require]
  );
  const createAssetInvoice = useCallback(
    (params: { contractId: string | null; amount?: bigint }) =>
      withRefresh(() => require().createAssetInvoice(params))(),
    [withRefresh, require]
  );
  const getBtcAddress = useCallback(() => require().getBtcAddress(), [require]);
  const previewDestination = useCallback(
    (destination: string) => require().previewDestination(destination),
    [require]
  );
  const estimateSend = useCallback(
    (params: { destination: string; amount?: bigint; contractId?: string }) => require().estimateSend(params),
    [require]
  );
  const send = useCallback(
    (params: { destination: string; amount?: bigint; contractId?: string }) =>
      withRefresh(() => require().send(params))(),
    [withRefresh, require]
  );
  const cancelTransfer = useCallback(
    (transferId: string) => withRefresh(() => require().cancelTransfer(transferId))(),
    [withRefresh, require]
  );
  const testFunds = controller?.requestTestFunds?.bind(controller);
  const requestTestFunds = useMemo(
    () => (testFunds ? () => withRefresh(testFunds)() : null),
    [testFunds, withRefresh]
  );
  return useMemo(
    () => ({
      ...state,
      controller: controller ?? null,
      refresh,
      prepareUtxos,
      createAssetInvoice,
      getBtcAddress,
      previewDestination,
      estimateSend,
      send,
      cancelTransfer,
      requestTestFunds,
    }),
    [
      state,
      controller,
      refresh,
      prepareUtxos,
      createAssetInvoice,
      getBtcAddress,
      previewDestination,
      estimateSend,
      send,
      cancelTransfer,
      requestTestFunds,
    ]
  );
}

/** RGB wallet screen state and actions (balances, invoices, sends, transfers). */
export function useRgbWallet() {
  const { rgb } = useSplitSatsStore();
  const usdt = useMemo(() => findUsdtAsset(rgb.overview), [rgb.overview]);
  const otherAssets = useMemo(
    () => (rgb.overview?.assets ?? []).filter((a) => a !== usdt),
    [rgb.overview, usdt]
  );
  const usdtSending = useMemo(() => sumOutgoingPending(rgb.overview, usdt?.contractId), [rgb.overview, usdt]);
  const unpaidInvoices = useMemo(() => openInvoices(rgb.overview), [rgb.overview]);
  const overview = rgb.overview;
  const isOwn = useCallback((invoice: string) => isOwnInvoice(overview, invoice), [overview]);
  return { ...rgb, usdt, usdtSending, otherAssets, unpaidInvoices, isOwnInvoice: isOwn };
}
