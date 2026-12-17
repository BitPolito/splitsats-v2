/**
 * @splitsats/wallet-rgb — RGB Engine Port (Dev 5)
 *
 * The narrow slice of an rgb-lib engine that RgbWallet drives. It is a structural subset of
 * `RgbLibRn` from @utexo/rgb-sdk-rn (the @utexo/rgb-sdk-core `SharedWalletApi`), so the native
 * engine can be injected as-is by apps/mobile, while Node tests and the web preview inject
 * `createSimulatedRgbEngine()` instead. This file stays free of SDK imports on purpose: the
 * wallet package must typecheck and test without native bindings.
 *
 * Amounts are JS numbers here because that is what rgb-lib's bridge speaks. RgbWallet converts
 * every one of them to and from bigint through `amounts.ts` and refuses unsafe values.
 */

export type RgbNetwork = 'mainnet' | 'testnet' | 'signet' | 'regtest';

export interface RgbEngineBalance {
  settled: number;
  future: number;
  spendable: number;
}

export interface RgbEngineBtcBalance {
  vanilla: RgbEngineBalance;
  colored: RgbEngineBalance;
}

export interface RgbEngineAsset {
  assetId: string;
  ticker?: string;
  name: string;
  precision: number;
  balance: RgbEngineBalance;
}

export interface RgbEngineAssetList {
  nia: RgbEngineAsset[];
  cfa?: RgbEngineAsset[];
  ifa?: RgbEngineAsset[];
}

export interface RgbEngineUnspent {
  utxo: {
    outpoint: { txid: string; vout: number };
    btcAmount: number;
    colorable: boolean;
    exists?: boolean;
  };
  rgbAllocations: { assetId?: string; assignment: { type: string; amount?: number }; settled: boolean }[];
  pendingBlinded: number;
}

export type RgbTransferStatus =
  | 'WaitingCounterparty'
  | 'WaitingSafeHeight'
  | 'WaitingBroadcast'
  | 'WaitingConfirmations'
  | 'Settled'
  | 'Failed'
  | 'Initiated';

export interface RgbEngineTransfer {
  idx: number;
  batchTransferIdx: number;
  /** Unix seconds. */
  createdAt: number;
  updatedAt: number;
  status: RgbTransferStatus;
  kind: string;
  assignments: { type: string; amount?: number; amountBaseUnits?: string }[];
  requestedAssignment?: { type: string; amount?: number; amountBaseUnits?: string };
  txid?: string;
  recipientId?: string;
  /** Unix seconds; absolute expiry of an open receive. */
  expiration?: number;
  invoiceString?: string;
}

export interface RgbEngineTransaction {
  transactionType: string;
  txid: string;
  received: number;
  sent: number;
  fee: number;
  confirmationTime?: { height: number; timestamp: number };
}

export interface RgbEngineInvoiceReceive {
  invoice: string;
  recipientId: string;
  expirationTimestamp: number | null;
  batchTransferIdx: number;
}

export interface RgbEngineInvoiceData {
  invoice: string;
  recipientId: string;
  assetId?: string;
  network: string;
  assignment: { type: string; amount?: number; amountBaseUnits?: string };
  expirationTimestamp: number | null;
  transportEndpoints: string[];
}

export interface RgbEngineReceiveParams {
  assetId?: string;
  amount?: number;
  minConfirmations?: number;
  durationSeconds?: number;
}

/** What RgbWallet needs from an rgb-lib engine (structurally satisfied by `RgbLibRn`). */
export interface RgbEngine {
  init(): Promise<void>;
  /** Goes online with the engine's stored connection settings (indexer + proxy). */
  goOnline(): Promise<void>;
  destroy(): Promise<void>;

  getAddress(): Promise<string>;
  getBtcBalance(options?: { skipSync?: boolean }): Promise<RgbEngineBtcBalance>;
  listUnspents(options?: { skipSync?: boolean }): Promise<RgbEngineUnspent[]>;
  sendBtc(params: { address: string; amount: number; feeRate: number }): Promise<string>;
  createUtxos(params: { upTo?: boolean; num?: number; size?: number; feeRate?: number }): Promise<number>;
  estimateFeeRate(blocks: number): Promise<{ feeRate: number }>;

  listAssets(): Promise<RgbEngineAssetList>;
  blindReceive(params: RgbEngineReceiveParams): Promise<RgbEngineInvoiceReceive>;
  witnessReceive(params: RgbEngineReceiveParams): Promise<RgbEngineInvoiceReceive>;
  decodeRGBInvoice(params: { invoice: string }): Promise<RgbEngineInvoiceData>;
  onchainSend(params: {
    invoice: string;
    assetId?: string;
    amount?: number;
    feeRate?: number;
    witnessData?: { amountSat: number };
  }): Promise<{ txid: string; batchTransferIdx: number }>;

  listTransfers(assetId?: string): Promise<RgbEngineTransfer[]>;
  listTransactions(options?: { skipSync?: boolean }): Promise<RgbEngineTransaction[]>;
  refreshWallet(): Promise<void>;
  syncWallet(): Promise<void>;
  failTransfers(params: { batchTransferIdx?: number; noAssetOnly?: boolean }): Promise<boolean>;

  /** Optional (rgb-lib ConsignmentApi): serialized consignment of an outgoing transfer. */
  getConsignment?(assetId: string, txid: string): Promise<string>;
}

/** Connection settings resolved from `WalletProtocolInitContext.customEndpoints` (all user-overridable). */
export interface RgbEngineEndpoints {
  /** Electrum (`ssl://`, `tcp://`) or Esplora (`https://`) indexer. Undefined = SDK network default. */
  indexerUrl?: string;
  /** RGB consignment proxy (`rpcs://…/json-rpc`). Undefined = SDK network default. */
  proxyEndpoint?: string;
  /** VSS backup server. Undefined = remote backup off (no third-party server by default). */
  vssUrl?: string;
}

export interface RgbEngineContext {
  network: RgbNetwork;
  /** BIP-39 root seed. Engines that need the mnemonic get it from the composition root instead. */
  seed: Uint8Array;
  endpoints: RgbEngineEndpoints;
  /** Stable, non-secret ID of this seed (hex). Engines key their data directory on it. */
  walletKey: string;
}

export type RgbEngineFactory = (ctx: RgbEngineContext) => RgbEngine | Promise<RgbEngine>;

/** `customEndpoints` keys this package reads. */
export const RGB_ENDPOINT_KEYS = {
  indexer: 'rgbIndexer',
  proxy: 'rgbProxy',
  vss: 'rgbVss',
} as const;

export function resolveRgbEndpoints(custom: Record<string, string> | undefined): RgbEngineEndpoints {
  const pick = (key: string): string | undefined => {
    const value = custom?.[key]?.trim();
    return value ? value : undefined;
  };
  const endpoints: RgbEngineEndpoints = {};
  const indexerUrl = pick(RGB_ENDPOINT_KEYS.indexer);
  const proxyEndpoint = pick(RGB_ENDPOINT_KEYS.proxy);
  const vssUrl = pick(RGB_ENDPOINT_KEYS.vss);
  if (indexerUrl) endpoints.indexerUrl = indexerUrl;
  if (proxyEndpoint) endpoints.proxyEndpoint = proxyEndpoint;
  if (vssUrl) endpoints.vssUrl = vssUrl;
  return endpoints;
}
