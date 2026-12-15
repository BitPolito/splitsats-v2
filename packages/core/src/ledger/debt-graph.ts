/**
 * @splitsats/core/ledger — Min-Cash-Flow Debt Graph Simplification (Dev 1)
 *
 * What should sit here:
 * - Computes net balances per member for each AssetId independently (e.g. BTC debts separate from L-USDT/RGB-USDT)
 * - Deterministic min-cash-flow / debt simplification algorithm (collapses A->B->C chains into minimal transfers)
 * - Tie-breaking rules so every member's phone computes the exact same SimplifiedDebt[] array
 */

export {};
