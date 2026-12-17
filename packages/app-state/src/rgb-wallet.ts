/**
 * @splitsats/app-state — RGB wallet port and pure view helpers (framework-free).
 *
 * `RgbWalletController` is what the app's composition root injects into
 * <SplitSatsStateProvider rgbWallet={…}>. It is implemented in apps/mobile on top of
 * @splitsats/wallet-rgb; app-state only knows this shape, so it never imports a wallet SDK.
 */

import type { AssetId } from '@splitsats/wallet-contract';
import type { WalletProtocolItem } from './types.js';

export type RgbBitcoinNetwork = 'mainnet' | 'testnet' | 'signet' | 'regtest';

export type RgbTransferStatus =
  | 'WaitingCounterparty'
  | 'WaitingSafeHeight'
  | 'WaitingBroadcast'
  | 'WaitingConfirmations'
  | 'Settled'
  | 'Failed'
  | 'Initiated';

export interface RgbBalanceTriple {
  settled: bigint;
  pending: bigint;
  spendable: bigint;
}

export interface RgbAssetView {
  asset: AssetId;
  contractId: string;
  ticker: string;
  name: string;
  precision: number;
  /** Contract ID matches an asset the app knows (e.g. RGB-USDT); tickers alone are never trusted. */
  verified: boolean;
  settled: bigint;
  pending: bigint;
  spendable: bigint;
}

export interface RgbTransferRow {
  id: string;
  asset: AssetId | null;
  contractId: string | null;
  direction: 'incoming' | 'outgoing' | 'issuance' | 'other';
  status: RgbTransferStatus;
  amount: bigint;
  txid: string | null;
  createdAt: number;
  expiresAt: number | null;
  invoice: string | null;
}

export interface RgbBtcTransactionRow {
  txid: string;
  kind: string;
  netSats: bigint;
  feeSats: bigint;
  confirmedAt: number | null;
}

export interface RgbOverview {
  network: RgbBitcoinNetwork;
  btc: { vanilla: RgbBalanceTriple; colored: RgbBalanceTriple };
  utxos: { freeColorable: number; occupiedColorable: number; coloredSats: bigint; vanillaSats: bigint };
  assets: readonly RgbAssetView[];
  transfers: readonly RgbTransferRow[];
  btcTransactions: readonly RgbBtcTransactionRow[];
  lastSyncedAt: number;
}

export interface RgbInvoice {
  invoice: string;
  contractId: string | null;
  asset: AssetId | null;
  amount: bigint | null;
  expiresAt: number | null;
  network: string;
}

export type RgbDestinationPreview =
  | { kind: 'rgb-invoice'; invoice: RgbInvoice }
  | { kind: 'btc-address'; address: string; amountSats: bigint | null }
  | { kind: 'unknown'; reason: string };

export interface RgbSendEstimate {
  kind: 'asset' | 'btc';
  amount: bigint;
  /** Estimated network fee in sats. */
  feeSats: bigint;
  /** Sats that go to the recipient's new output (some RGB invoices need it). */
  witnessSats: bigint;
  /** All BTC this send uses: amount (BTC sends) + fee + witness sats. */
  btcRequired: bigint;
  btcAvailable: bigint;
  enoughBtc: boolean;
  enoughAsset: boolean;
}

export interface RgbSendOutcome {
  kind: 'asset' | 'btc';
  txid: string;
}

/** Injected by the composition root. Every amount is bigint in the asset's base units. */
export interface RgbWalletController {
  readonly network: RgbBitcoinNetwork;
  /** True when backed by the in-memory simulator (web preview / tests), never real funds. */
  readonly simulated: boolean;
  /** Indexer and proxy the wallet talks to, for display. */
  readonly endpoints: { indexer: string; proxy: string };

  hasWallet(): Promise<boolean>;
  /**
   * Creates the app's recovery phrase (and opens the wallet on it); returns the 12 words.
   * Refuses when a phrase already exists, so it can never silently replace the app seed.
   */
  createWallet(): Promise<readonly string[]>;
  /** Opens the wallet from an existing phrase. Refuses when a phrase already exists. */
  restoreWallet(words: readonly string[]): Promise<void>;
  isValidRecoveryPhrase(words: readonly string[]): boolean;
  /** Recovery words of the open wallet (null when unavailable). */
  getRecoveryWords(): Promise<readonly string[] | null>;

  getOverview(options?: { skipSync?: boolean }): Promise<RgbOverview>;
  getBtcAddress(): Promise<string>;
  createAssetInvoice(params: { contractId: string | null; amount?: bigint }): Promise<RgbInvoice>;
  previewDestination(destination: string): Promise<RgbDestinationPreview>;
  prepareUtxos(): Promise<number>;
  /** Fee and balance check for the review step; sends nothing. */
  estimateSend(params: { destination: string; amount?: bigint; contractId?: string }): Promise<RgbSendEstimate>;
  send(params: { destination: string; amount?: bigint; contractId?: string }): Promise<RgbSendOutcome>;
  cancelTransfer(transferId: string): Promise<void>;

  /** Simulator only: credits test BTC and test USDT so screens can be exercised. */
  requestTestFunds?(): Promise<void>;
}

// ------------------------------------------------------------------ pure helpers

