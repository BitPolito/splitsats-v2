/**
 * @splitsats/wallet-rgb — Simulated RGB engine (tests + web preview only).
 *
 * An in-memory stand-in for rgb-lib that follows the same rules the real engine enforces, closely
 * enough for unit tests and for building screens on platforms where the native engine cannot
 * load (Expo web). Several wallets can share one `SimulatedRgbNetwork` and pay each other;
 * nothing confirms until `network.mine()`.
 *
 * Never wire this into a production build: it holds no keys and moves no real funds.
 */

import type {
  RgbEngine,
  RgbEngineAsset,
  RgbEngineInvoiceData,
  RgbEngineInvoiceReceive,
  RgbEngineReceiveParams,
  RgbEngineTransaction,
  RgbEngineTransfer,
  RgbEngineUnspent,
  RgbNetwork,
  RgbTransferStatus,
} from './engine.js';

const COLORED_UTXO_SIZE = 1_000;
const WITNESS_SATS = 1_000;
const SIM_FEE_SATS = 500;

interface SimAsset {
  assetId: string;
  ticker: string;
  name: string;
  precision: number;
  settled: number;
  incoming: number;
  outgoing: number;
}

interface SimInvoice {
  invoice: string;
  recipientId: string;
  owner: SimulatedWalletState;
  assetId?: string;
  amount?: number;
  witness: boolean;
  expiration: number;
  transferIdx: number;
  used: boolean;
  paidAssetId?: string;
}

interface PendingMove {
  apply: () => void;
}

class SimulatedWalletState {
  vanillaSettled = 0;
  vanillaIncoming = 0;
  freeColorable = 0;
  pendingBlinded = 0;
  readonly assets = new Map<string, SimAsset>();
  readonly transfers: RgbEngineTransfer[] = [];
  readonly txs: RgbEngineTransaction[] = [];
  readonly addresses: string[] = [];
  constructor(readonly label: string) {}

  addTransfer(t: Omit<RgbEngineTransfer, 'idx' | 'batchTransferIdx'>): RgbEngineTransfer {
    const idx = this.transfers.length + 1;
    const transfer = { ...t, idx, batchTransferIdx: idx };
    this.transfers.push(transfer);
    return transfer;
  }

  occupiedColorable(): number {
    let n = 0;
    for (const a of this.assets.values()) if (a.settled + a.incoming > 0) n += 1;
    return n;
  }
}

export class SimulatedRgbNetwork {
  private seq = 0;
  private height = 100;
  readonly invoices = new Map<string, SimInvoice>();
  readonly addressBook = new Map<string, SimulatedWalletState>();
  private readonly mempool: PendingMove[] = [];
  private readonly unconfirmed: { wallet: SimulatedWalletState; txid: string }[] = [];

  private mineTimer: ReturnType<typeof setTimeout> | null = null;

  /** `autoMineMs` confirms queued transactions after a delay (web preview); tests mine by hand. */
  constructor(
    readonly network: RgbNetwork = 'regtest',
    private readonly options: { autoMineMs?: number } = {}
  ) {}

  nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}${this.seq.toString(16).padStart(8, '0')}`;
  }

  txid(): string {
    this.seq += 1;
    return this.seq.toString(16).padStart(64, 'a');
  }

  newAddress(owner: SimulatedWalletState): string {
    const prefix = this.network === 'mainnet' ? 'bc1q' : this.network === 'regtest' ? 'bcrt1q' : 'tb1q';
    this.seq += 1;
    const address = `${prefix}${this.seq.toString(36).padStart(38, '0')}`;
    this.addressBook.set(address, owner);
    owner.addresses.push(address);
    return address;
  }

  queue(move: PendingMove, wallet: SimulatedWalletState, txid: string): void {
    this.mempool.push(move);
    this.unconfirmed.push({ wallet, txid });
    if (this.options.autoMineMs !== undefined && !this.mineTimer) {
      this.mineTimer = setTimeout(() => {
        this.mineTimer = null;
        this.mine();
      }, this.options.autoMineMs);
    }
  }

  /** Test helper: pays `sats` to an address of a simulated wallet (unconfirmed until mined). */
  faucet(address: string, sats: number): string {
    const owner = this.addressBook.get(address);
    if (!owner) throw new Error('Unknown simulated address');
    const txid = this.txid();
    owner.vanillaIncoming += sats;
    owner.txs.push({ transactionType: 'User', txid, received: sats, sent: 0, fee: 0 });
    this.queue(
      {
        apply: () => {
          owner.vanillaIncoming -= sats;
          owner.vanillaSettled += sats;
        },
      },
      owner,
      txid
    );
    return txid;
  }

  /** Confirms everything in the mempool. */
  mine(): void {
    this.height += 1;
    const moves = this.mempool.splice(0);
    for (const m of moves) m.apply();
    const timestamp = Math.floor(Date.now() / 1000);
    for (const { wallet, txid } of this.unconfirmed.splice(0)) {
      const tx = wallet.txs.find((t) => t.txid === txid);
      if (tx && !tx.confirmationTime) tx.confirmationTime = { height: this.height, timestamp };
    }
  }

  nowSec(): number {
    return Math.floor(Date.now() / 1000);
  }
}

function setStatus(transfer: RgbEngineTransfer, status: RgbTransferStatus): void {
  transfer.status = status;
  transfer.updatedAt = Math.floor(Date.now() / 1000);
}

export interface SimulatedRgbEngine extends RgbEngine {
  readonly network: SimulatedRgbNetwork;
  /** Test helper: issues a fungible (NIA) asset into this wallet and returns its contract ID. */
  issueAsset(params: { ticker: string; name: string; precision: number; amount: number; assetId?: string }): string;
}

export function createSimulatedRgbEngine(
  network: SimulatedRgbNetwork,
  label = 'wallet'
): SimulatedRgbEngine {
  const w = new SimulatedWalletState(label);
  let destroyed = false;
  const live = () => {
    if (destroyed) throw new Error('Simulated engine destroyed');
  };

  const assetView = (a: SimAsset): RgbEngineAsset => ({
    assetId: a.assetId,
    ticker: a.ticker,
    name: a.name,
    precision: a.precision,
    balance: {
      settled: a.settled,
      future: a.settled + a.incoming - a.outgoing,
      spendable: a.settled - a.outgoing,
    },
  });

  const receive = (params: RgbEngineReceiveParams, witness: boolean): RgbEngineInvoiceReceive => {
    live();
    if (!witness) {
      if (w.freeColorable === 0) throw new Error('InsufficientAllocationSlots: create UTXOs first');
      w.freeColorable -= 1;
      w.pendingBlinded += 1;
    }
    const recipientId = network.nextId(witness ? 'wvout:' : 'utxob:');
    const expiration = network.nowSec() + (params.durationSeconds ?? 86_400);
    const invoice = `rgb:${params.assetId?.replace(/^rgb:/, '') ?? '~'}/${params.amount ?? '~'}/${recipientId}?expiry=${expiration}&endpoints=rpcs://proxy.sim/json-rpc`;
    const transfer = w.addTransfer({
      createdAt: network.nowSec(),
      updatedAt: network.nowSec(),
      status: 'WaitingCounterparty',
      kind: witness ? 'ReceiveWitness' : 'ReceiveBlind',
      assignments: [],
      ...(params.amount !== undefined
        ? { requestedAssignment: { type: 'Fungible', amount: params.amount } }
        : {}),
      recipientId,
      expiration,
      invoiceString: invoice,
    });
    network.invoices.set(invoice, {
      invoice,
      recipientId,
      owner: w,
      ...(params.assetId !== undefined ? { assetId: params.assetId } : {}),
      ...(params.amount !== undefined ? { amount: params.amount } : {}),
      witness,
      expiration,
      transferIdx: transfer.idx,
      used: false,
    });
    return { invoice, recipientId, expirationTimestamp: expiration, batchTransferIdx: transfer.batchTransferIdx };
  };

  const engine: SimulatedRgbEngine = {
    network,
    async init() {},
    async goOnline() {
      live();
    },
    async destroy() {
      destroyed = true;
    },
    async getAddress() {
      live();
      return network.newAddress(w);
    },
    async getBtcBalance() {
      live();
      const colored = (w.freeColorable + w.pendingBlinded + w.occupiedColorable()) * COLORED_UTXO_SIZE;
      return {
        vanilla: {
          settled: w.vanillaSettled,
          future: w.vanillaSettled + w.vanillaIncoming,
          spendable: w.vanillaSettled,
        },
        colored: { settled: colored, future: colored, spendable: colored },
      };
    },
    async listUnspents() {
      live();
      const out: RgbEngineUnspent[] = [];
      const utxo = (colorable: boolean, btcAmount: number) => ({
        outpoint: { txid: network.txid(), vout: 0 },
        btcAmount,
        colorable,
        exists: true,
      });
      if (w.vanillaSettled > 0) out.push({ utxo: utxo(false, w.vanillaSettled), rgbAllocations: [], pendingBlinded: 0 });
      for (let i = 0; i < w.freeColorable; i++) out.push({ utxo: utxo(true, COLORED_UTXO_SIZE), rgbAllocations: [], pendingBlinded: 0 });
      for (let i = 0; i < w.pendingBlinded; i++) out.push({ utxo: utxo(true, COLORED_UTXO_SIZE), rgbAllocations: [], pendingBlinded: 1 });
      for (const a of w.assets.values()) {
        if (a.settled + a.incoming <= 0) continue;
        out.push({
          utxo: utxo(true, COLORED_UTXO_SIZE),
          rgbAllocations: [{ assetId: a.assetId, assignment: { type: 'Fungible', amount: a.settled }, settled: true }],
          pendingBlinded: 0,
        });
      }
      return out;
    },
    async sendBtc({ address, amount, feeRate }) {
      live();
      const fee = Math.ceil(feeRate) * 150;
      if (amount + fee > w.vanillaSettled) throw new Error('InsufficientBitcoins');
      const txid = network.txid();
      w.vanillaSettled -= amount + fee;
      w.txs.push({ transactionType: 'User', txid, received: 0, sent: amount + fee, fee });
      const receiver = network.addressBook.get(address);
      if (receiver) {
        receiver.vanillaIncoming += amount;
        receiver.txs.push({ transactionType: 'User', txid, received: amount, sent: 0, fee: 0 });
        network.queue(
          {
            apply: () => {
              receiver.vanillaIncoming -= amount;
              receiver.vanillaSettled += amount;
            },
          },
          receiver,
          txid
        );
      }
      network.queue({ apply: () => {} }, w, txid);
      return txid;
    },
    async createUtxos({ num = 5, size = COLORED_UTXO_SIZE }) {
      live();
      const cost = num * size + SIM_FEE_SATS;
      if (cost > w.vanillaSettled) throw new Error('InsufficientBitcoins');
      w.vanillaSettled -= cost;
      w.freeColorable += num;
      const txid = network.txid();
      w.txs.push({ transactionType: 'CreateUtxos', txid, received: num * size, sent: cost, fee: SIM_FEE_SATS });
      network.queue({ apply: () => {} }, w, txid);
      return num;
    },
    async estimateFeeRate() {
      return { feeRate: 2 };
    },
    async listAssets() {
      live();
      return { nia: [...w.assets.values()].map(assetView) };
    },
    async blindReceive(params) {
      return receive(params, false);
    },
    async witnessReceive(params) {
      return receive(params, true);
    },
    async decodeRGBInvoice({ invoice }): Promise<RgbEngineInvoiceData> {
      const inv = network.invoices.get(invoice);
      if (!inv) throw new Error('InvalidInvoice');
      return {
        invoice,
        recipientId: inv.recipientId,
        ...(inv.assetId !== undefined ? { assetId: inv.assetId } : {}),
        network: network.network,
        assignment: inv.amount !== undefined ? { type: 'Fungible', amount: inv.amount } : { type: 'Any' },
        expirationTimestamp: inv.expiration,
        transportEndpoints: ['rpcs://proxy.sim/json-rpc'],
      };
    },
    async onchainSend({ invoice, assetId, amount, feeRate = 2, witnessData }) {
      live();
      const inv = network.invoices.get(invoice);
      if (!inv || inv.used) throw new Error('InvalidInvoice');
      if (inv.expiration < network.nowSec()) throw new Error('InvoiceExpired');
      const contractId = inv.assetId ?? assetId;
      const qty = inv.amount ?? amount;
      if (!contractId || !qty) throw new Error('InvalidInvoice: asset and amount required');
      const mine = w.assets.get(contractId);
      if (!mine || mine.settled - mine.outgoing < qty) throw new Error('InsufficientAssets');
      if (inv.witness && !witnessData) throw new Error('WitnessDataRequired');
      const extra = inv.witness ? (witnessData?.amountSat ?? WITNESS_SATS) : 0;
      const fee = Math.ceil(feeRate) * 250;
      if (w.vanillaSettled < fee + extra) throw new Error('InsufficientBitcoins');

      inv.used = true;
      inv.paidAssetId = contractId;
      w.vanillaSettled -= fee + extra;
      mine.outgoing += qty;
      const txid = network.txid();
      w.txs.push({ transactionType: 'RgbSend', txid, received: 0, sent: fee + extra, fee });

      const sendTransfer = w.addTransfer({
        createdAt: network.nowSec(),
        updatedAt: network.nowSec(),
        status: 'WaitingConfirmations',
        kind: 'Send',
        assignments: [{ type: 'Fungible', amount: qty }],
        txid,
        recipientId: inv.recipientId,
        invoiceString: invoice,
      });

      const receiver = inv.owner;
      let theirs = receiver.assets.get(contractId);
      if (!theirs) {
        theirs = { ...mine, settled: 0, incoming: 0, outgoing: 0 };
        receiver.assets.set(contractId, theirs);
      }
      theirs.incoming += qty;
      const recvTransfer = receiver.transfers.find((t) => t.idx === inv.transferIdx);
      if (recvTransfer) {
        recvTransfer.assignments = [{ type: 'Fungible', amount: qty }];
        recvTransfer.txid = txid;
        setStatus(recvTransfer, 'WaitingConfirmations');
      }
      const target = theirs;
      network.queue(
        {
          apply: () => {
            mine.settled -= qty;
            mine.outgoing -= qty;
            target.incoming -= qty;
            target.settled += qty;
            if (!inv.witness) receiver.pendingBlinded = Math.max(0, receiver.pendingBlinded - 1);
            setStatus(sendTransfer, 'Settled');
            if (recvTransfer) setStatus(recvTransfer, 'Settled');
          },
        },
        w,
        txid
      );
      return { txid, batchTransferIdx: sendTransfer.batchTransferIdx };
    },
    async listTransfers(assetId) {
      live();
      if (!assetId) return [...w.transfers];
      return w.transfers.filter((t) => {
        if (!t.invoiceString) return t.kind === 'Issuance' && t.recipientId === assetId;
        const inv = network.invoices.get(t.invoiceString);
        return (inv?.assetId ?? inv?.paidAssetId) === assetId;
      });
    },
    async listTransactions() {
      live();
      return [...w.txs];
    },
    async refreshWallet() {
      live();
      const now = network.nowSec();
      for (const t of w.transfers) {
        if (t.status === 'WaitingCounterparty' && t.expiration !== undefined && t.expiration < now) {
          setStatus(t, 'Failed');
        }
      }
    },
    async syncWallet() {
      live();
    },
    async failTransfers({ batchTransferIdx }) {
      live();
      let changed = false;
      for (const t of w.transfers) {
        if (t.status !== 'WaitingCounterparty') continue;
        if (batchTransferIdx !== undefined && t.batchTransferIdx !== batchTransferIdx) continue;
        setStatus(t, 'Failed');
        if (t.kind === 'ReceiveBlind') {
          w.pendingBlinded = Math.max(0, w.pendingBlinded - 1);
          w.freeColorable += 1;
        }
        changed = true;
      }
      return changed;
    },
    async getConsignment(assetId, txid) {
      return `sim-consignment:${assetId}:${txid}`;
    },
    issueAsset({ ticker, name, precision, amount, assetId }) {
      const id = assetId ?? `rgb:${network.nextId('sim')}-${ticker.toLowerCase()}`;
      w.assets.set(id, { assetId: id, ticker, name, precision, settled: amount, incoming: 0, outgoing: 0 });
      w.addTransfer({
        createdAt: network.nowSec(),
        updatedAt: network.nowSec(),
        status: 'Settled',
        kind: 'Issuance',
        assignments: [{ type: 'Fungible', amount }],
        recipientId: id,
      });
      return id;
    },
  };
  return engine;
}
