import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSplitSatsStore } from '../context.js';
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

export type RgbWalletPhase = 'unavailable' | 'loading' | 'needs-setup' | 'ready' | 'error';

export interface RgbRuntimeState {
  phase: RgbWalletPhase;
  overview: RgbOverview | null;
  refreshing: boolean;
  error: string | null;
}

export interface RgbRuntime extends RgbRuntimeState {
  controller: RgbWalletController | null;
  refresh: () => Promise<void>;
  /** Creates a wallet; its words land in `useWalletBackup().recoveryWords`, not yet backed up. */
  createWallet: () => Promise<readonly string[]>;
  restoreWallet: (words: readonly string[]) => Promise<void>;
  isValidRecoveryPhrase: (words: readonly string[]) => boolean;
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
  hooks: {
    onOverview: (overview: RgbOverview) => void;
    onRecoveryWords: (words: readonly string[] | null, backedUp: boolean) => void;
  }
): RgbRuntime {
  const [state, setState] = useState<RgbRuntimeState>(() => ({
    phase: controller ? 'loading' : 'unavailable',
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
    let cancelled = false;
    void (async () => {
      try {
        const exists = await controller.hasWallet();
        if (cancelled) return;
        if (!exists) {
          setState((s) => ({ ...s, phase: 'needs-setup' }));
          return;
        }
        hooksRef.current.onRecoveryWords(await controller.getRecoveryWords(), true);
        await load(true);
        await load(false);
      } catch (err) {
        if (!cancelled) setState((s) => ({ ...s, phase: 'error', error: message(err) }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller, load]);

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

  const createWallet = useCallback(async () => {
    const words = await require().createWallet();
    hooksRef.current.onRecoveryWords(words, false);
    setState((s) => ({ ...s, phase: 'loading', error: null }));
    await load(true);
    return words;
  }, [require, load]);

  const restoreWallet = useCallback(
    async (words: readonly string[]) => {
      await require().restoreWallet(words);
      hooksRef.current.onRecoveryWords(words, true);
      setState((s) => ({ ...s, phase: 'loading', error: null }));
      await load(false);
    },
    [require, load]
  );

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
  const isValidRecoveryPhrase = useCallback(
    (words: readonly string[]) => controller?.isValidRecoveryPhrase(words) ?? false,
    [controller]
  );

  return useMemo(
    () => ({
      ...state,
      controller: controller ?? null,
      refresh,
      createWallet,
      restoreWallet,
      isValidRecoveryPhrase,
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
      createWallet,
      restoreWallet,
      isValidRecoveryPhrase,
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

/** RGB wallet screen state and actions (create/restore, balances, invoices, sends, transfers). */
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
