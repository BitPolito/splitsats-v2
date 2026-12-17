/**
 * @splitsats/wallet-spark — Spark Engine Port (Dev 4)
 *
 * The narrow slice of a Spark wallet that `SparkWallet` drives. `createSdkSparkEngine()` adapts
 * @buildonspark/spark-sdk to it on phones; Node tests and the web preview use
 * `createSimulatedSparkEngine()`. Amounts are bigint sats everywhere in this port.
 *
 * Spark hosts operators for mainnet and for its own regtest only, so those are the two networks.
 */

export type SparkNetwork = 'mainnet' | 'regtest';

export interface SparkEngineToken {
  /** Bech32m token identifier (`btkn1…`), the only trustworthy identity of a Spark token. */
  tokenIdentifier: string;
  ticker: string;
  name: string;
  decimals: number;
  owned: bigint;
  available: bigint;
}

export interface SparkEngineBalance {
  /** Spendable right now. */
  available: bigint;
  /** Everything the wallet owns, including sats locked by an in-flight send. */
  owned: bigint;
  /** Inbound transfers not claimed yet. */
  incoming: bigint;
  tokens: SparkEngineToken[];
}

export type SparkTransferKind = 'spark' | 'lightning' | 'deposit' | 'withdrawal';
export type SparkTransferStatus = 'pending' | 'completed' | 'failed';

export interface SparkEngineTransfer {
  id: string;
  kind: SparkTransferKind;
  direction: 'incoming' | 'outgoing';
  status: SparkTransferStatus;
  /** Sats that reached the payee (outgoing) or this wallet (incoming), fees excluded. */
  amountSats: bigint;
  feeSats: bigint;
  /** Unix ms. */
  createdAt: number;
  /** Bitcoin txid of a withdrawal or deposit. */
  txid: string | null;
  /** Lightning preimage, once the payment settled. */
  preimage: string | null;
}

export interface SparkEngineDeposit {
  txid: string;
  vout: number;
  confirmed: boolean;
  /** On-chain value, before the provider's claim fee. Null when the operators did not report it. */
  amountSats: bigint | null;
}

export interface SparkDepositQuote {
  txid: string;
  vout: number;
  /** Sats credited to the wallet after the provider's fee. */
  creditSats: bigint;
  /** Provider signature that the claim must echo. */
  signature: string;
}

export interface SparkWithdrawalQuote {
  id: string;
  feeSats: bigint;
  /** Unix ms. */
  expiresAt: number;
}

export interface SparkLightningInvoice {
  id: string;
  invoice: string;
  paymentHash: string;
  /** Unix ms. */
  expiresAt: number;
}

/** What a Spark address says about itself: a plain address, or an invoice with its terms. */
export type SparkAddressInfo =
  | { kind: 'address' }
  | { kind: 'sats-invoice'; amountSats: bigint | null; memo: string | null; expiresAt: number | null }
  | { kind: 'token-invoice' };

export interface SparkSendReceipt {
  transferId: string;
  /** False while a Lightning payment or withdrawal is still travelling. */
  settled: boolean;
  preimage: string | null;
  txid: string | null;
}

export type SparkSendOutcome =
  | { kind: 'sent'; receipt: SparkSendReceipt }
  | { kind: 'not-sent' }
  | { kind: 'unknown' };

/** One leaf's pre-signed way back to Bitcoin, parents first. */
export interface SparkExitLeaf {
  leafId: string;
  valueSats: bigint;
  /** Raw node transactions (hex) from the root deposit down to this leaf. */
  nodeTxs: string[];
  /** Raw refund transaction (hex) paying the leaf to this wallet's key after its timelock. */
  refundTx: string;
}

/**
 * - `rejected`: nothing was sent and nothing will be.
 * - `outcome-unknown`: the payment may still complete, so paying again could pay twice.
 */
export type SparkEngineErrorCode = 'rejected' | 'outcome-unknown' | 'unavailable';

export class SparkEngineError extends Error {
  constructor(
    readonly code: SparkEngineErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'SparkEngineError';
  }
}

export interface SparkEngine {
  init(): Promise<void>;
  destroy(): Promise<void>;
  /** Pulls leaves and tokens from the operators and claims inbound transfers. */
  sync(): Promise<void>;

