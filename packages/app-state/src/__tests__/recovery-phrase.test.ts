import { describe, expect, it } from 'vitest';
import {
  isRecoveryWordAt,
  pickRecoveryCheckPositions,
  splitRecoveryInput,
} from '../recovery-phrase.js';

describe('recovery check', () => {
  it('picks distinct, sorted positions inside the phrase', () => {
    for (let run = 0; run < 50; run++) {
      const picked = pickRecoveryCheckPositions(12);
      expect(picked).toHaveLength(3);
      expect(new Set(picked).size).toBe(3);
      expect(picked).toEqual([...picked].sort((a, b) => a - b));
      expect(picked.every((p) => p >= 0 && p < 12)).toBe(true);
    }
  });

  it('is deterministic with an injected random source', () => {
    expect(pickRecoveryCheckPositions(12, 3, () => 0)).toEqual([0, 1, 2]);
    expect(pickRecoveryCheckPositions(2, 3, () => 0.99)).toEqual([0, 1]);
  });

  it('matches a word ignoring case and spaces', () => {
    const words = ['abandon', 'ability', 'able'];
    expect(isRecoveryWordAt(words, 1, '  Ability ')).toBe(true);
    expect(isRecoveryWordAt(words, 1, 'able')).toBe(false);
    expect(isRecoveryWordAt(words, 7, 'able')).toBe(false);
  });

  it('splits pasted phrases', () => {
    expect(splitRecoveryInput(' Abandon\n ABILITY\table ')).toEqual(['abandon', 'ability', 'able']);
    expect(splitRecoveryInput('1. abandon 2) ability\n3.able, 12 about')).toEqual([
      'abandon',
      'ability',
      'able',
      'about',
    ]);
  });
});
