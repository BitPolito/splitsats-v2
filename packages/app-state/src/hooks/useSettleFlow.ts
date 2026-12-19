import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSplitSatsStore } from '../context.js';
import { buildRoutesForDebt } from '../defaults.js';
import { filterEnabledWallets } from '../wallet-selection.js';
import type { SettleExecutionStatus } from '../types.js';

/**
 * Headless state machine for settling a SimplifiedDebt across Ark, Spark, Lightning, Liquid, and RGB.
 * Handles affordability checks, double-pay protection (`receipt-sync-pending`), and quote selection.
 */
export function useSettleFlow(groupOrDebtId?: string) {
  const { snapshot, markDebtSettled } = useSplitSatsStore();

  const debt = useMemo(() => {
    if (!groupOrDebtId) {
      return snapshot.debts.find((d) => d.direction === 'outgoing') ?? null;
    }
    return (
      snapshot.debts.find(
        (d) => d.id === groupOrDebtId || (d.groupId === groupOrDebtId && d.direction === 'outgoing')
      ) ??
      snapshot.debts.find((d) => d.direction === 'outgoing') ??
      null
    );
  }, [snapshot.debts, groupOrDebtId]);

  const routes = useMemo(() => {
    if (!debt) return [];
    const enabledWallets = filterEnabledWallets(snapshot.wallets, snapshot.walletSelection);
    const enabled = new Set(enabledWallets.map((w) => w.protocol));
    return buildRoutesForDebt(debt, enabledWallets).filter((r) => enabled.has(r.sourceProtocol));
  }, [debt, snapshot.wallets, snapshot.walletSelection]);

  const defaultRouteId = useMemo(
    () => routes.find((r) => r.isAffordable)?.id ?? routes[0]?.id ?? '',
    [routes]
  );

  const [selectedRouteId, setSelectedRouteId] = useState<string>(defaultRouteId);
  const [status, setStatus] = useState<SettleExecutionStatus>('ready');
  const [techExpanded, setTechExpanded] = useState<boolean>(snapshot.preferences.protocolMode);

  useEffect(() => {
    setTechExpanded(snapshot.preferences.protocolMode);
  }, [snapshot.preferences.protocolMode]);

  useEffect(() => {
    if (!selectedRouteId && defaultRouteId) {
      setSelectedRouteId(defaultRouteId);
    }
  }, [defaultRouteId, selectedRouteId]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? routes[0] ?? null,
    [routes, selectedRouteId]
  );

  const confirmPayment = useCallback(() => {
    if (!debt || !selectedRoute || !selectedRoute.isAffordable || status !== 'ready') return;
    setStatus('sending');
    const isOffline = snapshot.sync.status === 'offline';
    markDebtSettled(debt.id, isOffline);
    setStatus(isOffline ? 'receipt-sync-pending' : 'settled');
  }, [debt, selectedRoute, status, snapshot.sync.status, markDebtSettled]);

  return {
    debt,
    routes,
    selectedRouteId,
    selectedRoute,
    selectRoute: setSelectedRouteId,
    status,
    techExpanded,
    toggleTechExpanded: () => setTechExpanded((v) => !v),
    confirmPayment,
    quoteExpiresLabel: debt ? '05:00' : null,
  };
}
