/**
 * @splitsats/core/keyring — BIP-39 Mnemonic Management (Dev 3)
 *
 * What sits here:
 * - Generation of 12/24-word BIP-39 mnemonics using cryptographically secure randomness
 * - Mnemonic checksum validation, normalization (NFKD), and optional BIP-39 passphrase support
 * - Conversion of mnemonic -> 64-byte root seed (kept strictly in memory / zeroized when locked)
 *
 * Must NOT sit here:
 * - Direct calls to expo-secure-store (always persist through the injected SecureSeedPort)
 */

import {
  generateMnemonic as bip39Generate,
  mnemonicToSeed,
  validateMnemonic,
} from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

export type MnemonicStrength = 128 | 256;

/** Lowercases, NFKD-normalizes and collapses whitespace; returns the word list. */
export function normalizeMnemonicWords(input: string | readonly string[]): string[] {
  const text = typeof input === 'string' ? input : input.join(' ');
  return text
    .normalize('NFKD')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** New English mnemonic: 12 words (128-bit) by default, 24 words with 256. */
export function generateMnemonicWords(strength: MnemonicStrength = 128): string[] {
  return bip39Generate(wordlist, strength).split(' ');
}

export function isValidMnemonic(input: string | readonly string[]): boolean {
  const words = normalizeMnemonicWords(input);
  if (words.length !== 12 && words.length !== 24) return false;
  return validateMnemonic(words.join(' '), wordlist);
}

/** Words that are not in the BIP-39 English list (for inline input hints). */
export function findUnknownMnemonicWords(input: string | readonly string[]): string[] {
  const known = new Set(wordlist);
  return normalizeMnemonicWords(input).filter((w) => !known.has(w));
}

export async function mnemonicToRootSeed(
  input: string | readonly string[],
  passphrase = ''
): Promise<Uint8Array> {
  const words = normalizeMnemonicWords(input);
  if (!isValidMnemonic(words)) throw new Error('Invalid recovery phrase');
  return mnemonicToSeed(words.join(' '), passphrase);
}
