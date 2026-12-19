import { describe, expect, it } from 'vitest';
import {
  findUnknownMnemonicWords,
  generateMnemonicWords,
  isValidMnemonic,
  mnemonicToRootSeed,
  normalizeMnemonicWords,
} from '../keyring/mnemonic.js';

const VECTOR = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

describe('mnemonic', () => {
  it('generates valid 12 and 24 word phrases', () => {
    expect(generateMnemonicWords()).toHaveLength(12);
    expect(isValidMnemonic(generateMnemonicWords(256))).toBe(true);
  });
  it('normalizes and validates checksums', () => {
    expect(normalizeMnemonicWords('  Abandon\nABOUT ')).toEqual(['abandon', 'about']);
    expect(isValidMnemonic(VECTOR.toUpperCase())).toBe(true);
    expect(isValidMnemonic(VECTOR.replace(/about$/, 'abandon'))).toBe(false);
    expect(findUnknownMnemonicWords('abandon zzz')).toEqual(['zzz']);
  });
  it('derives the BIP-39 test vector seed', async () => {
    const seed = await mnemonicToRootSeed(VECTOR, 'TREZOR');
    expect(Buffer.from(seed).toString('hex').slice(0, 16)).toBe('c55257c360c07c72');
  });
});
