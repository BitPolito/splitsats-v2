/**
 * @splitsats/app-state — Spark wallet port and pure view helpers (framework-free).
 *
 * `SparkWalletController` is what the app's composition root injects into
 * <SplitSatsStateProvider sparkWallet={…}>. It is implemented in apps/mobile on top of
 * @splitsats/wallet-spark; app-state only knows this shape, so it never imports a wallet SDK.
 */

import type { AssetId } from '@splitsats/wallet-contract';
import { formatBigIntGrouped, formatSats } from './formatting.js';
import type { WalletProtocolItem } from './types.js';

export type SparkNetworkName = 'mainnet' | 'regtest';
export type SparkRailName = 'spark' | 'lightning' | 'bitcoin';

export interface SparkTokenRow {
  asset: AssetId;
  tokenIdentifier: string;
  ticker: string;
  name: string;
  decimals: number;
  /** Identifier matches a token the app knows; names and tickers alone are never trusted. */
  verified: boolean;
  owned: bigint;
  available: bigint;
}

export interface SparkTransferRow {
  id: string;
  kind: 'spark' | 'lightning' | 'deposit' | 'withdrawal';
  direction: 'incoming' | 'outgoing';
  status: 'pending' | 'completed' | 'failed';
  amountSats: bigint;
  feeSats: bigint;
  createdAt: number;
  txid: string | null;
}

export interface SparkDepositRow {
  txid: string;
  vout: number;
  confirmed: boolean;
  /** On-chain value before the claim fee; null when unknown. */
  amountSats: bigint | null;
}

export interface SparkDepositOffer {
  txid: string;
  vout: number;
  /** Sats that land in the wallet after the provider's fee. */
  creditSats: bigint;
  signature: string;
}

export interface SparkOpenPaymentRow {
  id: string;
  rail: SparkRailName;
  target: string;
  amountSats: bigint;
  createdAt: number;
  state: 'in-flight' | 'unknown';
  canRetry: boolean;
}

export interface SparkOverview {
  network: SparkNetworkName;
  sparkAddress: string;
  btc: { available: bigint; owned: bigint; incoming: bigint };
  tokens: readonly SparkTokenRow[];
  transfers: readonly SparkTransferRow[];
  deposits: readonly SparkDepositRow[];
  openPayments: readonly SparkOpenPaymentRow[];
  exitKitSavedAt: number | null;
  lastSyncedAt: number;
}

export type SparkDestinationPreview =
  | {
      kind: 'payable';
      rail: SparkRailName;
      /** Set when the invoice fixes the amount; the user cannot change it. */
      fixedAmountSats: bigint | null;
      /** A Bitcoin link's suggestion, which the user may change. */
      suggestedAmountSats: bigint | null;
      memo: string | null;
      expiresAt: number | null;
      /** The destination belongs to this wallet. */
      isOwn: boolean;
    }
  | { kind: 'unknown'; reason: string };

export interface SparkSendQuote {
  rail: SparkRailName;
  amountSats: bigint;
  feeSats: bigint;
  totalSats: bigint;
  availableSats: bigint;
  enough: boolean;
}

export interface SparkSendOutcome {
  rail: SparkRailName;
  amountSats: bigint;
  settled: boolean;
  txid: string | null;
}

export interface SparkReceiveRequest {
  uri: string;
  amountSats: bigint | null;
  expiresAt: number | null;
}

export interface SparkSendParams {
  destination: string;
  amountSats?: bigint;
}

/** Injected by the composition root. Every amount is bigint sats. */
export interface SparkWalletController {
  readonly network: SparkNetworkName;
  /** True when backed by the in-memory simulator (web preview), never real funds. */
  readonly simulated: boolean;
  /** Spark service the wallet talks to, for display. */
  readonly endpoint: string;
  hasWallet(): Promise<boolean>;
  /**
   * Opens the wallet on the app's recovery phrase, creating the phrase if there is none.
   * Returns the words when it created them (to back up), or an empty list when the phrase existed.
   */
  createWallet(): Promise<readonly string[]>;
  /** Opens the wallet from an existing phrase. Refuses to replace a phrase the app already has. */
  restoreWallet(words: readonly string[]): Promise<void>;
  isValidRecoveryPhrase(words: readonly string[]): boolean;
  getRecoveryWords(): Promise<readonly string[] | null>;
  getOverview(options?: { skipSync?: boolean }): Promise<SparkOverview>;
  createSparkRequest(params: { amountSats?: bigint; memo?: string }): Promise<SparkReceiveRequest>;
  createLightningRequest(params: { amountSats: bigint; memo?: string }): Promise<SparkReceiveRequest>;
  getDepositAddress(): Promise<string>;
  quoteDeposit(deposit: { txid: string; vout: number }): Promise<SparkDepositOffer>;
  claimDeposit(offer: SparkDepositOffer): Promise<void>;
  previewDestination(destination: string): Promise<SparkDestinationPreview>;
  estimateSend(params: SparkSendParams): Promise<SparkSendQuote>;
  /** Largest amount the destination can be paid, fee included; 0 when the fee is too high. */
  estimateMax(destination: string): Promise<bigint>;
  send(params: SparkSendParams & { maxFeeSats: bigint }): Promise<SparkSendOutcome>;
  retryPayment(id: string): Promise<void>;
  dismissPayment(id: string): Promise<void>;
  /** Simulator only: credits test sats so screens can be exercised. */
  requestTestFunds?(): Promise<void>;
}

