/**
 * @splitsats/mobile/providers — CoreProvider (Dev 3 + Dev 1)
 *
 * What should sit here:
 * - Composition root that wires platform adapters (sqlite-storage, secure-seed) and instantiates
 *   all 5 wallet adapters (Ark, Spark, Lightning, Liquid, RGB) into SplitSatsClient
 * - Hooks React Native AppState foreground/background events into SplitSatsClient lifecycle methods
 * - Supports a `USE_MOCK_CORE=true` flag so UI developers can run the full app on mockViewModel fixtures
 */

export {};
