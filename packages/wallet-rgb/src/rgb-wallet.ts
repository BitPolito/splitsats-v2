/**
 * @splitsats/wallet-rgb — RgbWallet Implementation (Dev 5)
 *
 * Concrete WalletProtocol over an injected rgb-lib engine (`RgbEngine`):
 * - RGB20 fungible assets (NIA/CFA/IFA schemas) on Bitcoin UTXOs, plus the vanilla BTC the
 *   wallet needs for fees, colored UTXOs and plain BTC sends.
 * - Chain state comes from the user-configurable indexer, consignments travel through the
 *   user-configurable RGB proxy and are mirrored over PeerTransportPort (AGENTS.md 2.2, 2.4).
 * - Payment intent is written to StoragePort before anything is broadcast (AGENTS.md 3.4).
 *
 * Asset identity is the RGB contract ID only. Tickers are issuer-chosen and can be spoofed, so a
 * contract is reported as a well-known AssetId (e.g. 'RGB-USDT') only when its contract ID is
 * listed in `knownAssets`; every other asset is reported under its raw contract ID.
 */

import type {
  AssetBalance,
  AssetDescriptor,
  AssetId,
  EmergencyExitPlan,
  PaymentQuote,
  PeerTransportPort,
  ProtocolHealthStatus,
  ReceiveEndpoint,
  SettlementProof,
  StoragePort,
  UnifiedReceivePayload,
  WalletProtocol,
  WalletProtocolInitContext,
} from '@splitsats/wallet-contract';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { fromEngineAmount, fromEngineAssignment, toEngineAmount } from './amounts.js';
import {
  hashConsignment,
  mirrorConsignment,
  subscribeInboundConsignments,
} from './consignment-transport.js';
import { formatBip21, parseRgbDestination, type RgbDestination } from './destination.js';
import {
  resolveRgbEndpoints,
  type RgbEngine,
  type RgbEngineAsset,
  type RgbEngineFactory,
  type RgbEngineTransfer,
  type RgbNetwork,
  type RgbTransferStatus,
} from './engine.js';
import { DEFAULT_UTXO_PREP, summarizeUnspents, type RgbUtxoSummary } from './utxo-manager.js';

export const BTC_ASSET: AssetDescriptor = {
  id: 'BTC',
  ticker: 'BTC',
  decimals: 8,
  protocol: 'rgb',
};

export interface RgbKnownAsset {
  /** Well-known app asset ID this contract is reported as (e.g. 'RGB-USDT'). */
  id: AssetId;
  /** RGB contract ID (`rgb:…`) on the configured network. */
  contractId: string;
  ticker: string;
  decimals: number;
}

export interface RgbWalletOptions {
  createEngine: RgbEngineFactory;
  /** Contracts recognized by ID. Anything else is listed under its contract ID. */
  knownAssets?: readonly RgbKnownAsset[];
  /** Blocks targeted when estimating fees (default 6). */
  feeTargetBlocks?: number;
  /** Seconds an asset invoice stays open (default 24h). */
  invoiceDurationSeconds?: number;
  now?: () => number;
}

export type RgbErrorCode =
  | 'not-initialized'
  | 'unsupported-asset'
  | 'invalid-destination'
  | 'insufficient-funds'
  | 'needs-btc-for-fee'
  | 'amount-required'
  | 'unknown-quote';

export class RgbWalletError extends Error {
  constructor(
    readonly code: RgbErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'RgbWalletError';
  }
}

export interface RgbAssetBalanceView {
  /** AppId for known contracts, else the contract ID. */
  asset: AssetId;
  contractId: string;
  ticker: string;
  name: string;
  precision: number;
  /** True when the contract ID matches a `knownAssets` entry. */
  verified: boolean;
  settled: bigint;
  /** Incoming not yet settled (future - settled, never negative). */
  pending: bigint;
  spendable: bigint;
}

export type RgbTransferDirection = 'incoming' | 'outgoing' | 'issuance' | 'other';

export interface RgbTransferView {
  id: string;
  asset: AssetId | null;
  contractId: string | null;
  direction: RgbTransferDirection;
  status: RgbTransferStatus;
  amount: bigint;
  txid: string | null;
  /** Unix ms. */
  createdAt: number;
  /** Unix ms; set for open receives. */
  expiresAt: number | null;
  invoice: string | null;
}

