/** No raw key access. Bind the signer to one account and verify returned drafts. */
import type { EventSigner } from 'applesauce-core';
import { getEventHash } from 'nostr-tools/pure';
import { authentic } from './relay-wire.js';

export type MarmotSigner = Required<Pick<EventSigner, 'getPublicKey' | 'signEvent' | 'nip44'>>;

export async function bindSigner(source: MarmotSigner): Promise<MarmotSigner> {
  let pubkey: string;
  try { pubkey = await source.getPublicKey(); }
  catch { throw new Error('Signer account unavailable'); }
  if (!/^[0-9a-f]{64}$/.test(pubkey) || !source.nip44?.encrypt || !source.nip44.decrypt)
    throw new Error('Nostr signer with NIP-44 required');
  return {
    getPublicKey: () => pubkey,
    async signEvent(draft) {
      const id = getEventHash({ ...draft, pubkey });
      try {
        const signed = JSON.parse(JSON.stringify(await source.signEvent(draft)));
        if (signed.id === id && signed.pubkey === pubkey && authentic(signed)) return signed;
      } catch { /* external signer errors can contain credentials */ }
      throw new Error('Signer failed to authenticate draft');
    },
    nip44: {
      async encrypt(peer, value) {
        try { return await source.nip44.encrypt(peer, value); }
        catch { throw new Error('Signer encryption failed'); }
      },
      async decrypt(peer, value) {
        try { return await source.nip44.decrypt(peer, value); }
        catch { throw new Error('Signer decryption failed'); }
      },
    },
  };
}
