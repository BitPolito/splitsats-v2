/**
 * @splitsats/wallet-spark — Outbound payment intents (AGENTS.md 3.4).
 *
 * Every send is written to StoragePort, under the transfer ID it will use, before the engine is
 * asked to send. If the answer is lost (crash, network), the same ID tells whether the money left,
 * and paying again under that ID can never pay twice.
 */

import type { StoragePort } from '@splitsats/wallet-contract';

export type SparkRail = 'spark' | 'lightning' | 'bitcoin';

/**
 * - `pending`: written, answer not in yet (after a restart this means unknown)
 * - `in-flight`: accepted, still travelling (Lightning, withdrawals)
 * - `unknown`: no clear answer; must be settled before paying again
 */
export type SparkIntentStatus = 'pending' | 'in-flight' | 'unknown' | 'sent' | 'failed' | 'dismissed';

export interface SparkPaymentIntent {
  /** Transfer ID for Spark and Lightning; a local ID for withdrawals, which have none upfront. */
  id: string;
  rail: SparkRail;
  target: string;
  isInvoice: boolean;
  amountSats: bigint;
  /** True when the Lightning invoice leaves the amount to the payer. */
  openAmount: boolean;
  maxFeeSats: bigint;
  paymentHash: string | null;
  /** Set for withdrawals once the engine reports it. */
  transferId: string | null;
  status: SparkIntentStatus;
  createdAt: number;
}

const INTENTS_NS = 'spark:payment-intents';
const OPEN: readonly SparkIntentStatus[] = ['pending', 'in-flight', 'unknown'];

type StoredIntent = Omit<SparkPaymentIntent, 'amountSats' | 'maxFeeSats'> & {
  amountSats: string;
  maxFeeSats: string;
};

export class PaymentIntentStore {
  constructor(private readonly storage: StoragePort) {}

  async save(intent: SparkPaymentIntent): Promise<void> {
    const stored: StoredIntent = {
      ...intent,
      amountSats: intent.amountSats.toString(),
      maxFeeSats: intent.maxFeeSats.toString(),
    };
    await this.storage.set(INTENTS_NS, intent.id, JSON.stringify(stored));
  }

  async get(id: string): Promise<SparkPaymentIntent | null> {
    const raw = await this.storage.get(INTENTS_NS, id);
    return raw === null ? null : parse(raw);
  }

  async list(): Promise<SparkPaymentIntent[]> {
    return Object.values(await this.storage.list(INTENTS_NS))
      .map(parse)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async listOpen(): Promise<SparkPaymentIntent[]> {
    return (await this.list()).filter((i) => OPEN.includes(i.status));
  }
}

function parse(raw: string): SparkPaymentIntent {
  const stored = JSON.parse(raw) as StoredIntent;
  return { ...stored, amountSats: BigInt(stored.amountSats), maxFeeSats: BigInt(stored.maxFeeSats) };
}
