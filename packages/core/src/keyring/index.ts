/**
 * Keyring module (Dev 3)
 *
 * Responsibilities:
 * - Single BIP-39 mnemonic management (via platform SecureStoragePort injected by apps/mobile)
 * - Deterministic derivation paths:
 *   - NIP-06 for Nostr identity (plus optional NIP-46 external signer delegation)
 *   - Isolated sub-seeds / derivation paths per WalletProtocol (Ark, Spark, Lightning, Liquid, RGB)
 */

export interface SecureSeedPort {
  hasSeed(): Promise<boolean>;
  readSeed(): Promise<Uint8Array | null>;
  writeSeed(seed: Uint8Array): Promise<void>;
  wipeSeed(): Promise<void>;
}

export interface KeyringManager {
  deriveNostrKeypair(): Promise<{ pubkey: string; signEvent: (hash: Uint8Array) => Promise<string> }>;
  deriveProtocolSeed(protocol: 'ark' | 'spark' | 'lightning' | 'liquid' | 'rgb'): Promise<Uint8Array>;
}

export * from './mnemonic.js';
