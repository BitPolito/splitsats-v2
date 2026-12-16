import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatAssetAmount,
  formatBigIntGrouped,
  formatMinorCurrency,
  formatSats,
  useGroups,
  usePreferences,
} from '@splitsats/app-state';
import {
  BalanceHeader,
  EmptyState,
  GroupCard,
  RootScreenHeader,
  ScreenTransition,
  type HeroAssetChip,
  useTheme,
} from '@splitsats/ui';
import { SyncStatusSheet } from '../../components/SyncStatusSheet.js';

/** Home / Groups Tab Screen — thin wiring between @splitsats/app-state and @splitsats/ui. */
export default function GroupsTabScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { groups, netSummary } = useGroups();
  const { preferences, sync, toggleDisplayUnit } = usePreferences();
  const [syncOpen, setSyncOpen] = useState(false);

  const isSats = preferences.displayUnit === 'sats';
  const heroValue = isSats
    ? `${netSummary.btcNetSats > 0n ? '+' : ''}${formatBigIntGrouped(netSummary.btcNetSats)}`
    : formatMinorCurrency(netSummary.btcNetEurMinor, '€', { signed: true });

  const syncLabel =
    sync.relays.length === 0
      ? 'Not connected'
      : sync.status === 'offline'
        ? `Offline · ${sync.queuedLocalEvents} queued`
        : 'Synced';

  const assetChips: HeroAssetChip[] = [];
  if (netSummary.btcNetSats !== 0n) {
    assetChips.push({
      label: `${formatSats(netSummary.btcNetSats, { signed: true })} ${
        netSummary.btcNetSats > 0n ? 'owed' : 'you owe'
      }`,
      tone: netSummary.btcNetSats < 0n ? 'danger' : 'neutral',
    });
  }
  if (netSummary.usdtNetMinor !== 0n) {
    assetChips.push({
      label: `${formatMinorCurrency(netSummary.usdtNetMinor, '', {
        signed: true,
        suffix: 'USDT',
      })} ${netSummary.usdtNetMinor > 0n ? 'owed' : 'you owe'}`,
      tone: netSummary.usdtNetMinor < 0n ? 'danger' : 'neutral',
    });
  }

  const firstOwingGroup = groups.find((g) => g.netAmount < 0n);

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
          <BalanceHeader
            eyebrow="Net Group Position"
            primaryValue={heroValue}
            primaryUnit={isSats ? 'sats' : 'BTC net'}
            toggleLabel={isSats ? 'Tap: Show €' : 'Tap: Show sats'}
            onPressToggle={toggleDisplayUnit}
            watermark="pictogram"
            assetChips={assetChips}
            {...(assetChips.length === 0
              ? { subtitle: 'All groups settled · No open balances' }
              : {})}
            primaryActionLabel={groups.length > 0 ? '+ New Expense' : '+ New Group'}
            onPrimaryAction={() =>
              router.push(groups.length > 0 ? '/group/add-expense' : '/group/create')
            }
            secondaryActionLabel={
              netSummary.owingGroupCount > 0
                ? `Settle (${netSummary.owingGroupCount}) →`
                : 'Receive QR'
            }
            onSecondaryAction={() =>
              firstOwingGroup
                ? router.push(`/settle/${firstOwingGroup.id}`)
                : router.push('/wallet/receive')
            }
          />

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 4,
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
              Your Groups ({groups.length})
            </Text>
            <Pressable
              onPress={() => router.push('/group/create')}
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
                + New Group
              </Text>
            </Pressable>
          </View>

          {groups.length === 0 ? (
            <EmptyState
              title="No groups yet"
              subtitle="Create an end-to-end encrypted Nostr group or join one via invite to split expenses in Bitcoin or USDT."
              actionLabel="Create or Join Group"
              onPressAction={() => router.push('/group/create')}
            />
          ) : (
            groups.map((group) => {
              const tone =
                group.netAmount === 0n
                  ? 'settled'
                  : group.netAmount > 0n
                    ? 'positive'
                    : 'negative';

              return (
                <GroupCard
                  key={group.id}
                  name={group.name}
                  metaText={`${group.memberCount} members · ${group.expenseCount} splits`}
                  glyph={group.glyph}
                  balanceLabel={
                    tone === 'settled'
                      ? 'Settled'
                      : formatAssetAmount(group.netAsset, group.netAmount, { signed: true })
                  }
                  balanceSubLabel={tone === 'positive' ? 'owed to you' : 'you owe'}
                  balanceTone={tone}
                  memberInitials={group.memberInitials}
                  extraMemberCount={group.extraMemberCount}
                  protocols={group.protocols}
                  onPress={() => router.push(`/group/${group.id}`)}
                  {...(group.firstPayableDebtId
                    ? { onPressQuickPay: () => router.push(`/settle/${group.id}`) }
                    : {})}
                />
              );
            })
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
