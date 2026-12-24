import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools/pure';
import * as nip44 from 'nostr-tools/nip44';
import type { MarmotSigner } from '../marmot-signer.js';
import { sqliteStorage } from '../marmot-storage.js';

export const relay = 'wss://group.test/';
export const inbox = 'wss://inbox.test/';
export const allowRelay = (url: string) => [relay, inbox].includes(url);

export function identity() {
  const secret = generateSecretKey();
  const pubkey = getPublicKey(secret);
  const signer: MarmotSigner = {
    getPublicKey: () => pubkey,
    signEvent: draft => finalizeEvent(draft, secret),
    nip44: {
      encrypt: (peer, data) => nip44.encrypt(data, nip44.getConversationKey(secret, peer)),
      decrypt: (peer, data) => nip44.decrypt(data, nip44.getConversationKey(secret, peer)),
    },
  };
  return { signer, pubkey, signed: (kind = 10050, tags: string[][] = [], created_at = 1) =>
    finalizeEvent({ kind, tags, created_at, content: '' }, secret) };
}

/** Unencrypted SQLite for disposable synthetic identities ONLY. */
export function temporaryStorage(dir: string, handles: Set<DatabaseSync>) {
  return sqliteStorage(async account => {
    const connections: DatabaseSync[] = [];
    function connection(name: string) {
      const db = new DatabaseSync(dir + '/' + account + name);
      connections.push(db);
      handles.add(db);
      return {
        execute(sql: string, args: readonly unknown[] = []) {
          return db.prepare(sql).all(...args as SQLInputValue[]);
        },
      };
    }
    return {
      mls: connection('.mls'), journal: connection('.journal'),
      async close() {
        for (const db of connections) { db.close(); handles.delete(db); }
      },
    };
  });
}
