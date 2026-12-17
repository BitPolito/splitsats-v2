/**
 * Pure helpers for the recovery phrase onboarding (no React, no secrets kept).
 */

/** How many words the user re-enters to prove they wrote the phrase down. */
export const RECOVERY_CHECK_COUNT = 3;

/**
 * Picks `count` distinct word positions (0-based, ascending) for the backup check.
 * `random` returns a float in [0, 1); injectable for tests.
 */
export function pickRecoveryCheckPositions(
  wordCount: number,
  count: number = RECOVERY_CHECK_COUNT,
  random: () => number = Math.random
): number[] {
  const pool = Array.from({ length: wordCount }, (_, i) => i);
  const picked: number[] = [];
  while (picked.length < Math.min(count, wordCount)) {
    const idx = Math.floor(random() * pool.length);
    const [position] = pool.splice(idx, 1);
    if (position !== undefined) picked.push(position);
  }
  return picked.sort((a, b) => a - b);
}

/** True when `input` is the word at `position`, ignoring case and surrounding spaces. */
export function isRecoveryWordAt(
  words: readonly string[],
  position: number,
  input: string
): boolean {
  const expected = words[position];
  return expected !== undefined && input.trim().toLowerCase() === expected;
}

/**
 * Splits typed or pasted text into lowercase words. Drops position numbers from numbered lists
 * ("1. abandon", "2) ability", "3.able").
 */
export function splitRecoveryInput(input: string): string[] {
  return input
    .normalize('NFKD')
    .toLowerCase()
    .split(/[\s,]+/)
    .map((w) => w.replace(/^\d+[.):-]*/, ''))
    .filter((w) => w.length > 0);
}