export interface RgbBtcTransactionView {
  txid: string;
  kind: string;
  /** Net effect on the wallet in sats (received - sent). */
  netSats: bigint;
  feeSats: bigint;
  confirmedAt: number | null;
}

export interface RgbWalletOverview {
  network: RgbNetwork;
  btc: {
    /** Sats for fees and plain BTC sends. */
    vanilla: { settled: bigint; pending: bigint; spendable: bigint };
    /** Sats sitting under RGB allocations or reserved for them. */
    colored: { settled: bigint; pending: bigint; spendable: bigint };
  };
  utxos: RgbUtxoSummary;
  assets: RgbAssetBalanceView[];
  transfers: RgbTransferView[];
  btcTransactions: RgbBtcTransactionView[];
  lastSyncedAt: number;
}

export interface RgbInvoiceView {
  invoice: string;
  contractId: string | null;
  asset: AssetId | null;
  amount: bigint | null;
  expiresAt: number | null;
  network: string;
}

/** Rough virtual sizes used for fee estimates (taproot, typical input/output counts). */
export const SEND_VBYTES = { btc: 150n, asset: 250n } as const;
/** Sats a sender adds to the new output when paying a witness (non-blinded) RGB invoice. */
export const WITNESS_OUTPUT_SATS = 1_000n;

export interface RgbSendEstimate {
  kind: 'asset' | 'btc';
  asset: AssetId;
  amount: bigint;
  /** Estimated network fee in sats. */
  feeSats: bigint;
  /** Extra sats that go to the recipient's new output (witness invoices only). */
  witnessSats: bigint;
  /** Vanilla sats this send needs in total (amount for BTC sends + fee + witness sats). */
  btcRequired: bigint;
  btcAvailable: bigint;
  enoughBtc: boolean;
  enoughAsset: boolean;
}

export interface RgbSendResult {
  kind: 'asset' | 'btc';
  txid: string;
  proof: SettlementProof;
}

interface StoredIntent {
  quoteId: string;
  kind: 'asset' | 'btc';
  target: string;
  asset: AssetId;
  amount: string;
  recipientPubkey?: string;
  status: 'pending' | 'broadcast' | 'failed';
  txid?: string;
  createdAt: number;
}

const INTENTS_NS = 'rgb:payment-intents';
const SENT_PROOFS_NS = 'rgb:sent-proofs';
const OPEN_STATUSES: readonly RgbTransferStatus[] = [
  'WaitingCounterparty',
  'WaitingSafeHeight',
  'WaitingBroadcast',
  'WaitingConfirmations',
  'Initiated',
];

function directionOf(kind: string): RgbTransferDirection {
  if (kind === 'Send') return 'outgoing';
  if (kind === 'ReceiveBlind' || kind === 'ReceiveWitness') return 'incoming';
  if (kind === 'Issuance' || kind === 'Mint' || kind === 'Inflation') return 'issuance';
  return 'other';
}

function nonNegative(value: bigint): bigint {
  return value < 0n ? 0n : value;
}

/** Engine fee rates are decimal sat/vB; round up to a whole bigint before any fee math. */
export function feeRateToSatPerVb(feeRate: number): bigint {
  return Number.isFinite(feeRate) && feeRate > 1 ? BigInt(Math.ceil(feeRate)) : 1n;
}

function toMs(seconds: number | null | undefined): number | null {
  return seconds === null || seconds === undefined ? null : seconds * 1000;
}

let quoteCounter = 0;

/** Non-secret wallet ID: a domain-separated hash of the seed, never the seed itself. */
export function rgbWalletKey(seed: Uint8Array): string {
  const tag = utf8ToBytes('splitsats/rgb/wallet-key');
  const data = new Uint8Array(tag.length + seed.length);
  data.set(tag);
  data.set(seed, tag.length);
  return bytesToHex(sha256(data)).slice(0, 16);
}

export class RgbWallet implements WalletProtocol {
  readonly id = 'rgb' as const;
  readonly supportedAssets: readonly AssetDescriptor[];

  private engine: RgbEngine | null = null;
  private network: RgbNetwork = 'signet';
  private storage: StoragePort | null = null;
  private transport: PeerTransportPort | null = null;
  private unsubscribeTransport: (() => void) | null = null;
  private lastSyncedAt = 0;
  private readonly quotes = new Map<string, { quote: PaymentQuote; recipientPubkey: string }>();
  private readonly now: () => number;
  private readonly known: readonly RgbKnownAsset[];

