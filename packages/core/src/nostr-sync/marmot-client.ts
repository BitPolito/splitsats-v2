/** Experimental/testnet only. Mobile integration requires separate encrypted-storage review. */
import { MarmotClient, type Unsubscribable } from '@internet-privacy/marmot-ts';
import { bindSigner, type MarmotSigner } from './marmot-signer.js';
import type { StorageProvider } from './marmot-storage.js';
import { MarmotGroups, type RelayLists } from './marmot-groups.js';
import { marmotNetwork } from './marmot-network.js';
import { RelayPool, type RelayOptions } from './relay-pool.js';
import { relayUrls } from './relay-url.js';

export interface ExperimentalOptions extends Omit<RelayOptions, 'outbox'> {
  mode: 'testnet';
  signer: MarmotSigner;
  storage: StorageProvider;
  relays: RelayLists;
}

export async function openExperimentalMarmot(options: ExperimentalOptions) {
  if (options.mode !== 'testnet') throw new Error('Experimental testnet only');
  const lists = {
    lookup: relayUrls(options.relays.lookup),
    inbox: relayUrls(options.relays.inbox),
    write: relayUrls(options.relays.write),
  };
  if (!Object.values(lists).flat().every(options.allowRelay)) throw new Error('Unapproved relay');
  const signer = await bindSigner(options.signer);
  const account = await options.storage(await signer.getPublicKey());
  const { storage: _storage, signer: _signer, mode: _mode, relays: _relays, ...transport } = options;
  const pool = new RelayPool({ ...transport, outbox: account.outbox });
  const network = marmotNetwork(pool, lists.lookup);
  let client: MarmotClient;
  try {
    client = new MarmotClient({ network, signer, database: account.database, clientId: account.clientId });
  } catch (error) {
    await account.close();
    throw error;
  }
  const groups = new MarmotGroups(client, network, account, lists, options.allowRelay);
  let invites: Unsubscribable | undefined;
  const watchers = new Set<() => void>();
  let closed = false;
  let tail = Promise.resolve();
  function sequence(action: () => Promise<void>) {
    const result = tail.then(action);
    tail = result.catch(() => {});
    return result;
  }

  async function pause() {
    invites?.unsubscribe();
    invites = undefined;
    groups.suspend();
    await pool.pause();
  }
  async function resume() {
    if (closed) throw new Error('Marmot client disposed');
    if (invites) return;
    try {
      await pool.resume();
      invites = await client.invites.listen(lists.inbox);
      await groups.restore();
    } catch (error) {
      await pause();
      throw error;
    }
  }
  async function dispose() {
    if (closed) return;
    closed = true;
    for (const stop of watchers) stop();
    watchers.clear();
    try {
      await pause();
      const databases = client.groups.loaded.map(g => g.database);
      client.dispose();
      await pool.dispose();
      await Promise.all(databases.map(d => d.close()));
    } finally { await account.close(); }
  }

  try { await resume(); } catch (error) { await dispose(); throw error; }
  return {
    groups,
    watchInvites(onChange: () => void) {
      if (closed) throw new Error('Marmot client disposed');
      const stop = client.invites.onUnreadChanged(onChange);
      watchers.add(stop);
      return () => { if (watchers.delete(stop)) stop(); };
    },
    pause: () => sequence(pause),
    resume: () => sequence(resume),
    dispose: () => sequence(dispose),
  };
}
