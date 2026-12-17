/**
 * @splitsats/core/keyring — The app's single recovery phrase
 *
 * What sits here:
 * - SecureSeedPort: the platform vault (Keychain / Keystore on mobile) that stores the phrase.
 * - createRecoveryPhraseKeyring(): loads, saves and wipes the one phrase every wallet derives from,
 *   and hands wallets the root seed or the words (RGB and Liquid SDKs take the words).
 *
 * What is stored: the BIP-39 entropy (16 or 32 bytes), not the 64-byte seed, so the words can be
 * rebuilt for the backup screen and for SDKs that need them. Nothing here logs or returns secrets
 * beyond what the caller asks for.
 *
 * Must NOT sit here:
 * - Direct calls to expo-secure-store (apps/mobile implements SecureSeedPort).
 */

import { entropyToMnemonic, mnemonicToEntropy } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import {
  generateMnemonicWords,
  isValidMnemonic,
  mnemonicToRootSeed,
  normalizeMnemonicWords,
} from './mnemonic.js';

/** Platform vault for the phrase's BIP-39 entropy. */
export interface SecureSeedPort {
  hasSeed(): Promise<boolean>;
  /** The stored BIP-39 entropy (16 or 32 bytes), or null when there is none. */
  readSeed(): Promise<Uint8Array | null>;
  writeSeed(entropy: Uint8Array): Promise<void>;
  wipeSeed(): Promise<void>;
}

export class RecoveryPhraseError extends Error {
  constructor(
    readonly code: 'invalid-phrase' | 'already-set' | 'no-phrase' | 'corrupt-store',
    message: string
  ) {
    super(message);
    this.name = 'RecoveryPhraseError';
  }
}

/** The one phrase behind every wallet and the Nostr identity. */
export interface RecoveryPhraseKeyring {
  /** Reads the vault. Returns the words, or null on a first run. */
  load(): Promise<readonly string[] | null>;
  /** The phrase in memory, or null before load/save. */
  words(): readonly string[] | null;
  /** A fresh 12-word phrase. Nothing is saved until `save`. */
  generate(): string[];
  isValid(words: string | readonly string[]): boolean;
  /**
   * Validates and saves the phrase to the vault. Refuses to replace a different phrase that is
   * already saved, because wallets may hold funds on it.
   */
  save(words: string | readonly string[]): Promise<void>;
  /** 64-byte BIP-39 root seed for `WalletProtocolInitContext.seed`. Caller zeroes it when done. */
  rootSeed(): Promise<Uint8Array>;
  /** Removes the phrase from the vault and from memory. */
  wipe(): Promise<void>;
}

export function createRecoveryPhraseKeyring(vault: SecureSeedPort): RecoveryPhraseKeyring {
  let phrase: string | null = null;

  const requirePhrase = (): string => {
    if (!phrase) throw new RecoveryPhraseError('no-phrase', 'No recovery phrase on this device yet');
    return phrase;
  };

  return {
    async load() {
      const entropy = await vault.readSeed();
      if (!entropy) {
        phrase = null;
        return null;
      }
      try {
        phrase = entropyToMnemonic(entropy, wordlist);
      } catch {
        throw new RecoveryPhraseError('corrupt-store', 'The saved recovery phrase could not be read');
      } finally {
        entropy.fill(0);
      }
      return phrase.split(' ');
    },

    words() {
      return phrase ? phrase.split(' ') : null;
    },

    generate() {
      return generateMnemonicWords(128);
    },

    isValid(words) {
      return isValidMnemonic(words);
    },

    async save(words) {
      const next = normalizeMnemonicWords(words).join(' ');
      if (!isValidMnemonic(next)) {
        throw new RecoveryPhraseError('invalid-phrase', 'That recovery phrase is not valid');
      }
      if (phrase === next) return;
      if (phrase !== null || (await vault.hasSeed())) {
        throw new RecoveryPhraseError('already-set', 'This device already has a recovery phrase');
      }
      const entropy = mnemonicToEntropy(next, wordlist);
      try {
        await vault.writeSeed(entropy);
      } finally {
        entropy.fill(0);
      }
      phrase = next;
    },

    async rootSeed() {
      return mnemonicToRootSeed(requirePhrase());
    },

    async wipe() {
      await vault.wipeSeed();
      phrase = null;
    },
  };
}

/** In-memory vault for tests, web previews and builds without secure storage. */
export function createMemorySeedPort(): SecureSeedPort {
  let stored: Uint8Array | null = null;
  return {
    async hasSeed() {
      return stored !== null;
    },
    async readSeed() {
      return stored ? Uint8Array.from(stored) : null;
    },
    async writeSeed(entropy) {
      stored = Uint8Array.from(entropy);
    },
    async wipeSeed() {
      stored?.fill(0);
      stored = null;
    },
  };
}
