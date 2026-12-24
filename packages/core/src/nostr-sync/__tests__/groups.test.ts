import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, expect, it, vi } from 'vitest';
import { openExperimentalMarmot } from '@splitsats/core/marmot';
import { InMemoryRelay } from '../in-memory-relay.js';
import { bindSigner } from '../marmot-signer.js';
import { identity, allowRelay, inbox, relay, temporaryStorage } from './fixtures.js';
import { RelayPool } from '../relay-pool.js';

const clients = new Set<Awaited<ReturnType<typeof openExperimentalMarmot>>>();
const handles = new Set<DatabaseSync>();
const dirs: string[] = [];
function storage() {
  const dir = mkdtempSync(join(tmpdir(), 'splitsats-'));
  dirs.push(dir);
  return temporaryStorage(dir, handles);
}
afterEach(async () => {
  for (const client of clients) await client.dispose();
  clients.clear();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  expect(handles.size).toBe(0);
});

it('persists distinct random client slots and signed offline work across SQLite restart', async () => {
  const open = storage();
  const alice = identity(), bob = identity();
  const a = await open(alice.pubkey);
  expect(a.clientId).toMatch(/^[a-f0-9]{64}$/);
  expect(a.clientId).not.toBe(alice.pubkey);
  const event = alice.signed();
  const pool = new RelayPool({ allowRelay, outbox: a.outbox });
  await pool.publish([relay], event);
  await pool.dispose();
  await expect(a.database.account.transaction(async tx => {
    await tx.groups.put({ id: 'temporary', status: 'active' });
    throw new Error('rollback');
  })).rejects.toThrow('rollback');
  await a.close();
  const b = await open(bob.pubkey);
  expect(b.clientId).not.toBe(a.clientId);
  expect(await b.outbox.pending()).toEqual([]);
  await b.close();
  const restored = await open(alice.pubkey);
  expect(restored.clientId).toBe(a.clientId);
  expect(await restored.database.account.groups.all()).toEqual([]);
  const server = new InMemoryRelay();
  const restarted = new RelayPool({ allowRelay, outbox: restored.outbox, socket: server.socket });
  await restarted.resume();
  expect([...server.events.keys()]).toEqual([event.id]);
  expect(await restored.outbox.pending()).toEqual([]);
  await restarted.dispose();
  await restored.close();
});

it('rejects signer substitution and suppresses sensitive adapter errors', async () => {
  const alice = identity(), bob = identity();
  const signer = await bindSigner({ ...alice.signer, signEvent: bob.signer.signEvent });
  await expect(signer.signEvent({ kind: 1, content: '', tags: [], created_at: 1 })).rejects.toThrow('Signer failed');
  const faulty = await bindSigner({ ...alice.signer, nip44: {
    ...alice.signer.nip44, decrypt() { throw new Error('sensitive input'); },
  } });
  await expect(faulty.nip44.decrypt(bob.pubkey, 'opaque')).rejects.toThrow(/^Signer decryption failed$/);
});

