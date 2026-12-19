/**
 * Versioned, non-sensitive wallet-selection persistence helpers.
 *
 * Availability is deliberately excluded: it is resolved from the current build's wallet manifests.
 * No seeds, addresses, balances, or other wallet data belong in this record.
 */
import type { ProtocolId } from '@splitsats/wallet-contract';
import type { WalletSelectionState } from './types.js';

export type PersistedWalletSelection = Pick<
  WalletSelectionState,
  'enabledProtocols' | 'onboardingComplete'
>;

const PROTOCOL_IDS: readonly ProtocolId[] = ['ark', 'spark', 'lightning', 'liquid', 'rgb'];
const PROTOCOL_ID_SET = new Set<string>(PROTOCOL_IDS);

export function serializeWalletSelection(selection: WalletSelectionState): string {
  const persisted: PersistedWalletSelection & { version: 1 } = {
    version: 1,
    enabledProtocols: selection.enabledProtocols,
    onboardingComplete: selection.onboardingComplete,
  };
  return JSON.stringify(persisted);
}

/** Parses and validates stored state. Invalid or unknown data starts clean rather than breaking launch. */
export function parseWalletSelection(raw: string | null): PersistedWalletSelection | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const record = value as Record<string, unknown>;
    if (record.version !== 1 || typeof record.onboardingComplete !== 'boolean') return null;
    if (!Array.isArray(record.enabledProtocols)) return null;
    if (
      record.enabledProtocols.some(
        (protocol) => typeof protocol !== 'string' || !PROTOCOL_ID_SET.has(protocol)
      )
    ) {
      return null;
    }
    return {
      enabledProtocols: Array.from(new Set(record.enabledProtocols as ProtocolId[])),
      onboardingComplete: record.onboardingComplete,
    };
  } catch {
    return null;
  }
}
