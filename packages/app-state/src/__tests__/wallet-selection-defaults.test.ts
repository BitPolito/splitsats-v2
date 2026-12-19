import { describe, expect, it } from 'vitest';
import { createEmptyAppSnapshot } from '../defaults.js';
import {
  getDefaultOnboardingPick,
  toggleOnboardingDraftPick,
} from '../wallet-selection.js';

describe('default onboarding wallet pick', () => {
  it('recommends Lightning rather than enabling every wallet', () => {
    expect(getDefaultOnboardingPick(createEmptyAppSnapshot().wallets)).toEqual(['lightning']);
  });

  it('falls back to the first implemented wallet when Lightning is unavailable', () => {
    const wallets = createEmptyAppSnapshot().wallets.filter((w) => w.protocol !== 'lightning');
    expect(getDefaultOnboardingPick(wallets)).toEqual(['ark']);
  });

  it('keeps every funded wallet visible', () => {
    const wallets = createEmptyAppSnapshot().wallets.map((wallet) =>
      wallet.protocol === 'ark' || wallet.protocol === 'rgb'
        ? { ...wallet, primaryConfirmed: 1n }
        : wallet
    );
    expect(getDefaultOnboardingPick(wallets)).toEqual(['ark', 'rgb']);
  });

  it('returns no selection when no wallets are implemented', () => {
    expect(getDefaultOnboardingPick([])).toEqual([]);
  });

  it('toggles draft choices on and off without duplication', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    const added = toggleOnboardingDraftPick(['lightning'], 'ark', wallets);
    expect(added).toEqual(['lightning', 'ark']);
    expect(toggleOnboardingDraftPick(added, 'lightning', wallets)).toEqual(['ark']);
  });

  it('does not toggle off a funded draft wallet', () => {
    const wallets = createEmptyAppSnapshot().wallets.map((wallet) =>
      wallet.protocol === 'ark' ? { ...wallet, primaryPending: 1n } : wallet
    );
    expect(toggleOnboardingDraftPick(['ark'], 'ark', wallets)).toEqual(['ark']);
  });
});
