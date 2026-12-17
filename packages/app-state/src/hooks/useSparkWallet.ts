import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSplitSatsStore } from '../context.js';
import type { SparkOverview, SparkWalletController } from '../spark-wallet.js';

export type SparkWalletPhase = 'unavailable' | 'loading' | 'needs-setup' | 'ready' | 'error';

export interface SparkRuntimeState {
  phase: SparkWalletPhase;
  overview: SparkOverview | null;
  refreshing: boolean;
  error: string | null;
}

type ControllerActions = Pick<
  SparkWalletController,
  | 'createSparkRequest'
  | 'createLightningRequest'
  | 'getDepositAddress'
  | 'quoteDeposit'
  | 'claimDeposit'
  | 'previewDestination'
  | 'estimateSend'
  | 'estimateMax'
  | 'send'
  | 'retryPayment'
  | 'dismissPayment'
>;

export interface SparkRuntime extends SparkRuntimeState, ControllerActions {
  controller: SparkWalletController | null;
  /** `quiet` skips the refreshing indicator (background polling). */
  refresh: (options?: { quiet?: boolean }) => Promise<void>;
  /** Creates a wallet; its words land in `useWalletBackup().recoveryWords`, not yet backed up. */
  createWallet: () => Promise<void>;
  restoreWallet: (words: readonly string[]) => Promise<void>;
  isValidRecoveryPhrase: (words: readonly string[]) => boolean;
  requestTestFunds: (() => Promise<void>) | null;
}

const POLL_MS = 15_000;

function message(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Something went wrong';
}

/**
 * Internal: owns the Spark wallet lifecycle for <SplitSatsStateProvider>. Screens read it through
 * `useSparkWallet()`.
 */
export function useSparkRuntime(
  controller: SparkWalletController | undefined,
  hooks: {
    onOverview: (overview: SparkOverview) => void;
    onRecoveryWords: (words: readonly string[], backedUp: boolean) => void;
  }
): SparkRuntime {
  const [state, setState] = useState<SparkRuntimeState>(() => ({
    phase: controller ? 'loading' : 'unavailable',
    overview: null,
    refreshing: false,
    error: null,
  }));
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  /** Numbers each load, so a slow one never overwrites a newer result. */
  const latest = useRef(0);

  const load = useCallback(
    async (options: { skipSync?: boolean; quiet?: boolean } = {}) => {
      if (!controller) return;
      const run = ++latest.current;
      if (!options.quiet) setState((s) => ({ ...s, refreshing: true }));
      try {
        const overview = await controller.getOverview({ skipSync: options.skipSync ?? false });
        if (!mounted.current || run !== latest.current) return;
        hooksRef.current.onOverview(overview);
        setState({ phase: 'ready', overview, refreshing: false, error: null });
      } catch (err) {
        if (!mounted.current || run !== latest.current) return;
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
      const exists = await controller.hasWallet();
      if (cancelled) return;
      if (exists) await load();
      else setState((s) => ({ ...s, phase: 'needs-setup' }));
    })().catch((err: unknown) => {
      if (!cancelled) setState((s) => ({ ...s, phase: 'error', error: message(err) }));
    });
    return () => {
      cancelled = true;
    };
  }, [controller, load]);

  const actions = useMemo(() => {
    const need = (): SparkWalletController => {
      if (!controller) throw new Error('The Spark wallet is not available in this build');
      return controller;
    };
    /** Refreshes after the action, also when it failed: a lost answer may have moved money. */
    const thenRefresh = async <T>(run: () => Promise<T>): Promise<T> => {
      try {
        return await run();
      } finally {
        void load({ quiet: true });
      }
    };
    const testFunds = controller?.requestTestFunds?.bind(controller);
    return {
      refresh: (o?: { quiet?: boolean }) => load({ quiet: o?.quiet ?? false }),
      createWallet: async () => {
        const words = await need().createWallet();
        if (words.length > 0) hooksRef.current.onRecoveryWords(words, false);
        await load();
      },
      restoreWallet: async (words: readonly string[]) => {
        await need().restoreWallet(words);
        hooksRef.current.onRecoveryWords(words, true);
        await load();
      },
      isValidRecoveryPhrase: (words: readonly string[]) => controller?.isValidRecoveryPhrase(words) ?? false,
      requestTestFunds: testFunds ? () => thenRefresh(testFunds) : null,
      createSparkRequest: (p) => need().createSparkRequest(p),
      createLightningRequest: (p) => need().createLightningRequest(p),
      getDepositAddress: () => need().getDepositAddress(),
      quoteDeposit: (d) => need().quoteDeposit(d),
      claimDeposit: (o) => thenRefresh(() => need().claimDeposit(o)),
      previewDestination: (d) => need().previewDestination(d),
      estimateSend: (p) => need().estimateSend(p),
      estimateMax: (d) => need().estimateMax(d),
      send: (p) => thenRefresh(() => need().send(p)),
      retryPayment: (id) => thenRefresh(() => need().retryPayment(id)),
      dismissPayment: (id) => thenRefresh(() => need().dismissPayment(id)),
    } satisfies Omit<SparkRuntime, keyof SparkRuntimeState | 'controller'>;
  }, [controller, load]);

  return useMemo(() => ({ ...state, ...actions, controller: controller ?? null }), [state, actions, controller]);
}

/**
 * Spark wallet screen state and actions. Pass `live` from screens that should notice incoming
 * payments on their own: the wallet then syncs every 15 seconds while that screen is mounted.
 */
export function useSparkWallet(options?: { live?: boolean }): SparkRuntime {
  const { spark } = useSplitSatsStore();
  const live = (options?.live ?? false) && spark.phase === 'ready';
  const refresh = useRef(spark.refresh);
  refresh.current = spark.refresh;
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => void refresh.current({ quiet: true }), POLL_MS);
    return () => clearInterval(timer);
  }, [live]);
  return spark;
}
