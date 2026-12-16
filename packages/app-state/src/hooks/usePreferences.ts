import { useSplitSatsStore } from '../context.js';

/** Display currency, Protocol Mode, and Nostr relay diagnostics. */
export function usePreferences() {
  const { snapshot, toggleDisplayUnit, setDisplayUnit, toggleProtocolMode } = useSplitSatsStore();

  return {
    preferences: snapshot.preferences,
    sync: snapshot.sync,
    toggleDisplayUnit,
    setDisplayUnit,
    toggleProtocolMode,
  };
}
