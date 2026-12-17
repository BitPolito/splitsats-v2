import { describe, expect, it } from 'vitest';
import { SimulatedRgbNetwork } from '../simulated-engine.js';
import { RgbWalletError } from '../rgb-wallet.js';
import { INBOUND_CONSIGNMENTS_NS } from '../consignment-transport.js';
import { fund, setupWallet, TransportHub, USDT_CONTRACT } from './helpers.js';

describe('RgbWallet — WalletProtocol conformance', () => {
  it('initializes and reports non-negative balances for BTC and known assets', async () => {
    const { wallet } = await setupWallet(new SimulatedRgbNetwork(), 'alice');
    const balances = await wallet.getBalances();
    expect(balances.map((b) => b.asset)).toEqual(['BTC', 'RGB-USDT']);
    for (const b of balances) {
      expect(typeof b.confirmed).toBe('bigint');
      expect(b.confirmed >= 0n && b.pending >= 0n && b.spendable >= 0n).toBe(true);
    }
  });

  it('creates valid receive endpoints for BTC and RGB assets', async () => {
    const net = new SimulatedRgbNetwork();
    const { wallet } = await setupWallet(net, 'alice');
    const btc = await wallet.createReceiveEndpoint({ asset: 'BTC', amount: 50_000n });
    expect(btc.uri).toMatch(/^bitcoin:bcrt1q\w+\?amount=0\.0005$/);
    const usdt = await wallet.createReceiveEndpoint({ asset: 'RGB-USDT', amount: 1_000_000n });
    expect(usdt.uri.startsWith('rgb:')).toBe(true);
    expect(usdt.expiresAt).toBeGreaterThan(Date.now());
    await expect(wallet.createReceiveEndpoint({ asset: 'L-USDT' })).rejects.toBeInstanceOf(RgbWalletError);
  });

  it('returns null quotes when the target has no compatible RGB endpoint', async () => {
    const { wallet } = await setupWallet(new SimulatedRgbNetwork(), 'alice');
    expect(
      await wallet.quotePayment(
        { recipientPubkey: 'bob', endpoints: [{ protocol: 'liquid', asset: 'L-USDT', uri: 'lq1xyz' }] },
        'RGB-USDT',
        10n
      )
    ).toBeNull();
    expect(await wallet.quotePayment({ recipientPubkey: 'bob', endpoints: [] }, 'BTC', 0n)).toBeNull();
  });

  it('exposes an emergency exit plan and cleans up on dispose', async () => {
    const { wallet } = await setupWallet(new SimulatedRgbNetwork(), 'alice');
    const plan = await wallet.getEmergencyExitPlan();
    expect(plan).toMatchObject({ protocol: 'rgb', supported: true });
    expect(plan.summary.length).toBeGreaterThan(20);
    await wallet.dispose();
    expect(wallet.isInitialized).toBe(false);
    await expect(wallet.getBalances()).rejects.toMatchObject({ code: 'not-initialized' });
  });

  it('sync reports health with warnings array', async () => {
    const { wallet } = await setupWallet(new SimulatedRgbNetwork(), 'alice');
    const health = await wallet.sync();
    expect(health).toMatchObject({ protocol: 'rgb', synced: true });
    expect(Array.isArray(health.warnings)).toBe(true);
  });
});

