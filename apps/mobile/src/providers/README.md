# `apps/mobile/src/providers`

Dependency injection root for the mobile runtime:
- `CoreProvider`: Instantiates `StoragePort` (`expo-sqlite`), `SecureSeedPort` (`expo-secure-store`), registers the 5 `WalletProtocol` adapters, and starts `@splitsats/core`.
- `ThemeProvider`: Injects the user's selected `ThemeContract` from `@splitsats/ui` (e.g., `bitpolitoTheme`, `minimalLightTheme`, or custom community themes).
