import { mnemonicToSeedSync } from '@scure/bip39';
import { describe, expect, it } from 'vitest';
import {
  accountDerivations,
  arkDescriptorTemplate,
  deriveNostrPublicKeyHex,
  deriveNostrSecretKey,
  pathsOverlap,
  taprootAccountDescriptor,
  type KeyringNetwork,
} from '../keyring/derivation.js';
import {
  createMemorySeedPort,
  createRecoveryPhraseKeyring,
  RecoveryPhraseError,
} from '../keyring/recovery-phrase.js';

const VECTOR =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const NETWORKS: KeyringNetwork[] = ['mainnet', 'testnet', 'signet', 'regtest'];

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

describe('account derivations', () => {
  it.each(NETWORKS)('gives every owner its own account on %s', (network) => {
    const rows = accountDerivations(network);
    for (const [i, a] of rows.entries()) {
      for (const b of rows.slice(i + 1)) {
        expect(pathsOverlap(a.path, b.path), `${a.label} vs ${b.label}`).toBe(false);
      }
    }
  });

  it('keeps Ark off the RGB bitcoin account', () => {
    const rows = accountDerivations('mainnet');
    expect(rows.find((r) => r.owner === 'ark')?.path).toBe("m/86'/0'/1'");
    expect(rows.find((r) => r.owner === 'rgb')?.path).toBe("m/86'/0'/0'");
  });

  it('detects overlapping paths', () => {
    expect(pathsOverlap("m/86'/0'/0'", "m/86'/0'/0'/0/5")).toBe(true);
    expect(pathsOverlap("m/86'/0'/0'", "m/86'/0'/1'")).toBe(false);
  });
});

describe('Ark descriptor', () => {
  const seed = mnemonicToSeedSync(VECTOR);

  // Outputs of @arkade-os/sdk 0.5.24 SeedIdentity.fromSeed(seed).descriptor (its default account 0),
  // which proves our template has the exact format the SDK builds.
  it('matches the SDK default format for account 0', () => {
    expect(taprootAccountDescriptor(seed, 'mainnet', 0)).toBe(
      "tr([73c5da0a/86'/0'/0']xpub6BgBgsespWvERF3LHQu6CnqdvfEvtMcQjYrcRzx53QJjSxarj2afYWcLteoGVky7D3UKDP9QyrLprQ3VCECoY49yfdDEHGCtMMj92pReUsQ/0/*)"
    );
    expect(taprootAccountDescriptor(seed, 'signet', 0)).toBe(
      "tr([73c5da0a/86'/1'/0']tpubDDfvzhdVV4unsoKt5aE6dcsNsfeWbTgmLZPi8LQDYU2xixrYemMfWJ3BaVneH3u7DBQePdTwhpybaKRU95pi6PMUtLPBJLVQRpzEnjfjZzX/0/*)"
    );
  });

  it('uses account 1 for Ark', () => {
    expect(arkDescriptorTemplate(seed, 'mainnet')).toMatch(/^tr\(\[73c5da0a\/86'\/0'\/1'\]xpub/);
    expect(arkDescriptorTemplate(seed, 'regtest')).toMatch(/^tr\(\[73c5da0a\/86'\/1'\/1'\]tpub/);
  });
});

describe('NIP-06', () => {
  it('derives the spec test vector', () => {
    const seed = mnemonicToSeedSync(
      'leader monkey parrot ring guide accident before fence cannon height naive bean'
    );
    expect(hex(deriveNostrSecretKey(seed))).toBe(
      '7f7ff03d123792d6ac594bfa67bf6d0c0ab55b6b1fdb6249303fe861f1ccba9a'
    );
    expect(deriveNostrPublicKeyHex(seed)).toBe(
      '17162c921dc4d2518f9a101db33695df1afb56ab82f5ff3e5da6eec3ca5cd917'
    );
  });
});

describe('recovery phrase keyring', () => {
  it('starts empty, saves, and reloads the same words from the vault', async () => {
    const vault = createMemorySeedPort();
    const first = createRecoveryPhraseKeyring(vault);
    expect(await first.load()).toBeNull();
    const words = first.generate();
    expect(words).toHaveLength(12);
    expect(await vault.hasSeed()).toBe(false); // generate does not save
    await first.save(words);

    const stored = await vault.readSeed();
    expect(stored).toHaveLength(16); // entropy, not the phrase or the 64-byte seed

    const second = createRecoveryPhraseKeyring(vault);
    expect(await second.load()).toEqual(words);
    expect(hex(await second.rootSeed())).toBe(hex(mnemonicToSeedSync(words.join(' '))));
  });

  it('normalizes input and accepts 24 words', async () => {
    const keyring = createRecoveryPhraseKeyring(createMemorySeedPort());
    await keyring.save(`  ${VECTOR.toUpperCase()}\n`);
    expect(keyring.words()?.join(' ')).toBe(VECTOR);
  });

  it('refuses an invalid phrase and a second, different phrase', async () => {
    const keyring = createRecoveryPhraseKeyring(createMemorySeedPort());
    await expect(keyring.save('abandon abandon')).rejects.toMatchObject({ code: 'invalid-phrase' });
    await keyring.save(VECTOR);
    await keyring.save(VECTOR); // same phrase again is fine
    await expect(keyring.save(keyring.generate())).rejects.toBeInstanceOf(RecoveryPhraseError);
  });

  it('wipes the vault and memory', async () => {
    const vault = createMemorySeedPort();
    const keyring = createRecoveryPhraseKeyring(vault);
    await keyring.save(VECTOR);
    await keyring.wipe();
    expect(keyring.words()).toBeNull();
    expect(await vault.hasSeed()).toBe(false);
    await expect(keyring.rootSeed()).rejects.toMatchObject({ code: 'no-phrase' });
  });
});
