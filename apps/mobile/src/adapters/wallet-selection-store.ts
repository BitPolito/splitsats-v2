/**
 * Web wallet-selection persistence. Preferences are non-sensitive; recovery phrases never use
 * localStorage and remain handled by the separate seed adapter.
 */
import {
  parseWalletSelection,
  serializeWalletSelection,
  type PersistedWalletSelection,
} from '@splitsats/app-state';
import type { WalletSelectionState } from '@splitsats/app-state';

const KEY = 'splitsats.wallet-selection.v1';

export async function readWalletSelection(): Promise<PersistedWalletSelection | null> {
  if (typeof localStorage === 'undefined') return null;
  return parseWalletSelection(localStorage.getItem(KEY));
}

export async function writeWalletSelection(selection: WalletSelectionState): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(KEY, serializeWalletSelection(selection));
}
