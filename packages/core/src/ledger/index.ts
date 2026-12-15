/**
 * Ledger module (Dev 1)
 *
 * Responsibilities:
 * - Append-only signed CRDT merge for offline-first ExpenseEvent & SettlementEvent histories
 * - Fiat-to-sats rate lock verification and floating-rate recalculation
 * - Deterministic min-cash-flow debt graph simplification grouped by AssetId
 */

import type { ExpenseEvent, GroupState, SettlementEvent, SimplifiedDebt } from '../domain.js';

export interface LedgerEngine {
  mergeEvents(
    current: GroupState,
    incoming: Array<ExpenseEvent | SettlementEvent>
  ): GroupState;
  simplifyDebts(group: GroupState): SimplifiedDebt[];
}
