/**
 * @splitsats/wallet-ark — VTXO Expiry Monitor & Unilateral Exit (Dev 4)
 *
 * What should sit here:
 * - Tracks remaining block height before user's VTXOs expire
 * - Emits ProtocolHealthStatus warnings and schedules VTXO refresh rounds before expiry
 * - Builds unilateral on-chain exit transaction trees for getEmergencyExitPlan() in case the ASP disappears
 */

export {};
