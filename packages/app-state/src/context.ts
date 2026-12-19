import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ProtocolId } from '@splitsats/wallet-contract';
import {
  createMemorySeedPort,
  createRecoveryPhraseKeyring,
  type RecoveryPhraseKeyring,
} from '@splitsats/core';
import { createEmptyAppSnapshot } from './defaults.js';
import type {
  AppStateSnapshot,
  DisplayUnit,
  NewExpenseInput,
  NewGroupInput,
  WalletSelectionState,
  WalletToggleResult,
} from './types.js';
import {
  getDefaultOnboardingPick,
  getDisableBlockReason,
  reconcileOnboardingDraftPick,
  resolveOnboardingPick,
  sanitizeWalletPick,
  toggleOnboardingDraftPick,
} from './wallet-selection.js';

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
  /** Session-local first-run choices, retained when the picker is left and reopened. */
  walletSelectionDraft: readonly ProtocolId[];
  toggleWalletSelectionDraft: (protocol: ProtocolId) => void;
  /** Enables or disables a wallet; disabling is refused while it holds funds or is the last one. */
  setWalletEnabled: (protocol: ProtocolId, enabled: boolean) => WalletToggleResult;
  /** The single recovery phrase behind every wallet. */
  recoveryPhrase: RecoveryPhraseActions;
}

export interface RecoveryPhraseActions {
  /** A new 12-word phrase, not saved. The same words until a phrase is saved. */
  draft: () => string[];
  /** Reads the vault again (after a load error). */
  reload: () => void;
  isValid: (words: readonly string[]) => boolean;
  /** Saves the phrase to the vault; a saved phrase counts as backed up (verified or restored). */
  save: (words: readonly string[]) => Promise<void>;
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
  /**
   * The app's recovery phrase vault, built by the composition root on top of the platform
   * SecureSeedPort. Defaults to an in-memory vault (tests, UI previews).
   */
  keyring?: RecoveryPhraseKeyring;
  /** Receives selection changes so the composition root can persist non-sensitive onboarding state. */
  onWalletSelectionChange?: (selection: WalletSelectionState) => void;
  children: React.ReactNode;
}

/**
 * Headless React Context provider (zero JSX / zero UI imports).
 * Starts cleanly empty when no core snapshot is provided so all UI screens render proper defaults.
 */
export function SplitSatsStateProvider({
  initialSnapshot,
  availableProtocols,
  keyring: keyringProp,
  onWalletSelectionChange,
  children,
}: SplitSatsStateProviderProps) {
  const [fallbackKeyring] = useState(() => createRecoveryPhraseKeyring(createMemorySeedPort()));
  const keyring = keyringProp ?? fallbackKeyring;
  const [snapshot, setSnapshot] = useState<AppStateSnapshot>(() => {
    const base = initialSnapshot ?? createEmptyAppSnapshot();
    return availableProtocols
      ? { ...base, walletSelection: { ...base.walletSelection, availableProtocols } }
      : base;
  });

  const [walletSelectionDraft, setWalletSelectionDraft] = useState<ProtocolId[]>(() =>
    getDefaultOnboardingPick(
      snapshot.wallets.filter((wallet) =>
        snapshot.walletSelection.availableProtocols.includes(wallet.protocol)
      )
    )
  );

  const availableKey = availableProtocols?.join(',');
  const previousAvailableKey = useRef(snapshot.walletSelection.availableProtocols.join(','));
  useEffect(() => {
    if (availableKey === undefined) return;
    const previousKey = previousAvailableKey.current;
    const previous = previousKey === '' ? [] : (previousKey.split(',') as ProtocolId[]);
    const next = availableKey === '' ? [] : (availableKey.split(',') as ProtocolId[]);
    setWalletSelectionDraft((prev) =>
      reconcileOnboardingDraftPick(prev, snapshot.wallets, previous, next)
    );
    setSnapshot((prev) =>
      prev.walletSelection.availableProtocols.join(',') === availableKey
        ? prev
        : { ...prev, walletSelection: { ...prev.walletSelection, availableProtocols: next } }
    );
    previousAvailableKey.current = availableKey;
  }, [availableKey, snapshot.wallets]);

  useEffect(() => {
    onWalletSelectionChange?.(snapshot.walletSelection);
  }, [onWalletSelectionChange, snapshot.walletSelection]);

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

  const toggleWalletSelectionDraft = useCallback(
    (protocol: ProtocolId) => {
      setWalletSelectionDraft((prev) =>
        toggleOnboardingDraftPick(
          prev,
          protocol,
          snapshot.wallets,
          snapshot.walletSelection.availableProtocols
        )
      );
    },
    [snapshot.wallets, snapshot.walletSelection.availableProtocols]
  );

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

  // A fixture snapshot that already settles the phrase (UI previews) skips the vault read.
  const [loadsPhrase] = useState(() => snapshot.recoveryPhrase.status === 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    if (!loadsPhrase) return;
    let cancelled = false;
    if (loadAttempt > 0) {
      setSnapshot((prev) => ({ ...prev, recoveryPhrase: { status: 'loading', error: null } }));
    }
    keyring.load().then(
      (words) => {
        if (cancelled) return;
        setSnapshot((prev) => ({
          ...prev,
          recoveryWords: words,
          recoveryPhrase: { status: words ? 'ready' : 'none', error: null },
          preferences: { ...prev.preferences, seedBackedUp: words !== null },
        }));
      },
      (e: unknown) => {
        if (cancelled) return;
        setSnapshot((prev) => ({
          ...prev,
          recoveryPhrase: {
            status: 'error',
            error: e instanceof Error ? e.message : 'Could not read the recovery phrase',
          },
        }));
      }
    );
    return () => {
      cancelled = true;
    };
  }, [keyring, loadsPhrase, loadAttempt]);

  // The unsaved new phrase lives here, so leaving and re-entering the create screen shows the
  // same words. Dropped once a phrase is saved.
  const draftRef = useRef<string[] | null>(null);

  const recoveryPhrase = useMemo<RecoveryPhraseActions>(
    () => ({
      draft: () => {
        if (!draftRef.current) draftRef.current = keyring.generate();
        return [...draftRef.current];
      },
      reload: () => setLoadAttempt((n) => n + 1),
      isValid: (words) => keyring.isValid(words),
      save: async (words) => {
        await keyring.save(words);
        draftRef.current = null;
        const saved = keyring.words();
        setSnapshot((prev) => ({
          ...prev,
          recoveryWords: saved,
          recoveryPhrase: { status: 'ready', error: null },
          preferences: { ...prev.preferences, seedBackedUp: true },
        }));
      },
    }),
    [keyring]
  );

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
      walletSelectionDraft,
      toggleWalletSelectionDraft,
      setWalletEnabled,
      recoveryPhrase,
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
      walletSelectionDraft,
      toggleWalletSelectionDraft,
      setWalletEnabled,
      recoveryPhrase,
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
