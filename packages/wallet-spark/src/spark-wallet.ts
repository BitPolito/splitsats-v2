/**
 * @splitsats/wallet-spark — SparkWallet Implementation (Dev 4)
 *
 * Concrete WalletProtocol over an injected Spark engine (`SparkEngine`):
 * - Instant BTC between Spark wallets, Lightning send and receive, and Bitcoin deposits and
 *   withdrawals through the Spark service provider.
 * - Payment intent is written to StoragePort before anything is sent, under the transfer ID the
 *   operators commit at most once, so a lost answer never turns into a double payment.
 * - The pre-signed unilateral exit transactions are saved whenever the wallet's leaves change.
 */

import type {
  AssetBalance,
  AssetDescriptor,
  AssetId,
  EmergencyExitPlan,
  PaymentQuote,
  ProtocolHealthStatus,
  ReceiveEndpoint,
  SettlementProof,
  StoragePort,
  UnifiedReceivePayload,
  WalletProtocol,
  WalletProtocolInitContext,
} from '@splitsats/wallet-contract';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from '@noble/hashes/utils';
import { parseSparkDestination } from './destination.js';
import {
  resolveSparkEndpoints,
  SparkEngineError,
  type SparkDepositQuote,
  type SparkEngine,
  type SparkEngineDeposit,
  type SparkEngineFactory,
  type SparkEngineTransfer,
  type SparkLightningInvoice,
  type SparkNetwork,
  type SparkSendReceipt,
  type SparkWithdrawalQuote,
} from './engine.js';
import { loadExitKit, refreshExitKit } from './exit-monitor.js';
import { PaymentIntentStore, type SparkPaymentIntent, type SparkRail } from './payment-intents.js';
import { toTokenView, type SparkKnownToken, type SparkTokenView } from './tokens.js';

export const SPARK_BTC_ASSET: AssetDescriptor = {
  id: 'BTC',
  ticker: 'BTC',
  decimals: 8,
  protocol: 'spark',
};

export interface SparkWalletOptions {
  createEngine: SparkEngineFactory;
  /** Tokens recognized by identifier. Anything else is listed under its identifier. */
  knownTokens?: readonly SparkKnownToken[];
  /** Seconds an invoice stays payable (default 24h). */
  invoiceExpirySeconds?: number;
  /** How long `executePayment` waits for a Lightning payment to settle (default 45s). */
  settleTimeoutMs?: number;
  settlePollMs?: number;
  now?: () => number;
}

export type SparkErrorCode =
  | 'not-initialized'
  | 'unsupported-network'
  | 'unsupported-asset'
  | 'invalid-destination'
  | 'amount-required'
  | 'expired'
  | 'insufficient-funds'
  | 'fee-changed'
  | 'already-in-progress'
  | 'rejected'
  | 'outcome-unknown'
  | 'payment-pending'
  | 'unavailable'
  | 'unknown-quote';

export class SparkWalletError extends Error {
  constructor(
    readonly code: SparkErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'SparkWalletError';
  }
}

/** A destination the wallet can pay, with whatever terms it carries. */
export type SparkDestination =
  | { kind: 'spark-address'; address: string }
  | {
      kind: 'spark-invoice';
      address: string;
      amountSats: bigint | null;
      memo: string | null;
      expiresAt: number | null;
    }
  | {
      kind: 'lightning';
      invoice: string;
      paymentHash: string;
      amountSats: bigint | null;
      memo: string | null;
      expiresAt: number;
    }
  | { kind: 'bitcoin'; address: string; amountSats: bigint | null }
  | { kind: 'unknown'; reason: 'unrecognized' | 'wrong-network' | 'token-invoice' };

export interface SparkSendEstimate {
  rail: SparkRail;
  amountSats: bigint;
  /** Most this send can cost in fees; pass it back to `send` as `maxFeeSats`. */
  feeSats: bigint;
  totalSats: bigint;
  availableSats: bigint;
  enough: boolean;
}

