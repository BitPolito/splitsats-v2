import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ProtocolId } from '@splitsats/wallet-contract';
import { createEmptyAppSnapshot } from './defaults.js';
import type {
  AppStateSnapshot,
  DisplayUnit,
  NewExpenseInput,
  NewGroupInput,
  WalletToggleResult,
} from './types.js';
import {
  getDisableBlockReason,
  resolveOnboardingPick,
  sanitizeWalletPick,
} from './wallet-selection.js';
import { applyRgbOverview, type RgbOverview, type RgbWalletController } from './rgb-wallet.js';
import { useRgbRuntime, type RgbRuntime } from './hooks/useRgbWallet.js';

export interface SplitSatsStoreValue {
  snapshot: AppStateSnapshot;
  toggleDisplayUnit: () => void;
  setDisplayUnit: (unit: DisplayUnit) => void;
  toggleProtocolMode: () => void;
  markSeedBackedUp: () => void;
  renewArkVtxo: () => void;
  acceptIncomingRgb: () => void;
  createGroup: (input: NewGroupInput) => string;
  addExpense: (input: NewExpenseInput) => void;
  markDebtSettled: (debtId: string, queuedOffline: boolean) => void;
  /** Saves the first-run wallet pick (funded wallets are always kept on) and marks onboarding as done. */
  completeWalletOnboarding: (enabled: readonly ProtocolId[]) => void;
  /** Enables or disables a wallet; disabling is refused while it holds funds or is the last one. */
  setWalletEnabled: (protocol: ProtocolId, enabled: boolean) => WalletToggleResult;
  /** Live RGB wallet runtime (phase `unavailable` when no controller was injected). */
  rgb: RgbRuntime;
}

const SplitSatsStateContext = createContext<SplitSatsStoreValue | null>(null);

export interface SplitSatsStateProviderProps {
  /** Optional hydrated state snapshot from @splitsats/core or test fixtures; defaults to empty state. */
  initialSnapshot?: AppStateSnapshot;
  /**
   * Wallets whose packages report themselves as implemented, resolved by the app's composition root.
   * Overrides `initialSnapshot.walletSelection.availableProtocols` when provided.
   */
  availableProtocols?: readonly ProtocolId[];
  /** RGB wallet implementation injected by the composition root (apps/mobile). */
  rgbWallet?: RgbWalletController;
  children: React.ReactNode;
}

/**
 * Headless React Context provider (zero JSX / zero UI imports).
 * Starts cleanly empty when no core snapshot is provided so all UI screens render proper defaults.
 */
