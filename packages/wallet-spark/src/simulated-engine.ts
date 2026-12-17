/**
 * @splitsats/wallet-spark — Simulated Spark network (tests and web preview only)
 *
 * In-memory operators with the behavior that matters to the wallet: inbound transfers need a sync
 * to be claimed, a transfer ID commits at most once, Lightning can stay in flight, and an answer
 * can get lost before or after the money moved. No real funds and no network access.
 *
 * Addresses and invoices are valid bech32 strings on regtest, so the real parsers run on them.
 */

import { bech32, bech32m } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, concatBytes, hexToBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils';
import { parseBolt11 } from './bolt11.js';
import {
  SparkEngineError,
  type SparkAddressInfo,
  type SparkEngine,
  type SparkEngineContext,
  type SparkEngineDeposit,
  type SparkEngineToken,
  type SparkEngineTransfer,
  type SparkSendReceipt,
} from './engine.js';

const KEY_BYTES = 33;
const ADDRESS_LIMIT = 1024;
const DEPOSIT_FEE = 99n;
const WITHDRAWAL_FEE = 500n;

interface SimulatedAccount {
  address: string;
  depositAddress: string;
  available: bigint;
  /** Inbound transfers waiting for this wallet to sync. */
  unclaimed: string[];
  transfers: Map<string, SparkEngineTransfer>;
  deposits: (SparkEngineDeposit & { amountSats: bigint })[];
  tokens: SparkEngineToken[];
  leafVersion: number;
}

interface SimulatedInvoice {
  /** Address of the issuing wallet, or null for an outside Lightning node. */
  payee: string | null;
  preimage: string;
}

interface InvoiceTerms {
  amount: string | null;
  memo: string | null;
  expiresAt: number;
}

function words(value: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => Math.floor(value / 32 ** (count - 1 - i)) % 32);
}

function encodeBolt11(params: {
  amountSats: bigint | null;
  paymentHash: string;
  memo: string;
  expirySeconds: number;
  now: number;
}): string {
  const field = (tag: number, data: number[]) => [tag, ...words(data.length, 2), ...data];
  const prefix = params.amountSats === null ? 'lnbcrt' : `lnbcrt${params.amountSats * 10n}n`;
  return bech32.encode(
    prefix,
    [
      ...words(Math.floor(params.now / 1000), 7),
      ...field(1, bech32.toWords(hexToBytes(params.paymentHash))),
      ...field(13, bech32.toWords(utf8ToBytes(params.memo))),
      ...field(6, words(params.expirySeconds, 4)),
      ...Array<number>(104).fill(0),
    ],
    false
  );
}

export class SimulatedSparkNetwork {
  readonly accounts = new Map<string, SimulatedAccount>();
  readonly invoices = new Map<string, SimulatedInvoice>();
  /** Makes every call fail, like a phone without a connection. */
  offline = false;
  /** Loses the answer of the next send, either before or after the money moved. */
  loseNextAnswer: 'before-send' | 'after-send' | null = null;
  /** Keeps Lightning payments in flight until `finishLightning()`. */
  holdLightning = false;
  lightningFeeSats = 3n;

  constructor(private readonly now: () => number = Date.now) {}

  accountFor(seed: Uint8Array): SimulatedAccount {
    const key = sha256(concatBytes(utf8ToBytes('simulated-spark'), seed));
    const address = bech32m.encode(
      'sparkrt',
      bech32m.toWords(concatBytes(Uint8Array.of(2), key)),
      ADDRESS_LIMIT
    );
    let account = this.accounts.get(address);
    if (!account) {
      account = {
        address,
        depositAddress: bech32.encode('bcrt', [0, ...bech32.toWords(key.slice(0, 20))]),
        available: 0n,
        unclaimed: [],
        transfers: new Map(),
        deposits: [],
        tokens: [],
        leafVersion: 0,
      };
      this.accounts.set(address, account);
    }
    return account;
  }

  /** Sends test sats to a wallet's Spark address; they arrive on its next sync. */
  fund(address: string, amountSats: bigint): void {
    this.credit(address, newId(), 'spark', amountSats, null);
  }

  /** Puts an unclaimed Bitcoin deposit on a wallet's deposit address. */
  deposit(depositAddress: string, amountSats: bigint, confirmed = true): void {
    const account = [...this.accounts.values()].find((a) => a.depositAddress === depositAddress);
    account?.deposits.push({ txid: bytesToHex(randomBytes(32)), vout: 0, confirmed, amountSats });
  }

  /** An invoice from a Lightning node outside this network. */
  createOutsideInvoice(amountSats: bigint | null, memo = 'Outside invoice', expirySeconds = 3600): string {
    return this.issueInvoice(null, amountSats, memo, expirySeconds).invoice;
  }