export interface SparkSendResult {
  id: string;
  rail: SparkRail;
  amountSats: bigint;
  /** False while a Lightning payment or withdrawal is still travelling. */
  settled: boolean;
  transferId: string;
  preimage: string | null;
  txid: string | null;
}

export interface SparkOpenPayment {
  id: string;
  rail: SparkRail;
  target: string;
  amountSats: bigint;
  createdAt: number;
  /** `in-flight` needs nothing but time; `unknown` must be settled before paying again. */
  state: 'in-flight' | 'unknown';
  /** Retrying uses the same transfer ID, so it cannot pay twice. Withdrawals cannot be retried. */
  canRetry: boolean;
}

export interface SparkWalletOverview {
  network: SparkNetwork;
  sparkAddress: string;
  btc: { available: bigint; owned: bigint; incoming: bigint };
  tokens: SparkTokenView[];
  transfers: SparkEngineTransfer[];
  deposits: SparkEngineDeposit[];
  openPayments: SparkOpenPayment[];
  /** When the unilateral exit transactions were last saved; null when there are none. */
  exitKitSavedAt: number | null;
  lastSyncedAt: number;
}

const INVOICES_NS = 'spark:lightning-invoices';
const TRANSFER_LIMIT = 50;
const QUOTE_TTL_MS = 5 * 60_000;

let localIdCounter = 0;

/** Keeps each seed's and network's records apart. The key is a hash, never the seed itself. */
function scopeStorage(storage: StoragePort, network: SparkNetwork, seed: Uint8Array): StoragePort {
  const key = bytesToHex(sha256(concatBytes(utf8ToBytes('splitsats/spark/wallet-key'), seed))).slice(0, 16);
  const scoped = (namespace: string) => `${namespace}:${network}:${key}`;
  return {
    get: (ns, k) => storage.get(scoped(ns), k),
    set: (ns, k, v) => storage.set(scoped(ns), k, v),
    delete: (ns, k) => storage.delete(scoped(ns), k),
    list: (ns) => storage.list(scoped(ns)),
  };
}

export class SparkWallet implements WalletProtocol {
  readonly id = 'spark' as const;
  readonly supportedAssets: readonly AssetDescriptor[] = [SPARK_BTC_ASSET];

  private engine: SparkEngine | null = null;
  private storage: StoragePort | null = null;
  private intents: PaymentIntentStore | null = null;
  private network: SparkNetwork = 'regtest';
  private lastSyncedAt = 0;
  private readonly quotes = new Map<string, PaymentQuote>();
  /** Sends running right now; reconciliation leaves them alone. */
  private readonly active = new Set<string>();
  /** Spark invoices this wallet issued since it was opened. */
  private readonly issuedSparkInvoices = new Set<string>();
  private readonly now: () => number;

  constructor(private readonly options: SparkWalletOptions) {
    this.now = options.now ?? Date.now;
  }

  // ---------------------------------------------------------------- lifecycle

  async init(ctx: WalletProtocolInitContext): Promise<void> {
    if (this.engine) return;
    if (ctx.network !== 'mainnet' && ctx.network !== 'regtest') {
      throw new SparkWalletError('unsupported-network', `Spark does not run on ${ctx.network}`);
    }
    const storage = scopeStorage(ctx.storage, ctx.network, ctx.seed);
    const engine = await this.options.createEngine({
      network: ctx.network,
      seed: ctx.seed,
      endpoints: resolveSparkEndpoints(ctx.customEndpoints),
    });
    await this.call(() => engine.init());
    this.network = ctx.network;
    this.storage = storage;
    this.intents = new PaymentIntentStore(storage);
    this.engine = engine;
  }

  async dispose(): Promise<void> {
    const engine = this.engine;
    this.engine = null;
    this.quotes.clear();
    if (engine) await engine.destroy();
  }

  get isInitialized(): boolean {
    return this.engine !== null;
  }

  private require(): { engine: SparkEngine; storage: StoragePort; intents: PaymentIntentStore } {
    if (!this.engine || !this.storage || !this.intents) {
      throw new SparkWalletError('not-initialized', 'Spark wallet is not initialized');
    }
    return { engine: this.engine, storage: this.storage, intents: this.intents };
  }

