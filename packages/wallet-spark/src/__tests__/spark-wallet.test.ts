import { describe, expect, it } from 'vitest';
import type { UnifiedReceivePayload } from '@splitsats/wallet-contract';
import { SimulatedSparkNetwork } from '../simulated-engine.js';
import { createSparkWallet, type SparkWallet } from '../spark-wallet.js';
import { MemoryStorage, openFunded, openWallet, seedOf } from './helpers.js';

const available = async (w: SparkWallet) => (await w.getOverview()).btc.available;
const payTo = (...endpoints: UnifiedReceivePayload['endpoints']): UnifiedReceivePayload => ({
  endpoints,
  recipientPubkey: 'bob',
});

describe('WalletProtocol conformance', () => {
  it('refuses to work before init and after dispose', async () => {
    const network = new SimulatedSparkNetwork();
    const wallet = await openWallet(network, 1);
    await wallet.dispose();
    await expect(wallet.getBalances()).rejects.toMatchObject({ code: 'not-initialized' });
  });

  it('refuses networks Spark does not run on', async () => {
    const wallet = createSparkWallet({ createEngine: () => Promise.reject(new Error('unused')) });
    await expect(
      wallet.init({ network: 'signet', seed: seedOf(1), storage: new MemoryStorage() })
    ).rejects.toMatchObject({ code: 'unsupported-network' });
  });

  it('settles Spark to Spark with a proof both sides verify', async () => {
    const { alice, bob } = await openFunded(10_000n);
    const endpoint = await bob.createReceiveEndpoint({ asset: 'BTC', amount: 4_000n, memo: 'Dinner' });
    const quote = await alice.quotePayment(payTo(endpoint), 'BTC', 4_000n);
    expect(quote).toMatchObject({ routeType: 'direct', estimatedFee: 0n, targetProtocol: 'spark' });
    const proof = await alice.executePayment(quote!);
    expect(proof.proofType).toBe('spark-transfer');
    await bob.sync();
    expect(await alice.verifyProof(proof)).toBe(true);
    expect(await bob.verifyProof(proof)).toBe(true);
    expect(await bob.verifyProof({ ...proof, amount: 4_001n })).toBe(false);
    expect(await available(alice)).toBe(6_000n);
    expect(await available(bob)).toBe(4_000n);
  });

  it('bridges to Lightning and proves it with the preimage', async () => {
    const { network, alice, bob } = await openFunded(10_000n);
    const { invoice } = await bob.createLightningInvoice({ amountSats: 2_000n });
    const quote = await alice.quotePayment(
      payTo({ protocol: 'lightning', asset: 'BTC', uri: invoice }),
      'BTC',
      2_000n
    );
    expect(quote).toMatchObject({ routeType: 'lightning-bridge', estimatedFee: network.lightningFeeSats });
    const proof = await alice.executePayment(quote!);
    expect(proof).toMatchObject({ protocol: 'lightning', proofType: 'preimage' });
    expect(await alice.verifyProof(proof)).toBe(true);
    expect(await bob.verifyProof(proof)).toBe(true);
    expect(await bob.verifyProof({ ...proof, proofValue: '00'.repeat(32) })).toBe(false);
  });

  it('uses a quote once, and quotes nothing for other assets or mismatched amounts', async () => {
    const { alice, bob } = await openFunded(10_000n);
    const endpoint = await bob.createReceiveEndpoint({ asset: 'BTC', amount: 100n });
    expect(await alice.quotePayment(payTo(endpoint), 'BTC', 99n)).toBeNull();
    expect(await alice.quotePayment(payTo(endpoint), 'L-USDt', 100n)).toBeNull();
    const quote = await alice.quotePayment(payTo(endpoint), 'BTC', 100n);
    await alice.executePayment(quote!);
    await expect(alice.executePayment(quote!)).rejects.toMatchObject({ code: 'unknown-quote' });
  });

  it('saves an exit kit that survives the operators going away', async () => {
    const { network, alice } = await openFunded(10_000n);
    expect((await alice.getOverview()).exitKitSavedAt).not.toBeNull();
    network.offline = true;
    const plan = await alice.getEmergencyExitPlan();
    expect(plan.supported).toBe(true);
    expect(JSON.parse(plan.recoveryPayload!).leaves).toHaveLength(1);
    const health = await alice.sync();
    expect(health.synced).toBe(false);
    expect(health.warnings[0]).toMatch(/Could not reach/);
  });
});

