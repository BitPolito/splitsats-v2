import React, { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  formatAssetAmount,
  useWalletSelection,
  type WalletProtocolItem,
} from '@splitsats/app-state';
import { Button, Card, EmptyState, Text } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import {
  normalizeOnboardingFlow,
  onboardingStepCount,
} from '../../components/onboarding-steps.js';
import { WalletToggleRow } from '../../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

/** Plain-language choices for users who do not know the underlying protocols. */
const WALLET_DESCRIPTIONS: Record<WalletId, string> = {
  ark: 'Bitcoin payments that can exit to the Bitcoin network',
  spark: 'Fast Bitcoin payments, with Lightning compatibility',
  lightning: 'Everyday Bitcoin payments · Recommended',
  liquid: 'Bitcoin and USDT with extra transaction privacy',
  rgb: 'Private USDT payments secured by Bitcoin',
};

/** First-run wallet picker — lists implemented wallets and saves which ones the user wants. */
export default function OnboardingWalletsScreen() {
  const router = useRouter();
  const { flow } = useLocalSearchParams<{ flow?: 'create' | 'restore' }>();
  const {
    options,
    hasAvailableWallets,
    onboardingComplete,
    walletSelectionDraft: picked,
    toggleWalletSelectionDraft,
    completeWalletOnboarding,
  } = useWalletSelection();
  const totalSteps = hasAvailableWallets
    ? onboardingStepCount(normalizeOnboardingFlow(flow), true)
    : 1;

  useEffect(() => {
    if (onboardingComplete) {
      // Completed onboarding must not remain in Android's back stack.
      router.dismissAll();
      router.replace('/(tabs)');
    }
  }, [onboardingComplete, router]);

  const fundedIds = options.filter((o) => o.holdsFunds).map((o) => o.wallet.protocol);
  const toggle = (protocol: WalletId) => {
    // A wallet that already holds funds (e.g. after a seed restore) can't be hidden.
    if (fundedIds.includes(protocol)) return;
    toggleWalletSelectionDraft(protocol);
  };

  const selectedCount = new Set([...picked, ...fundedIds]).size;
  const noneAvailable = options.length === 0;
  const continueLabel = noneAvailable
    ? 'Continue'
    : selectedCount === 0
      ? 'Pick at least one wallet'
      : `Continue with ${selectedCount} ${selectedCount === 1 ? 'wallet' : 'wallets'}`;

  return (
    <OnboardingFrame
      step={hasAvailableWallets ? totalSteps - 1 : 0}
      totalSteps={totalSteps}
      footer={
        <>
          <Button
            label={continueLabel}
            fullWidth
            disabled={!noneAvailable && selectedCount === 0}
            onPress={() => completeWalletOnboarding(picked)}
          />
          <Button label="Back" variant="ghost" fullWidth onPress={() => router.back()} />
        </>
      }
    >
      <Text variant="title" accessibilityRole="header">
        Choose your wallets
      </Text>
      <Text variant="body" tone="secondary">
        Start with the wallet that fits how you want to pay. One recovery phrase covers every
        wallet, and you can turn other wallets on or off later in Settings.
      </Text>

      {noneAvailable ? (
        <EmptyState
          title="No wallets are ready yet"
          subtitle="Wallets appear here as soon as they are available in this build."
        />
      ) : (
        <Card padded={false}>
          {options.map(({ wallet, holdsFunds }, idx) => (
            <WalletToggleRow
              key={wallet.protocol}
              protocol={wallet.protocol}
              title={wallet.title}
              subtitle={WALLET_DESCRIPTIONS[wallet.protocol]}
              enabled={holdsFunds || picked.includes(wallet.protocol)}
              {...(holdsFunds
                ? {
                    note: `Holds ${formatAssetAmount(wallet.primaryAsset, wallet.primaryConfirmed + wallet.primaryPending)} · stays on`,
                  }
                : {})}
              showDivider={idx > 0}
              onPress={() => toggle(wallet.protocol)}
            />
          ))}
        </Card>
      )}
    </OnboardingFrame>
  );
}