  /** Turns engine failures into wallet errors; anything unexpected passes through. */
  private async call<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (err) {
      if (err instanceof SparkEngineError) throw new SparkWalletError(err.code, err.message);
      throw err;
    }
  }

  // ---------------------------------------------------------------- WalletProtocol

  async sync(): Promise<ProtocolHealthStatus> {
    const { engine, storage } = this.require();
    const warnings: string[] = [];
    let synced = true;
    try {
      await engine.sync();
      this.lastSyncedAt = this.now();
    } catch {
      synced = false;
      warnings.push('Could not reach the Spark operators. Balances may be out of date.');
    }
    if (synced) {
      await this.reconcilePayments();
      try {
        await refreshExitKit(engine, storage, this.network, this.now());
      } catch {
        warnings.push('The emergency exit transactions could not be saved. Sync again to retry.');
      }
      try {
        const waiting = (await engine.listDeposits()).filter((d) => d.confirmed).length;
        if (waiting > 0) warnings.push(`${waiting} Bitcoin deposit(s) are ready to claim.`);
      } catch {
        warnings.push('Could not check for Bitcoin deposits.');
      }
    }
    const unknown = (await this.listOpenPayments()).filter((p) => p.state === 'unknown').length;
    if (unknown > 0) {
      warnings.push(`${unknown} payment(s) have no clear result yet. Settle them before paying again.`);
    }
    return { protocol: 'spark', synced, lastSyncedAt: this.lastSyncedAt, warnings };
  }

  async getBalances(): Promise<AssetBalance[]> {
    const { engine } = this.require();
    const balance = await this.call(() => engine.getBalance());
    return [
      {
        asset: 'BTC',
        confirmed: balance.owned,
        pending: balance.incoming,
        spendable: balance.available,
      },
      ...this.tokenViews(balance.tokens).map((t) => ({
        asset: t.asset,
        confirmed: t.owned,
        pending: 0n,
        // Token sends are not supported yet, so none of it is spendable from this wallet.
        spendable: 0n,
      })),
    ];
  }

  async createReceiveEndpoint(params: {
    asset: AssetId;
    amount?: bigint;
    memo?: string;
  }): Promise<ReceiveEndpoint> {
    const { engine } = this.require();
    if (params.asset !== 'BTC') {
      throw new SparkWalletError('unsupported-asset', `Spark wallet cannot receive ${params.asset}`);
    }
    // A bare address never expires and works while this device is offline.
    if (params.amount === undefined && params.memo === undefined) {
      return { protocol: 'spark', asset: 'BTC', uri: await this.call(() => engine.getSparkAddress()) };
    }
    const expiresAt = this.now() + this.invoiceExpirySeconds * 1000;
    const uri = await this.call(() =>
      engine.createSparkInvoice({
        ...(params.amount !== undefined ? { amountSats: params.amount } : {}),
        ...(params.memo !== undefined ? { memo: params.memo } : {}),
        expiresAt,
      })
    );
    this.issuedSparkInvoices.add(uri);
    return { protocol: 'spark', asset: 'BTC', uri, expiresAt };
  }

  async quotePayment(
    target: UnifiedReceivePayload,
    asset: AssetId,
    amount: bigint
  ): Promise<PaymentQuote | null> {
    this.require();
    if (asset !== 'BTC' || amount <= 0n) return null;
    // Spark to Spark is free and instant; Lightning is the bridge to everyone else.
    for (const protocol of ['spark', 'lightning'] as const) {
      for (const endpoint of target.endpoints) {
        if (endpoint.protocol !== protocol || endpoint.asset !== 'BTC') continue;
        if (endpoint.expiresAt !== undefined && endpoint.expiresAt <= this.now()) continue;
        const quote = await this.quoteEndpoint(endpoint, protocol, amount);
        if (quote) {
          this.quotes.set(quote.id, quote);
          return quote;
        }
      }
    }
    return null;
  }

  private async quoteEndpoint(
    endpoint: ReceiveEndpoint,
    protocol: 'spark' | 'lightning',
    amount: bigint
  ): Promise<PaymentQuote | null> {
    const destination = this.inspectDestination(endpoint.uri);
    const isLightning = destination.kind === 'lightning';
    if (isLightning !== (protocol === 'lightning')) return null;
    if (destination.kind === 'unknown' || destination.kind === 'bitcoin') return null;
    const fixed = destination.kind === 'spark-address' ? null : destination.amountSats;
    if (fixed !== null && fixed !== amount) return null;
    const expiresAt = destination.kind === 'spark-address' ? null : destination.expiresAt;
    if (expiresAt !== null && expiresAt <= this.now()) return null;
    let feeSats: bigint;
    try {
      feeSats = (await this.estimateFor(destination, amount)).feeSats;
    } catch {
      return null;
    }
    return {
      id: this.localId('quote'),
      sourceProtocol: 'spark',
      targetProtocol: protocol,
      asset: 'BTC',
      amount,
      estimatedFee: feeSats,
      routeType: isLightning ? 'lightning-bridge' : 'direct',
      expiresAt: Math.min(expiresAt ?? Number.MAX_SAFE_INTEGER, this.now() + QUOTE_TTL_MS),
      rawTargetUri: endpoint.uri,
    };
  }

  async executePayment(quote: PaymentQuote): Promise<SettlementProof> {
    const known = this.quotes.get(quote.id);
    this.quotes.delete(quote.id);
    if (!known) throw new SparkWalletError('unknown-quote', 'Quote not found or already used');
    if (known.expiresAt <= this.now()) {
      throw new SparkWalletError('unknown-quote', 'Quote expired; request a new one');
    }
    const sent = await this.send({
      destination: known.rawTargetUri,
      amountSats: known.amount,
      maxFeeSats: known.estimatedFee,
    });
    const proof = (proofType: SettlementProof['proofType'], proofValue: string): SettlementProof => ({
      protocol: known.targetProtocol,
      asset: 'BTC',
      amount: known.amount,
      proofType,
      proofValue,
      timestamp: this.now(),
    });
    if (sent.rail === 'spark') return proof('spark-transfer', sent.transferId);
    return proof('preimage', sent.preimage ?? (await this.waitForPreimage(sent)));
  }

  /** A Lightning payment is only proof once the payee released the preimage. */
  private async waitForPreimage(sent: SparkSendResult): Promise<string> {
    const deadline = Date.now() + (this.options.settleTimeoutMs ?? 45_000);
    while (this.engine && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, this.options.settlePollMs ?? 1_500));
      const transfer = await this.engine?.getTransfer(sent.transferId).catch(() => null);
      if (transfer?.status === 'failed') {
        await this.reconcilePayments();
        throw new SparkWalletError('rejected', 'The Lightning payment failed and was refunded');
      }
      if (transfer?.preimage) {
        await this.reconcilePayments();
        return transfer.preimage;
      }
    }
    throw new SparkWalletError(
      'payment-pending',
      'The Lightning payment is still on its way. Check again before paying another time.'
    );
  }

  async verifyProof(proof: SettlementProof): Promise<boolean> {
    const { engine, storage, intents } = this.require();
    if (proof.asset !== 'BTC') return false;
    if (proof.proofType === 'spark-transfer' && proof.protocol === 'spark') {
      const transfer = await engine.getTransfer(proof.proofValue).catch(() => null);
      return transfer !== null && transfer.status === 'completed' && transfer.amountSats === proof.amount;
    }
    if (proof.proofType === 'preimage' && /^[0-9a-f]{64}$/i.test(proof.proofValue)) {
      const paymentHash = bytesToHex(sha256(hexToBytes(proof.proofValue)));
      // Payee side: an invoice this wallet issued. Payer side: an invoice this wallet paid.
      if ((await storage.get(INVOICES_NS, paymentHash)) === proof.amount.toString()) return true;
      return (await intents.list()).some(
        (i) => i.paymentHash === paymentHash && i.amountSats === proof.amount
      );
    }
    return false;
  }

  async getEmergencyExitPlan(): Promise<EmergencyExitPlan> {
    const { engine, storage } = this.require();
    // Best effort: the saved kit is what counts when the operators are unreachable.
    await refreshExitKit(engine, storage, this.network, this.now()).catch(() => undefined);
    const kit = await loadExitKit(storage);
    const summary =
      'If the Spark operators stop responding, you can move your Bitcoin back on-chain without them. ' +
      'This device keeps pre-signed transactions for every part of your balance. Broadcasting them ' +
      'needs some on-chain Bitcoin for fees, and a timelock has to pass before you can spend the refund. ' +
      'Very small amounts may cost more in fees than they are worth.';
    if (!kit || kit.leafCount === 0) return { protocol: 'spark', supported: true, summary };
    return { protocol: 'spark', supported: true, summary, recoveryPayload: kit.payload };
  }

  // ---------------------------------------------------------------- Spark-specific API (used by app-state)

  private get invoiceExpirySeconds(): number {
    return this.options.invoiceExpirySeconds ?? 86_400;
  }

  private localId(prefix: string): string {
    localIdCounter += 1;
    return `spark-${prefix}-${this.now()}-${localIdCounter}`;
  }

  private tokenViews(tokens: Parameters<typeof toTokenView>[0][]): SparkTokenView[] {
    return tokens.map((t) => toTokenView(t, this.options.knownTokens ?? []));
  }

  async getOverview(options?: { skipSync?: boolean }): Promise<SparkWalletOverview> {
    const { engine, storage } = this.require();
    if (!options?.skipSync) {
      const health = await this.sync();
      if (!health.synced) {
        throw new SparkWalletError('unavailable', 'Could not reach the Spark network.');
      }
    }
    const [sparkAddress, balance, transfers, deposits, openPayments, kit] = await Promise.all([
      engine.getSparkAddress(),
      engine.getBalance(),
      engine.listTransfers(TRANSFER_LIMIT),
      // A deposit lookup that fails must not hide the balance.
      engine.listDeposits().catch((): SparkEngineDeposit[] => []),
      this.listOpenPayments(),
      loadExitKit(storage),
    ]).catch((err: unknown) => this.call(() => Promise.reject(err)));
    return {
      network: this.network,
      sparkAddress,
      btc: { available: balance.available, owned: balance.owned, incoming: balance.incoming },
      tokens: this.tokenViews(balance.tokens),
      transfers: [...transfers].sort((a, b) => b.createdAt - a.createdAt),
      deposits,
      openPayments,
      exitKitSavedAt: kit && kit.leafCount > 0 ? kit.savedAt : null,
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async getDepositAddress(): Promise<string> {
    return this.call(() => this.require().engine.getDepositAddress());
  }

  async createLightningInvoice(params: {
    amountSats: bigint;
    memo?: string;
  }): Promise<SparkLightningInvoice> {
    const { engine, storage } = this.require();
    if (params.amountSats <= 0n) {
      throw new SparkWalletError('amount-required', 'Enter an amount in sats');
    }
    const invoice = await this.call(() =>
      engine.createLightningInvoice({ ...params, expirySeconds: this.invoiceExpirySeconds })
    );
    await storage.set(INVOICES_NS, invoice.paymentHash, params.amountSats.toString());
    return invoice;
  }

  async quoteDeposit(deposit: { txid: string; vout: number }): Promise<SparkDepositQuote> {
    return this.call(() => this.require().engine.quoteDeposit(deposit));
  }

  async claimDeposit(quote: SparkDepositQuote): Promise<void> {
    await this.call(() => this.require().engine.claimDeposit(quote));
  }

  /** Reads a pasted or scanned destination without sending anything. */
  inspectDestination(raw: string): SparkDestination {
    const { engine } = this.require();
    const parsed = parseSparkDestination(raw, this.network);
    switch (parsed.kind) {
      case 'unknown':
        return parsed;
      case 'bitcoin':
        return { kind: 'bitcoin', address: parsed.address, amountSats: parsed.amountSats ?? null };
      case 'lightning':
        return {
          kind: 'lightning',
          invoice: parsed.invoice.invoice,
          paymentHash: parsed.invoice.paymentHash,
          amountSats: parsed.invoice.amountSats,
          memo: parsed.invoice.description,
          expiresAt: parsed.invoice.expiresAt,
        };
      case 'spark': {
        try {
          const info = engine.inspectSparkAddress(parsed.address);
          if (info.kind === 'token-invoice') return { kind: 'unknown', reason: 'token-invoice' };
          if (info.kind === 'address') return { kind: 'spark-address', address: parsed.address };
          return {
            kind: 'spark-invoice',
            address: parsed.address,
            amountSats: info.amountSats,
            memo: info.memo,
            expiresAt: info.expiresAt,
          };
        } catch {
          return { kind: 'unknown', reason: 'unrecognized' };
        }
      }
    }
  }

  /** True when paying this destination would only move money back to this wallet. */
  async isOwnDestination(destination: SparkDestination): Promise<boolean> {
    const { engine, storage } = this.require();
    switch (destination.kind) {
      case 'spark-address':
        return destination.address === (await this.call(() => engine.getSparkAddress()));
      case 'spark-invoice':
        return this.issuedSparkInvoices.has(destination.address);
      case 'lightning':
        return (await storage.get(INVOICES_NS, destination.paymentHash)) !== null;
      default:
        return false;
    }
  }

  private resolve(params: { destination: string; amountSats?: bigint }): {
    destination: Exclude<SparkDestination, { kind: 'unknown' }>;
    amountSats: bigint;
  } {
    const destination = this.inspectDestination(params.destination);
    if (destination.kind === 'unknown') {
      throw new SparkWalletError(
        'invalid-destination',
        destination.reason === 'wrong-network'
          ? `This is for a different network. Your wallet is on ${this.network}.`
          : destination.reason === 'token-invoice'
            ? 'This invoice asks for a Spark token. Only Bitcoin can be sent for now.'
            : 'Not a Spark address, Lightning invoice or Bitcoin address'
      );
    }
    if (
      (destination.kind === 'lightning' || destination.kind === 'spark-invoice') &&
      destination.expiresAt !== null &&
      destination.expiresAt <= this.now()
    ) {
      throw new SparkWalletError('expired', 'This invoice has expired. Ask for a new one.');
    }
    const requested = destination.kind === 'spark-address' ? null : destination.amountSats;
    // Invoices fix their amount. A Bitcoin URI only suggests one.
    const amountSats =
      destination.kind === 'bitcoin' ? (params.amountSats ?? requested) : (requested ?? params.amountSats);
    if (amountSats === null || amountSats === undefined || amountSats <= 0n) {
      throw new SparkWalletError('amount-required', 'Enter an amount in sats');
    }
    return { destination, amountSats };
  }

  private async estimateFor(
    destination: Exclude<SparkDestination, { kind: 'unknown' }>,
    amountSats: bigint
  ): Promise<SparkSendEstimate & { withdrawal: SparkWithdrawalQuote | null }> {
    const { engine } = this.require();
    const { available } = await this.call(() => engine.getBalance());
    let rail: SparkRail = 'spark';
    let feeSats = 0n;
    let withdrawal: SparkWithdrawalQuote | null = null;
    // Fee quotes need the balance to cover the amount, so skip them when it does not.
    if (destination.kind === 'lightning') {
      rail = 'lightning';
      feeSats = await this.call(() =>
        engine.estimateLightningFee({
          invoice: destination.invoice,
          ...(destination.amountSats === null ? { amountSats } : {}),
        })
      );
    } else if (destination.kind === 'bitcoin') {
      rail = 'bitcoin';
      if (available >= amountSats) {
        withdrawal = await this.call(() => engine.quoteWithdrawal({ address: destination.address, amountSats }));
        feeSats = withdrawal.feeSats;
      }
    }
    const totalSats = amountSats + feeSats;
    return {
      rail,
      amountSats,
      feeSats,
      totalSats,
      availableSats: available,
      enough: available >= totalSats,
      withdrawal,
    };
  }

  /** Fee and balance check for the review step, without sending anything. */
  async estimateSend(params: { destination: string; amountSats?: bigint }): Promise<SparkSendEstimate> {
    const { destination, amountSats } = this.resolve(params);
    const { withdrawal: _withdrawal, ...estimate } = await this.estimateFor(destination, amountSats);
    return estimate;
  }

  /** Largest amount this destination can be paid with the fee included; 0 when the fee is too high. */
  async estimateMax(params: { destination: string }): Promise<bigint> {
    const { available } = await this.call(() => this.require().engine.getBalance());
    if (available === 0n) return 0n;
    const { destination } = this.resolve({ ...params, amountSats: available });
    const full = await this.estimateFor(destination, available);
    const amount = available - full.feeSats;
    if (amount <= 0n) return 0n;
    // The fee can depend on the amount, so check it again for the smaller one.
    const { enough, totalSats } = await this.estimateFor(destination, amount);
    return enough ? amount : amount > totalSats - available ? amount - (totalSats - available) : 0n;
  }

  /**
   * Pays a Spark address or invoice, a Lightning invoice, or a Bitcoin address. `maxFeeSats` is the
   * fee the user agreed to; the send is refused when the fee has gone up since.
   */
  async send(params: {
    destination: string;
    amountSats?: bigint;
    maxFeeSats: bigint;
  }): Promise<SparkSendResult> {
    const { engine, intents } = this.require();
    const { destination, amountSats } = this.resolve(params);
    const target = destination.kind === 'lightning' ? destination.invoice : destination.address;
    const duplicate = (await intents.listOpen()).find((i) => i.target === target && i.amountSats === amountSats);
    if (duplicate || this.active.has(target)) {
      throw new SparkWalletError(
        'already-in-progress',
        'This same payment is already on its way. Check its result before paying again.'
      );
    }
    this.active.add(target);
    try {
      const estimate = await this.estimateFor(destination, amountSats);
      if (!estimate.enough) {
        throw new SparkWalletError('insufficient-funds', 'Not enough balance for this payment and its fee');
      }
      if (estimate.feeSats > params.maxFeeSats) {
        throw new SparkWalletError('fee-changed', 'The fee went up. Review the payment again.');
      }
      const isBitcoin = destination.kind === 'bitcoin';
      const intent: SparkPaymentIntent = {
        id: isBitcoin ? this.localId('withdrawal') : engine.newTransferId(),
        rail: estimate.rail,
        target,
        isInvoice: destination.kind === 'spark-invoice',
        amountSats,
        openAmount: destination.kind === 'lightning' && destination.amountSats === null,
        maxFeeSats: params.maxFeeSats,
        paymentHash: destination.kind === 'lightning' ? destination.paymentHash : null,
        transferId: null,
        status: 'pending',
        createdAt: this.now(),
      };
      return await this.execute(intent, estimate.withdrawal);
    } finally {
      this.active.delete(target);
    }
  }

  /**
   * Settles a payment whose result is unknown by sending it again under the same transfer ID. The
   * operators commit an ID at most once, so this either completes it or finds the original.
   */
  async retryPayment(id: string): Promise<SparkSendResult> {
    const intent = await this.require().intents.get(id);
    if (!intent || intent.rail === 'bitcoin' || (intent.status !== 'unknown' && intent.status !== 'pending')) {
      throw new SparkWalletError('rejected', 'This payment cannot be retried');
    }
    if (this.active.has(intent.target)) {
      throw new SparkWalletError('already-in-progress', 'This payment is already being sent');
    }
    this.active.add(intent.target);
    try {
      return await this.execute(intent, null, true);
    } finally {
      this.active.delete(intent.target);
    }
  }

  /** Drops a withdrawal with no clear result after the user checked it themselves. */
  async dismissPayment(id: string): Promise<void> {
    const { intents } = this.require();
    const intent = await intents.get(id);
    if (intent?.rail === 'bitcoin' && intent.status !== 'in-flight') {
      await intents.save({ ...intent, status: 'dismissed' });
    }
  }

  private async execute(
    intent: SparkPaymentIntent,
    withdrawal: SparkWithdrawalQuote | null,
    isRetry = false
  ): Promise<SparkSendResult> {
    const { intents } = this.require();
    // AGENTS.md 3.4: persist the outbound intent before anything is sent.
    await intents.save({ ...intent, status: 'pending' });
    let receipt: SparkSendReceipt;
    try {
      receipt = await this.dispatch(intent, withdrawal);
    } catch (err) {
      // Only a first attempt that was turned down is known to have sent nothing. A refused retry
      // says nothing about the original, and any other failure may have happened after the send.
      const notSent = !isRetry && err instanceof SparkEngineError && err.code === 'rejected';
      await intents.save({ ...intent, status: notSent ? 'failed' : 'unknown' });
      if (notSent) throw new SparkWalletError('rejected', err.message);
      throw new SparkWalletError(
        'outcome-unknown',
        'We could not confirm whether this payment went through. Do not pay again until it is settled.'
      );
    }
    await intents.save({
      ...intent,
      status: receipt.settled ? 'sent' : 'in-flight',
      transferId: receipt.transferId,
    });
    return { ...receipt, id: intent.id, rail: intent.rail, amountSats: intent.amountSats };
  }

  private dispatch(
    intent: SparkPaymentIntent,
    withdrawal: SparkWithdrawalQuote | null
  ): Promise<SparkSendReceipt> {
    const { engine } = this.require();
    const { target, amountSats, maxFeeSats } = intent;
    switch (intent.rail) {
      case 'spark':
        return engine.sendSpark({
          address: target,
          isInvoice: intent.isInvoice,
          amountSats,
          transferId: intent.id,
        });
      case 'lightning':
        return engine.payLightning({
          invoice: target,
          ...(intent.openAmount ? { amountSats } : {}),
          maxFeeSats,
          transferId: intent.id,
        });
      case 'bitcoin':
        if (!withdrawal) throw new SparkEngineError('rejected', 'No fee quote for this withdrawal');
        return engine.withdraw({ address: target, amountSats, quote: withdrawal });
    }
  }

  /** Looks up every open payment and records what became of it. */
  private async reconcilePayments(): Promise<void> {
    const { engine, intents } = this.require();
    for (const intent of await intents.listOpen()) {
      if (this.active.has(intent.target)) continue;
      try {
        if (intent.rail === 'bitcoin') {
          if (!intent.transferId) continue;
          const transfer = await engine.getTransfer(intent.transferId);
          if (transfer?.status === 'completed') await intents.save({ ...intent, status: 'sent' });
          if (transfer?.status === 'failed') await intents.save({ ...intent, status: 'failed' });
          continue;
        }
        const outcome = await engine.resolveSend(intent.id);
        if (outcome.kind === 'sent') {
          await intents.save({
            ...intent,
            status: outcome.receipt.settled ? 'sent' : 'in-flight',
            transferId: outcome.receipt.transferId,
          });
        } else if (outcome.kind === 'not-sent') {
          await intents.save({ ...intent, status: 'failed' });
        }
      } catch {
        // Still open; the next sync asks again.
      }
    }
  }

  private async listOpenPayments(): Promise<SparkOpenPayment[]> {
    const open = await this.require().intents.listOpen();
    return open
      .filter((i) => !this.active.has(i.target))
      .map((i) => ({
        id: i.id,
        rail: i.rail,
        target: i.target,
        amountSats: i.amountSats,
        createdAt: i.createdAt,
        state: i.status === 'in-flight' ? ('in-flight' as const) : ('unknown' as const),
        canRetry: i.rail !== 'bitcoin' && i.status !== 'in-flight',
      }));
  }
}

export function createSparkWallet(options: SparkWalletOptions): SparkWallet {
  return new SparkWallet(options);
}
