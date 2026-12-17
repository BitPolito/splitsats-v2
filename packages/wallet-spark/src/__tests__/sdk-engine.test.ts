import { describe, expect, it, vi } from 'vitest';
import { createSdkSparkEngine, fromSdkTransfer, type SdkTransfer, type SdkWallet } from '../sdk-engine.js';

class ValidationError extends Error {}
class InUseError extends Error {
  constructor(readonly transfer: SdkTransfer) {
    super('in use');
  }
}

const transfer = (over: Partial<SdkTransfer> = {}): SdkTransfer => ({
  id: 't1',
  status: 'TRANSFER_STATUS_SENDER_KEY_TWEAKED',
  type: 'TRANSFER',
  transferDirection: 'OUTGOING',
  totalValue: 100,
  valueReceivedByWallet: 0,
  valueSentByWallet: 100,
  createdTime: new Date(5),
  userRequest: undefined,
  ...over,
});

const sats = (originalValue: number) => ({ originalValue, originalUnit: 'SATOSHI' });

async function engineWith(wallet: Partial<SdkWallet>) {
  const engine = createSdkSparkEngine({
    open: async () => wallet as SdkWallet,
    newTransferId: () => 't1',
    decodeAddress: () => ({}),
    listDeposits: async () => [{ txid: 'd', vout: 0, isConfirmed: true, amountSats: 0 }],
    exitChain: async () => [{ nodeTx: Uint8Array.of(1, 255) }],
    fastExitSpeed: 'FAST',
    errors: { validation: ValidationError, transferIdInUse: InUseError },
  });
  await engine.init();
  return engine;
}

describe('fromSdkTransfer', () => {
  it('counts a Spark send as done once the keys are handed on, a receive once claimed', () => {
    expect(fromSdkTransfer(transfer()).status).toBe('completed');
    expect(
      fromSdkTransfer(transfer({ transferDirection: 'INCOMING', valueReceivedByWallet: 100 })).status
    ).toBe('pending');
  });
  it('takes the provider word for Lightning and splits out the fee', () => {
    const lightning = (status: string) =>
      fromSdkTransfer(transfer({ type: 'PREIMAGE_SWAP', userRequest: { status, fee: sats(3) } }));
    expect(lightning('LIGHTNING_PAYMENT_INITIATED').status).toBe('pending');
    expect(lightning('LIGHTNING_PAYMENT_FAILED').status).toBe('failed');
    expect(lightning('TRANSFER_COMPLETED')).toMatchObject({ status: 'completed', amountSats: 97n, feeSats: 3n });
  });
});

describe('createSdkSparkEngine', () => {
  const pay = { address: 'a', isInvoice: false, amountSats: 100n, transferId: 't1' };

  it('keeps SDK messages to itself and sorts failures by whether money can have moved', async () => {
    const secret = 'identity 02abc trace 123';
    const rejected = await engineWith({ transfer: () => Promise.reject(new ValidationError(secret)) });
    await expect(rejected.sendSpark(pay)).rejects.toMatchObject({ code: 'rejected' });
    const lost = await engineWith({ transfer: () => Promise.reject(new Error(secret)) });
    const error = await lost.sendSpark(pay).catch((e: Error) => e);
    expect(error).toMatchObject({ code: 'outcome-unknown' });
    expect(String(error)).not.toContain('02abc');
  });

  it('treats an ID that is already in use as the original payment', async () => {
    const engine = await engineWith({ transfer: () => Promise.reject(new InUseError(transfer())) });
    expect(await engine.sendSpark(pay)).toMatchObject({ transferId: 't1', settled: true });
  });

  it('finds the error inside an invoice result', async () => {
    const engine = await engineWith({
      fulfillSparkInvoice: async () => ({
        satsTransactionSuccess: [],
        satsTransactionErrors: [],
        invalidInvoices: [{ error: new ValidationError('bad') }],
      }),
    });
    await expect(engine.sendSpark({ ...pay, isInvoice: true })).rejects.toMatchObject({ code: 'rejected' });
  });

  it('does not call a Lightning payment settled while it is travelling', async () => {
    const committed = (status: string) =>
      engineWith({
        resolveSendOutcome: async () => ({
          kind: 'committed',
          transfer: transfer({ type: 'PREIMAGE_SWAP', userRequest: { status, fee: sats(1) } }),
        }),
      });
    expect(await (await committed('LIGHTNING_PAYMENT_INITIATED')).resolveSend('t1')).toMatchObject({
      kind: 'sent',
      receipt: { settled: false },
    });
    expect(await (await committed('USER_SWAP_RETURNED')).resolveSend('t1')).toEqual({ kind: 'not-sent' });
  });

  it('charges the withdrawal fee on top of the amount', async () => {
    const withdraw = vi.fn(async () => ({
      id: 'SparkCoopExitRequest:1',
      status: 'INITIATED',
      createdAt: '2026-01-01T00:00:00Z',
      fee: sats(1),
      l1BroadcastFee: sats(2),
      coopExitTxid: 'ab',
    }));
    const engine = await engineWith({ withdraw });
    const receipt = await engine.withdraw({
      address: 'bcrt1q',
      amountSats: 1_000n,
      quote: { id: 'q', feeSats: 3n, expiresAt: 0 },
    });
    expect(receipt).toMatchObject({ settled: false, txid: 'ab', transferId: 'SparkCoopExitRequest:1' });
    expect(withdraw).toHaveBeenCalledWith(
      expect.objectContaining({ amountSats: 1000, feeAmountSats: 3, deductFeeFromWithdrawalAmount: false })
    );
  });

  it('reports a deposit without an amount as unknown, not as zero', async () => {
    const engine = await engineWith({});
    expect(await engine.listDeposits()).toEqual([{ txid: 'd', vout: 0, confirmed: true, amountSats: null }]);
  });

  it('hex-encodes the exit transactions', async () => {
    const engine = await engineWith({
      getLeaves: async () => [{ id: 'l', value: 8, refundTx: Uint8Array.of(0, 16) }],
    });
    expect(await engine.listExitLeaves()).toEqual([
      { leafId: 'l', valueSats: 8n, nodeTxs: ['01ff'], refundTx: '0010' },
    ]);
  });
});
