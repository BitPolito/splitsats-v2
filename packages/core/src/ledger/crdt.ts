/**
 * @splitsats/core/ledger — Offline-First CRDT Group State Merge (Dev 1)
 *
 * What should sit here:
 * - Append-only signed event DAG for group creation, member invites, ExpenseEvents, and SettlementEvents
 * - Deterministic conflict resolution when two group members log expenses while offline and reconnect later
 * - Event signature verification (rejecting forged or tampered expenses before merging into GroupState)
 * - Tombstone / edit-event handling (never silently mutating historical signed events)
 */

export {};
