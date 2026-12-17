import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences, useWalletBackup, useWalletSelection } from '@splitsats/app-state';
import { Card, ScreenTransition, StackScreenHeader, Text, useTheme } from '@splitsats/ui';

/** Custom Servers — the Nostr and wallet endpoints the app talks to (only for enabled wallets). */
export default function CustomServersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { customEndpoints } = useWalletBackup();
  const { enabledProtocols } = useWalletSelection();
  const { sync } = usePreferences();
  const relayValue =
    sync.relays.length === 0 ? 'None configured' : sync.relays.map((r) => r.url).join('\n');

  const rows = (
    [
      ['Nostr Relays', relayValue, null],
      ['Ark ASP', customEndpoints.arkAsp, 'ark'],
      ['Liquid Electrum', customEndpoints.liquidElectrum, 'liquid'],
      ['Blossom Media', customEndpoints.blossomServer, null],
      ['NWC Remote LN', customEndpoints.nwcStatus, 'lightning'],
    ] as const
  ).filter(([, , wallet]) => wallet === null || enabledProtocols.includes(wallet));

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Custom Servers"
          subtitle="Nostr relays and wallet servers"
          onBack={() => router.back()}
        />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + theme.spacing.xl,
            gap: 14,
          }}
        >
          <Card padded={false}>
            {rows.map(([label, val], idx) => (
              <View
                key={label}
                style={{
                  gap: 2,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: 12,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderTopColor: theme.colors.border,
                }}
              >
                <Text variant="label" tone="secondary">
                  {label}
                </Text>
                <Text
                  variant={/^(wss?|https?):\/\//.test(val) ? 'code' : 'bodySmall'}
                  tone="secondary"
                >
                  {val}
                </Text>
              </View>
            ))}
          </Card>
          <Text variant="caption" tone="secondary">
            Editing servers is coming soon. Only servers for wallets you have turned on are shown.
          </Text>
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
