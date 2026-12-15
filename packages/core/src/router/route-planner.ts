/**
 * @splitsats/core/router — Cross-Protocol Route Planner (Dev 3)
 *
 * What should sit here:
 * - Queries all registered WalletProtocol instances for available balances and PaymentQuotes
 * - Ranks settlement routes by trust-minimization, speed, and lowest fee:
 *   1. Direct same-protocol P2P match (e.g. Spark->Spark, Liquid USDT->Liquid USDT, Ark->Ark, RGB->RGB)
 *   2. Trustless Lightning BOLT11/BOLT12 bridge (e.g. Ark/Spark -> Lightning -> Receiver)
 *   3. Trustless Boltz atomic Taproot/HTLC swap (e.g. Liquid <-> Lightning/Ark/Spark)
 * - Handles partial/multi-rail fallback warnings if user lacks sufficient balance on one rail
 */

export {};
