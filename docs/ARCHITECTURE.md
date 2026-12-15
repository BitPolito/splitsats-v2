# SplitSats v2 — Architecture & Delegation Guide

## 1. Strict Dependency Rules
1. **`@splitsats/wallet-contract`** has **zero dependencies**. Changes here require team review.
2. **`@splitsats/core`** and **`@splitsats/wallet-*`** must **never** import `react`, `react-native`, or `@splitsats/ui`.
3. **`@splitsats/ui`** must **never** import `@splitsats/core`, `@splitsats/app-state`, or any `@splitsats/wallet-*` package. It only receives plain props and a `ThemeContract`.
4. **`@splitsats/app-state`** bridges `@splitsats/core` into headless React hooks so any theme or UI skin can plug in without touching business logic.
5. **`apps/mobile`** is the only place that knows about Expo, `expo-sqlite`, `expo-secure-store`, and native crypto polyfills.

## 2. Suggested 6-Contributor Ownership Map

| Role | Owned Paths | Primary Responsibilities |
| :--- | :--- | :--- |
| **Dev 1 — Ledger & State** | `packages/core/src/ledger/`, `packages/app-state/` | CRDT expense merge, fiat rate-lock math, min-cash-flow debt simplification, headless React hooks |
| **Dev 2 — Nostr & Privacy** | `packages/core/src/nostr-sync/` | NIP-44/59 (or MLS) E2EE group sync, encrypted receive capability profiles, Blossom/Nostr `PeerTransportPort` |
| **Dev 3 — Keyring, LN & Router** | `packages/core/src/keyring/`, `packages/core/src/router/`, `packages/wallet-lightning/` | BIP-39 deterministic derivation, Lightning adapter, cross-protocol quote/settlement routing, native build integration |
| **Dev 4 — Off-Chain BTC L2s** | `packages/wallet-ark/`, `packages/wallet-spark/` | `@arkade-os/sdk` + `@buildonspark/spark-sdk` adapters, VTXO/timelock health checks, unilateral exit plans |
| **Dev 5 — Multi-Asset / Stablecoins** | `packages/wallet-liquid/`, `packages/wallet-rgb/` | `lwk-rn` + Boltz swaps (L-BTC/L-USDT) and `@utexo/rgb-sdk-rn` (RGB20 + decentralized consignment transport) |
| **Dev 6 — UI & Themes** | `packages/ui/`, `apps/mobile/src/app/` | `ThemeContract`, drop-in themes (`bitpolito`, `minimal`, etc.), presentational components, Expo Router screens |

## 3. Sprint 0 Gate Before Feature Coding
1. Freeze `packages/wallet-contract/src/index.ts`.
2. Run a minimal Expo Prebuild iOS + Android linker check verifying `lwk-rn`, `@utexo/rgb-sdk-rn`, `@arkade-os/sdk`, and `@buildonspark/spark-sdk` link cleanly together with `react-native-quick-crypto`.
