/**
 * @splitsats/core/keyring — Deterministic Path & Sub-Seed Derivation (Dev 3)
 *
 * What should sit here:
 * - NIP-06 Nostr identity key derivation (m/44'/1237'/0'/0/0)
 * - Isolated BIP-32 / BIP-85 / HKDF sub-seed or derivation paths for each embedded protocol:
 *   - Ark, Spark, Lightning, Liquid, RGB
 *   ensuring key separation so compromising or resetting one protocol does not leak another's keys
 */

export {};
