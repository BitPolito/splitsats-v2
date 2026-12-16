import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePreferences, useWalletBackup } from '@splitsats/app-state';
import { Card, RootScreenHeader, ScreenTransition, useTheme } from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';

/** Settings Tab Screen — hot-swappable Theme Switcher, Protocol Mode, and Sovereignty Controls. */
export default function SettingsTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme, themes, setThemeId } = useTheme();
  const { preferences, sync, toggleProtocolMode } = usePreferences();
  const { seedBackedUp, customEndpoints } = useWalletBackup();

  const [sovereigntyOpen, setSovereigntyOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  const syncLabel =
    sync.relays.length === 0
      ? 'Not connected'
      : sync.status === 'offline'
        ? `Offline · ${sync.queuedLocalEvents} queued`
        : 'Synced';

  return (
    <ScreenTransition active={isFocused} variant="tab" style={{ backgroundColor: theme.colors.background }}>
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
                  Nostr relays, Ark ASP, Electrum, Blossom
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
                    ['Ark ASP', customEndpoints.arkAsp],
                    ['Liquid Electrum', customEndpoints.liquidElectrum],
                    ['Blossom Media', customEndpoints.blossomServer],
                    ['NWC Remote LN', customEndpoints.nwcStatus],
                  ] as const
                ).map(([label, val]) => (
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

        <SyncStatusSheet
          visible={syncOpen}
          onClose={() => setSyncOpen(false)}
          onOpenSettings={() => setSyncOpen(false)}
        />
      </View>
    </ScreenTransition>
  );
}
