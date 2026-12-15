/**
 * Cross-Protocol Settlement Router (Dev 3)
 *
 * Responsibilities:
 * - Registers active WalletProtocol adapters (Ark, Spark, Lightning, Liquid, RGB)
 * - Given a SimplifiedDebt + counterparty's UnifiedReceivePayload, finds the cheapest/most trust-minimized route:
 *   1. Direct P2P same-protocol match (e.g. Spark->Spark, Liquid USDT->Liquid USDT, RGB->RGB, Ark->Ark)
 *   2. Trustless cross-protocol bridge (e.g. Ark/Spark/Liquid <-> BOLT11 Lightning or Boltz atomic swap)
 * - Executes settlement and returns a cryptographic SettlementProof ready to publish to Nostr
 */

import type {
  AssetId,
  PaymentQuote,
  ProtocolId,
  SettlementProof,
  UnifiedReceivePayload,
  WalletProtocol,
} from '@splitsats/wallet-contract';

export interface SettlementRouter {
  registerProtocol(protocol: WalletProtocol): void;
  listProtocols(): ProtocolId[];
  findQuotes(
    target: UnifiedReceivePayload,
    asset: AssetId,
    amount: bigint
  ): Promise<PaymentQuote[]>;
  settle(quote: PaymentQuote): Promise<SettlementProof>;
}
