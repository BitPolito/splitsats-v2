/**
 * Native wallet-selection persistence using the existing Expo SecureStore module.
 * This record contains preferences only; recovery entropy remains under the separate seed key.
 */
import * as SecureStore from 'expo-secure-store';
import {
  parseWalletSelection,
  serializeWalletSelection,
  type PersistedWalletSelection,
} from '@splitsats/app-state';
import type { WalletSelectionState } from '@splitsats/app-state';

const KEY = 'splitsats.wallet-selection.v1';
let writes: Promise<void> = Promise.resolve();

export async function readWalletSelection(): Promise<PersistedWalletSelection | null> {
  return parseWalletSelection(await SecureStore.getItemAsync(KEY));
}

/** Serialize writes so a slow earlier save cannot overwrite a newer selection. */
export function writeWalletSelection(selection: WalletSelectionState): Promise<void> {
  const next = writes
    .catch(() => undefined)
    .then(() => SecureStore.setItemAsync(KEY, serializeWalletSelection(selection)));
  writes = next;
  return next;
}