  constructor(private readonly options: RgbWalletOptions) {
    this.now = options.now ?? Date.now;
    this.known = options.knownAssets ?? [];
    this.supportedAssets = [
      BTC_ASSET,
      ...this.known.map((k) => ({
        id: k.id,
        ticker: k.ticker,
        decimals: k.decimals,
        protocol: 'rgb' as const,
        contractId: k.contractId,
      })),
    ];
  }

  // ---------------------------------------------------------------- lifecycle

  async init(ctx: WalletProtocolInitContext): Promise<void> {
    if (this.engine) return;
    this.network = ctx.network;
    this.storage = ctx.storage;
    this.transport = ctx.transport ?? null;
    const engine = await this.options.createEngine({
      network: ctx.network,
      seed: ctx.seed,
      endpoints: resolveRgbEndpoints(ctx.customEndpoints),
      walletKey: rgbWalletKey(ctx.seed),
    });
    await engine.init();
    this.engine = engine;
    if (this.transport) {
      this.unsubscribeTransport = subscribeInboundConsignments(this.transport, ctx.storage);
    }
  }

  async dispose(): Promise<void> {
    this.unsubscribeTransport?.();
    this.unsubscribeTransport = null;
    this.quotes.clear();
    const engine = this.engine;
    this.engine = null;
    if (engine) await engine.destroy();
  }

  get isInitialized(): boolean {
    return this.engine !== null;
  }

  get bitcoinNetwork(): RgbNetwork {
    return this.network;
  }

  private requireEngine(): RgbEngine {
    if (!this.engine) throw new RgbWalletError('not-initialized', 'RGB wallet is not initialized');
    return this.engine;
  }

  private requireStorage(): StoragePort {
    if (!this.storage) throw new RgbWalletError('not-initialized', 'RGB wallet is not initialized');
    return this.storage;
  }

  // ---------------------------------------------------------------- assets

  private knownByContract(contractId: string): RgbKnownAsset | undefined {
    return this.known.find((k) => k.contractId === contractId);
  }

  /** App AssetId -> RGB contract ID (known IDs map through `knownAssets`, others are contract IDs). */
  contractIdFor(asset: AssetId): string | null {
    if (asset === 'BTC') return null;
    const known = this.known.find((k) => k.id === asset);
    if (known) return known.contractId;
    return asset.startsWith('rgb:') ? asset : null;
  }

  assetIdFor(contractId: string): AssetId {
    return this.knownByContract(contractId)?.id ?? contractId;
  }

  private async listEngineAssets(): Promise<RgbEngineAsset[]> {
    const list = await this.requireEngine().listAssets();
    return [...list.nia, ...(list.cfa ?? []), ...(list.ifa ?? [])];
  }

  private toAssetView(a: RgbEngineAsset): RgbAssetBalanceView {
    const known = this.knownByContract(a.assetId);
    const settled = fromEngineAmount(a.balance.settled, 'balance.settled');
    const future = fromEngineAmount(a.balance.future, 'balance.future');
    return {
      asset: known?.id ?? a.assetId,
      contractId: a.assetId,
      ticker: known?.ticker ?? a.ticker ?? a.name,
      name: a.name,
      precision: a.precision,
      verified: known !== undefined,
      settled,
      pending: nonNegative(future - settled),
      spendable: fromEngineAmount(a.balance.spendable, 'balance.spendable'),
    };
  }

  // ---------------------------------------------------------------- WalletProtocol

  async sync(): Promise<ProtocolHealthStatus> {
    const engine = this.requireEngine();
    const warnings: string[] = [];
    let synced = true;
    try {
      await engine.goOnline();
      await engine.syncWallet();
      await engine.refreshWallet();
      this.lastSyncedAt = this.now();
    } catch (err) {
      synced = false;
      warnings.push(`Could not reach the RGB indexer or proxy: ${(err as Error).message}`);
    }
    warnings.push(...(await this.collectWarnings()));
    return { protocol: 'rgb', synced, lastSyncedAt: this.lastSyncedAt, warnings };
  }