describe('RgbWallet — BTC', () => {
  it('keeps colored sats out of spendable BTC', async () => {
    const net = new SimulatedRgbNetwork();
    const { wallet } = await setupWallet(net, 'alice');
    await fund(net, wallet, 100_000);
    expect(await wallet.prepareUtxos()).toBe(4);
    const btc = (await wallet.getBalances()).find((b) => b.asset === 'BTC')!;
    expect(btc.spendable).toBe(100_000n - 4_000n - 500n);
    expect(btc.confirmed).toBe(100_000n - 500n);
  });

  it('sends BTC to another wallet and persists intent first', async () => {
    const net = new SimulatedRgbNetwork();
    const alice = await setupWallet(net, 'alice');
    const bob = await setupWallet(net, 'bob');
    await fund(net, alice.wallet, 100_000);
    const addr = await bob.wallet.getBtcAddress();
    const res = await alice.wallet.send({ destination: addr, amount: 20_000n });
    expect(res.kind).toBe('btc');
    const intents = await alice.storage.list('rgb:payment-intents');
    expect(Object.values(intents).map((v) => JSON.parse(v).status)).toEqual(['broadcast']);
    expect((await bob.wallet.getBalances())[0]!.pending).toBe(20_000n);
    net.mine();
    expect((await bob.wallet.getBalances())[0]!.confirmed).toBe(20_000n);
    expect(await bob.wallet.verifyProof(res.proof)).toBe(true);
  });

  it('refuses sends above the spendable balance and records nothing', async () => {
    const net = new SimulatedRgbNetwork();
    const alice = await setupWallet(net, 'alice');
    const bob = await setupWallet(net, 'bob');
    await expect(
      alice.wallet.send({ destination: await bob.wallet.getBtcAddress(), amount: 1n })
    ).rejects.toMatchObject({ code: 'insufficient-funds' });
    expect(await alice.storage.list('rgb:payment-intents')).toEqual({});
  });

  it('rejects addresses from another network', async () => {
    const { wallet } = await setupWallet(new SimulatedRgbNetwork(), 'alice');
    await expect(
      wallet.send({ destination: 'bc1qxyzxyzxyzxyzxyzxyzxyzxyzxyzxyzxyzxyz', amount: 1n })
    ).rejects.toMatchObject({ code: 'invalid-destination' });
  });
});

describe('RgbWallet — RGB assets', () => {
  async function fundedPair(hub?: TransportHub) {
    const net = new SimulatedRgbNetwork();
    const alice = await setupWallet(net, 'alice', hub);
    const bob = await setupWallet(net, 'bob', hub);
    await fund(net, alice.wallet, 100_000);
    alice.engine.issueAsset({ ticker: 'USDT', name: 'Tether USD', precision: 6, amount: 50_000_000, assetId: USDT_CONTRACT });
    return { net, alice, bob };
  }

  it('receives without UTXO prep (witness) and with UTXO prep (blinded)', async () => {
    const { net, alice, bob } = await fundedPair();
    const witness = await bob.wallet.createAssetInvoice({ contractId: USDT_CONTRACT, amount: 1_000_000n });
    await alice.wallet.send({ destination: witness.invoice });
    net.mine();
    await fund(net, bob.wallet, 20_000);
    await bob.wallet.prepareUtxos();
    const blinded = await bob.wallet.createAssetInvoice({ contractId: USDT_CONTRACT, amount: 2_000_000n });
    await alice.wallet.send({ destination: blinded.invoice });
    net.mine();
    const usdt = (await bob.wallet.getBalances()).find((b) => b.asset === 'RGB-USDT')!;
    expect(usdt.confirmed).toBe(3_000_000n);
    const overview = await bob.wallet.getOverview();
    expect(overview.transfers.filter((t) => t.direction === 'incoming' && t.status === 'Settled')).toHaveLength(2);
    expect(overview.transfers[0]!.asset).toBe('RGB-USDT');
  });

  it('settles a quoted payment end to end with a verifiable consignment proof', async () => {
    const hub = new TransportHub();
    const { net, alice, bob } = await fundedPair(hub);
    const endpoint = await bob.wallet.createReceiveEndpoint({ asset: 'RGB-USDT', amount: 5_000_000n });
    const quote = await alice.wallet.quotePayment(
      { recipientPubkey: 'bob', endpoints: [endpoint] },
      'RGB-USDT',
      5_000_000n
    );
    expect(quote).toMatchObject({ routeType: 'direct', sourceProtocol: 'rgb', targetProtocol: 'rgb' });
    expect(quote!.estimatedFee).toBe(500n);
    const proof = await alice.wallet.executePayment(quote!);
    expect(proof.proofType).toBe('rgb-consignment');
    expect(hub.sent).toEqual([{ from: 'alice', to: 'bob', kind: 'rgb-consignment' }]);
    expect(Object.keys(await bob.storage.list(INBOUND_CONSIGNMENTS_NS))).toHaveLength(1);
    await expect(alice.wallet.executePayment(quote!)).rejects.toMatchObject({ code: 'unknown-quote' });
    net.mine();
    expect(await bob.wallet.verifyProof(proof)).toBe(true);
    expect(await bob.wallet.verifyProof({ ...proof, amount: 1n })).toBe(false);
    expect(await alice.wallet.verifyProof(proof)).toBe(true);
  });

  it('never treats a look-alike ticker as a known asset', async () => {
    const { net, alice, bob } = await fundedPair();
    const fake = alice.engine.issueAsset({ ticker: 'USDT', name: 'Totally Tether', precision: 6, amount: 10 });
    const inv = await bob.wallet.createAssetInvoice({ contractId: fake, amount: 10n });
    await alice.wallet.send({ destination: inv.invoice });
    net.mine();
    const assets = (await bob.wallet.getOverview()).assets;
    expect(assets).toEqual([
      expect.objectContaining({ asset: 'RGB-USDT', verified: true, settled: 0n }),
      expect.objectContaining({ asset: fake, verified: false, settled: 10n }),
    ]);
  });

  it('cancels an open receive', async () => {
    const { bob } = await fundedPair();
    const inv = await bob.wallet.createAssetInvoice({ contractId: USDT_CONTRACT });
    const open = (await bob.wallet.getOverview()).transfers[0]!;
    expect(open.status).toBe('WaitingCounterparty');
    expect(inv.amount).toBeNull();
    await bob.wallet.cancelTransfer(Number(open.id.split(':')[0]));
    expect((await bob.wallet.getOverview()).transfers[0]!.status).toBe('Failed');
  });
});

