/**
 * @splitsats/wallet-spark — SparkEngine over @buildonspark/spark-sdk (Dev 4)
 *
 * The SDK is injected by apps/mobile (it needs native signing code), so this file only names the
 * parts it uses. The app passes the real SDK wallet and TypeScript checks that the shapes match.
 *
 * SDK error messages carry the wallet's public key and server trace IDs, so they never leave this
 * file: callers get a `SparkEngineError` with a plain message.
 */

import { fromSdkCurrencyAmount, fromSdkSats, toSdkSats } from './amounts.js';
import {
  SparkEngineError,
  type SparkAddressInfo,
  type SparkEngine,
  type SparkEngineTransfer,
  type SparkExitLeaf,
  type SparkSendReceipt,
  type SparkTransferKind,
  type SparkTransferStatus,
} from './engine.js';

interface SdkCurrencyAmount {
  originalValue: number;
  originalUnit: string;
}

/** Union of the SSP request fields read here (Lightning send/receive, withdrawal, deposit claim). */
export interface SdkUserRequest {
  typename?: string;
  status?: string;
  fee?: SdkCurrencyAmount;
  l1BroadcastFee?: SdkCurrencyAmount;
  paymentPreimage?: string | undefined;
  coopExitTxid?: string;
  transactionId?: string;
}

export interface SdkTransfer {
  id: string;
  status: string;
  type: string;
  transferDirection: string;
  totalValue: number;
  valueReceivedByWallet: number;
  valueSentByWallet: number;
  createdTime: Date | undefined;
  userRequest: object | undefined;
}

interface SdkSspRequest {
  id: string;
  status: string;
  createdAt: string;
  fee: SdkCurrencyAmount;
  transfer?: { sparkId?: string | undefined; totalAmount?: SdkCurrencyAmount } | undefined;
}

interface SdkWithdrawal extends SdkSspRequest {
  l1BroadcastFee: SdkCurrencyAmount;
  coopExitTxid: string;
}

interface SdkLightningSend extends SdkSspRequest {
  paymentPreimage?: string | undefined;
}

interface SdkLeaf {
  id: string;
  value: number;
  refundTx: Uint8Array;
}

/** The slice of the SDK's `SparkWallet` this adapter drives. */
export interface SdkWallet<Leaf extends SdkLeaf = SdkLeaf> {
  cleanup(): Promise<void>;
  experimental_syncWallet(): Promise<void>;
  getSparkAddress(): Promise<string>;
  getStaticDepositAddress(): Promise<string>;
  getBalance(): Promise<{
    satsBalance: { available: bigint; owned: bigint; incoming: bigint };
    tokenBalances: Map<
      string,
      {
        ownedBalance: bigint;
        availableToSendBalance: bigint;
        tokenMetadata: { tokenName: string; tokenTicker: string; decimals: number };
      }
    >;
  }>;
  getTransfers(limit?: number, offset?: number): Promise<{ transfers: SdkTransfer[] }>;
  getTransfer(id: string): Promise<SdkTransfer | undefined>;
  createSatsInvoice(params: { amount?: number; memo?: string; expiryTime?: Date }): Promise<string>;
  createLightningInvoice(params: {
    amountSats: number;
    memo?: string;
    expirySeconds?: number;
  }): Promise<{ id: string; invoice: { encodedInvoice: string; paymentHash: string; expiresAt: string } }>;
  transfer(params: {
    receiverSparkAddress: string;
    amountSats: number;
    transferId?: string;
  }): Promise<SdkTransfer>;
  fulfillSparkInvoice(
    invoices: { invoice: never; amount?: bigint; transferId?: string }[]
  ): Promise<{
    satsTransactionSuccess: { transferResponse: SdkTransfer }[];
    satsTransactionErrors: { error: Error }[];
    invalidInvoices: { error: Error }[];
  }>;
  getLightningSendFeeEstimate(params: { encodedInvoice: string; amountSats?: number }): Promise<number>;
  payLightningInvoice(params: {
    invoice: string;
    maxFeeSats: number;
    amountSatsToSend?: number;
    transferId?: string;
  }): Promise<SdkLightningSend | SdkTransfer>;
  getWithdrawalFeeQuote(params: { amountSats: number; withdrawalAddress: string }): Promise<{
    id: string;
    userFeeFast: SdkCurrencyAmount;
    l1BroadcastFeeFast: SdkCurrencyAmount;
    expiresAt: string;
  } | null>;
  withdraw(params: {
    onchainAddress: string;
    exitSpeed: never;
    amountSats: number;
    feeQuoteId: string;
    feeAmountSats: number;
    deductFeeFromWithdrawalAmount: boolean;
  }): Promise<SdkWithdrawal | null | undefined>;
  getCoopExitRequest(id: string): Promise<SdkWithdrawal | null>;
  resolveSendOutcome(
    transferId: string
  ): Promise<{ kind: 'committed' | 'idInUse'; transfer: SdkTransfer } | { kind: 'notSent' | 'unknown' }>;
  getClaimStaticDepositQuote(
    transactionId: string,
    outputIndex?: number
  ): Promise<{ creditAmountSats: number; signature: string }>;
  claimStaticDeposit(params: {
    transactionId: string;
    creditAmountSats: number;
    sspSignature: string;
    outputIndex?: number;
  }): Promise<unknown>;
  getLeaves(): Promise<Leaf[]>;
}

