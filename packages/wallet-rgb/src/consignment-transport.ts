/**
 * @splitsats/wallet-rgb — Decentralized Consignment Transport (Dev 5)
 *
 * rgb-lib delivers consignments through the RGB proxy named in the invoice (user-configurable via
 * `customEndpoints.rgbProxy`). AGENTS.md 2.4 forbids relying on that proxy alone, so after every
 * asset send the wallet also mirrors the consignment to the recipient over the injected
 * PeerTransportPort (encrypted Nostr Gift Wrap + Blossom). The receiving wallet archives what it
 * gets in StoragePort, so it keeps a copy of the transfer history even if the proxy drops it.
 *
 * Payloads are opaque bytes to the transport; this file never logs them.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { PeerTransportPort, StoragePort } from '@splitsats/wallet-contract';

export const RGB_CONSIGNMENT_KIND = 'rgb-consignment';
export const INBOUND_CONSIGNMENTS_NS = 'rgb:inbound-consignments';

export interface ConsignmentEnvelope {
  v: 1;
  txid: string;
  assetId: string;
  consignment: string;
}

export function hashConsignment(consignment: string): string {
  return bytesToHex(sha256(utf8ToBytes(consignment)));
}

export function encodeEnvelope(envelope: ConsignmentEnvelope): Uint8Array {
  return utf8ToBytes(JSON.stringify(envelope));
}

export function decodeEnvelope(payload: Uint8Array): ConsignmentEnvelope | null {
  try {
    const parsed = JSON.parse(new TextDecoder().decode(payload)) as Partial<ConsignmentEnvelope>;
    if (
      parsed.v !== 1 ||
      typeof parsed.txid !== 'string' ||
      typeof parsed.assetId !== 'string' ||
      typeof parsed.consignment !== 'string'
    ) {
      return null;
    }
    return parsed as ConsignmentEnvelope;
  } catch {
    return null;
  }
}

/** Sends a consignment copy to the recipient; resolves to the transport's event id. */
export async function mirrorConsignment(
  transport: PeerTransportPort,
  recipientPubkey: string,
  envelope: ConsignmentEnvelope
): Promise<string> {
  return transport.sendEncryptedPayload(recipientPubkey, RGB_CONSIGNMENT_KIND, encodeEnvelope(envelope));
}

/** Archives inbound consignment copies; returns the unsubscribe function. */
export function subscribeInboundConsignments(
  transport: PeerTransportPort,
  storage: StoragePort
): () => void {
  return transport.subscribeEncryptedPayloads(RGB_CONSIGNMENT_KIND, async (senderPubkey, payload) => {
    const envelope = decodeEnvelope(payload);
    if (!envelope) return;
    const hash = hashConsignment(envelope.consignment);
    await storage.set(
      INBOUND_CONSIGNMENTS_NS,
      hash,
      JSON.stringify({ ...envelope, senderPubkey, receivedAt: Date.now() })
    );
  });
}
