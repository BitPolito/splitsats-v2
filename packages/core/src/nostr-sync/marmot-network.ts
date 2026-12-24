/** The transport uses only explicitly configured lookup relays. */
import {
  getInboxRelays, getNip65Relays, INBOX_RELAY_LIST_KIND, NIP65_RELAY_LIST_KIND,
  type NostrNetworkInterface,
} from '@internet-privacy/marmot-ts';
import { relayUrls, normalizeRelayUrl } from './relay-url.js';
import { RelayPool } from './relay-pool.js';

export function marmotNetwork(pool: RelayPool, lookup: string[]) {
  const sources = relayUrls(lookup);
  async function discover(pubkey: string, kind: number) {
    if (!/^[0-9a-f]{64}$/.test(pubkey)) throw new Error('Invalid account');
    const [event] = await pool.request(sources, { kinds: [kind], authors: [pubkey] });
    if (!event) return [];
    const relays = kind === INBOX_RELAY_LIST_KIND ? getInboxRelays(event) : getNip65Relays(event, 'write');
    const valid = new Set<string>();
    for (const relay of relays) {
      try { valid.add(normalizeRelayUrl(relay)); } catch { /* ignore malformed advertisements */ }
    }
    return [...valid];
  }
  const network: NostrNetworkInterface = {
    publish: (urls, event) => pool.publish(urls, event, event.kind === 10002 || event.kind === 10050),
    request: (urls, filters) => pool.request(urls, filters),
    subscription: (urls, filters) => {
      const group = [filters].flat().some(f => f.kinds?.includes(445));
      return pool.subscription(urls, filters, group);
    },
    getUserInboxRelays: pubkey => discover(pubkey, INBOX_RELAY_LIST_KIND),
  };
  return { ...network, getWriteRelays: (pubkey: string) => discover(pubkey, NIP65_RELAY_LIST_KIND) };
}
