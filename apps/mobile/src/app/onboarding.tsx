import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWalletSelection, type WalletProtocolItem } from '@splitsats/app-state';
import { Button, Card, EmptyState, useTheme } from '@splitsats/ui';
import { WalletToggleRow } from '../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

/** First-run wallet picker — lists implemented wallets and saves which ones the user wants. */
export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
          paddingBottom: insets.bottom + theme.spacing.lg,
          gap: 14,
        }}
      >
        <Text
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
          All wallets share your single recovery phrase. Pick the ones you want to see in the app;
          you can change this any time in Settings.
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

        <Button
          label={noneAvailable ? 'Continue' : `Continue with ${picked.length}`}
          fullWidth
          disabled={!noneAvailable && picked.length === 0}
          onPress={() => completeWalletOnboarding(picked)}
        />
      </ScrollView>
    </View>
  );
}
