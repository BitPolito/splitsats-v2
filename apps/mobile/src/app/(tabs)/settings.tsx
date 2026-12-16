import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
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
  useTheme,
} from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';
import { WalletToggleRow } from '../../components/WalletToggleRow.js';

type WalletId = WalletProtocolItem['protocol'];

const BLOCKED_NOTE: Record<Exclude<WalletDisableBlockReason, 'not-enabled'>, string> = {
  'holds-funds': 'Holds funds · send them out to turn off',
  'last-enabled': 'At least one wallet must stay on',
};

/** Settings Tab Screen — hot-swappable Theme Switcher, Protocol Mode, and Sovereignty Controls. */
export default function SettingsTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme, themes, setThemeId } = useTheme();
  const { preferences, sync, toggleProtocolMode } = usePreferences();
  const { seedBackedUp, customEndpoints } = useWalletBackup();
  const { options: walletOptions, enabledProtocols, toggleWallet } = useWalletSelection();

  const [blockedWallet, setBlockedWallet] = useState<{
    protocol: WalletId;
    title: string;
    reason: Exclude<WalletDisableBlockReason, 'not-enabled'>;
  } | null>(null);

  const [sovereigntyOpen, setSovereigntyOpen] = useState(false);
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
                <Text
                  style={{
                    fontFamily: theme.typography.fontFamilyMono,
                    fontSize: 14,
                    fontWeight: '700',
                    color: theme.colors.accentContrast,
                  }}
                >
                  {preferences.initials}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: theme.typography.fontFamilyDisplay,
                    fontSize: 15,
                    fontWeight: '700',
                    color: theme.colors.textPrimary,
                  }}
                >
                  {preferences.displayName}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: theme.typography.fontFamilyMono,
                    fontSize: 12,
                    color: theme.colors.textSecondary,
                    marginTop: 2,
                  }}
                >
                  {preferences.npubShort}
                </Text>
              </View>
            </View>
          </Card>

          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              color: theme.colors.textSecondary,
            }}
          >
            Wallets
          </Text>

          <Card padded={false}>
            {walletOptions.length === 0 ? (
              <View style={{ padding: theme.spacing.md }}>
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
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
          </Card>

          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              color: theme.colors.textSecondary,
            }}
          >
            Appearance &amp; Themes
          </Text>

          <Card padded={false}>
            {themes.map((candidate, idx) => {
              const active = candidate.id === theme.id;
              return (
                <Pressable
                  key={candidate.id}
                  onPress={() => setThemeId(candidate.id)}
                  style={{
                    minHeight: 56,
                    paddingHorizontal: theme.spacing.md,
                    paddingVertical: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: theme.colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: candidate.radii.xs,
                        backgroundColor: candidate.colors.accent,
                        borderWidth: 2,
                        borderColor: candidate.colors.background,
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: theme.typography.fontFamilyDisplay,
                          fontSize: 14,
                          fontWeight: '700',
                          color: theme.colors.textPrimary,
                        }}
                      >
                        {candidate.name}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 }}
                      >
                        {candidate.description}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyMono,
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? theme.colors.accent : theme.colors.textSecondary,
                    }}
                  >
                    {active ? 'ACTIVE ✓' : 'USE'}
                  </Text>
                </Pressable>
              );
            })}
          </Card>

          <Card padded={false}>
            <Pressable
              onPress={toggleProtocolMode}
              style={{
                minHeight: 56,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                  Protocol Mode
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  Auto-expand BOLT11, HTLC &amp; Nostr details
                </Text>
              </View>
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
                  style={{
                    fontFamily: theme.typography.fontFamilyMono,
                    fontSize: 12,
                    fontWeight: '700',
                    color: preferences.protocolMode
                      ? theme.colors.accentContrast
                      : theme.colors.textSecondary,
                  }}
                >
                  {preferences.protocolMode ? 'ON' : 'OFF'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/wallet/backup')}
              style={{
                minHeight: 56,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
              }}
            >
              <View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                  Recovery Phrase
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  {seedBackedUp ? 'Verified ✓' : 'Not backed up yet'}
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: seedBackedUp ? theme.colors.success : theme.colors.warning,
                }}
              >
                {seedBackedUp ? 'View ›' : 'Back Up ›'}
              </Text>
            </Pressable>
          </Card>

          <Card padded={false}>
            <Pressable
              onPress={() => setSovereigntyOpen((v) => !v)}
              style={{
                minHeight: 56,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                  Sovereignty &amp; Custom Servers
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  Nostr relays and wallet servers
                </Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textSecondary }}>
                {sovereigntyOpen ? '▴' : '▾'}
              </Text>
            </Pressable>

            {sovereigntyOpen ? (
              <View
                style={{
                  paddingHorizontal: theme.spacing.md,
                  paddingBottom: theme.spacing.md,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                  gap: 8,
                }}
              >
                {(
                  [
                    ['Ark ASP', customEndpoints.arkAsp, 'ark'],
                    ['Liquid Electrum', customEndpoints.liquidElectrum, 'liquid'],
                    ['Blossom Media', customEndpoints.blossomServer, null],
                    ['NWC Remote LN', customEndpoints.nwcStatus, 'lightning'],
                  ] as const
                )
                  .filter(([, , wallet]) => wallet === null || enabledProtocols.includes(wallet))
                  .map(([label, val]) => (
                    <View key={label} style={{ gap: 2, paddingVertical: 2 }}>
                      <Text
                        style={{
                          fontFamily: theme.typography.fontFamilySans,
                          fontSize: 11,
                          fontWeight: '700',
                          color: theme.colors.textSecondary,
                        }}
                      >
                        {label}
                      </Text>
                      <Text
                        style={{
                          fontFamily: theme.typography.fontFamilyMono,
                          fontSize: 12,
                          color: theme.colors.accent,
                        }}
                      >
                        {val}
                      </Text>
                    </View>
                  ))}
              </View>
            ) : null}
          </Card>
        </ScrollView>

        <BottomSheet
          visible={blockedWallet !== null}
          title={blockedWallet ? `Can't turn off ${blockedWallet.title}` : ''}
          onClose={() => setBlockedWallet(null)}
        >
          {blockedWallet ? (
            <>
              <Text style={{ fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary }}>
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
