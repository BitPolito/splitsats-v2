# AGENTS.md — SplitSats v2 Engineering & Agent Guidelines

SplitSats v2 is a **decentralized, self-custodial, trust-minimized** multi-protocol Bitcoin & Nostr expense-sharing mobile app (`Ark`, `Spark`, `Lightning`, `Liquid`, `RGB`).

Every human contributor and AI coding agent working in this repository MUST follow the rules below.

---

## 1. Non-Negotiable Architecture Rules (Strict Layer Boundaries)

This is a `pnpm` + `Turborepo` monorepo with strict one-way dependencies:

1. **`packages/wallet-contract` is frozen.**
   - ZERO runtime dependencies.
   - Never modify `WalletProtocol`, `StoragePort`, or `PeerTransportPort` inside a feature PR without explicit PM approval—changes affect all 6 workstreams.
2. **Logic and UI are strictly separated.**
   - `packages/core` and `packages/wallet-*` MUST NEVER import `react`, `react-native`, `expo-*`, or `@splitsats/ui`.
   - `packages/app-state` MUST NEVER import JSX primitives, styling libraries, or `@splitsats/ui`.
   - `packages/ui` MUST NEVER import `@splitsats/core`, `@splitsats/app-state`, or any `packages/wallet-*` package. Components receive plain props + read styles strictly from `ThemeContract` (`useTheme()`).
   - `apps/mobile/src/app/*` screens MUST remain thin glue wiring `@splitsats/app-state` hooks to `@splitsats/ui` components—no protocol SDK calls, no debt math, no Nostr logic in screens.
3. **Themes must remain hot-swappable.**
   - Never hardcode hex colors, font families, or spacing magic numbers inside `packages/ui/src/components/*` or `apps/mobile/src/app/*`. Always add semantic tokens to `ThemeContract` and implement them in every theme under `packages/ui/src/themes/*`.

---

## 2. Decentralization, Privacy & Trust-Minimization Invariants

1. **Zero SplitSats backend servers.**
   - Never introduce a centralized REST API, Firebase/Supabase database, or custodial server for users, groups, expenses, or key backups.
2. **User-configurable infrastructure.**
   - Never hardcode a single Nostr relay, Ark ASP (`arkd`), Liquid/RGB Electrum/Esplora server, or swap provider without exposing user overrides via `WalletProtocolInitContext.customEndpoints` / Settings.
3. **Metadata privacy on Nostr.**
   - Group expenses, member lists, and wallet receive endpoints MUST NEVER be published in plaintext on public Nostr relays. Always encrypt via `packages/core/src/nostr-sync/group-crypto.ts` (NIP-44 + NIP-59 Gift Wraps or MLS/NIP-EE).
4. **Decentralized off-chain transport.**
   - Off-chain protocol payloads (such as RGB consignments) must support delivery via `PeerTransportPort` (encrypted Nostr + Blossom), never solely via a centralized HTTP proxy.
5. **Unilateral exit & recovery first.**
   - Every L2 wallet (`wallet-ark`, `wallet-spark`, `wallet-liquid`, `wallet-rgb`, `wallet-lightning`) MUST implement `getEmergencyExitPlan()` and surface expiry/timelock risks through `ProtocolHealthStatus.warnings`.
6. **Secret & key hygiene.**
   - Never log mnemonics, seeds, `nsec`, private keys, blinding factors, or unencrypted payment proofs.
   - Always persist seeds exclusively through `SecureSeedPort` (hardware Keychain/Keystore in mobile).

---

## 3. Financial Math & Reliability Rules

1. **No floating-point money.**
   - All satoshis, millisatoshis, stablecoin minor units, and fiat minor units MUST use `bigint`. Floating-point `number` is forbidden in ledger, split, quote, or fee calculations.
2. **Exact split conservation.**
   - `sum(Object.values(expense.splits)) === expense.totalAmount` must always hold (with deterministic remainder allocation tested in `expense-math.ts`).
3. **Deterministic CRDT & debt graph.**
   - Given the same set of signed `ExpenseEvent` and `SettlementEvent` records in any order, `mergeEvents()` and `simplifyDebts()` MUST produce byte-for-byte identical outputs across devices.
4. **Never lose swap or payment state.**
   - Persist swap refund keys, pending Boltz swaps, and outbound payment intent into `StoragePort` *before* broadcasting or sending funds.

---

## 4. Scope, Delegation & Git Hygiene

- Check `.github/CODEOWNERS` and `docs/ARCHITECTURE.md` before editing files outside your assigned package.
- Keep PRs scoped to a **single package or feature**. Do not touch sibling `packages/wallet-*` packages unless updating a shared contract approved by the PM.
- UI developers (`packages/ui`, `apps/mobile/src/app`) should develop against `SplitSatsStateProvider` (passing optional `initialSnapshot` fixtures or `createEmptyAppSnapshot()` from `@splitsats/app-state`) so UI progress is never blocked by wallet SDK integration.
- When implementing a `packages/wallet-*` adapter, it MUST pass `packages/wallet-contract/src/conformance-suite.ts` before merging.

---

## 5. Verification Commands

Run these from the repo root before opening a PR (once dependencies are installed):
- `pnpm typecheck` — strict TypeScript check across all workspaces
- `pnpm lint` — code style + strict layer boundary enforcement
- `pnpm test` — fast Node/Vitest unit & conformance tests via Turborepo
- For changes touching `apps/mobile` native dependencies (`lwk-rn`, `@utexo/rgb-sdk-rn`, `react-native-quick-crypto`, `app.config.ts`), verify both `npx expo run:ios` and `npx expo run:android` build cleanly.

---

## 6. Agent Behavior Rules

- Read the file header comment at the top of any file before editing it—it defines the file's intended boundary.
- If a task requires changing `packages/wallet-contract`, adding a new native mobile dependency, or altering Nostr event schemas, **stop and ask the Project Manager** before modifying files.
- Prefer small, pure, unit-testable functions over large stateful classes.
- Never commit secrets, `.env` files, mainnet seeds, or generated native build folders (`ios/`, `android/`, `dist/`).