describe('RgbWallet — send estimates', () => {
  it('estimates fee and witness sats before sending, and blocks when BTC for fees is missing', async () => {
    const net = new SimulatedRgbNetwork();
    const alice = await setupWallet(net, 'alice');
    const bob = await setupWallet(net, 'bob');
    alice.engine.issueAsset({ ticker: 'USDT', name: 'Tether', precision: 6, amount: 10_000_000, assetId: USDT_CONTRACT });
    const inv = await bob.wallet.createAssetInvoice({ contractId: USDT_CONTRACT, amount: 1_000_000n });
    const before = await alice.wallet.estimateSend({ destination: inv.invoice });
    expect(before).toMatchObject({ kind: 'asset', feeSats: 500n, witnessSats: 1_000n, btcRequired: 1_500n, enoughBtc: false, enoughAsset: true });
    await expect(alice.wallet.send({ destination: inv.invoice })).rejects.toMatchObject({ code: 'needs-btc-for-fee' });
    await fund(net, alice.wallet, 10_000);
    expect((await alice.wallet.estimateSend({ destination: inv.invoice })).enoughBtc).toBe(true);
    await alice.wallet.send({ destination: inv.invoice });
    const btc = (await alice.wallet.getBalances()).find((b) => b.asset === 'BTC')!;
    expect(btc.spendable).toBe(10_000n - 1_500n);
  });

  it('counts the amount for BTC sends', async () => {
    const net = new SimulatedRgbNetwork();
    const alice = await setupWallet(net, 'alice');
    const bob = await setupWallet(net, 'bob');
    await fund(net, alice.wallet, 10_000);
    const est = await alice.wallet.estimateSend({ destination: await bob.wallet.getBtcAddress(), amount: 9_800n });
    expect(est).toMatchObject({ kind: 'btc', feeSats: 300n, btcRequired: 10_100n, enoughBtc: false });
  });
});
