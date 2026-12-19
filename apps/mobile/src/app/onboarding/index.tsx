import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useRecoveryPhrase, useWalletSelection } from '@splitsats/app-state';
import { BitPolitoBullIcon, Button, HealthBanner, Text, useTheme } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import { onboardingStepCount } from '../../components/onboarding-steps.js';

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

/**
 * First-run welcome: brand mark and value proposition. On a first run it offers to create a new
 * recovery phrase or restore one; when the phrase is already on this device it goes on to the
 * wallet picker.
 */
export default function OnboardingWelcomeScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { hasAvailableWallets, onboardingComplete, completeWalletOnboarding } =
    useWalletSelection();
  const phrase = useRecoveryPhrase();

  useEffect(() => {
    if (onboardingComplete) {
      // Also clear the stack when a no-wallet build skips the picker entirely.
      router.dismissAll();
      router.replace('/(tabs)');
    }
  }, [onboardingComplete, router]);

  return (
    <OnboardingFrame
      step={0}
      totalSteps={onboardingStepCount(
        phrase.status === 'ready' ? 'existing' : 'create',
        hasAvailableWallets
      )}
      {...(phrase.status === 'ready' ? {} : { progressLabel: 'Welcome' })}
      centered
      footer={
        phrase.status === 'ready' ? (
          <Button
            label="Get Started"
            fullWidth
            onPress={() =>
              // Nothing to pick in a build with no ready wallets: skip the picker entirely.
              hasAvailableWallets ? router.push('/onboarding/wallets') : completeWalletOnboarding([])
            }
          />
        ) : phrase.status === 'none' ? (
          <>
            <Button
              label="Create a New Wallet"
              fullWidth
              onPress={() => router.push('/onboarding/create')}
            />
            <Button
              label="Restore a Wallet"
              variant="ghost"
              fullWidth
              onPress={() => router.push('/onboarding/restore')}
            />
          </>
        ) : phrase.status === 'loading' ? (
          <Button label="Opening your wallet…" fullWidth disabled />
        ) : (
          <>
            <HealthBanner
              tone="danger"
              title="Couldn't open your recovery phrase"
              subtitle={phrase.error ?? 'The secure storage on this device could not be read.'}
            />
            <Button label="Try Again" fullWidth onPress={phrase.reload} />
          </>
        )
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