type ErrorClass = abstract new (...args: never[]) => Error;

export interface SdkSparkEngineOptions<Leaf extends SdkLeaf> {
  /** Opens the SDK wallet; called once from `init()`. */
  open: () => Promise<SdkWallet<Leaf>>;
  newTransferId: () => string;
  decodeAddress: (address: string) => {
    sparkInvoiceFields?:
      | {
          paymentType?: { type: 'sats'; amount?: number } | { type: 'tokens' } | undefined;
          memo?: string | undefined;
          expiryTime?: Date | undefined;
        }
      | undefined;
  };
  /** Pre-signed node transactions from the root deposit down to the leaf. */
  exitChain: (leaf: Leaf) => Promise<{ nodeTx: Uint8Array }[]>;
  /** Unclaimed deposits, pending ones included. The SDK's own method leaves out the amount. */
  listDeposits: () => Promise<{ txid: string; vout: number; isConfirmed: boolean; amountSats: number }[]>;
  fastExitSpeed: unknown;
  errors: {
    /** Raised before anything is sent: bad input, not enough balance, fee over the limit. */
    validation: ErrorClass;
    /** A committed send of this wallet already holds the transfer ID. */
    transferIdInUse: abstract new (...args: never[]) => Error & { transfer: SdkTransfer };
  };
}

const WITHDRAWAL_REQUEST_PREFIX = 'SparkCoopExitRequest:';

const KINDS: Record<string, SparkTransferKind> = {
  TRANSFER: 'spark',
  PREIMAGE_SWAP: 'lightning',
  UTXO_SWAP: 'deposit',
  COOPERATIVE_EXIT: 'withdrawal',
};

// The last two follow an invoice that was already paid.
const LIGHTNING_PAID = [
  'LIGHTNING_PAYMENT_SUCCEEDED',
  'PREIMAGE_PROVIDED',
  'TRANSFER_COMPLETED',
  'PREIMAGE_PROVIDING_FAILED',
  'TRANSFER_FAILED',
];
const LIGHTNING_FAILED = [
  'LIGHTNING_PAYMENT_FAILED',
  'USER_TRANSFER_VALIDATION_FAILED',
  'PENDING_USER_SWAP_RETURN',
  'USER_SWAP_RETURNED',
  'USER_SWAP_RETURN_FAILED',
];
/** The sender's part is over once its keys are handed on; the payee may claim later. */
const SENDER_DONE = [
  'TRANSFER_STATUS_SENDER_KEY_TWEAKED',
  'TRANSFER_STATUS_RECEIVER_KEY_TWEAKED',
  'TRANSFER_STATUS_RECEIVER_KEY_TWEAK_LOCKED',
  'TRANSFER_STATUS_RECEIVER_KEY_TWEAK_APPLIED',
  'TRANSFER_STATUS_RECEIVER_REFUND_SIGNED',
  'TRANSFER_STATUS_COMPLETED',
];

