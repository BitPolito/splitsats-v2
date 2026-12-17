/**
 * @splitsats/mobile/adapters — SecureSeedPort for web previews (Dev 3)
 *
 * expo-secure-store has no web implementation, so the Expo web build keeps the phrase in memory
 * for the tab's lifetime. iOS and Android use secure-seed.native.ts (Keychain / Keystore).
 */

import { createMemorySeedPort, type SecureSeedPort } from '@splitsats/core';

export const SECURE_SEED_PERSISTENT = false;

export function createSecureSeedPort(): SecureSeedPort {
  return createMemorySeedPort();
}
