/**
 * @splitsats/wallet-contract — Shared Conformance Test Suite
 *
 * What should sit here:
 * - A reusable test runner function `runWalletProtocolConformanceTests(factory)` (e.g. Vitest)
 * - Every wallet package (wallet-ark, wallet-spark, wallet-lightning, wallet-liquid, wallet-rgb)
 *   imports and runs this suite against its implementation (using regtest/signet or mocked transports)
 *   to verify:
 *   - Deterministic initialization from seed + StoragePort
 *   - Balance reporting shape (confirmed / pending / spendable >= 0n)
 *   - Receive endpoint generation & URI validity
 *   - Quote generation returning null gracefully when incompatible
 *   - SettlementProof verification & EmergencyExitPlan structure
 *   - Clean dispose() without dangling timers or open sockets
 */

export {};
