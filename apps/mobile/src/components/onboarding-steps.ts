/**
 * First-run step counts for the progress dots, per path through onboarding.
 * - create: welcome, write down words, check words, [pick wallets]
 * - restore: welcome, enter words, [pick wallets]
 * - existing (phrase already on this device): welcome, [pick wallets]
 */
export type OnboardingPath = 'create' | 'restore' | 'existing';

/** Route input is untrusted; unknown or missing values use the existing-phrase path. */
export function normalizeOnboardingFlow(value: unknown): OnboardingPath {
  return value === 'create' || value === 'restore' ? value : 'existing';
}

export function onboardingStepCount(path: OnboardingPath, hasWallets: boolean): number {
  const phraseSteps = path === 'create' ? 2 : path === 'restore' ? 1 : 0;
  return 1 + phraseSteps + (hasWallets ? 1 : 0);
}
