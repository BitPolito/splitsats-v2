import type { AssetId, SettlementProof } from '@splitsats/wallet-contract';

export type MemberPubkey = string; // Nostr hex pubkey

export interface GroupMember {
  pubkey: MemberPubkey;
  displayName: string;
  preferredAsset: AssetId;
}

export interface RateLockSnapshot {
  fiatCurrency: string; // e.g. 'EUR', 'USD'
  fiatAmountMinor: bigint; // cents
  asset: AssetId;
  assetAmount: bigint; // sats or smallest token unit
  rateTimestamp: number;
  /** Optional Nostr oracle / multi-source attestation signatures. */
  oracleAttestations?: string[];
}

export interface ExpenseEvent {
  id: string;
  groupId: string;
  authorPubkey: MemberPubkey;
  paidBy: MemberPubkey;
  description: string;
  asset: AssetId;
  totalAmount: bigint;
  /** Exact per-member share in smallest unit; sum must equal totalAmount. */
  splits: Record<MemberPubkey, bigint>;
  /** Present if expense was denominated in fiat and locked at creation time. */
  rateLock?: RateLockSnapshot;
  createdAt: number;
  signature: string;
}

export interface SettlementEvent {
  id: string;
  groupId: string;
  fromPubkey: MemberPubkey;
  toPubkey: MemberPubkey;
  proof: SettlementProof;
  createdAt: number;
  signature: string;
}

export interface SimplifiedDebt {
  from: MemberPubkey;
  to: MemberPubkey;
  asset: AssetId;
  amount: bigint;
}

export interface GroupState {
  id: string;
  name: string;
  members: GroupMember[];
  expenses: ExpenseEvent[];
  settlements: SettlementEvent[];
}
