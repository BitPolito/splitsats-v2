import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import {
  formatAssetAmount,
  useWalletSelection,
  type WalletProtocolItem,
} from '@splitsats/app-state';
import { Button, Card, EmptyState, useTheme } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import { WalletToggleRow } from '../../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

/** Picker shows what a wallet is for, not its sync status (nothing has synced yet). */
function describeWallet(wallet: WalletProtocolItem): string {
  return wallet.subtitle.split(' · ')[0] ?? wallet.subtitle;
}

/** First-run wallet picker — lists implemented wallets and saves which ones the user wants. */
export default function OnboardingWalletsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { options, onboardingComplete, completeWalletOnboarding } = useWalletSelection();

  const [picked, setPicked] = useState<WalletId[]>(() => options.map((o) => o.wallet.protocol));

  useEffect(() => {
    if (onboardingComplete) router.replace('/(tabs)');
  }, [onboardingComplete, router]);

  const fundedIds = options.filter((o) => o.holdsFunds).map((o) => o.wallet.protocol);
  const toggle = (protocol: WalletId) => {
    // A wallet that already holds funds (e.g. after a seed restore) can't be hidden.
    if (fundedIds.includes(protocol)) return;
    setPicked((prev) =>
      prev.includes(protocol) ? prev.filter((p) => p !== protocol) : [...prev, protocol]
    );
  };

  const noneAvailable = options.length === 0;
  const continueLabel = noneAvailable
    ? 'Continue'
    : picked.length === 0
      ? 'Pick at least one wallet'
      : `Continue with ${picked.length} ${picked.length === 1 ? 'wallet' : 'wallets'}`;

  return (
    <OnboardingFrame
      step={1}
      totalSteps={2}
      footer={
        <>
          <Button
            label={continueLabel}
            fullWidth
            disabled={!noneAvailable && picked.length === 0}
            onPress={() => completeWalletOnboarding(picked)}
          />
          <Button label="Back" variant="ghost" fullWidth onPress={() => router.back()} />
        </>
      }
    >
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: theme.typography.fontFamilyDisplay,
          fontSize: 22,
          fontWeight: '700',
          color: theme.colors.textPrimary,
        }}
      >
        Choose your wallets
      </Text>
      <Text style={{ fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary }}>
        All wallets share your single recovery phrase. Pick the ones you want to see in the app; you
        can change this any time in Settings.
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
              subtitle={describeWallet(wallet)}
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
