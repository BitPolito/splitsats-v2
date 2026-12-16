import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatAssetAmount,
  formatMinorCurrency,
  useActivity,
  usePreferences,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  DebtRow,
  EmptyState,
  HealthBanner,
  ProtocolBadge,
  RootScreenHeader,
  ScreenTransition,
  useTheme,
} from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';

/** Activity Tab Screen — aggregates cross-group debts and async RGB20 consignments. */
export default function ActivityTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { incomingRgb, openDebts, acceptIncomingRgb } = useActivity();
  const { preferences, sync } = usePreferences();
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
          {incomingRgb ? (
            <>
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
                Action Needed
              </Text>

              <Card>
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ProtocolBadge protocol="rgb" label="RGB20" />
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyDisplay,
                        fontSize: 14,
                        fontWeight: '700',
                        color: theme.colors.textPrimary,
                      }}
                    >
                      Incoming Transfer
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilySans,
                      fontSize: 13,
                      color: theme.colors.textSecondary,
                    }}
                  >
                    {incomingRgb.senderName} sent{' '}
                    {formatMinorCurrency(incomingRgb.amountMinor, '', { suffix: 'USDT' })} via
                    encrypted Nostr consignment.
                  </Text>
                  {incomingRgb.accepted ? (
                    <HealthBanner tone="success" title="Validated & added to RGB20 wallet" />
                  ) : (
                    <Button
                      label={`Validate & Accept ${formatMinorCurrency(incomingRgb.amountMinor, '', {
                        suffix: 'USDT',
                      })}`}
                      variant="primary"
                      fullWidth
                      onPress={acceptIncomingRgb}
                    />
                  )}
                </View>
              </Card>
            </>
          ) : null}

          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              fontWeight: '700',
              textTransform: 'uppercase',
              letterSpacing: 0.8,
              color: theme.colors.textSecondary,
              paddingTop: 4,
            }}
          >
            Open Debts Across Groups
          </Text>

          {openDebts.length === 0 ? (
            <EmptyState
              title="No pending activity"
              subtitle="Open group debts, pending swaps, and incoming RGB20 consignments will appear here."
            />
          ) : (
            <Card>
              <View style={{ gap: 8 }}>
                {openDebts.map((debt) => (
                  <DebtRow
                    key={debt.id}
                    title={
                      debt.direction === 'outgoing'
                        ? `You owe ${debt.toName}`
                        : `${debt.fromName} owes You`
                    }
                    subtitle={`${debt.groupName} · ${formatAssetAmount(debt.asset, debt.amount, {
                      signed: debt.direction === 'incoming',
                    })}`}
                    direction={debt.direction}
                    actionLabel={debt.direction === 'outgoing' ? 'Pay' : 'Remind'}
                    highlighted={debt.direction === 'outgoing'}
                    onPressAction={() =>
                      debt.direction === 'outgoing'
                        ? router.push(`/settle/${debt.id}`)
                        : router.push(`/group/${debt.groupId}`)
                    }
                  />
                ))}
              </View>
            </Card>
          )}
        </ScrollView>

        <SyncStatusSheet
          visible={syncOpen}
          onClose={() => setSyncOpen(false)}
          onOpenSettings={() => router.push('/(tabs)/settings')}
        />
      </View>
    </ScreenTransition>
  );
}
