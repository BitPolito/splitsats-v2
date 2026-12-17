/**
 * The app's recovery phrase, held in memory for this session (composition root only).
 *
 * One phrase backs every wallet, so it lives here rather than inside one of them. It is not saved:
 * the SecureSeedPort adapter (expo-secure-store) has not landed yet, and AGENTS.md allows seeds
 * nowhere else. Until it does, users restore with their words after a restart.
 */

import { mnemonicToRootSeed, normalizeMnemonicWords } from '@splitsats/core';

let phrase: string | null = null;

export function readSessionWords(): string[] | null {
  return phrase ? phrase.split(' ') : null;
}

/**
 * Runs `open` with the seed for `words` and keeps the phrase only if it succeeds. Refuses to
 * replace a different phrase, because wallets may already hold funds on it.
 */
export async function openWithWords(
  words: readonly string[],
  open: (seed: Uint8Array) => Promise<void>
): Promise<void> {
  const next = normalizeMnemonicWords(words).join(' ');
  if (phrase && phrase !== next) throw new Error('This device already has a recovery phrase');
  const seed = await mnemonicToRootSeed(next);
  try {
    await open(seed);
    phrase = next;
  } finally {
    seed.fill(0);
  }
}