function withdrawalStatus(status: string | undefined): SparkTransferStatus {
  if (status === 'SUCCEEDED') return 'completed';
  return status === 'FAILED' || status === 'EXPIRED' ? 'failed' : 'pending';
}

function transferStatus(t: SdkTransfer, kind: SparkTransferKind, outgoing: boolean): SparkTransferStatus {
  if (t.status === 'TRANSFER_STATUS_EXPIRED' || t.status === 'TRANSFER_STATUS_RETURNED') return 'failed';
  const request = t.userRequest as SdkUserRequest | undefined;
  if (outgoing && request?.status) {
    if (kind === 'withdrawal') return withdrawalStatus(request.status);
    if (kind === 'lightning') {
      if (LIGHTNING_PAID.includes(request.status)) return 'completed';
      if (LIGHTNING_FAILED.includes(request.status)) return 'failed';
    }
  }
  // Without the provider's word, only a transfer it claimed shows the invoice was paid.
  const done = outgoing && kind === 'spark' ? SENDER_DONE : ['TRANSFER_STATUS_COMPLETED'];
  if (outgoing && kind === 'withdrawal') return 'pending';
  return done.includes(t.status) ? 'completed' : 'pending';
}

export function fromSdkTransfer(t: SdkTransfer): SparkEngineTransfer {
  const kind = KINDS[t.type] ?? 'spark';
  const outgoing = t.transferDirection === 'OUTGOING';
  const request = t.userRequest as SdkUserRequest | undefined;
  const feeSats = outgoing ? fromSdkCurrencyAmount(request?.fee) + fromSdkCurrencyAmount(request?.l1BroadcastFee) : 0n;
  const moved = fromSdkSats((outgoing ? t.valueSentByWallet : t.valueReceivedByWallet) || t.totalValue);
  return {
    id: t.id,
    kind,
    direction: outgoing ? 'outgoing' : 'incoming',
    status: transferStatus(t, kind, outgoing),
    amountSats: moved > feeSats ? moved - feeSats : moved,
    feeSats,
    createdAt: t.createdTime?.getTime() ?? 0,
    txid: request?.coopExitTxid ?? request?.transactionId ?? null,
    preimage: request?.paymentPreimage ?? null,
  };
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createSdkSparkEngine<Leaf extends SdkLeaf>(options: SdkSparkEngineOptions<Leaf>): SparkEngine {
  let opened: SdkWallet<Leaf> | null = null;
  const sdk = (): SdkWallet<Leaf> => {
    if (!opened) throw new SparkEngineError('unavailable', 'The Spark wallet is not open');
    return opened;
  };

  const read = async <T>(run: () => Promise<T>, message = 'Could not reach the Spark network.'): Promise<T> => {
    try {
      return await run();
    } catch (err) {
      if (err instanceof SparkEngineError) throw err;
      throw new SparkEngineError('unavailable', message);
    }
  };

  const spent = (t: SdkTransfer): SparkSendReceipt => ({ transferId: t.id, settled: true, preimage: null, txid: null });

  /** Receipt of a send looked up later, when a Lightning payment may still be travelling. */
  const found = (t: SdkTransfer): SparkSendReceipt => {
    const { id, status, preimage, txid } = fromSdkTransfer(t);
    return { transferId: id, settled: status === 'completed', preimage, txid };
  };

  const sendFailure = (err: unknown): SparkEngineError =>
    err instanceof options.errors.validation
      ? new SparkEngineError('rejected', 'Spark turned this payment down. Nothing was sent.')
      : new SparkEngineError('outcome-unknown', 'The payment has no clear result yet.');

  const send = async (run: () => Promise<SparkSendReceipt>): Promise<SparkSendReceipt> => {
    try {
      return await run();
    } catch (err) {
      // A retry that finds its original: that one is the payment.
      if (err instanceof options.errors.transferIdInUse) return found(err.transfer);
      throw sendFailure(err);
    }
  };

  const fromWithdrawal = (w: SdkWithdrawal): SparkEngineTransfer => ({
    id: w.transfer?.sparkId ?? w.id,
    kind: 'withdrawal',
    direction: 'outgoing',
    status: withdrawalStatus(w.status),
    amountSats: fromSdkCurrencyAmount(w.transfer?.totalAmount),
    feeSats: fromSdkCurrencyAmount(w.fee) + fromSdkCurrencyAmount(w.l1BroadcastFee),
    createdAt: Date.parse(w.createdAt),
    txid: w.coopExitTxid,
    preimage: null,
  });

  return {
    async init() {
      opened = await read(options.open, 'Could not open your Spark wallet. Check your connection and try again.');
    },
    async destroy() {
      const wallet = opened;
      opened = null;
      await wallet?.cleanup();
    },
    sync: () => read(() => sdk().experimental_syncWallet()),

    getSparkAddress: () => read(() => sdk().getSparkAddress()),
    getDepositAddress: () => read(() => sdk().getStaticDepositAddress()),
    getBalance: () =>
      read(async () => {
        const { satsBalance, tokenBalances } = await sdk().getBalance();
        return {
          ...satsBalance,
          tokens: [...tokenBalances].map(([tokenIdentifier, t]) => ({
            tokenIdentifier,
            ticker: t.tokenMetadata.tokenTicker,
            name: t.tokenMetadata.tokenName,
            decimals: t.tokenMetadata.decimals,
            owned: t.ownedBalance,
            available: t.availableToSendBalance,
          })),
        };
      }),
    listTransfers: (limit) =>
      read(async () => (await sdk().getTransfers(limit, 0)).transfers.map(fromSdkTransfer)),
    getTransfer: (id) =>
      read(async () => {
        if (id.startsWith(WITHDRAWAL_REQUEST_PREFIX)) {
          const request = await sdk().getCoopExitRequest(id);
          return request ? fromWithdrawal(request) : null;
        }
        const transfer = await sdk().getTransfer(id);
        return transfer ? fromSdkTransfer(transfer) : null;
      }),

    createSparkInvoice: ({ amountSats, memo, expiresAt }) =>
      read(() =>
        sdk().createSatsInvoice({
          ...(amountSats !== undefined ? { amount: toSdkSats(amountSats) } : {}),
          ...(memo !== undefined ? { memo } : {}),
          expiryTime: new Date(expiresAt),
        })
      ),
    createLightningInvoice: ({ amountSats, memo, expirySeconds }) =>
      read(async () => {
        const { id, invoice } = await sdk().createLightningInvoice({
          amountSats: toSdkSats(amountSats),
          ...(memo !== undefined ? { memo } : {}),
          expirySeconds,
        });
        return {
          id,
          invoice: invoice.encodedInvoice,
          paymentHash: invoice.paymentHash,
          expiresAt: Date.parse(invoice.expiresAt),
        };
      }, 'Could not create a Lightning invoice right now.'),
    inspectSparkAddress(address): SparkAddressInfo {
      const fields = options.decodeAddress(address).sparkInvoiceFields;
      if (!fields) return { kind: 'address' };
      if (fields.paymentType?.type === 'tokens') return { kind: 'token-invoice' };
      const amount = fields.paymentType?.type === 'sats' ? fields.paymentType.amount : undefined;
      return {
        kind: 'sats-invoice',
        amountSats: amount ? fromSdkSats(amount) : null,
        memo: fields.memo || null,
        expiresAt: fields.expiryTime?.getTime() ?? null,
      };
    },

    newTransferId: options.newTransferId,
    sendSpark: ({ address, isInvoice, amountSats, transferId }) =>
      send(async () => {
        if (!isInvoice) {
          return spent(
            await sdk().transfer({ receiverSparkAddress: address, amountSats: toSdkSats(amountSats), transferId })
          );
        }
        const result = await sdk().fulfillSparkInvoice([
          { invoice: address as never, amount: amountSats, transferId },
        ]);
        const failure = result.invalidInvoices[0] ?? result.satsTransactionErrors[0];
        if (failure) throw failure.error;
        const paid = result.satsTransactionSuccess[0];
        if (!paid) throw new Error('Spark returned no result for the invoice');
        return spent(paid.transferResponse);
      }),
    estimateLightningFee: ({ invoice, amountSats }) =>
      read(
        async () =>
          fromSdkSats(
            await sdk().getLightningSendFeeEstimate({
              encodedInvoice: invoice,
              ...(amountSats !== undefined ? { amountSats: toSdkSats(amountSats) } : {}),
            }),
            'fee'
          ),
        'Could not get a fee for this Lightning invoice right now.'
      ),
    payLightning: ({ invoice, amountSats, maxFeeSats, transferId }) =>
      send(async () => {
        const request = await sdk().payLightningInvoice({
          invoice,
          maxFeeSats: toSdkSats(maxFeeSats, 'fee'),
          ...(amountSats !== undefined ? { amountSatsToSend: toSdkSats(amountSats) } : {}),
          transferId,
        });
        const preimage = 'paymentPreimage' in request ? (request.paymentPreimage ?? null) : null;
        return { transferId, settled: LIGHTNING_PAID.includes(request.status), preimage, txid: null };
      }),
    quoteWithdrawal: ({ address, amountSats }) =>
      read(async () => {
        const quote = await sdk().getWithdrawalFeeQuote({
          amountSats: toSdkSats(amountSats),
          withdrawalAddress: address,
        });
        if (!quote) throw new Error('no quote');
        return {
          id: quote.id,
          feeSats: fromSdkCurrencyAmount(quote.userFeeFast) + fromSdkCurrencyAmount(quote.l1BroadcastFeeFast),
          expiresAt: Date.parse(quote.expiresAt),
        };
      }, 'Could not get a fee for this withdrawal. The amount may be too small.'),
    withdraw: ({ address, amountSats, quote }) =>
      send(async () => {
        const request = await sdk().withdraw({
          onchainAddress: address,
          exitSpeed: options.fastExitSpeed as never,
          amountSats: toSdkSats(amountSats),
          feeQuoteId: quote.id,
          feeAmountSats: toSdkSats(quote.feeSats, 'fee'),
          // The payee gets exactly the amount; the fee comes on top.
          deductFeeFromWithdrawalAmount: false,
        });
        if (!request) throw new Error('Spark returned no withdrawal');
        return {
          transferId: request.transfer?.sparkId ?? request.id,
          settled: false,
          preimage: null,
          txid: request.coopExitTxid || null,
        };
      }),
    resolveSend: (transferId) =>
      read(async () => {
        const outcome = await sdk().resolveSendOutcome(transferId);
        if (outcome.kind === 'committed' || outcome.kind === 'idInUse') {
          // A failed Lightning payment was committed first and refunded afterwards.
          if (fromSdkTransfer(outcome.transfer).status === 'failed') return { kind: 'not-sent' as const };
          return { kind: 'sent' as const, receipt: found(outcome.transfer) };
        }
        return { kind: outcome.kind === 'notSent' ? ('not-sent' as const) : ('unknown' as const) };
      }),

    listDeposits: () =>
      read(async () =>
        (await options.listDeposits()).map((u) => ({
          txid: u.txid,
          vout: u.vout,
          confirmed: u.isConfirmed,
          amountSats: u.amountSats > 0 ? fromSdkSats(u.amountSats) : null,
        }))
      ),
    quoteDeposit: ({ txid, vout }) =>
      read(async () => {
        const quote = await sdk().getClaimStaticDepositQuote(txid, vout);
        return { txid, vout, creditSats: fromSdkSats(quote.creditAmountSats), signature: quote.signature };
      }, 'This deposit cannot be claimed yet. It may need more confirmations, or be too small.'),
    claimDeposit: ({ txid, vout, creditSats, signature }) =>
      read(async () => {
        await sdk().claimStaticDeposit({
          transactionId: txid,
          outputIndex: vout,
          creditAmountSats: toSdkSats(creditSats),
          sspSignature: signature,
        });
      }, 'Could not claim this deposit. Try again in a moment.'),

    listLeafIds: () => read(async () => (await sdk().getLeaves()).map((l) => l.id)),
    listExitLeaves: () =>
      read(async () => {
        const out: SparkExitLeaf[] = [];
        for (const leaf of await sdk().getLeaves()) {
          out.push({
            leafId: leaf.id,
            valueSats: fromSdkSats(leaf.value),
            nodeTxs: (await options.exitChain(leaf)).map((n) => toHex(n.nodeTx)),
            refundTx: toHex(leaf.refundTx),
          });
        }
        return out;
      }),
  };
}