  getSparkAddress(): Promise<string>;
  /** Reusable Bitcoin address; deposits to it must be claimed. */
  getDepositAddress(): Promise<string>;
  getBalance(): Promise<SparkEngineBalance>;
  listTransfers(limit: number): Promise<SparkEngineTransfer[]>;
  getTransfer(id: string): Promise<SparkEngineTransfer | null>;

  createSparkInvoice(params: { amountSats?: bigint; memo?: string; expiresAt: number }): Promise<string>;
  createLightningInvoice(params: {
    amountSats: bigint;
    memo?: string;
    expirySeconds: number;
  }): Promise<SparkLightningInvoice>;
  /** Throws when the address is malformed. */
  inspectSparkAddress(address: string): SparkAddressInfo;

  /** New unique ID for one payment. Operators commit an ID at most once. */
  newTransferId(): string;
  sendSpark(params: {
    address: string;
    isInvoice: boolean;
    amountSats: bigint;
    transferId: string;
  }): Promise<SparkSendReceipt>;
  estimateLightningFee(params: { invoice: string; amountSats?: bigint }): Promise<bigint>;
  payLightning(params: {
    invoice: string;
    /** Only for invoices that leave the amount open. */
    amountSats?: bigint;
    maxFeeSats: bigint;
    transferId: string;
  }): Promise<SparkSendReceipt>;
  quoteWithdrawal(params: { address: string; amountSats: bigint }): Promise<SparkWithdrawalQuote>;
  /** Spark has no caller-chosen ID for withdrawals, so a lost answer cannot be retried safely. */
  withdraw(params: {
    address: string;
    amountSats: bigint;
    quote: SparkWithdrawalQuote;
  }): Promise<SparkSendReceipt>;
  /** Asks the operators what became of a Spark or Lightning send. */
  resolveSend(transferId: string): Promise<SparkSendOutcome>;

  /** Unclaimed deposits to the wallet's Bitcoin address. */
  listDeposits(): Promise<SparkEngineDeposit[]>;
  quoteDeposit(deposit: { txid: string; vout: number }): Promise<SparkDepositQuote>;
  claimDeposit(quote: SparkDepositQuote): Promise<void>;

  /** IDs of the leaves the wallet holds, to notice when the exit kit is out of date. */
  listLeafIds(): Promise<string[]>;
  listExitLeaves(): Promise<SparkExitLeaf[]>;
}

/** Connection settings from `WalletProtocolInitContext.customEndpoints` (all user-overridable). */
export interface SparkEngineEndpoints {
  /** Esplora/Electrs API the SDK reads Bitcoin transactions from. */
  electrsUrl?: string;
  /** Spark Service Provider: Lightning, deposits, withdrawals. Needs its identity key too. */
  sspUrl?: string;
  sspIdentityPublicKey?: string;
}

export const SPARK_ENDPOINT_KEYS = {
  electrs: 'sparkElectrs',
  ssp: 'sparkSsp',
  sspIdentityKey: 'sparkSspIdentityKey',
} as const;

export function resolveSparkEndpoints(custom: Record<string, string> | undefined): SparkEngineEndpoints {
  const pick = (key: string): string | undefined => custom?.[key]?.trim() || undefined;
  const electrsUrl = pick(SPARK_ENDPOINT_KEYS.electrs);
  const sspUrl = pick(SPARK_ENDPOINT_KEYS.ssp);
  const sspIdentityPublicKey = pick(SPARK_ENDPOINT_KEYS.sspIdentityKey);
  if ((sspUrl === undefined) !== (sspIdentityPublicKey === undefined)) {
    throw new Error('A custom Spark service provider needs both its URL and its identity key');
  }
  return {
    ...(electrsUrl ? { electrsUrl } : {}),
    ...(sspUrl && sspIdentityPublicKey ? { sspUrl, sspIdentityPublicKey } : {}),
  };
}

export interface SparkEngineContext {
  network: SparkNetwork;
  /** BIP-39 root seed. Spark derives its keys under its own purpose path (m/8797555'). */
  seed: Uint8Array;
  endpoints: SparkEngineEndpoints;
}

export type SparkEngineFactory = (ctx: SparkEngineContext) => SparkEngine | Promise<SparkEngine>;
