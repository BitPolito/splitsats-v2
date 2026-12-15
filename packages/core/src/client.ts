/**
 * @splitsats/core — SplitSatsClient Facade
 *
 * What should sit here:
 * - Top-level headless coordinator combining KeyringManager, LedgerEngine, NostrSyncEngine, and SettlementRouter
 * - Lifecycle methods: boot(), unlock(), syncAll(), onAppForeground(), onAppBackground(), shutdown()
 * - High-level domain actions consumed by @splitsats/app-state:
 *   - createGroup(), joinGroup(), addExpense(), getSimplifiedDebts(), quoteSettlement(), executeSettlement()
 * - Emits typed state change events so React (or any other UI framework) can subscribe reactively
 *
 * Must NOT sit here:
 * - React hooks, JSX, Expo imports, or hardcoded platform storage implementations
 */

export {};
