import { describe, expect, it } from 'vitest';
import { createEmptyAppSnapshot } from '../defaults.js';
import {
  getDefaultOnboardingPick,
  reconcileOnboardingDraftPick,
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
    const available = wallets.map((wallet) => wallet.protocol);
    const added = toggleOnboardingDraftPick(['lightning'], 'ark', wallets, available);
    expect(added).toEqual(['lightning', 'ark']);
    expect(toggleOnboardingDraftPick(added, 'lightning', wallets, available)).toEqual(['ark']);
  });

  it('does not toggle off a funded draft wallet', () => {
    const wallets = createEmptyAppSnapshot().wallets.map((wallet) =>
      wallet.protocol === 'ark' ? { ...wallet, primaryPending: 1n } : wallet
    );
    expect(toggleOnboardingDraftPick(['ark'], 'ark', wallets, ['ark'])).toEqual(['ark']);
  });

  it('does not add an unavailable protocol to the draft', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    const picked = ['lightning'] as const;
    expect(toggleOnboardingDraftPick(picked, 'ark', wallets, ['lightning'])).toBe(picked);
  });

  it('applies the default when availability first arrives', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    expect(reconcileOnboardingDraftPick([], wallets, [], ['lightning'])).toEqual(['lightning']);
  });

  it('replaces a selected protocol that becomes unavailable', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    expect(reconcileOnboardingDraftPick(['ark'], wallets, ['ark'], ['lightning'])).toEqual([
      'lightning',
    ]);
  });

  it('preserves an intentional empty pick across availability changes', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    expect(reconcileOnboardingDraftPick([], wallets, ['ark'], ['lightning'])).toEqual([]);
  });

  it('retains valid draft protocols and removes unavailable ones', () => {
    const wallets = createEmptyAppSnapshot().wallets;
    expect(
      reconcileOnboardingDraftPick(
        ['ark', 'lightning'],
        wallets,
        ['ark', 'lightning'],
        ['lightning']
      )
    ).toEqual(['lightning']);
  });
});
