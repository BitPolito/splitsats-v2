/**
 * @splitsats/core/keyring — BIP-39 Mnemonic Management (Dev 3)
 *
 * What should sit here:
 * - Generation of 12/24-word BIP-39 mnemonics using cryptographically secure randomness
 * - Mnemonic checksum validation, normalization (NFKD), and optional BIP-39 passphrase support
 * - Conversion of mnemonic -> 64-byte root seed (kept strictly in memory / zeroized when locked)
 *
 * Must NOT sit here:
 * - Direct calls to expo-secure-store (always persist through the injected SecureSeedPort)
 */

export {};
