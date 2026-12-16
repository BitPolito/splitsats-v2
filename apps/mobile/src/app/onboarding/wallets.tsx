import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useWalletSelection, type WalletProtocolItem } from '@splitsats/app-state';
import { Button, Card, EmptyState, useTheme } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import { WalletToggleRow } from '../../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

/** First-run wallet picker — lists implemented wallets and saves which ones the user wants. */
export default function OnboardingWalletsScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { options, onboardingComplete, completeWalletOnboarding } = useWalletSelection();

  const [picked, setPicked] = useState<WalletId[]>(() => options.map((o) => o.wallet.protocol));

  useEffect(() => {
    if (onboardingComplete) router.replace('/(tabs)/wallet');
  }, [onboardingComplete, router]);

  const toggle = (protocol: WalletId) =>
    setPicked((prev) =>
      prev.includes(protocol) ? prev.filter((p) => p !== protocol) : [...prev, protocol]
    );

  const noneAvailable = options.length === 0;

  return (
    <OnboardingFrame
      step={1}
      totalSteps={2}
      footer={
        <>
          <Button
            label={noneAvailable ? 'Continue' : `Continue with ${picked.length}`}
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
          {options.map(({ wallet }, idx) => (
            <WalletToggleRow
              key={wallet.protocol}
              protocol={wallet.protocol}
              title={wallet.title}
              subtitle={wallet.subtitle}
              enabled={picked.includes(wallet.protocol)}
              showDivider={idx > 0}
              onPress={() => toggle(wallet.protocol)}
            />
          ))}
        </Card>
      )}
    </OnboardingFrame>
  );
}
