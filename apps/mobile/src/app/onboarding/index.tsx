import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWalletSelection } from '@splitsats/app-state';
import { BitPolitoBullIcon, Button, Text, useTheme } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';

const HIGHLIGHTS = [
  {
    title: 'Self-custodial',
    body: 'Your keys stay on this device, backed by one recovery phrase.',
  },
  {
    title: 'Private by default',
    body: 'Groups and expenses sync end-to-end encrypted over Nostr. No SplitSats servers.',
  },
  {
    title: 'Settle in sats',
    body: 'Pay back friends instantly, even when they use a different wallet.',
  },
] as const;

/** First-run welcome — brand mark, value proposition, and a single pinned call to action. */
export default function OnboardingWelcomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { hasAvailableWallets, onboardingComplete, completeWalletOnboarding } =
    useWalletSelection();

  useEffect(() => {
    if (onboardingComplete) router.replace('/(tabs)');
  }, [onboardingComplete, router]);

  return (
    <OnboardingFrame
      step={0}
      totalSteps={hasAvailableWallets ? 2 : 1}
      centered
      footer={
        <Button
          label="Get Started"
          fullWidth
          onPress={() =>
            // Nothing to pick in a build with no ready wallets: skip the picker entirely.
            hasAvailableWallets ? router.push('/onboarding/wallets') : completeWalletOnboarding([])
          }
        />
      }
    >
      <View style={{ alignItems: 'center', gap: 14 }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: theme.radii.lg,
            backgroundColor: theme.colors.brandMarkBg,
            borderWidth: theme.colors.brandMarkBorder !== 'transparent' ? 1 : 0,
            borderColor: theme.colors.brandMarkBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <BitPolitoBullIcon size={56} color={theme.colors.brandMarkFg} />
        </View>
        <Text variant="title" accessibilityRole="header">
          SplitSats
        </Text>
        <Text variant="body" tone="secondary" align={'center'}>
          Split expenses with friends and settle up in Bitcoin.
        </Text>
      </View>

      <View style={{ gap: 14, paddingTop: theme.spacing.lg }}>
        {HIGHLIGHTS.map((h) => (
          <View key={h.title} style={{ flexDirection: 'row', gap: 12 }}>
            <View
              style={{
                width: 8,
                height: 8,
                marginTop: 6,
                borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : theme.radii.xs,
                backgroundColor: theme.colors.accent,
              }}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{h.title}</Text>
              <Text variant="bodySmall" tone="secondary">
                {h.body}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </OnboardingFrame>
  );
}
