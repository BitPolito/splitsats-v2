import { useMemo } from 'react';
import { findUnknownMnemonicWords } from '@splitsats/core';
import { useSplitSatsStore } from '../context.js';

/**
 * The app's single recovery phrase: first-run create/restore and its load state.
 * `generate` returns a new phrase without saving it; `save` writes it to the device vault.
 */
export function useRecoveryPhrase() {
  const { snapshot, recoveryPhrase } = useSplitSatsStore();
  return useMemo(
    () => ({
      status: snapshot.recoveryPhrase.status,
      error: snapshot.recoveryPhrase.error,
      words: snapshot.recoveryWords,
      generate: recoveryPhrase.generate,
      isValid: recoveryPhrase.isValid,
      unknownWords: (words: readonly string[]) => findUnknownMnemonicWords(words),
      save: recoveryPhrase.save,
    }),
    [snapshot.recoveryPhrase, snapshot.recoveryWords, recoveryPhrase]
  );
}