  private async collectWarnings(): Promise<string[]> {
    const engine = this.requireEngine();
    const warnings: string[] = [];
    const [transfers, unspents] = await Promise.all([
      engine.listTransfers(),
      engine.listUnspents({ skipSync: true }),
    ]);
    const nowSec = Math.floor(this.now() / 1000);
    const expiringSoon = transfers.filter(
      (t) =>
        t.status === 'WaitingCounterparty' &&
        directionOf(t.kind) === 'incoming' &&
        t.expiration !== undefined &&
        t.expiration - nowSec < 3600
    );
    if (expiringSoon.length > 0) {
      warnings.push(`${expiringSoon.length} RGB invoice(s) expire within the hour.`);
    }
    const waitingOut = transfers.filter(
      (t) => t.status === 'WaitingCounterparty' && directionOf(t.kind) === 'outgoing'
    );
    if (waitingOut.length > 0) {
      warnings.push(`${waitingOut.length} RGB send(s) are waiting for the recipient to accept.`);
    }
    const utxos = summarizeUnspents(unspents);
    const holdsAssets = utxos.occupiedColorable > 0;
    if (holdsAssets) {
      warnings.push(
        'RGB asset history lives on this device. Your seed restores the BTC, but the assets also need this wallet\u2019s data backup.'
      );
    }
    return warnings;
  }

  async getBalances(): Promise<AssetBalance[]> {
    const engine = this.requireEngine();
    const btc = await engine.getBtcBalance({ skipSync: true });
    const vanillaSettled = fromEngineAmount(btc.vanilla.settled);
    const coloredSettled = fromEngineAmount(btc.colored.settled);
    const vanillaFuture = fromEngineAmount(btc.vanilla.future);
    const coloredFuture = fromEngineAmount(btc.colored.future);
    const balances: AssetBalance[] = [
      {
        asset: 'BTC',
        confirmed: vanillaSettled + coloredSettled,
        pending: nonNegative(vanillaFuture + coloredFuture - vanillaSettled - coloredSettled),
        // Colored sats back RGB allocations; only vanilla sats are spendable as plain BTC.
        spendable: fromEngineAmount(btc.vanilla.spendable),
      },
    ];
    for (const a of await this.listEngineAssets()) {
      const view = this.toAssetView(a);
      balances.push({
        asset: view.asset,
        confirmed: view.settled,
        pending: view.pending,
        spendable: view.spendable,
      });
    }
    // Known assets the wallet has never touched still report a zero balance.
    for (const k of this.known) {
      if (!balances.some((b) => b.asset === k.id)) {
        balances.push({ asset: k.id, confirmed: 0n, pending: 0n, spendable: 0n });
      }
    }
    return balances;
  }

  async createReceiveEndpoint(params: {
    asset: AssetId;
    amount?: bigint;
    memo?: string;
  }): Promise<ReceiveEndpoint> {
    const engine = this.requireEngine();
    if (params.asset === 'BTC') {
      const address = await engine.getAddress();
      return { protocol: 'rgb', asset: 'BTC', uri: formatBip21(address, params.amount) };
    }
    const contractId = this.contractIdFor(params.asset);
    if (!contractId) {
      throw new RgbWalletError('unsupported-asset', `RGB wallet cannot receive ${params.asset}`);
    }
    const invoice = await this.createAssetInvoice({
      contractId,
      ...(params.amount !== undefined ? { amount: params.amount } : {}),
    });
    return {
      protocol: 'rgb',
      asset: params.asset,
      uri: invoice.invoice,
      ...(invoice.expiresAt !== null ? { expiresAt: invoice.expiresAt } : {}),
    };
  }

  async quotePayment(
    target: UnifiedReceivePayload,
    asset: AssetId,
    amount: bigint
  ): Promise<PaymentQuote | null> {
    if (amount <= 0n) return null;
    const endpoint = target.endpoints.find(
      (e) =>
        e.protocol === 'rgb' &&
        e.asset === asset &&
        (e.expiresAt === undefined || e.expiresAt > this.now())
    );
    if (!endpoint) return null;
    const destination = parseRgbDestination(endpoint.uri, this.network);
    if (destination.kind === 'unknown') return null;
    if (asset === 'BTC' && destination.kind !== 'btc-address') return null;
    if (asset !== 'BTC' && destination.kind !== 'rgb-invoice') return null;

    const feeRate = await this.estimateFeeRate();
    const quote: PaymentQuote = {
      id: `rgb-q-${this.now()}-${++quoteCounter}`,
      sourceProtocol: 'rgb',
      targetProtocol: 'rgb',
      asset,
      amount,
      // On-chain fee in sats for a ~2-in/3-out taproot tx; paid from vanilla BTC.
      estimatedFee: feeRateToSatPerVb(feeRate) * (asset === 'BTC' ? SEND_VBYTES.btc : SEND_VBYTES.asset),
      routeType: 'direct',
      expiresAt: Math.min(endpoint.expiresAt ?? Number.MAX_SAFE_INTEGER, this.now() + 10 * 60_000),
      rawTargetUri: endpoint.uri,
    };
    this.quotes.set(quote.id, { quote, recipientPubkey: target.recipientPubkey });
    return quote;
  }

