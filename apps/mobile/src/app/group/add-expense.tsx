import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatBigIntGrouped, useGroups } from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';

type InputCurrency = 'EUR' | 'BTC' | 'USDT';

function parseIntegerInput(raw: string): bigint {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0n;
  return BigInt(digits);
}

/** Add Expense Modal Screen — controlled numeric input with plain-English rate lock rule. */
export default function AddExpenseScreen() {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { groups, addExpense } = useGroups();

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    groupId ?? groups[0]?.id ?? ''
  );
  const [description, setDescription] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [currency, setCurrency] = useState<InputCurrency>('BTC');
  const [rateMode, setRateMode] = useState<'locked' | 'floating'>('locked');

  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null;
  const memberCount = BigInt(Math.max(1, activeGroup?.memberCount ?? 1));
  const rawUnits = parseIntegerInput(amountInput);
  const perPerson = rawUnits / memberCount;

  const handleSave = () => {
    if (!activeGroup || rawUnits <= 0n) return;
    addExpense({
      groupId: activeGroup.id,
      description: description.trim() || 'Shared Expense',
      asset: currency === 'USDT' ? 'L-USDT' : 'BTC',
      totalAmount: currency === 'EUR' ? rawUnits * 1180n : rawUnits,
      rateMode,
      ...(rateMode === 'locked' && currency === 'EUR' ? { fiatMinorLocked: rawUnits * 100n } : {}),
    });
    router.back();
  };

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="New Expense"
          subtitle="Logged offline-first & encrypted"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 136,
            gap: 14,
          }}
        >
          {!activeGroup ? (
            <EmptyState
              title="Create a group first"
              subtitle="You need at least one group before logging a shared expense."
              actionLabel="Create Group"
              onPressAction={() => router.replace('/group/create')}
            />
          ) : (
            <>
              <Card>
                <View style={{ gap: 14 }}>
                  <View style={{ gap: 8 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      GROUP
                    </Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {groups.map((g) => {
                          const selected = g.id === activeGroup.id;
                          return (
                            <Pressable
                              key={g.id}
                              onPress={() => setSelectedGroupId(g.id)}
                              style={{
                                minHeight: 36,
                                paddingHorizontal: 12,
                                justifyContent: 'center',
                                borderRadius: theme.radii.sm,
                                backgroundColor: selected
                                  ? theme.colors.surfaceElevated
                                  : theme.colors.surfaceMuted,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '700',
                                  color: selected
                                    ? theme.colors.accent
                                    : theme.colors.textSecondary,
                                }}
                              >
                                {g.name}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </ScrollView>
                  </View>

                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="What was this for?"
                    placeholderTextColor={theme.colors.textSecondary}
                    style={{
                      minHeight: 44,
                      paddingHorizontal: 12,
                      borderRadius: theme.radii.sm,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surfaceMuted,
                      color: theme.colors.textPrimary,
                      fontFamily: theme.typography.fontFamilySans,
                      fontSize: 14,
                      fontWeight: '600',
                    }}
                  />

                  <View style={{ gap: 6 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      AMOUNT ({currency})
                    </Text>
                    <TextInput
                      value={amountInput}
                      onChangeText={setAmountInput}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={theme.colors.textSecondary}
                      style={{
                        minHeight: 54,
                        paddingHorizontal: 14,
                        borderRadius: theme.radii.sm,
                        borderWidth: 1,
                        borderColor: theme.colors.border,
                        backgroundColor: theme.colors.surfaceMuted,
                        color: theme.colors.textPrimary,
                        fontFamily: theme.typography.fontFamilyDisplay,
                        fontSize: 26,
                        fontWeight: '800',
                      }}
                    />
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        color: theme.colors.accent,
                      }}
                    >
                      {formatBigIntGrouped(perPerson)} {currency === 'BTC' ? 'sats' : currency} /
                      person ({String(memberCount)})
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(['BTC', 'EUR', 'USDT'] as const).map((unit) => {
                      const active = currency === unit;
                      return (
                        <Pressable
                          key={unit}
                          onPress={() => setCurrency(unit)}
                          style={{
                            flex: 1,
                            minHeight: 44,
                            borderRadius: theme.radii.sm,
                            backgroundColor: active
                              ? theme.colors.accent
                              : theme.colors.surfaceMuted,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: active
                                ? theme.colors.accentContrast
                                : theme.colors.textSecondary,
                            }}
                          >
                            {unit}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </Card>

              <Card>
                <View style={{ gap: 10 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary }}
                  >
                    EXCHANGE RATE RULE
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {(
                      [
                        ['locked', 'Fixed value', 'Locks exchange rate now'],
                        ['floating', 'Tracks BTC price', 'Converts when settled'],
                      ] as const
                    ).map(([mode, title, sub]) => {
                      const active = rateMode === mode;
                      return (
                        <Pressable
                          key={mode}
                          onPress={() => setRateMode(mode)}
                          style={{
                            flex: 1,
                            padding: 12,
                            borderRadius: theme.radii.sm,
                            borderWidth: active
                              ? theme.borders.activeWidth
                              : theme.borders.cardWidth,
                            borderColor: active ? theme.colors.accent : theme.colors.border,
                            backgroundColor: active
                              ? theme.colors.surfaceElevated
                              : theme.colors.surface,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: '700',
                              color: theme.colors.textPrimary,
                            }}
                          >
                            {title}
                          </Text>
                          <Text
                            style={{ fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 }}
                          >
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </Card>
            </>
          )}
        </ScrollView>

        {activeGroup ? (
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              paddingHorizontal: theme.spacing.lg,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              backgroundColor: theme.colors.surface,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            }}
          >
            <Button
              label="Save & Encrypt Split"
              variant="primary"
              fullWidth
              disabled={rawUnits <= 0n}
              onPress={handleSave}
            />
          </View>
        ) : null}
      </View>
    </ScreenTransition>
  );
}
