/**
 * @splitsats/wallet-contract
 *
 * Frozen boundary contract shared by @splitsats/core and all 5 wallet protocol packages.
 * Zero React, zero React Native, zero external runtime dependencies.
 */

export type ProtocolId = 'ark' | 'spark' | 'lightning' | 'liquid' | 'rgb';

export type AssetId =
  | 'BTC'
  | 'L-BTC'
  | 'L-USDT'
  | 'RGB-USDT'
  | 'SPARK-USDB'
  | (string & {});

export interface AssetDescriptor {
  id: AssetId;
  ticker: string;
  decimals: number;
  protocol: ProtocolId;
  /** Protocol-specific contract/asset identifier (e.g. Liquid asset hex or RGB contract ID). */
  contractId?: string;
}

export interface AssetBalance {
  asset: AssetId;
  confirmed: bigint;
  pending: bigint;
  /** Optional spendable/unilateral-exitable amount after reserves or VTXO expiry checks. */
  spendable: bigint;
}

/** Platform-agnostic key-value / SQLite storage port injected by apps/mobile or Node tests. */
export interface StoragePort {
  get(namespace: string, key: string): Promise<string | null>;
  set(namespace: string, key: string, value: string): Promise<void>;
  delete(namespace: string, key: string): Promise<void>;
  list(namespace: string): Promise<Record<string, string>>;
}

/** Encrypted peer-to-peer transport (Nostr Gift Wraps + Blossom blobs) for off-chain payloads like RGB consignments. */
export interface PeerTransportPort {
  sendEncryptedPayload(recipientPubkey: string, kind: string, payload: Uint8Array): Promise<string>;
  subscribeEncryptedPayloads(
    kind: string,
    onPayload: (senderPubkey: string, payload: Uint8Array) => Promise<void>
  ): () => void;
}

export interface ReceiveEndpoint {
  protocol: ProtocolId;
  asset: AssetId;
  /** Payment string (BOLT11/BOLT12, Ark address, Spark address, Liquid blinded address, RGB invoice). */
  uri: string;
  expiresAt?: number;
}

/** Published inside a member's encrypted Nostr group profile for automatic cross-protocol settlement matching. */
export interface UnifiedReceivePayload {
  recipientPubkey: string;
  endpoints: ReceiveEndpoint[];
}

export interface PaymentQuote {
  id: string;
  sourceProtocol: ProtocolId;
  targetProtocol: ProtocolId;
  asset: AssetId;
  amount: bigint;
  estimatedFee: bigint;
  /** Direct same-protocol settlement vs trustless cross-protocol bridge (e.g. BOLT11 / Boltz atomic swap). */
  routeType: 'direct' | 'lightning-bridge' | 'atomic-swap';
  expiresAt: number;
  rawTargetUri: string;
}

export interface SettlementProof {
  protocol: ProtocolId;
  asset: AssetId;
  amount: bigint;
  /** Verifiable proof artifact (Lightning preimage, Liquid txid + unblinding data, Ark VTXO ID, Spark transfer ID, RGB consignment hash). */
  proofType: 'preimage' | 'txid' | 'vtxo' | 'spark-transfer' | 'rgb-consignment';
  proofValue: string;
  timestamp: number;
}

export interface ProtocolHealthStatus {
  protocol: ProtocolId;
  synced: boolean;
  lastSyncedAt: number;
  /** Warnings such as Ark VTXO nearing expiry or Spark CSV timelock action needed. */
  warnings: string[];
}

export interface EmergencyExitPlan {
  protocol: ProtocolId;
  supported: boolean;
  summary: string;
  estimatedOnChainFeeSats?: bigint;
  /** Serialized raw Bitcoin transaction(s) or descriptor instructions for unilateral on-chain recovery. */
  recoveryPayload?: string;
}

export interface WalletProtocolInitContext {
  seed: Uint8Array;
  network: 'mainnet' | 'testnet' | 'signet' | 'regtest';
  storage: StoragePort;
  transport?: PeerTransportPort;
  /** User-configurable server/endpoint overrides (ASP URL, Electrum/Esplora URL, LSP, etc.) for trust minimization. */
  customEndpoints?: Record<string, string>;
}

/** Every protocol package (wallet-ark, wallet-spark, wallet-lightning, wallet-liquid, wallet-rgb) implements this interface. */
export interface WalletProtocol {
  readonly id: ProtocolId;
  readonly supportedAssets: readonly AssetDescriptor[];

  init(ctx: WalletProtocolInitContext): Promise<void>;
  sync(): Promise<ProtocolHealthStatus>;
  getBalances(): Promise<AssetBalance[]>;

  createReceiveEndpoint(params: {
    asset: AssetId;
    amount?: bigint;
    memo?: string;
  }): Promise<ReceiveEndpoint>;

  quotePayment(
    target: UnifiedReceivePayload,
    asset: AssetId,
    amount: bigint
  ): Promise<PaymentQuote | null>;

  executePayment(quote: PaymentQuote): Promise<SettlementProof>;
  verifyProof(proof: SettlementProof): Promise<boolean>;

  /** Trust-minimization guarantee: unilateral on-chain exit or seed-level recovery path. */
  getEmergencyExitPlan(): Promise<EmergencyExitPlan>;
  dispose(): Promise<void>;
}