// ------------------------------------------------------------------ pure helpers

/** Whole sats typed by the user; null when malformed or zero. Accepts "1,000" and "1 000". */
export function parseSatsInput(input: string): bigint | null {
  const cleaned = input.trim();
  if (!/^(\d+|\d{1,3}([ ,]\d{3})+)$/.test(cleaned)) return null;
  const value = BigInt(cleaned.replace(/[ ,]/g, ''));
  return value > 0n ? value : null;
}

/** Groups digits while the user types ("1234" -> "1,234"); leaves anything else alone. */
export function formatSatsInput(input: string): string {
  const digits = input.replace(/,/g, '');
  return /^\d+$/.test(digits) ? formatBigIntGrouped(BigInt(digits)) : input;
}

/** A fee above 5% of the amount is worth a second look. */
export function isHighFee(quote: Pick<SparkSendQuote, 'amountSats' | 'feeSats'>): boolean {
  return quote.feeSats * 20n > quote.amountSats;
}

/** True when a failed send may still have gone through, so paying again could pay twice. */
export function isUnresolvedSendError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'outcome-unknown' || code === 'payment-pending';
}

export function describeSparkTransfer(row: SparkTransferRow): { title: string; status: string } {
  const incoming = row.direction === 'incoming';
  const via = { spark: 'Spark', lightning: 'Lightning', deposit: 'Bitcoin', withdrawal: 'Bitcoin' }[row.kind];
  const status =
    row.status === 'completed'
      ? 'Completed'
      : row.status === 'failed'
        ? incoming
          ? 'Failed'
          : 'Failed, refunded'
        : row.kind === 'withdrawal'
          ? 'Confirming on Bitcoin'
          : 'On its way';
  return { title: `${incoming ? 'Received' : 'Sent'} with ${via}`, status };
}

/** Token base units with the token's decimals, trailing zeros trimmed: "12.5 USDB". */
export function formatSparkTokenAmount(token: Pick<SparkTokenRow, 'owned' | 'decimals' | 'ticker'>): string {
  const base = 10n ** BigInt(token.decimals);
  const whole = (token.owned / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction =
    token.decimals > 0 ? (token.owned % base).toString().padStart(token.decimals, '0').replace(/0+$/, '') : '';
  return `${whole}${fraction ? `.${fraction}` : ''} ${token.ticker}`;
}

/** "Just now", "5 min ago", "3 h ago", "2 d ago". */
export function formatTimeAgo(ms: number, now: number = Date.now()): string {
  const minutes = Math.floor(Math.max(0, now - ms) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
}

/** "Expires in 23 h", "Expired", or null when it never expires. */
export function formatTimeLeft(ms: number | null, now: number = Date.now()): string | null {
  if (ms === null) return null;
  const minutes = Math.ceil((ms - now) / 60_000);
  if (minutes <= 0) return 'Expired';
  return minutes < 60 ? `Expires in ${minutes} min` : `Expires in ${Math.floor(minutes / 60)} h`;
}

export function shortenMiddle(value: string, head = 10, tail = 8): string {
  return value.length <= head + tail + 1 ? value : `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/** Projects a live overview onto the Wallet tab's generic protocol row. */
export function applySparkOverview(
  item: WalletProtocolItem,
  overview: SparkOverview,
  endpoint: string
): WalletProtocolItem {
  return {
    ...item,
    subtitle: overview.network === 'mainnet' ? 'Instant BTC' : 'Instant BTC · Test network',
    primaryConfirmed: overview.btc.owned,
    primaryPending: overview.btc.incoming,
    primarySpendable: overview.btc.available,
    receiveAddress: overview.sparkAddress,
    endpointUrl: endpoint,
    exitSummary:
      overview.exitKitSavedAt === null
        ? 'Once you hold a balance, this device keeps the pre-signed transactions that move it back to Bitcoin without the Spark operators.'
        : `This device holds the pre-signed transactions that move ${formatSats(overview.btc.owned)} back to Bitcoin without the Spark operators.`,
  };
}
