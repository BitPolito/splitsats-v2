import { describe, expect, it } from 'vitest';
import { normalizeOnboardingFlow, onboardingStepCount } from '../onboarding-steps.js';

describe('onboarding step counts', () => {
  it.each([
    ['create', true, 4],
    ['create', false, 3],
    ['restore', true, 3],
    ['restore', false, 2],
    ['existing', true, 2],
    ['existing', false, 1],
  ] as const)('%s with wallets=%s has %i steps', (path, hasWallets, expected) => {
    expect(onboardingStepCount(path, hasWallets)).toBe(expected);
  });

  it.each(['create', 'restore'] as const)('preserves valid flow %s', (flow) => {
    expect(normalizeOnboardingFlow(flow)).toBe(flow);
  });

  it.each([undefined, null, '', 'existing', 'unknown', 42])('normalizes invalid flow %s', (flow) => {
    expect(normalizeOnboardingFlow(flow)).toBe('existing');
  });
});
