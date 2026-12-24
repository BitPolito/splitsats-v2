/** Dedicated account storage. Never pass the shared wallet StoragePort here. */
import { memoryDatabase, type MarmotDatabase } from '@internet-privacy/marmot-ts';
import { sqliteDatabase, type SQLiteConnection } from '@internet-privacy/marmot-ts/databases/sqlite';
import { bytesToHex } from 'nostr-tools/utils';
import type { PendingPublish, RelayOutbox } from './relay-pool.js';

export interface AccountStorage {
  database: MarmotDatabase;
  clientId: string;
  outbox: RelayOutbox;
  /** A join must finish its self-update and key-package maintenance, even after restart. */
  pendingJoins(): Promise<string[]>;
  setJoining(group: string, pending: boolean): Promise<void>;
  close(): Promise<void>;
}
export type StorageProvider = (pubkey: string) => Promise<AccountStorage>;

function randomId() {
  return bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

/** Test sessions only. Retain the provider to simulate reopening an account. */
export function memoryStorage(): StorageProvider {
  const accounts = new Map<string, AccountStorage>();
  return async account => {
    const existing = accounts.get(account);
    if (existing) return existing;
    const rows = new Map<string, PendingPublish>();
    const joining = new Set<string>();
    const key = (row: PendingPublish) => JSON.stringify([row.relay, row.event.id]);
    const storage: AccountStorage = {
      database: memoryDatabase(), clientId: randomId(),
      outbox: {
        async put(row) { rows.set(key(row), row); },
        async remove(row) { rows.delete(key(row)); },
        async pending() { return [...rows.values()]; },
      },
      async pendingJoins() { return [...joining]; },
      async setJoining(id, pending) { if (pending) joining.add(id); else joining.delete(id); },
      async close() { await storage.database.account.close(); },
    };
    accounts.set(account, storage);
    return storage;
  };
}

export interface SQLiteHost {
  /** Exclusive connection to this account's encrypted MLS file. */
  mls: SQLiteConnection;
  /** Separate connection/file so queue writes never enter an SDK transaction. */
  journal: SQLiteConnection;
  close(): Promise<void>;
}

/** Testnet only. The host must provide encrypted, durable, per-account databases.
 * The SQLite adapter itself does not provide encryption. */
export function sqliteStorage(open: (account: string) => Promise<SQLiteHost>): StorageProvider {
  return async account => {
    if (!/^[a-f0-9]{64}$/.test(account)) throw new Error('Invalid account');
    const host = await open(account);
    const sql = host.journal.execute.bind(host.journal);
    try {
      if (host.mls === host.journal) throw new Error('Separate journal connection required');
      await sql('CREATE TABLE IF NOT EXISTS installation (slot INTEGER PRIMARY KEY, owner TEXT NOT NULL, client TEXT NOT NULL)');
      await sql('INSERT OR IGNORE INTO installation VALUES (1, ?, ?)', [account, randomId()]);
      const [row] = await sql('SELECT owner, client FROM installation WHERE slot=1');
      if (row?.owner !== account || typeof row.client !== 'string' || !/^[a-f0-9]{64}$/.test(row.client))
        throw new Error('Account storage mismatch');
      await sql('CREATE TABLE IF NOT EXISTS outbox (relay TEXT, id TEXT, body TEXT, PRIMARY KEY(relay,id))');
      await sql('CREATE TABLE IF NOT EXISTS joining (id TEXT PRIMARY KEY)');
      const database = sqliteDatabase(host.mls, { tablePrefix: 'ss_' + account + '_' });
      return {
        database, clientId: row.client,
        outbox: {
          async put({relay,event}) {
            await sql('INSERT OR IGNORE INTO outbox VALUES (?, ?, ?)', [relay, event.id, JSON.stringify(event)]);
          },
          async remove({relay,event}) {
            await sql('DELETE FROM outbox WHERE relay=? AND id=?', [relay, event.id]);
          },
          async pending() {
            return (await sql('SELECT * FROM outbox ORDER BY rowid')).map(r => {
              const event = JSON.parse(String(r.body));
              if (event.id !== r.id) throw new Error('Corrupt outbox row');
              return { relay: String(r.relay), event };
            });
          },
        },
        async pendingJoins() { return (await sql('SELECT id FROM joining')).map(r => String(r.id)); },
        async setJoining(id, pending) {
          await sql(pending ? 'INSERT OR IGNORE INTO joining VALUES (?)' : 'DELETE FROM joining WHERE id=?', [id]);
        },
        async close() {
          try { await database.account.close(); } finally { await host.close(); }
        },
      };
    } catch (error) {
      await host.close();
      throw error;
    }
  };
}
