/**
 * @splitsats/mobile/adapters — Hardware-Backed SecureSeedPort (Dev 3)
 *
 * What sits here:
 * - SecureSeedPort (from @splitsats/core) backed by expo-secure-store: the BIP-39 entropy lives in
 *   the iOS Keychain / Android Keystore-encrypted storage, readable only while the device is
 *   unlocked and never synced to iCloud or another device (`*_THIS_DEVICE_ONLY`). The
 *   expo-secure-store config plugin keeps it out of Android Auto Backup.
 *
 * Not yet: biometric prompt on read (`requireAuthentication`). It would prompt at every launch,
 * because the wallets need the seed to start; it belongs with an app-lock feature.
 */

import * as SecureStore from 'expo-secure-store';
import type { SecureSeedPort } from '@splitsats/core';

const KEY = 'splitsats.recovery-entropy.v1';
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(value: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})+$/.test(value)) throw new Error('Saved recovery data is damaged');
  const out = new Uint8Array(value.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export const SECURE_SEED_PERSISTENT = true;

export function createSecureSeedPort(): SecureSeedPort {
  return {
    async hasSeed() {
      return (await SecureStore.getItemAsync(KEY, OPTIONS)) !== null;
    },
    async readSeed() {
      const value = await SecureStore.getItemAsync(KEY, OPTIONS);
      return value === null ? null : fromHex(value);
    },
    async writeSeed(entropy) {
      await SecureStore.setItemAsync(KEY, toHex(entropy), OPTIONS);
    },
    async wipeSeed() {
      await SecureStore.deleteItemAsync(KEY, OPTIONS);
    },
  };
}
