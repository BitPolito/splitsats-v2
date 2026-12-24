/**
 * Nostr Sync & Privacy Transport module (Dev 2)
 *
 * Responsibilities:
 * - Serverless E2EE group sync over user-configurable Nostr relays (NIP-44 + NIP-59 Gift Wraps or MLS/NIP-EE)
 * - Publishing & discovering encrypted UnifiedReceivePayload capability descriptors per group member
 * - Implementing PeerTransportPort over Nostr + Blossom for off-chain payloads (e.g. RGB consignments)
 */

import type { PeerTransportPort, UnifiedReceivePayload } from '@splitsats/wallet-contract';
import type { ExpenseEvent, SettlementEvent } from '../domain.js';

export interface NostrSyncEngine extends PeerTransportPort {
  connect(relays: string[]): Promise<void>;
  disconnect(): Promise<void>;
  publishGroupEvent(groupId: string, event: ExpenseEvent | SettlementEvent): Promise<void>;
  subscribeGroup(
    groupId: string,
    onEvent: (event: ExpenseEvent | SettlementEvent) => void
  ): () => void;
  publishReceiveCapabilities(groupId: string, payload: UnifiedReceivePayload): Promise<void>;
  fetchMemberReceiveCapabilities(
    groupId: string,
    memberPubkey: string
  ): Promise<UnifiedReceivePayload | null>;
}

// Experimental lifecycle APIs. The application sync engine awaits protocol review.
export { openExperimentalMarmot, type ExperimentalOptions } from './marmot-client.js';
export type { MarmotGroups, RelayLists } from './marmot-groups.js';
export type { MarmotSigner } from './marmot-signer.js';
export { sqliteStorage, type StorageProvider, type SQLiteHost } from './marmot-storage.js';
export { normalizeRelayUrl, relayUrls } from './relay-url.js';
export { RelayPool, type RelayOptions, type RelayOutbox } from './relay-pool.js';
export { marmotNetwork } from './marmot-network.js';
