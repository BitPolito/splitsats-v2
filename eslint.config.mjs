/**
 * Root ESLint & Architectural Boundary Configuration
 *
 * What should sit here:
 * - Strict TypeScript lint rules shared across all workspaces
 * - Module boundary rules (e.g. eslint-plugin-boundaries or no-restricted-imports) enforcing:
 *   1. packages/wallet-contract -> ZERO external/internal imports
 *   2. packages/core & packages/wallet-* -> FORBIDDEN from importing react, react-native, expo-*, or @splitsats/ui
 *   3. packages/ui -> FORBIDDEN from importing @splitsats/core, @splitsats/app-state, or @splitsats/wallet-*
 *   4. packages/app-state -> FORBIDDEN from importing react-native UI components or @splitsats/ui
 *   5. apps/mobile/src/app -> ONLY imports from @splitsats/app-state and @splitsats/ui (never direct wallet SDKs)
 */

export default [];
