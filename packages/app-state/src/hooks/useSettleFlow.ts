/**
 * @splitsats/app-state/hooks — useSettleFlow (Dev 1)
 *
 * What should sit here:
 * - State machine hook for settling a SimplifiedDebt:
 *   idle -> fetching-capabilities -> quoting -> ready -> paying -> publishing-proof -> settled | error
 * - Returns ranked PaymentQuote[] (direct P2P vs Lightning/Boltz bridge) and confirmSettle(quoteId) action
 */

export {};
