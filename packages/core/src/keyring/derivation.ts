/**
 * @splitsats/core/keyring — Deterministic Path & Sub-Seed Derivation (Dev 3)
 *
 * What sits here:
 * - The one table of BIP-32 accounts every embedded wallet derives from the app's single BIP-39
 *   phrase, so two wallets never sign with the same keys.
 * - NIP-06 Nostr identity key derivation (m/44'/1237'/0'/0/0).
 * - The Ark account descriptor: Ark's SDK defaults to m/86'/coin'/0', which is the RGB wallet's
 *   bitcoin account, so SplitSats moves Ark to account 1.
 *
 * Each wallet still receives the root seed through `WalletProtocolInitContext.seed` (the frozen
 * contract) and derives its own keys; this table is what those adapters must agree with.
 */

import { HDKey } from '@scure/bip32';
import type { ProtocolId, WalletProtocolInitContext } from '@splitsats/wallet-contract';

export type KeyringNetwork = WalletProtocolInitContext['network'];

/** Who owns a derived account: a wallet, or the app's Nostr identity. */
export type KeyOwner = ProtocolId | 'nostr';

export interface AccountDerivation {
  owner: KeyOwner;
  /** What the keys under this account are for. */
  label: string;
  /** Hardened account-level path, e.g. m/86'/0'/1'. */
  path: string;
  /**
   * `sdk` when the wallet SDK fixes the path itself (we only pass it the phrase or seed);
   * `splitsats` when SplitSats chooses it and passes it to the SDK.
   */
  chosenBy: 'sdk' | 'splitsats';
}

/** SLIP-44 coin type for bitcoin: 0 on mainnet, 1 on every test network. */
export function bitcoinCoinType(network: KeyringNetwork): 0 | 1 {
  return network === 'mainnet' ? 0 : 1;
}

/** rgb-lib's coin types for its RGB (colored) keychain. */
const RGB_COIN_TYPE = { mainnet: 827166, test: 827167 } as const;
/** SLIP-44 coin type for Liquid; LWK uses 1 on testnet/regtest. */
const LIQUID_COIN_TYPE = 1776;
/** Spark's own purpose. The account number is pinned per network by the Spark adapter. */
export const SPARK_PURPOSE = 8797555;
export const SPARK_ACCOUNT = { mainnet: 1, test: 0 } as const;
/** Ark leaves the SDK's default account 0 to RGB's bitcoin wallet. */
export const ARK_ACCOUNT = 1;
export const NOSTR_PATH = "m/44'/1237'/0'/0/0";

/**
 * Every account derived from the phrase on `network`. Lightning is absent until its SDK is chosen:
 * it must get its own entry here (and a test) before it ships.
 */
export function accountDerivations(network: KeyringNetwork): AccountDerivation[] {
  const coin = bitcoinCoinType(network);
  const test = network !== 'mainnet';
  return [
    {
      owner: 'ark',
      label: 'Ark (Taproot, BIP-86 account 1)',
      path: `m/86'/${coin}'/${ARK_ACCOUNT}'`,
      chosenBy: 'splitsats',
    },
    {
      owner: 'rgb',
      label: 'RGB bitcoin wallet (Taproot, BIP-86 account 0)',
      path: `m/86'/${coin}'/0'`,
      chosenBy: 'sdk',
    },
    {
      owner: 'rgb',
      label: 'RGB assets (rgb-lib colored keychain)',
      path: `m/86'/${test ? RGB_COIN_TYPE.test : RGB_COIN_TYPE.mainnet}'/0'`,
      chosenBy: 'sdk',
    },
    {
      owner: 'spark',
      label: 'Spark identity and leaves',
      path: `m/${SPARK_PURPOSE}'/${test ? SPARK_ACCOUNT.test : SPARK_ACCOUNT.mainnet}'`,
      chosenBy: 'splitsats',
    },
    {
      owner: 'liquid',
      label: 'Liquid (BIP-84, SLIP-77 blinding from the same seed)',
      path: `m/84'/${test ? 1 : LIQUID_COIN_TYPE}'/0'`,
      chosenBy: 'sdk',
    },
    { owner: 'nostr', label: 'Nostr identity (NIP-06)', path: NOSTR_PATH, chosenBy: 'splitsats' },
  ];
}

/** True when one path is the other or lies beneath it, so both would see the same keys. */
export function pathsOverlap(a: string, b: string): boolean {
  const pa = a.split('/');
  const pb = b.split('/');
  const n = Math.min(pa.length, pb.length);
  for (let i = 0; i < n; i++) if (pa[i] !== pb[i]) return false;
  return true;
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** BIP-32 versions for tpub/tprv, used on every test network. */
const TESTNET_VERSIONS = { private: 0x04358394, public: 0x043587cf } as const;

function masterKey(seed: Uint8Array, network: KeyringNetwork): HDKey {
  return HDKey.fromMasterSeed(seed, network === 'mainnet' ? undefined : TESTNET_VERSIONS);
}

/**
 * BIP-86 account descriptor template `tr([fingerprint/86'/coin'/account']xpub/0/*)`, the format
 * @arkade-os/sdk's `SeedIdentity` builds and accepts. Only public data, safe to store or log.
 */
export function taprootAccountDescriptor(
  seed: Uint8Array,
  network: KeyringNetwork,
  account: number
): string {
  const root = masterKey(seed, network);
  const coin = bitcoinCoinType(network);
  const xpub = root.derive(`m/86'/${coin}'/${account}'`).publicExtendedKey;
  const fingerprint = root.fingerprint.toString(16).padStart(8, '0');
  return `tr([${fingerprint}/86'/${coin}'/${account}']${xpub}/0/*)`;
}

/** Descriptor to pass as `SeedIdentity.fromSeed(seed, { descriptor })` for the Ark wallet. */
export function arkDescriptorTemplate(seed: Uint8Array, network: KeyringNetwork): string {
  return taprootAccountDescriptor(seed, network, ARK_ACCOUNT);
}

/** NIP-06 Nostr secret key (32 bytes). The caller must zero it when done. */
export function deriveNostrSecretKey(seed: Uint8Array): Uint8Array {
  const key = HDKey.fromMasterSeed(seed).derive(NOSTR_PATH).privateKey;
  if (!key) throw new Error('Could not derive the Nostr key');
  return Uint8Array.from(key);
}

/** Hex form of the NIP-06 public key (x-only, 32 bytes) for display as an npub. */
export function deriveNostrPublicKeyHex(seed: Uint8Array): string {
  const key = HDKey.fromMasterSeed(seed).derive(NOSTR_PATH).publicKey;
  if (!key) throw new Error('Could not derive the Nostr key');
  return hex(key.slice(1));
}
