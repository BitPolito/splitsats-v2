import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatAssetAmount,
  formatMinorCurrency,
  useGroupDebts,
  type GroupDebtItem,
  type GroupExpenseItem,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Button,
  Card,
  DebtRow,
  EmptyState,
  ExpenseCard,
  PixelQrGraphic,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';

/** Group Detail Stack Screen — simplified debts, Invite QR, and Expense Detail sheet. */
export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { group, debts, expenses } = useGroupDebts(id);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [remindDebt, setRemindDebt] = useState<GroupDebtItem | null>(null);
  const [selectedExpense, setSelectedExpense] = useState<GroupExpenseItem | null>(null);

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title={group?.name ?? 'Group'}
          subtitle={
            group
              ? `${group.memberCount} members · Private & encrypted`
              : 'Group not found locally'
          }
          onBack={() => router.back()}
          rightSlot={
            group ? (
              <Button label="Invite" variant="secondary" onPress={() => setInviteOpen(true)} />
            ) : null
          }
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 32,
            gap: 14,
          }}
        >
          {!group ? (
            <EmptyState
              title="Group unavailable"
              subtitle="This group hasn't synced yet or no longer exists locally."
              actionLabel="Back to Groups"
              onPressAction={() => router.replace('/(tabs)')}
            />
          ) : (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilySans,
                        fontSize: 12,
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        letterSpacing: 0.8,
                        color: theme.colors.accent,
                      }}
                    >
                      Who Owes Whom
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: theme.radii.sm,
                        backgroundColor: theme.colors.surfaceElevated,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: theme.typography.fontFamilyMono,
                          fontSize: 12,
                          color: theme.colors.accent,
                        }}
                      >
                        {debts.length} transfers
                      </Text>
                    </View>
                  </View>

                  {debts.length === 0 ? (
                    <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                      Everyone is settled up in this group.
                    </Text>
                  ) : (
                    debts.map((debt) => {
                      const rateSuffix =
                        debt.rateMode === 'locked'
                          ? `Fixed at ${formatMinorCurrency(debt.fiatMinorEstimate, '€')}`
                          : `Tracks BTC (≈ ${formatMinorCurrency(debt.fiatMinorEstimate, '€')})`;
                      return (
                        <DebtRow
                          key={debt.id}
                          title={`${debt.fromName} → ${debt.toName}`}
                          subtitle={`${formatAssetAmount(debt.asset, debt.amount, {
                            signed: debt.direction === 'incoming',
                          })} · ${rateSuffix}`}
                          direction={debt.direction}
                          actionLabel={debt.direction === 'outgoing' ? 'Pay Now' : 'Remind'}
                          highlighted={debt.direction === 'outgoing'}
                          onPressAction={() =>
                            debt.direction === 'outgoing'
                              ? router.push(`/settle/${debt.id}`)
                              : setRemindDebt(debt)
                          }
                        />
                      );
                    })
                  )}
                </View>
              </Card>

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
                  Recent Splits
                </Text>
                <Pressable
                  onPress={() => router.push(`/group/add-expense?groupId=${group.id}`)}
                  style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.accent }}>
                    + Add Split
                  </Text>
                </Pressable>
              </View>

              {expenses.length === 0 ? (
                <EmptyState
                  title="No splits yet"
                  subtitle="Log the first shared expense in this group to calculate simplified debts."
                  actionLabel="+ Add Split"
                  onPressAction={() => router.push(`/group/add-expense?groupId=${group.id}`)}
                />
              ) : (
                <Card padded={false}>
                  {expenses.map((exp, idx) => {
                    const shareTone =
                      exp.myShareDelta > 0n
                        ? 'positive'
                        : exp.myShareDelta < 0n
                          ? 'negative'
                          : 'neutral';
                    const rateLabel =
                      exp.rateMode === 'locked' && exp.fiatMinorLocked !== undefined
                        ? `Fixed at ${formatMinorCurrency(exp.fiatMinorLocked, '€')} · Tap for split`
                        : 'Tracks BTC · Synced ●';

                    return (
                      <ExpenseCard
                        key={exp.id}
                        description={exp.description}
                        paidByLine={`Paid by ${exp.paidByName} · ${exp.timestampLabel}`}
                        rateLabel={rateLabel}
                        rateTone={exp.rateMode === 'locked' ? 'accent' : 'success'}
                        myShareFormatted={formatAssetAmount(exp.asset, exp.myShareDelta, {
                          signed: true,
                        })}
                        myShareTone={shareTone}
                        totalFormatted={`of ${formatAssetAmount(exp.asset, exp.totalAmount)} total`}
                        showDivider={idx > 0}
                        onPress={() => setSelectedExpense(exp)}
                      />
                    );
                  })}
                </Card>
              )}
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={remindDebt !== null}
          title={remindDebt ? `Remind ${remindDebt.fromName}` : 'Remind'}
          onClose={() => setRemindDebt(null)}
        >
          {remindDebt ? (
            <>
              <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                Share this unified payment request QR with {remindDebt.fromName} for{' '}
                {formatAssetAmount(remindDebt.asset, remindDebt.amount)} (≈{' '}
                {formatMinorCurrency(remindDebt.fiatMinorEstimate, '€')}).
              </Text>
              <View
                style={{
                  alignSelf: 'center',
                  padding: 14,
                  borderRadius: theme.radii.lg,
                  borderWidth: 2,
                  borderColor: theme.colors.accent,
                  backgroundColor: theme.colors.surface,
                }}
              >
                <PixelQrGraphic
                  size={168}
                  seed={`remind:${remindDebt.id}`}
                  primaryColor={theme.colors.accent}
                  inkColor={theme.colors.textPrimary}
                  surfaceColor={theme.colors.surface}
                />
              </View>
              <Button
                label={`Send Encrypted Nostr Reminder to ${remindDebt.fromName}`}
                variant="primary"
                fullWidth
                onPress={() => setRemindDebt(null)}
              />
            </>
          ) : null}
        </BottomSheet>

        <BottomSheet
          visible={inviteOpen}
          title={`Invite to ${group?.name ?? 'Group'}`}
          onClose={() => setInviteOpen(false)}
        >
          <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
            Share this encrypted invite QR in person. No central server sees group membership.
          </Text>
          <View
            style={{
              alignSelf: 'center',
              padding: 14,
              borderRadius: theme.radii.lg,
              borderWidth: 2,
              borderColor: theme.colors.accent,
              backgroundColor: theme.colors.surface,
            }}
          >
            <PixelQrGraphic
              size={168}
              seed={`invite:${group?.id ?? 'group'}`}
              primaryColor={theme.colors.accent}
              inkColor={theme.colors.textPrimary}
              surfaceColor={theme.colors.surface}
            />
          </View>
          <Button
            label="Copy Encrypted Invite Link"
            variant="primary"
            fullWidth
            onPress={() => setInviteOpen(false)}
          />
        </BottomSheet>

        <BottomSheet
          visible={selectedExpense !== null}
          title={selectedExpense?.description ?? 'Expense'}
          onClose={() => setSelectedExpense(null)}
        >
          {selectedExpense ? (
            <>
              <Card muted>
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Paid by {selectedExpense.paidByName}
                    </Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textPrimary,
                      }}
                    >
                      {formatAssetAmount(selectedExpense.asset, selectedExpense.totalAmount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Your share
                    </Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        fontWeight: '700',
                        color:
                          selectedExpense.myShareDelta < 0n
                            ? theme.colors.danger
                            : theme.colors.success,
                      }}
                    >
                      {formatAssetAmount(selectedExpense.asset, selectedExpense.myShareDelta, {
                        signed: true,
                      })}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Nostr signature
                    </Text>
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        color: theme.colors.success,
                      }}
                    >
                      Verified ({selectedExpense.signerName}) ✓
                    </Text>
                  </View>
                </View>
              </Card>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button
                  label="Propose Correction"
                  variant="secondary"
                  onPress={() => setSelectedExpense(null)}
                  style={{ flex: 1 }}
                />
                <Button
                  label="Void Expense"
                  variant="danger"
                  onPress={() => setSelectedExpense(null)}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : null}
        </BottomSheet>
      </View>
    </ScreenTransition>
  );
}