  async executePayment(quote: PaymentQuote): Promise<SettlementProof> {
    const entry = this.quotes.get(quote.id);
    if (!entry) throw new RgbWalletError('unknown-quote', 'Quote not found or already used');
    if (entry.quote.expiresAt <= this.now()) {
      this.quotes.delete(quote.id);
      throw new RgbWalletError('unknown-quote', 'Quote expired; request a new one');
    }
    this.quotes.delete(quote.id);
    const result = await this.sendToDestination(
      parseRgbDestination(quote.rawTargetUri, this.network),
      quote.asset,
      quote.amount,
      { quoteId: quote.id, recipientPubkey: entry.recipientPubkey }
    );
    return result.proof;
  }

  async verifyProof(proof: SettlementProof): Promise<boolean> {
    if (proof.protocol !== 'rgb') return false;
    const engine = this.requireEngine();
    const [txid, consignmentHash] = proof.proofValue.split(':', 2);
    if (!txid) return false;

    if (proof.asset === 'BTC') {
      const txs = await engine.listTransactions({ skipSync: true });
      const tx = txs.find((t) => t.txid === txid);
      if (!tx) return false;
      const net = fromEngineAmount(tx.received) - fromEngineAmount(tx.sent);
      // Receiver sees +amount; sender sees -(amount + fee).
      return net === proof.amount || -net >= proof.amount;
    }

    const contractId = this.contractIdFor(proof.asset);
    if (!contractId) return false;
    const transfers = await engine.listTransfers(contractId);
    const match = transfers.find((t) => t.txid === txid && t.status !== 'Failed');
    if (!match) return false;
    if (directionOf(match.kind) === 'outgoing') {
      if (!consignmentHash) return true;
      const sent = await this.requireStorage().get(SENT_PROOFS_NS, txid);
      return sent === null || sent === consignmentHash;
    }
    const received = match.assignments.reduce((sum, a) => sum + fromEngineAssignment(a), 0n);
    return received === proof.amount;
  }

  async getEmergencyExitPlan(): Promise<EmergencyExitPlan> {
    return {
      protocol: 'rgb',
      supported: true,
      summary:
        'RGB assets live directly on Bitcoin UTXOs you control: there is no operator to exit from. ' +
        'Your seed recovers the BTC. RGB balances also need this wallet\u2019s local transfer history ' +
        '(consignments), so keep a wallet data backup; copies of the consignments you send are also ' +
        'delivered to your recipients over Nostr.',
    };
  }

  // ---------------------------------------------------------------- RGB-specific API (used by app-state)

  private async estimateFeeRate(): Promise<number> {
    try {
      const { feeRate } = await this.requireEngine().estimateFeeRate(this.options.feeTargetBlocks ?? 6);
      return Number.isFinite(feeRate) && feeRate >= 1 ? feeRate : 1;
    } catch {
      return 2;
    }
  }

  async getBtcAddress(): Promise<string> {
    return this.requireEngine().getAddress();
  }

