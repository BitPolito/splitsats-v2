/**
 * Keyring module (Dev 3)
 *
 * Responsibilities:
 * - Single BIP-39 mnemonic management (via platform SecureSeedPort injected by apps/mobile)
 * - Deterministic derivation paths:
 *   - NIP-06 for Nostr identity (plus optional NIP-46 external signer delegation)
 *   - Isolated derivation paths per WalletProtocol (Ark, Spark, Lightning, Liquid, RGB)
 */

export * from './mnemonic.js';
export * from './derivation.js';
export * from './recovery-phrase.js';