  issueInvoice(payee: string | null, amountSats: bigint | null, memo: string, expirySeconds: number) {
    const preimage = randomBytes(32);
    const paymentHash = bytesToHex(sha256(preimage));
    this.invoices.set(paymentHash, { payee, preimage: bytesToHex(preimage) });
    const now = this.now();
    return {
      id: newId(),
      invoice: encodeBolt11({ amountSats, paymentHash, memo, expirySeconds, now }),
      paymentHash,
      expiresAt: (Math.floor(now / 1000) + expirySeconds) * 1000,
    };
  }

  /** Settles or refunds every Lightning payment still in flight. */
  finishLightning(result: 'completed' | 'failed'): void {
    for (const account of this.accounts.values()) {
      for (const [id, transfer] of account.transfers) {
        if (transfer.kind !== 'lightning' || transfer.direction !== 'outgoing' || transfer.status !== 'pending') {
          continue;
        }
        const preimage = result === 'completed' ? (this.heldPreimages.get(id) ?? null) : null;
        account.transfers.set(id, { ...transfer, status: result, preimage });
        if (result === 'failed') account.available += transfer.amountSats + transfer.feeSats;
      }
    }
  }
  readonly heldPreimages = new Map<string, string>();

  credit(
    address: string,
    id: string,
    kind: SparkEngineTransfer['kind'],
    amountSats: bigint,
    preimage: string | null
  ): void {
    const account = this.accounts.get(address);
    // Not a wallet of this network: the sats simply leave.
    if (!account) return;
    account.transfers.set(`in:${id}`, {
      id,
      kind,
      direction: 'incoming',
      status: 'pending',
      amountSats,
      feeSats: 0n,
      createdAt: this.now(),
      txid: null,
      preimage,
    });
    account.unclaimed.push(`in:${id}`);
  }

  time(): number {
    return this.now();
  }
}

