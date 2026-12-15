# SplitSats v2

A decentralized, trust-minimized, multi-protocol Bitcoin & Nostr expense-sharing mobile application inspired by [BitPolito/splitsats](https://github.com/BitPolito/splitsats).

## Goals
- **Zero central backend**: Group state & settlement proofs sync over end-to-end encrypted Nostr relays.
- **Self-custodial multi-protocol wallets inside the app**: Supports **Ark**, **Spark**, **Lightning**, **Liquid**, and **RGB** from a single hardware-backed seed with unilateral on-chain exit paths.
- **Strict Logic ↔ UI separation**: Pure TypeScript core & protocol adapters with zero React/UI dependencies, bridged via headless hooks (`@splitsats/app-state`) to a fully themeable UI (`@splitsats/ui`).

## Monorepo Layout (9 Packages + Mobile Shell)

```text
splitsats-v2/
├── apps/
│   └── mobile/                  # Thin Expo Prebuild shell (wiring & native DI only)
├── packages/
│   ├── wallet-contract/         # Frozen types + WalletProtocol interface (zero deps)
│   ├── core/                    # keyring/ | ledger/ | nostr-sync/ | router/ (pure TS)
│   ├── wallet-ark/              # Ark adapter (@arkade-os/sdk)
│   ├── wallet-spark/            # Spark adapter (@buildonspark/spark-sdk)
│   ├── wallet-lightning/        # Lightning adapter (BOLT11/BOLT12/NWC)
│   ├── wallet-liquid/           # Liquid adapter (lwk-rn + Boltz swaps)
│   ├── wallet-rgb/              # RGB adapter (@utexo/rgb-sdk-rn + Nostr consignments)
│   ├── app-state/               # Headless React hooks (no styling / no JSX)
│   └── ui/                      # theme-contract/ | themes/* | components/ (no wallet imports)
└── docs/
    └── ARCHITECTURE.md          # Layer rules, cross-protocol routing, and team delegation map
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for boundary rules and contributor ownership.
