import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatAssetAmount,
  formatBigIntGrouped,
  formatMinorCurrency,
  useBalances,
  usePreferences,
  useRgbWallet,
  useWalletBackup,
  useWalletSelection,
  type WalletProtocolItem,
} from '@splitsats/app-state';
import {
  BalanceHeader,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ProtocolBadge,
  ProtocolRow,
  RootScreenHeader,
  ScreenTransition,
  useTheme,
} from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';

/** Wallet Tab Screen — self-custodial 5-protocol balances, Receive/Send, and Recovery & Exit. */
export default function WalletTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { wallets, totals } = useBalances();
  const { preferences, sync } = usePreferences();
  const { seedBackedUp, vtxoNeedsRefresh, vtxoRefreshDaysLeft, renewArkVtxo } = useWalletBackup();
  const { hasAvailableWallets, hiddenFundedWallets, setWalletEnabled } = useWalletSelection();

  const rgb = useRgbWallet();
  const [selectedWallet, setSelectedWallet] = useState<WalletProtocolItem | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);

  const syncLabel =
    sync.relays.length === 0
      ? 'Not connected'
      : sync.status === 'offline'
        ? `Offline · ${sync.queuedLocalEvents} queued`
        : 'Synced';

  const hasFunds = totals.totalBtcSats > 0n || totals.totalUsdtMinor > 0n;
  const hasWallets = wallets.length > 0;
  const usdtWalletTitles = wallets
    .filter((w) => w.protocol === 'liquid' || w.protocol === 'rgb')
    .map((w) => w.title);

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
          onPressAvatar={() => router.push('/(tabs)/settings')}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 132,
            gap: 14,
          }}
        >
          <BalanceHeader
            eyebrow="Self-Custodial Total"
            primaryValue={formatBigIntGrouped(totals.totalBtcSats)}
            primaryUnit="sats"
            {...(usdtWalletTitles.length > 0
              ? {
                  subtitle: `+ ${formatMinorCurrency(totals.totalUsdtMinor, '', {
                    suffix: 'USDT',
                  })} (${usdtWalletTitles.join(' & ')})`,
                }
              : {})}
            watermark="b-icon"
            {...(hasWallets
              ? {
                  primaryActionLabel: 'Receive QR',
                  onPrimaryAction: () => router.push('/wallet/receive'),
                  secondaryActionLabel: 'Send / Scan',
                  onSecondaryAction: () => router.push('/wallet/send'),
                }
              : {})}
          />

          {hiddenFundedWallets.map((w) => (
            <HealthBanner
              key={`hidden-${w.protocol}`}
              tone="warning"
              title={`${w.title} is turned off but holds ${formatAssetAmount(
                w.primaryAsset,
                w.primaryConfirmed + w.primaryPending
              )}`}
              subtitle="Turn it back on to see and move these funds."
              actionLabel="Turn On"
              onPressAction={() => setWalletEnabled(w.protocol, true)}
            />
          ))}

          {hasFunds && !seedBackedUp ? (
            <HealthBanner
              tone="info"
              title="Back up your 12-word phrase"
              subtitle="Protects all your wallets on a single seed."
              actionLabel="Back Up"
              onPressAction={() => router.push('/wallet/backup')}
            />
          ) : null}

          {vtxoNeedsRefresh ? (
            <HealthBanner
              tone="warning"
              title={`Ark balance needs a quick refresh (${vtxoRefreshDaysLeft}d)`}
              subtitle="Keeps your Ark balance instant & unilateral-exit safe."
              actionLabel="Renew"
              onPressAction={renewArkVtxo}
            />
          ) : null}

          {hasAvailableWallets ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 2,
              }}
            >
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
                Your Wallets ({wallets.length})
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push('/(tabs)/settings')}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}
              >
                <Text
                  style={{
                    fontFamily: theme.typography.fontFamilySans,
                    fontSize: 12,
                    fontWeight: '700',
                    color: theme.colors.accent,
                  }}
                >
                  Manage ›
                </Text>
              </Pressable>
            </View>
          ) : null}

          {!hasAvailableWallets ? (
            <EmptyState
              title="Wallets are coming soon"
              subtitle="None of the wallets are ready in this build yet. They will show up here automatically."
            />
          ) : !hasWallets ? (
            <EmptyState
              title="No wallets turned on"
              subtitle="Turn on the wallets you want to use from Settings."
              actionLabel="Manage Wallets"
              onPressAction={() => router.push('/(tabs)/settings')}
            />
          ) : (
            <Card padded={false}>
              {wallets.map((w, idx) => {
                const secondary =
                  w.secondaryAsset &&
                  w.secondaryConfirmed !== undefined &&
                  w.secondaryConfirmed > 0n
                    ? `+ ${formatAssetAmount(w.secondaryAsset, w.secondaryConfirmed)}`
                    : w.primaryPending > 0n
                      ? `+ ${formatAssetAmount(w.primaryAsset, w.primaryPending)} pending`
                      : undefined;

                return (
                  <ProtocolRow
                    key={w.protocol}
                    protocol={w.protocol}
                    title={w.title}
                    subtitle={w.subtitle}
                    primaryBalance={formatAssetAmount(w.primaryAsset, w.primaryConfirmed)}
                    statusLabel={
                      w.protocol === 'rgb' && rgb.phase !== 'ready'
                        ? rgb.phase === 'loading'
                          ? 'Opening…'
                          : 'Set up ›'
                        : w.endpointUrl === 'Not configured'
                          ? '● Ready'
                          : '● Synced'
                    }
                    {...(secondary ? { secondaryBalance: secondary } : {})}
                    showDivider={idx > 0}
                    onPress={() =>
                      w.protocol === 'rgb' ? router.push('/wallet/rgb') : setSelectedWallet(w)
                    }
                  />
                );
              })}
            </Card>
          )}
        </ScrollView>

        <BottomSheet
          visible={selectedWallet !== null}
          title={selectedWallet ? `${selectedWallet.title} Wallet` : ''}
          onClose={() => setSelectedWallet(null)}
        >
          {selectedWallet ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <ProtocolBadge protocol={selectedWallet.protocol} label={selectedWallet.title} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.success }}>
                  {selectedWallet.endpointUrl === 'Not configured' ? '● Ready' : '● Synced'}
                </Text>
              </View>

              <Card muted>
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Confirmed
                    </Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textPrimary,
                      }}
                    >
                      {formatAssetAmount(
                        selectedWallet.primaryAsset,
                        selectedWallet.primaryConfirmed
                      )}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>Pending</Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        color: theme.colors.textPrimary,
                      }}
                    >
                      {formatAssetAmount(
                        selectedWallet.primaryAsset,
                        selectedWallet.primaryPending
                      )}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Spendable
                    </Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.success,
                      }}
                    >
                      {formatAssetAmount(
                        selectedWallet.primaryAsset,
                        selectedWallet.primarySpendable
                      )}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingTop: 8,
                      borderTopWidth: 1,
                      borderTopColor: theme.colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Endpoint
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        textAlign: 'right',
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        color: theme.colors.accent,
                      }}
                    >
                      {selectedWallet.endpointUrl}
                    </Text>
                  </View>
                </View>
              </Card>

              <Card>
                <View style={{ gap: 6 }}>
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyDisplay,
                      fontSize: 13,
                      fontWeight: '700',
                      color: theme.colors.textPrimary,
                    }}
                  >
                    Recovery &amp; Unilateral Exit
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.colors.textSecondary, lineHeight: 18 }}>
                    {selectedWallet.exitSummary}
                  </Text>
                </View>
              </Card>

              <Button
                label="Done"
                variant="secondary"
                fullWidth
                onPress={() => setSelectedWallet(null)}
              />
            </>
          ) : null}
        </BottomSheet>

        <SyncStatusSheet
          visible={syncOpen}
          onClose={() => setSyncOpen(false)}
          onOpenSettings={() => router.push('/(tabs)/settings')}
        />
      </View>
    </ScreenTransition>
  );
}