function newId(): string {
  const hex = bytesToHex(randomBytes(16));
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function createSimulatedSparkEngine(network: SimulatedSparkNetwork, ctx: SparkEngineContext): SparkEngine {
  if (ctx.network !== 'regtest') throw new Error('The simulated Spark network is regtest only');
  const account = network.accountFor(ctx.seed);

  const online = (): void => {
    if (network.offline) throw new SparkEngineError('unavailable', 'Could not reach the Spark network.');
  };
  const incoming = () =>
    account.unclaimed.reduce((sum, key) => sum + (account.transfers.get(key)?.amountSats ?? 0n), 0n);
  const held = () =>
    [...account.transfers.values()]
      .filter((t) => t.direction === 'outgoing' && t.status === 'pending' && t.kind === 'lightning')
      .reduce((sum, t) => sum + t.amountSats + t.feeSats, 0n);
  const receiptOf = (t: SparkEngineTransfer): SparkSendReceipt => ({
    transferId: t.id,
    settled: t.status === 'completed',
    preimage: t.preimage,
    txid: t.txid,
  });

  /** Commits a send at most once per ID, with the injected failures around it. */
  const commit = (
    draft: Omit<SparkEngineTransfer, 'direction' | 'createdAt'>,
    deliver: () => void
  ): SparkSendReceipt => {
    online();
    const lost = network.loseNextAnswer;
    network.loseNextAnswer = null;
    const unknown = () => new SparkEngineError('outcome-unknown', 'The payment has no clear result yet.');
    if (lost === 'before-send') throw unknown();
    const existing = account.transfers.get(draft.id);
    if (existing) return receiptOf(existing);
    if (account.available < draft.amountSats + draft.feeSats) {
      throw new SparkEngineError('rejected', 'Spark turned this payment down. Nothing was sent.');
    }
    const transfer: SparkEngineTransfer = { ...draft, direction: 'outgoing', createdAt: network.time() };
    account.available -= draft.amountSats + draft.feeSats;
    account.leafVersion += 1;
    account.transfers.set(draft.id, transfer);
    deliver();
    if (lost === 'after-send') throw unknown();
    return receiptOf(transfer);
  };

  const inspect = (address: string): SparkAddressInfo => {
    const bytes = bech32m.fromWords(bech32m.decode(address as `${string}1${string}`, ADDRESS_LIMIT).words);
    if (bytes.length < KEY_BYTES) throw new Error('Malformed Spark address');
    if (bytes.length === KEY_BYTES) return { kind: 'address' };
    const terms = JSON.parse(new TextDecoder().decode(bytes.slice(KEY_BYTES))) as InvoiceTerms;
    return {
      kind: 'sats-invoice',
      amountSats: terms.amount === null ? null : BigInt(terms.amount),
      memo: terms.memo,
      expiresAt: terms.expiresAt,
    };
  };

  return {
    async init() {
      online();
    },
    async destroy() {},
    async sync() {
      online();
      for (const key of account.unclaimed.splice(0)) {
        const transfer = account.transfers.get(key);
        if (!transfer) continue;
        account.transfers.set(key, { ...transfer, status: 'completed' });
        account.available += transfer.amountSats;
        account.leafVersion += 1;
      }
    },

    async getSparkAddress() {
      return account.address;
    },
    async getDepositAddress() {
      online();
      return account.depositAddress;
    },
    async getBalance() {
      online();
      return {
        available: account.available,
        owned: account.available + held(),
        incoming: incoming(),
        tokens: account.tokens,
      };
    },
    async listTransfers(limit) {
      online();
      return [...account.transfers.values()].reverse().slice(0, limit);
    },
    async getTransfer(id) {
      online();
      return account.transfers.get(id) ?? account.transfers.get(`in:${id}`) ?? null;
    },

    async createSparkInvoice({ amountSats, memo, expiresAt }) {
      const terms: InvoiceTerms = { amount: amountSats?.toString() ?? null, memo: memo ?? null, expiresAt };
      const key = bech32m.fromWords(
        bech32m.decode(account.address as `${string}1${string}`, ADDRESS_LIMIT).words
      );
      return bech32m.encode(
        'sparkrt',
        bech32m.toWords(concatBytes(key, utf8ToBytes(JSON.stringify(terms)))),
        ADDRESS_LIMIT
      );
    },
    async createLightningInvoice({ amountSats, memo, expirySeconds }) {
      online();
      return network.issueInvoice(account.address, amountSats, memo ?? '', expirySeconds);
    },
    inspectSparkAddress: inspect,

    newTransferId: newId,
    async sendSpark({ address, amountSats, transferId }) {
      const key = bech32m.fromWords(bech32m.decode(address as `${string}1${string}`, ADDRESS_LIMIT).words);
      const payee = bech32m.encode('sparkrt', bech32m.toWords(key.slice(0, KEY_BYTES)), ADDRESS_LIMIT);
      return commit(
        { id: transferId, kind: 'spark', status: 'completed', amountSats, feeSats: 0n, txid: null, preimage: null },
        () => network.credit(payee, transferId, 'spark', amountSats, null)
      );
    },
    async estimateLightningFee() {
      online();
      return network.lightningFeeSats;
    },
    async payLightning({ invoice, amountSats, maxFeeSats, transferId }) {
      const parsed = parseBolt11(invoice);
      const issued = parsed ? network.invoices.get(parsed.paymentHash) : undefined;
      const amount = parsed?.amountSats ?? amountSats;
      if (!issued || amount === undefined || network.lightningFeeSats > maxFeeSats) {
        throw new SparkEngineError('rejected', 'Spark turned this payment down. Nothing was sent.');
      }
      const hold = network.holdLightning;
      return commit(
        {
          id: transferId,
          kind: 'lightning',
          status: hold ? 'pending' : 'completed',
          amountSats: amount,
          feeSats: network.lightningFeeSats,
          txid: null,
          preimage: hold ? null : issued.preimage,
        },
        () => {
          if (hold) network.heldPreimages.set(transferId, issued.preimage);
          else if (issued.payee) network.credit(issued.payee, transferId, 'lightning', amount, issued.preimage);
        }
      );
    },
    async quoteWithdrawal() {
      online();
      return { id: newId(), feeSats: WITHDRAWAL_FEE, expiresAt: network.time() + 5 * 60_000 };
    },
    async withdraw({ amountSats, quote }) {
      return commit(
        {
          id: newId(),
          kind: 'withdrawal',
          status: 'pending',
          amountSats,
          feeSats: quote.feeSats,
          txid: bytesToHex(randomBytes(32)),
          preimage: null,
        },
        () => undefined
      );
    },
    async resolveSend(transferId) {
      online();
      const transfer = account.transfers.get(transferId);
      if (!transfer || transfer.status === 'failed') return { kind: 'not-sent' };
      return { kind: 'sent', receipt: receiptOf(transfer) };
    },

    async listDeposits() {
      online();
      return account.deposits.map(({ txid, vout, confirmed }) => ({ txid, vout, confirmed }));
    },
    async quoteDeposit({ txid, vout }) {
      online();
      const deposit = account.deposits.find((d) => d.txid === txid && d.vout === vout);
      if (!deposit?.confirmed || deposit.amountSats <= DEPOSIT_FEE) {
        throw new SparkEngineError('unavailable', 'This deposit cannot be claimed yet.');
      }
      return { txid, vout, creditSats: deposit.amountSats - DEPOSIT_FEE, signature: 'simulated' };
    },
    async claimDeposit({ txid, vout, creditSats }) {
      online();
      const index = account.deposits.findIndex((d) => d.txid === txid && d.vout === vout);
      if (index < 0) throw new SparkEngineError('unavailable', 'This deposit was already claimed.');
      account.deposits.splice(index, 1);
      network.credit(account.address, newId(), 'deposit', creditSats, null);
    },

    async listLeafIds() {
      online();
      return account.available > 0n ? [`leaf-${account.leafVersion}`] : [];
    },
    async listExitLeaves() {
      online();
      if (account.available === 0n) return [];
      return [
        {
          leafId: `leaf-${account.leafVersion}`,
          valueSats: account.available,
          nodeTxs: ['00'],
          refundTx: '00',
        },
      ];
    },
  };
}