export function SplitSatsStateProvider({
  initialSnapshot,
  availableProtocols,
  rgbWallet,
  children,
}: SplitSatsStateProviderProps) {
  const [snapshot, setSnapshot] = useState<AppStateSnapshot>(() => {
    const base = initialSnapshot ?? createEmptyAppSnapshot();
    return availableProtocols
      ? { ...base, walletSelection: { ...base.walletSelection, availableProtocols } }
      : base;
  });

  const availableKey = availableProtocols?.join(',');
  useEffect(() => {
    if (availableKey === undefined) return;
    const next = availableKey === '' ? [] : (availableKey.split(',') as ProtocolId[]);
    setSnapshot((prev) =>
      prev.walletSelection.availableProtocols.join(',') === availableKey
        ? prev
        : { ...prev, walletSelection: { ...prev.walletSelection, availableProtocols: next } }
    );
  }, [availableKey]);

  const setDisplayUnit = useCallback((unit: DisplayUnit) => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, displayUnit: unit },
    }));
  }, []);

  const toggleDisplayUnit = useCallback(() => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        displayUnit: prev.preferences.displayUnit === 'sats' ? 'eur' : 'sats',
      },
    }));
  }, []);

  const toggleProtocolMode = useCallback(() => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        protocolMode: !prev.preferences.protocolMode,
      },
    }));
  }, []);

  const markSeedBackedUp = useCallback(() => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, seedBackedUp: true },
    }));
  }, []);

  const renewArkVtxo = useCallback(() => {
    setSnapshot((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, vtxoNeedsRefresh: false },
    }));
  }, []);

  const acceptIncomingRgb = useCallback(() => {
    setSnapshot((prev) => {
      if (!prev.incomingRgb || prev.incomingRgb.accepted) return prev;
      const incomingAmount = prev.incomingRgb.amountMinor;
      return {
        ...prev,
        incomingRgb: { ...prev.incomingRgb, accepted: true },
        wallets: prev.wallets.map((w) =>
          w.protocol === 'rgb'
            ? {
                ...w,
                primaryConfirmed: w.primaryConfirmed + incomingAmount,
                primarySpendable: w.primarySpendable + incomingAmount,
                primaryPending: 0n,
              }
            : w
        ),
      };
    });
  }, []);

  const createGroup = useCallback((input: NewGroupInput): string => {
    const id = `grp-${Date.now()}`;
    setSnapshot((prev) => {
      const cleanedMembers = input.memberNames.map((m) => m.trim()).filter((m) => m.length > 0);
      const allInitials = [
        prev.preferences.initials,
        ...cleanedMembers.map((name) => name.slice(0, 2).toUpperCase()),
      ];
      const visibleInitials = allInitials.slice(0, 4);
      const extraMemberCount = Math.max(0, allInitials.length - 4);

      const newGroup = {
        id,
        name: input.name.trim() || 'Untitled Group',
        glyph: input.glyph,
        memberCount: allInitials.length,
        expenseCount: 0,
        memberInitials: visibleInitials,
        extraMemberCount,
        protocols: input.protocols,
        netAsset: input.defaultAsset,
        netAmount: 0n,
      };

      return {
        ...prev,
        groups: [newGroup, ...prev.groups],
      };
    });
    return id;
  }, []);

  const addExpense = useCallback((input: NewExpenseInput) => {
    setSnapshot((prev) => {
      const group = prev.groups.find((g) => g.id === input.groupId);
      const memberCount = BigInt(Math.max(1, group?.memberCount ?? 1));
      const userOwnShare = input.totalAmount / memberCount;
      const owedToUser = input.totalAmount - userOwnShare;

      const nextExpense = {
        id: `exp-${Date.now()}`,
        groupId: input.groupId,
        description: input.description.trim() || 'Shared Expense',
        paidByName: 'You',
        timestampLabel: 'Just now',
        asset: input.asset,
        totalAmount: input.totalAmount,
        myShareDelta: owedToUser,
        rateMode: input.rateMode,
        ...(input.fiatMinorLocked !== undefined ? { fiatMinorLocked: input.fiatMinorLocked } : {}),
        signerName: 'You',
      };

      return {
        ...prev,
        expenses: [nextExpense, ...prev.expenses],
        groups: prev.groups.map((g) =>
          g.id === input.groupId
            ? {
                ...g,
                expenseCount: g.expenseCount + 1,
                netAmount: g.netAsset === input.asset ? g.netAmount + owedToUser : g.netAmount,
              }
            : g
        ),
      };
    });
  }, []);

  const markDebtSettled = useCallback((debtId: string, queuedOffline: boolean) => {
    setSnapshot((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== debtId),
      sync: queuedOffline
        ? { ...prev.sync, queuedLocalEvents: prev.sync.queuedLocalEvents + 1 }
        : prev.sync,
    }));
  }, []);

  const completeWalletOnboarding = useCallback((enabled: readonly ProtocolId[]) => {
    setSnapshot((prev) => ({
      ...prev,
      walletSelection: {
        ...prev.walletSelection,
        enabledProtocols: resolveOnboardingPick(
          enabled,
          prev.wallets,
          prev.walletSelection.availableProtocols
        ),
        onboardingComplete: true,
      },
    }));
  }, []);

  const setWalletEnabled = useCallback(
    (protocol: ProtocolId, enabled: boolean): WalletToggleResult => {
      const selection = snapshot.walletSelection;
      if (enabled) {
        if (!selection.availableProtocols.includes(protocol)) {
          return { ok: false, reason: 'not-available' };
        }
        if (selection.enabledProtocols.includes(protocol)) return { ok: true };
      } else {
        const reason = getDisableBlockReason(protocol, snapshot.wallets, selection);
        if (reason) return { ok: false, reason };
      }

      setSnapshot((prev) => {
        const current = prev.walletSelection.enabledProtocols;
        const nextEnabled = enabled
          ? sanitizeWalletPick([...current, protocol], prev.walletSelection.availableProtocols)
          : current.filter((p) => p !== protocol);
        return {
          ...prev,
          walletSelection: { ...prev.walletSelection, enabledProtocols: nextEnabled },
        };
      });
      return { ok: true };
    },
    [snapshot.walletSelection, snapshot.wallets]
  );

  const rgbIndexer = rgbWallet?.endpoints.indexer ?? 'Not configured';
  const rgb = useRgbRuntime(rgbWallet, {
    onOverview: (overview: RgbOverview) => {
      setSnapshot((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.protocol === 'rgb' ? applyRgbOverview(w, overview, rgbIndexer) : w
        ),
      }));
    },
    onRecoveryWords: (words, backedUp) => {
      setSnapshot((prev) => ({
        ...prev,
        recoveryWords: words,
        preferences: { ...prev.preferences, seedBackedUp: backedUp && words !== null },
      }));
    },
  });

  const value = useMemo<SplitSatsStoreValue>(
    () => ({
      snapshot,
      toggleDisplayUnit,
      setDisplayUnit,
      toggleProtocolMode,
      markSeedBackedUp,
      renewArkVtxo,
      acceptIncomingRgb,
      createGroup,
      addExpense,
      markDebtSettled,
      completeWalletOnboarding,
      setWalletEnabled,
      rgb,
    }),
    [
      snapshot,
      toggleDisplayUnit,
      setDisplayUnit,
      toggleProtocolMode,
      markSeedBackedUp,
      renewArkVtxo,
      acceptIncomingRgb,
      createGroup,
      addExpense,
      markDebtSettled,
      completeWalletOnboarding,
      setWalletEnabled,
      rgb,
    ]
  );

  return React.createElement(SplitSatsStateContext.Provider, { value }, children);
}

export function useSplitSatsStore(): SplitSatsStoreValue {
  const ctx = useContext(SplitSatsStateContext);
  if (!ctx) {
    throw new Error('useSplitSatsStore() must be used inside <SplitSatsStateProvider>');
  }
  return ctx;
}