  async getOverview(options?: { skipSync?: boolean }): Promise<RgbWalletOverview> {
    const engine = this.requireEngine();
    if (!options?.skipSync) {
      await engine.syncWallet();
      await engine.refreshWallet();
      this.lastSyncedAt = this.now();
    }
    const [btc, unspents, assets, transfers, txs] = await Promise.all([
      engine.getBtcBalance({ skipSync: true }),
      engine.listUnspents({ skipSync: true }),
      this.listEngineAssets(),
      engine.listTransfers(),
      engine.listTransactions({ skipSync: true }),
    ]);
    const balanceView = (b: { settled: number; future: number; spendable: number }) => {
      const settled = fromEngineAmount(b.settled);
      return {
        settled,
        pending: nonNegative(fromEngineAmount(b.future) - settled),
        spendable: fromEngineAmount(b.spendable),
      };
    };
    return {
      network: this.network,
      btc: { vanilla: balanceView(btc.vanilla), colored: balanceView(btc.colored) },
      utxos: summarizeUnspents(unspents),
      assets: this.withKnownAssets(assets.map((a) => this.toAssetView(a))),
      transfers: await this.toTransferViews(transfers),
      btcTransactions: txs
        .filter((t) => t.transactionType !== 'RgbSend')
        .map((t) => ({
          txid: t.txid,
          kind: t.transactionType,
          netSats: fromEngineAmount(t.received) - fromEngineAmount(t.sent),
          feeSats: fromEngineAmount(t.fee),
          confirmedAt: toMs(t.confirmationTime?.timestamp),
        }))
        .sort((a, b) => (b.confirmedAt ?? Infinity) - (a.confirmedAt ?? Infinity)),
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  /** Known assets the wallet has never held still get a (zero) row, so the UI can receive them. */
  private withKnownAssets(views: RgbAssetBalanceView[]): RgbAssetBalanceView[] {
    const missing = this.known
      .filter((k) => !views.some((v) => v.contractId === k.contractId))
      .map((k) => ({
        asset: k.id,
        contractId: k.contractId,
        ticker: k.ticker,
        name: k.ticker,
        precision: k.decimals,
        verified: true,
        settled: 0n,
        pending: 0n,
        spendable: 0n,
      }));
    return [...missing, ...views];
  }

  private async toTransferViews(all: RgbEngineTransfer[]): Promise<RgbTransferView[]> {
    // listTransfers() without an asset returns every asset's transfers on rgb-lib; fetch per
    // asset as well so the contract ID is known for each row.
    const engine = this.requireEngine();
    const byIdx = new Map<number, string>();
    for (const asset of await this.listEngineAssets()) {
      for (const t of await engine.listTransfers(asset.assetId)) byIdx.set(t.idx, asset.assetId);
    }
    return all
      .filter((t) => t.kind !== 'Issuance' || t.assignments.length > 0)
      .map((t) => {
        const contractId = byIdx.get(t.idx) ?? null;
        const assigned = t.assignments.reduce((sum, a) => sum + fromEngineAssignment(a), 0n);
        const amount = assigned > 0n ? assigned : fromEngineAssignment(t.requestedAssignment);
        return {
          id: `${t.batchTransferIdx}:${t.idx}`,
          asset: contractId ? this.assetIdFor(contractId) : null,
          contractId,
          direction: directionOf(t.kind),
          status: t.status,
          amount,
          txid: t.txid ?? null,
          createdAt: t.createdAt * 1000,
          expiresAt: toMs(t.expiration),
          invoice: t.invoiceString ?? null,
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Asset invoice. Uses a blinded receive when a free colored UTXO exists (most private), and a
   * witness receive otherwise, which needs no UTXO preparation: the sender adds the output.
   */
  async createAssetInvoice(params: {
    contractId?: string;
    amount?: bigint;
  }): Promise<RgbInvoiceView> {
    const engine = this.requireEngine();
    const unspents = await engine.listUnspents({ skipSync: true });
    const { freeColorable } = summarizeUnspents(unspents);
    const request = {
      ...(params.contractId ? { assetId: params.contractId } : {}),
      ...(params.amount !== undefined && params.amount > 0n
        ? { amount: toEngineAmount(params.amount) }
        : {}),
      minConfirmations: 1,
      durationSeconds: this.options.invoiceDurationSeconds ?? 86_400,
    };
    const receive =
      freeColorable > 0 ? await engine.blindReceive(request) : await engine.witnessReceive(request);
    return {
      invoice: receive.invoice,
      contractId: params.contractId ?? null,
      asset: params.contractId ? this.assetIdFor(params.contractId) : null,
      amount: params.amount ?? null,
      expiresAt: toMs(receive.expirationTimestamp),
      network: this.network,
    };
  }

  async decodeInvoice(invoice: string): Promise<RgbInvoiceView> {
    const data = await this.requireEngine().decodeRGBInvoice({ invoice });
    const amount = fromEngineAssignment(data.assignment);
    return {
      invoice,
      contractId: data.assetId ?? null,
      asset: data.assetId ? this.assetIdFor(data.assetId) : null,
      amount: amount > 0n ? amount : null,
      expiresAt: toMs(data.expirationTimestamp),
      network: data.network,
    };
  }

  /** Creates colored UTXOs from vanilla BTC so blinded invoices can be issued. Returns how many. */
  async prepareUtxos(params?: { num?: number; size?: number }): Promise<number> {
    const feeRate = await this.estimateFeeRate();
    return this.requireEngine().createUtxos({
      upTo: true,
      num: params?.num ?? DEFAULT_UTXO_PREP.num,
      size: params?.size ?? DEFAULT_UTXO_PREP.size,
      feeRate,
    });
  }

  /**
   * Direct send from the wallet screen: an RGB invoice (asset) or a Bitcoin address (BTC).
   * For an asset invoice that fixes its own amount, `amount` may be omitted.
   */
  private async resolveSend(params: {
    destination: string;
    amount?: bigint;
    asset?: AssetId;
  }): Promise<{ destination: Exclude<RgbDestination, { kind: 'unknown' }>; asset: AssetId; amount: bigint }> {
    const destination = parseRgbDestination(params.destination, this.network);
    if (destination.kind === 'unknown') {
      throw new RgbWalletError(
        'invalid-destination',
        `Not an RGB invoice or a ${this.network} Bitcoin address`
      );
    }
    if (destination.kind === 'btc-address') {
      const amount = params.amount ?? destination.amountSats;
      if (amount === undefined || amount <= 0n) {
        throw new RgbWalletError('amount-required', 'Enter an amount in sats');
      }
      return { destination, asset: 'BTC', amount };
    }
    const decoded = await this.decodeInvoice(destination.invoice);
    const contractId = decoded.contractId ?? (params.asset ? this.contractIdFor(params.asset) : null);
    if (!contractId) {
      throw new RgbWalletError('unsupported-asset', 'Choose which RGB asset to send');
    }
    const amount = decoded.amount ?? params.amount;
    if (amount === undefined || amount <= 0n) {
      throw new RgbWalletError('amount-required', 'Enter an amount to send');
    }
    return { destination, asset: this.assetIdFor(contractId), amount };
  }

  private async isWitnessInvoice(invoice: string): Promise<boolean> {
    const data = await this.requireEngine().decodeRGBInvoice({ invoice });
    return data.recipientId.startsWith('wvout:');
  }

  private async estimateFor(
    destination: Exclude<RgbDestination, { kind: 'unknown' }>,
    asset: AssetId,
    amount: bigint
  ): Promise<RgbSendEstimate & { feeRate: bigint }> {
    const feeRate = feeRateToSatPerVb(await this.estimateFeeRate());
    const isBtc = destination.kind === 'btc-address';
    const witnessSats =
      !isBtc && (await this.isWitnessInvoice(destination.invoice)) ? WITNESS_OUTPUT_SATS : 0n;
    const feeSats = feeRate * (isBtc ? SEND_VBYTES.btc : SEND_VBYTES.asset);
    const balances = await this.getBalances();
    const btcAvailable = balances.find((b) => b.asset === 'BTC')?.spendable ?? 0n;
    const assetSpendable = balances.find((b) => b.asset === asset)?.spendable ?? 0n;
    const btcRequired = feeSats + witnessSats + (isBtc ? amount : 0n);
    return {
      kind: isBtc ? 'btc' : 'asset',
      asset,
      amount,
      feeSats,
      witnessSats,
      btcRequired,
      btcAvailable,
      enoughBtc: btcAvailable >= btcRequired,
      enoughAsset: isBtc || assetSpendable >= amount,
      feeRate,
    };
  }

  /** Fee and balance check for the review step, without sending anything. */
  async estimateSend(params: { destination: string; amount?: bigint; asset?: AssetId }): Promise<RgbSendEstimate> {
    const { destination, asset, amount } = await this.resolveSend(params);
    const { feeRate: _feeRate, ...estimate } = await this.estimateFor(destination, asset, amount);
    return estimate;
  }

  /**
   * Direct send from the wallet screen: an RGB invoice (asset) or a Bitcoin address (BTC).
   * For an asset invoice that fixes its own amount, `amount` may be omitted.
   */
  async send(params: { destination: string; amount?: bigint; asset?: AssetId }): Promise<RgbSendResult> {
    const { destination, asset, amount } = await this.resolveSend(params);
    return this.sendToDestination(destination, asset, amount, {});
  }

  private async sendToDestination(
    destination: RgbDestination,
    asset: AssetId,
    amount: bigint,
    meta: { quoteId?: string; recipientPubkey?: string }
  ): Promise<RgbSendResult> {
    const engine = this.requireEngine();
    const storage = this.requireStorage();
    if (destination.kind === 'unknown') {
      throw new RgbWalletError('invalid-destination', 'Unrecognized destination');
    }
    const estimate = await this.estimateFor(destination, asset, amount);
    if (!estimate.enoughAsset || (destination.kind === 'btc-address' && estimate.btcAvailable < amount)) {
      throw new RgbWalletError('insufficient-funds', 'Not enough spendable balance');
    }
    if (!estimate.enoughBtc) {
      throw new RgbWalletError(
        'needs-btc-for-fee',
        `Add a little BTC for the network fee (needs about ${estimate.btcRequired} sats)`
      );
    }
    const feeRate = Number(estimate.feeRate);

    const quoteId = meta.quoteId ?? `rgb-direct-${this.now()}-${++quoteCounter}`;
    const intent: StoredIntent = {
      quoteId,
      kind: destination.kind === 'btc-address' ? 'btc' : 'asset',
      target: destination.kind === 'btc-address' ? destination.address : destination.invoice,
      asset,
      amount: amount.toString(),
      ...(meta.recipientPubkey ? { recipientPubkey: meta.recipientPubkey } : {}),
      status: 'pending',
      createdAt: this.now(),
    };
    // AGENTS.md 3.4: persist the outbound intent before anything is broadcast.
    await storage.set(INTENTS_NS, quoteId, JSON.stringify(intent));

    try {
      if (destination.kind === 'btc-address') {
        const txid = await engine.sendBtc({
          address: destination.address,
          amount: toEngineAmount(amount),
          feeRate,
        });
        await storage.set(INTENTS_NS, quoteId, JSON.stringify({ ...intent, status: 'broadcast', txid }));
        return {
          kind: 'btc',
          txid,
          proof: {
            protocol: 'rgb',
            asset: 'BTC',
            amount,
            proofType: 'txid',
            proofValue: txid,
            timestamp: this.now(),
          },
        };
      }

      const contractId = this.contractIdFor(asset);
      if (!contractId) throw new RgbWalletError('unsupported-asset', `Cannot send ${asset}`);
      const { txid } = await engine.onchainSend({
        invoice: destination.invoice,
        assetId: contractId,
        amount: toEngineAmount(amount),
        feeRate,
        ...(estimate.witnessSats > 0n
          ? { witnessData: { amountSat: toEngineAmount(estimate.witnessSats) } }
          : {}),
      });
      await storage.set(INTENTS_NS, quoteId, JSON.stringify({ ...intent, status: 'broadcast', txid }));

      let consignmentHash: string | null = null;
      if (engine.getConsignment) {
        try {
          const consignment = await engine.getConsignment(contractId, txid);
          consignmentHash = hashConsignment(consignment);
          await storage.set(SENT_PROOFS_NS, txid, consignmentHash);
          if (this.transport && meta.recipientPubkey) {
            await mirrorConsignment(this.transport, meta.recipientPubkey, {
              v: 1,
              txid,
              assetId: contractId,
              consignment,
            });
          }
        } catch {
          // The proxy delivery already happened inside rgb-lib; the mirror is best-effort.
        }
      }

      return {
        kind: 'asset',
        txid,
        proof: {
          protocol: 'rgb',
          asset,
          amount,
          proofType: consignmentHash ? 'rgb-consignment' : 'txid',
          proofValue: consignmentHash ? `${txid}:${consignmentHash}` : txid,
          timestamp: this.now(),
        },
      };
    } catch (err) {
      await storage.set(INTENTS_NS, quoteId, JSON.stringify({ ...intent, status: 'failed' }));
      throw err;
    }
  }

  /** Cancels open receives/sends still waiting on the counterparty. */
  async cancelTransfer(batchTransferIdx: number): Promise<boolean> {
    return this.requireEngine().failTransfers({ batchTransferIdx });
  }

  /** Transfers still in flight (handy for polling while a send or receive settles). */
  hasOpenTransfers(overview: RgbWalletOverview): boolean {
    return overview.transfers.some((t) => OPEN_STATUSES.includes(t.status));
  }
}

export function createRgbWallet(options: RgbWalletOptions): RgbWallet {
  return new RgbWallet(options);
}