describe('sending', () => {
  it('never pays twice when the answer is lost after the money moved', async () => {
    const { network, alice, bob } = await openFunded(10_000n);
    const destination = (await bob.getOverview()).sparkAddress;
    const params = { destination, amountSats: 1_000n, maxFeeSats: 0n };
    network.loseNextAnswer = 'after-send';
    await expect(alice.send(params)).rejects.toMatchObject({ code: 'outcome-unknown' });
    // The same payment again is refused until the first one is settled.
    await expect(alice.send(params)).rejects.toMatchObject({ code: 'already-in-progress' });
    const [open] = (await alice.getOverview({ skipSync: true })).openPayments;
    expect(open).toMatchObject({ state: 'unknown', canRetry: true });
    expect((await alice.retryPayment(open!.id)).transferId).toBe(open!.id);
    expect(await available(alice)).toBe(9_000n);
    expect(await available(bob)).toBe(1_000n);
    expect((await alice.getOverview()).openPayments).toEqual([]);
  });

  it('finds out on sync that a lost payment never left', async () => {
    const { network, alice, bob } = await openFunded(10_000n);
    network.loseNextAnswer = 'before-send';
    const destination = (await bob.getOverview()).sparkAddress;
    await expect(alice.send({ destination, amountSats: 1_000n, maxFeeSats: 0n })).rejects.toThrow();
    const overview = await alice.getOverview();
    expect(overview.openPayments).toEqual([]);
    expect(overview.btc.available).toBe(10_000n);
  });

  it('writes the intent before sending, so a restart still knows about it', async () => {
    const storage = new MemoryStorage();
    const { network, alice, bob } = await openFunded(10_000n, storage);
    network.loseNextAnswer = 'after-send';
    const destination = (await bob.getOverview()).sparkAddress;
    await expect(alice.send({ destination, amountSats: 1_000n, maxFeeSats: 0n })).rejects.toThrow();
    await alice.dispose();
    const reopened = await openWallet(network, 1, storage);
    expect((await reopened.getOverview({ skipSync: true })).openPayments).toHaveLength(1);
    // Another phrase on the same device sees none of it.
    const other = await openWallet(network, 3, storage);
    expect((await other.getOverview()).openPayments).toEqual([]);
  });

  it('keeps a slow Lightning payment in flight, then settles or refunds it', async () => {
    for (const result of ['completed', 'failed'] as const) {
      const { network, alice } = await openFunded(10_000n);
      network.holdLightning = true;
      const destination = network.createOutsideInvoice(1_000n);
      const sent = await alice.send({ destination, maxFeeSats: 3n });
      expect(sent.settled).toBe(false);
      expect((await alice.getOverview()).openPayments[0]).toMatchObject({ state: 'in-flight', canRetry: false });
      network.finishLightning(result);
      const after = await alice.getOverview();
      expect(after.openPayments).toEqual([]);
      expect(after.btc.available).toBe(result === 'completed' ? 8_997n : 10_000n);
    }
  });

  it('reports a Lightning settlement as pending instead of failed', async () => {
    const { network, alice } = await openFunded(10_000n);
    network.holdLightning = true;
    const uri = network.createOutsideInvoice(1_000n);
    const quote = await alice.quotePayment(payTo({ protocol: 'lightning', asset: 'BTC', uri }), 'BTC', 1_000n);
    await expect(alice.executePayment(quote!)).rejects.toMatchObject({ code: 'payment-pending' });
  });

  it('checks fee, balance, amount and expiry before sending', async () => {
    const { network, alice } = await openFunded(1_000n);
    const open = network.createOutsideInvoice(null);
    await expect(alice.estimateSend({ destination: open })).rejects.toMatchObject({ code: 'amount-required' });
    expect(await alice.estimateSend({ destination: open, amountSats: 998n })).toMatchObject({
      totalSats: 1_001n,
      enough: false,
    });
    await expect(alice.send({ destination: open, amountSats: 998n, maxFeeSats: 3n })).rejects.toMatchObject({
      code: 'insufficient-funds',
    });
    await expect(alice.send({ destination: open, amountSats: 10n, maxFeeSats: 2n })).rejects.toMatchObject({
      code: 'fee-changed',
    });
    const expired = network.createOutsideInvoice(10n, 'late', 0);
    await expect(alice.estimateSend({ destination: expired })).rejects.toMatchObject({ code: 'expired' });
    await expect(alice.estimateSend({ destination: 'hello' })).rejects.toMatchObject({
      code: 'invalid-destination',
    });
  });

  it('works out the most it can send with the fee included', async () => {
    const { network, alice, bob } = await openFunded(10_000n);
    const { sparkAddress } = await bob.getOverview();
    expect(await alice.estimateMax({ destination: sparkAddress })).toBe(10_000n);
    expect(await alice.estimateMax({ destination: network.createOutsideInvoice(null) })).toBe(9_997n);
    const destination = await bob.getDepositAddress();
    const max = await alice.estimateMax({ destination });
    expect(max).toBe(9_500n);
    await alice.send({ destination, amountSats: max, maxFeeSats: 500n });
    expect(await available(alice)).toBe(0n);
    expect(await alice.estimateMax({ destination })).toBe(0n);
  });

  it('recognizes its own addresses and invoices', async () => {
    const { alice, bob } = await openFunded(1_000n);
    const own = [
      (await alice.createReceiveEndpoint({ asset: 'BTC' })).uri,
      (await alice.createReceiveEndpoint({ asset: 'BTC', amount: 5n })).uri,
      (await alice.createLightningInvoice({ amountSats: 5n })).invoice,
    ];
    for (const uri of own) {
      expect(await alice.isOwnDestination(alice.inspectDestination(uri))).toBe(true);
      expect(await bob.isOwnDestination(bob.inspectDestination(uri))).toBe(false);
    }
  });

  it('withdraws to Bitcoin, and cannot retry a withdrawal with no clear result', async () => {
    const { network, alice, bob } = await openFunded(50_000n);
    const destination = await bob.getDepositAddress();
    const estimate = await alice.estimateSend({ destination, amountSats: 20_000n });
    expect(estimate).toMatchObject({ rail: 'bitcoin', feeSats: 500n, enough: true });
    network.loseNextAnswer = 'after-send';
    await expect(
      alice.send({ destination, amountSats: 20_000n, maxFeeSats: estimate.feeSats })
    ).rejects.toMatchObject({ code: 'outcome-unknown' });
    const [open] = (await alice.getOverview()).openPayments;
    expect(open).toMatchObject({ rail: 'bitcoin', canRetry: false });
    await expect(alice.retryPayment(open!.id)).rejects.toMatchObject({ code: 'rejected' });
    await alice.dismissPayment(open!.id);
    expect((await alice.getOverview()).openPayments).toEqual([]);
  });

  it('claims a Bitcoin deposit for the quoted credit', async () => {
    const { network, alice } = await openFunded(0n);
    network.deposit(await alice.getDepositAddress(), 10_000n);
    const [deposit] = (await alice.getOverview()).deposits;
    expect(deposit!.amountSats).toBe(10_000n);
    const quote = await alice.quoteDeposit(deposit!);
    expect(quote.creditSats).toBe(9_901n);
    await alice.claimDeposit(quote);
    const after = await alice.getOverview();
    expect(after.deposits).toEqual([]);
    expect(after.btc.available).toBe(9_901n);
  });
});
