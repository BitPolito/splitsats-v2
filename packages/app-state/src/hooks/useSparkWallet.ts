import { useEffect, useRef } from 'react';
import { useSplitSatsStore } from '../context.js';
import type { SparkRuntime } from '../spark-runtime.js';

const POLL_MS = 15_000;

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