it('uses real Marmot for Welcome preview, consent, self-update, restart, rotation and removal', async () => {
  const open = storage();
  const server = new InMemoryRelay(), mailbox = new InMemoryRelay();
  const alice = identity(), bob = identity(), carol = identity();
  async function start(user: ReturnType<typeof identity>) {
    const client = await openExperimentalMarmot({
      mode: 'testnet', signer: user.signer, storage: open, allowRelay,
      socket: url => (url === inbox ? mailbox : server).socket(url),
      relays: { lookup: [relay], write: [relay], inbox: [inbox] },
    });
    clients.add(client);
    return client;
  }
  const a = await start(alice), b = await start(bob), c = await start(carol);
  for (const client of [a, b, c]) {
    await client.groups.publishRelayLists();
    await client.groups.ensureKeyPackage();
  }
  const name = 'Synthetic private group';
  const id = await a.groups.create(name, [relay]);
  const [before] = await a.groups.discover(id, bob.pubkey);
  expect(before?.eligible).toBe(true);
  const changed = vi.fn();
  const unsubscribe = b.watchInvites(changed);
  await b.pause();
  const result = await a.groups.invite(id, bob.pubkey);
  expect(result.pending).toBe(false);
  await b.resume();
  await vi.waitFor(async () => expect(await b.groups.invitations()).toHaveLength(1), { timeout: 5000 });
  expect(changed).toHaveBeenCalled();
  unsubscribe();
  const [invitation] = await b.groups.invitations();
  expect(invitation?.joinable).toBe(true);
  const preview = await b.groups.preview(invitation!.id);
  expect(preview.group?.name).toBe(name);
  expect(await b.groups.list()).toHaveLength(0);
  expect(await c.groups.invitations()).toHaveLength(0);
  await expect(b.groups.accept(invitation!.id, carol.pubkey)).rejects.toThrow('Unconfirmed');
  expect(await b.groups.accept(invitation!.id, alice.pubkey)).toBe(id);
  expect(await b.groups.invitations()).toHaveLength(0);
  const joined = await b.groups.load(id);
  expect(joined.epoch).toBeGreaterThan(preview.epoch!);
  expect(new Set(joined.members)).toEqual(new Set([alice.pubkey, bob.pubkey]));
  await vi.waitFor(async () => expect((await a.groups.load(id)).epoch).toBe(joined.epoch), { timeout: 5000 });
  const [after] = await a.groups.discover(id, bob.pubkey);
  expect(after?.event.id).toBeDefined();
  expect(after?.event.id).not.toBe(before?.event.id);
  expect(after!.event.created_at).toBeGreaterThan(before!.event.created_at);
  const live = server.subscriptions;
  await b.groups.setActive(id, false);
  expect(server.subscriptions).toBeLessThan(live);
  await b.groups.setActive(id, true);
  expect(server.subscriptions).toBe(live);
  await b.dispose();
  await a.groups.rotate(id);
  const epoch = (await a.groups.load(id)).epoch;
  const restarted = await start(bob);
  await vi.waitFor(async () => expect((await restarted.groups.load(id)).epoch).toBe(epoch), { timeout: 5000 });
  await a.groups.remove(id, bob.pubkey);
  expect((await a.groups.load(id)).epoch).toBeGreaterThan(epoch);
  expect(await a.groups.members(id)).toEqual([alice.pubkey]);
  await vi.waitFor(async () => {
    const groups = await restarted.groups.list();
    expect(groups.some(g => g.id === id && g.status === 'active')).toBe(false);
  }, { timeout: 5000 });
  const other = await a.groups.create('Synthetic second group', [relay]);
  await a.groups.invite(other, carol.pubkey);
  await vi.waitFor(async () => expect(await c.groups.invitations()).toHaveLength(1), { timeout: 5000 });
  const [declined] = await c.groups.invitations();
  await c.groups.decline(declined!.id);
  expect(await c.groups.invitations()).toEqual([]);
  expect(await c.groups.list()).toEqual([]);
  await a.groups.destroyLocal(other);
  const leaving = await a.groups.create('Synthetic leave test', [relay]);
  await a.groups.invite(leaving, bob.pubkey);
  await vi.waitFor(async () => expect(await restarted.groups.invitations()).toHaveLength(1), { timeout: 5000 });
  const [last] = await restarted.groups.invitations();
  await restarted.groups.accept(last!.id, alice.pubkey);
  await restarted.groups.leave(leaving);
  expect((await restarted.groups.list()).some(g => g.id === leaving)).toBe(false);
  for (const event of [...server.events.values(), ...mailbox.events.values()]) {
    expect(JSON.stringify(event).includes(name)).toBe(false);
  }
  for (const client of clients) await client.dispose();
  expect(server.connections + mailbox.connections).toBe(0);
  expect(server.subscriptions + mailbox.subscriptions).toBe(0);
}, 40000);

it('recovers the exact retained MLS commit after a lost relay acknowledgement', async () => {
  const server = new InMemoryRelay();
  const user = identity();
  const options = {
    mode: 'testnet' as const, signer: user.signer, storage: storage(), allowRelay,
    socket: server.socket, timeoutMs: 300, relays: { lookup: [relay], write: [relay], inbox: [relay] },
  };
  const first = await openExperimentalMarmot(options);
  clients.add(first);
  const id = await first.groups.create('Synthetic restart test', [relay]);
  const epoch = (await first.groups.load(id)).epoch;
  server.loseNextAck = true;
  await expect(first.groups.rotate(id)).rejects.toThrow();
  const accepted = [...server.events.keys()];
  expect(accepted).toHaveLength(1);
  await first.dispose();
  const next = await openExperimentalMarmot(options);
  clients.add(next);
  expect((await next.groups.load(id)).epoch).toBe(epoch + 1n);
  expect([...server.events.keys()]).toEqual(accepted);
}, 10000);
