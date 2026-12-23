import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  usePreferences,
  useWalletBackup,
  useWalletSelection,
  type WalletDisableBlockReason,
  type WalletProtocolItem,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Button,
  Card,
  RootScreenHeader,
  ScreenTransition,
  SettingsRow,
  Text,
  type ThemeMode,
  useTheme,
} from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';
import { WalletToggleRow } from '../../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

const MODE_LABEL: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' };

const BLOCKED_NOTE: Record<Exclude<WalletDisableBlockReason, 'not-enabled'>, string> = {
  'holds-funds': 'Holds funds · send them out to turn off',
  'last-enabled': 'At least one wallet must stay on',
};

/** Settings Tab Screen — summary rows grouped as Profile, Wallets, Security, Preferences, Advanced. */
export default function SettingsTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme, appearance } = useTheme();
  const { preferences, sync, toggleProtocolMode } = usePreferences();
  const { seedBackedUp } = useWalletBackup();
  const { options: walletOptions, toggleWallet } = useWalletSelection();

  const [blockedWallet, setBlockedWallet] = useState<{
    protocol: WalletId;
    title: string;
    reason: Exclude<WalletDisableBlockReason, 'not-enabled'>;
  } | null>(null);

  const [syncOpen, setSyncOpen] = useState(false);

  const syncLabel =
    sync.relays.length === 0
      ? 'Not connected'
      : sync.status === 'offline'
        ? `Offline · ${sync.queuedLocalEvents} queued`
        : 'Synced';

  return (
    <ScreenTransition
      active={isFocused}
      variant="tab"
      style={{ backgroundColor: theme.colors.background }}
    >
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <RootScreenHeader
          syncLabel={syncLabel}
          syncStatus={sync.status}
          avatarInitials={preferences.initials}
          onPressSync={() => setSyncOpen(true)}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 132,
            gap: 14,
          }}
        >
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: theme.radii.sm,
                  backgroundColor: theme.colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text variant="bodyStrong" tone="accentContrast">
                  {preferences.initials}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading">{preferences.displayName}</Text>
                <Text
                  variant={preferences.npubShort.startsWith('npub') ? 'code' : 'caption'}
                  tone="secondary"
                  numberOfLines={1}
                  style={{ marginTop: 2 }}
                >
                  {preferences.npubShort}
                </Text>
              </View>
            </View>
          </Card>

          <Text variant="label" tone="secondary" accessibilityRole="header">
            Wallets
          </Text>

          <Card padded={false}>
            {walletOptions.length === 0 ? (
              <View style={{ padding: theme.spacing.md }}>
                <Text variant="caption" tone="secondary">
                  Wallets are coming soon. None are ready in this build yet.
                </Text>
              </View>
            ) : (
              walletOptions.map(({ wallet, enabled, disableBlockedReason }, idx) => (
                <WalletToggleRow
                  key={wallet.protocol}
                  protocol={wallet.protocol}
                  title={wallet.title}
                  subtitle={wallet.subtitle}
                  enabled={enabled}
                  {...(enabled && disableBlockedReason
                    ? { note: BLOCKED_NOTE[disableBlockedReason] }
                    : {})}
                  showDivider={idx > 0}
                  onPress={() => {
                    const result = toggleWallet(wallet.protocol);
                    if (
                      !result.ok &&
                      (result.reason === 'holds-funds' || result.reason === 'last-enabled')
                    ) {
                      setBlockedWallet({
                        protocol: wallet.protocol,
                        title: wallet.title,
                        reason: result.reason,
                      });
                    }
                  }}
                />
              ))
            )}
            {walletOptions.some((o) => o.enabled) ? (
              <SettingsRow
                title="Receiving"
                subtitle="Where incoming payments land"
                chevron
                showDivider
                onPress={() => router.push('/settings/receiving')}
              />
            ) : null}
          </Card>

          <Text variant="label" tone="secondary" accessibilityRole="header">
            Security
          </Text>
          <Card padded={false}>
            <SettingsRow
              title="Recovery Phrase"
              subtitle={seedBackedUp ? 'Verified ✓' : 'Not backed up yet'}
              trailing={
                <Text variant="captionStrong" tone={seedBackedUp ? 'success' : 'warning'}>
                  {seedBackedUp ? 'View ›' : 'Back Up ›'}
                </Text>
              }
              onPress={() => router.push('/wallet/backup')}
            />
          </Card>

          <Text variant="label" tone="secondary" accessibilityRole="header">
            Preferences
          </Text>
          <Card padded={false}>
            <SettingsRow
              title="Appearance"
              value={`${theme.shortName} · ${MODE_LABEL[appearance.mode]}`}
              valueAccessory={
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: theme.radii.xs,
                    backgroundColor: theme.colors.accent,
                  }}
                />
              }
              chevron
              onPress={() => router.push('/settings/appearance')}
            />
            <SettingsRow
              title="Protocol Mode"
              subtitle="Show invoice & Nostr details"
              showDivider
              onPress={toggleProtocolMode}
              switchValue={preferences.protocolMode}
              trailing={
                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: theme.radii.xs,
                    backgroundColor: preferences.protocolMode
                      ? theme.colors.accent
                      : theme.colors.surfaceMuted,
                  }}
                >
                  <Text
                    variant="label"
                    tone={preferences.protocolMode ? 'accentContrast' : 'secondary'}
                  >
                    {preferences.protocolMode ? 'ON' : 'OFF'}
                  </Text>
                </View>
              }
            />
          </Card>

          <Text variant="label" tone="secondary" accessibilityRole="header">
            Advanced
          </Text>
          <Card padded={false}>
            <SettingsRow
              title="Custom Servers"
              subtitle="Nostr relays and wallet servers"
              chevron
              onPress={() => router.push('/settings/servers')}
            />
          </Card>
        </ScrollView>

        <BottomSheet
          visible={blockedWallet !== null}
          title={blockedWallet ? `Can't turn off ${blockedWallet.title}` : ''}
          onClose={() => setBlockedWallet(null)}
        >
          {blockedWallet ? (
            <>
              <Text variant="bodySmall" tone="secondary">
                {blockedWallet.reason === 'holds-funds'
                  ? `Your ${blockedWallet.title} wallet still holds funds (including any pending amount). Send everything out to another wallet first, then you can turn it off.`
                  : 'At least one wallet has to stay on. Turn on another wallet first.'}
              </Text>
              {blockedWallet.reason === 'holds-funds' ? (
                <Button
                  label="Send Funds Out"
                  fullWidth
                  onPress={() => {
                    const from = blockedWallet.protocol;
                    setBlockedWallet(null);
                    router.push({ pathname: '/wallet/send', params: { from } });
                  }}
                />
              ) : null}
              <Button
                label="Close"
                variant="secondary"
                fullWidth
                onPress={() => setBlockedWallet(null)}
              />
            </>
          ) : null}
        </BottomSheet>

        <SyncStatusSheet
          visible={syncOpen}
          onClose={() => setSyncOpen(false)}
          onOpenSettings={() => setSyncOpen(false)}
        />
      </View>
    </ScreenTransition>
  );
}