/** Smallest-unit amount -> cents (2 decimals), rounding down. Display only, never ledger math. */
export function toCentMinor(amount: bigint, precision: number): bigint {
  if (precision === 2) return amount;
  if (precision > 2) return amount / 10n ** BigInt(precision - 2);
  return amount * 10n ** BigInt(2 - precision);
}

/** Formats base units with the asset's precision, trimming trailing zeros (keeps 2 for USD-like). */
export function formatRgbAmount(amount: bigint, precision: number, ticker?: string): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const base = 10n ** BigInt(precision);
  const whole = (abs / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  let frac = precision > 0 ? (abs % base).toString().padStart(precision, '0') : '';
  frac = frac.replace(/0+$/, '');
  if (precision >= 2 && frac.length < 2) frac = frac.padEnd(2, '0');
  const body = frac ? `${whole}.${frac}` : whole;
  return `${negative ? '-' : ''}${body}${ticker ? ` ${ticker}` : ''}`;
}

/**
 * Parses a user-typed decimal amount into base units for `precision` decimals.
 * Returns null on anything malformed or with too many decimals (no floats, no rounding).
 */
export function parseRgbAmountInput(input: string, precision: number): bigint | null {
  const cleaned = input.trim().replace(/,/g, '');
  const match = /^(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) return null;
  const fracRaw = match[2] ?? '';
  if (fracRaw.length > precision) return null;
  const whole = BigInt(match[1] ?? '0');
  const frac = BigInt(fracRaw.padEnd(precision, '0') || '0');
  return whole * 10n ** BigInt(precision) + frac;
}

export function isOpenTransfer(status: RgbTransferStatus): boolean {
  return status !== 'Settled' && status !== 'Failed';
}

export function describeTransferStatus(row: Pick<RgbTransferRow, 'status' | 'direction'>): string {
  switch (row.status) {
    case 'WaitingCounterparty':
      return row.direction === 'incoming' ? 'Waiting for payment' : 'Waiting for recipient';
    case 'WaitingConfirmations':
    case 'WaitingSafeHeight':
      return 'Confirming on Bitcoin';
    case 'WaitingBroadcast':
    case 'Initiated':
      return 'Broadcasting';
    case 'Settled':
      return 'Settled';
    case 'Failed':
      return 'Cancelled or expired';
  }
}

/** The verified USDT asset if present (the one the wallet tab headline counts). */
export function findUsdtAsset(overview: RgbOverview | null): RgbAssetView | undefined {
  return overview?.assets.find((a) => a.verified && a.asset === 'RGB-USDT');
}

/** Projects a live overview onto the Wallet tab's generic protocol row. */
export function applyRgbOverview(item: WalletProtocolItem, overview: RgbOverview, indexer: string): WalletProtocolItem {
  const usdt = findUsdtAsset(overview);
  const btc = overview.btc;
  const btcTotal = btc.vanilla.settled + btc.colored.settled;
  return {
    ...item,
    subtitle: `Private P2P USDT · ${overview.network}`,
    primaryAsset: 'RGB-USDT',
    primaryConfirmed: usdt ? toCentMinor(usdt.settled, usdt.precision) : 0n,
    primaryPending: usdt ? toCentMinor(usdt.pending, usdt.precision) : 0n,
    primarySpendable: usdt ? toCentMinor(usdt.spendable, usdt.precision) : 0n,
    secondaryAsset: 'BTC',
    secondaryConfirmed: btcTotal + btc.vanilla.pending + btc.colored.pending,
    endpointUrl: indexer,
    exitSummary:
      'No operator: assets sit on Bitcoin UTXOs you control. Your seed restores the BTC; RGB balances also need this device\u2019s transfer history, and copies of what you send go to recipients over Nostr.',
  };
}

/** "Just now", "5 min ago", "3 h ago", or a short date. */
export function formatRelativeTime(ms: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ms);
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`;
  const d = new Date(ms);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}

/** "Expires in 23 h" / "Expired". */
export function formatExpiry(ms: number | null, now: number = Date.now()): string | null {
  if (ms === null) return null;
  const left = ms - now;
  if (left <= 0) return 'Expired';
  if (left < 3_600_000) return `Expires in ${Math.max(1, Math.floor(left / 60_000))} min`;
  return `Expires in ${Math.floor(left / 3_600_000)} h`;
}

/** First/last characters of a long string: "rgb:2bFV…utxob:x9". */
export function middleTruncate(value: string, head = 10, tail = 8): string {
  return value.length <= head + tail + 1 ? value : `${value.slice(0, head)}\u2026${value.slice(-tail)}`;
}

/** Sum of this asset's outgoing transfers that have not settled yet. */
export function sumOutgoingPending(overview: RgbOverview | null, contractId: string | undefined): bigint {
  if (!overview || !contractId) return 0n;
  return overview.transfers
    .filter((t) => t.direction === 'outgoing' && t.contractId === contractId && isOpenTransfer(t.status))
    .reduce((sum, t) => sum + t.amount, 0n);
}

/** Open receive invoices (unpaid, not cancelled). */
export function openInvoices(overview: RgbOverview | null): RgbTransferRow[] {
  return (overview?.transfers ?? []).filter(
    (t) => t.direction === 'incoming' && t.status === 'WaitingCounterparty'
  );
}

/** True when the invoice was created by this wallet (paying it would pay yourself). */
export function isOwnInvoice(overview: RgbOverview | null, invoice: string): boolean {
  return (overview?.transfers ?? []).some((t) => t.direction === 'incoming' && t.invoice === invoice);
}
