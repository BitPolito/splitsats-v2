import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SparkOverview, SparkWalletController } from './spark-wallet.js';

/**
 * `waiting-for-phrase`: the app has no recovery phrase yet (onboarding creates or restores it).
 * The wallet opens on its own once the phrase is ready.
 */
export type SparkWalletPhase = 'unavailable' | 'waiting-for-phrase' | 'loading' | 'ready' | 'error';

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
  requestTestFunds: (() => Promise<void>) | null;
}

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
    /** True once the app's recovery phrase is on this device. */
    phraseReady: boolean;
    /** The phrase's 64-byte root seed. This hook zeroes it after opening the wallet. */
    rootSeed: () => Promise<Uint8Array>;
    onOverview: (overview: SparkOverview) => void;
  }
): SparkRuntime {
  const { phraseReady } = hooks;
  const [state, setState] = useState<SparkRuntimeState>(() => ({
    phase: !controller ? 'unavailable' : phraseReady ? 'loading' : 'waiting-for-phrase',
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
        if (!controller.isOpen()) {
          const seed = await hooksRef.current.rootSeed();
          try {
            await controller.open(seed);
          } finally {
            seed.fill(0);
          }
        }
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

  // Opens the wallet on the app's phrase as soon as there is one.
  useEffect(() => {
    if (!controller) return;
    if (!phraseReady) {
      setState((s) => ({ ...s, phase: 'waiting-for-phrase' }));
      return;
    }
    setState((s) => (s.phase === 'ready' ? s : { ...s, phase: 'loading', error: null }));
    void load({ quiet: true });
  }, [controller, phraseReady, load]);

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
