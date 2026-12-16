import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme-contract/context.js';

export interface ExpenseCardProps {
  description?: string;
  paidByLine?: string;
  rateLabel?: string;
  rateTone?: 'accent' | 'success';
  myShareFormatted?: string;
  myShareTone?: 'positive' | 'negative' | 'neutral';
  totalFormatted?: string;
  showDivider?: boolean;
  onPress?: () => void;
}

/**
 * Pure presentational expense timeline row highlighting "Your share" alongside the bill total.
 */
export function ExpenseCard({
  description = 'Untitled expense',
  paidByLine = 'Unknown payer',
  rateLabel = 'Standard rate',
  rateTone = 'accent',
  myShareFormatted = '0 sat',
  myShareTone = 'neutral',
  totalFormatted = '',
  showDivider = false,
  onPress,
}: ExpenseCardProps) {
  const { theme } = useTheme();
  const shareColor =
    myShareTone === 'positive'
      ? theme.colors.success
      : myShareTone === 'negative'
        ? theme.colors.danger
        : theme.colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        padding: theme.spacing.md,
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.colors.border,
        backgroundColor: pressed ? theme.colors.surfaceMuted : 'transparent',
      })}
    >
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: theme.typography.fontFamilyDisplay,
            fontSize: 14,
            fontWeight: '700',
            color: theme.colors.textPrimary,
          }}
        >
          {description}
        </Text>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilySans,
            fontSize: 12,
            color: theme.colors.textSecondary,
            marginTop: 2,
          }}
        >
          {paidByLine}
        </Text>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilySans,
            fontSize: 12,
            fontWeight: '600',
            color: rateTone === 'success' ? theme.colors.success : theme.colors.accent,
            marginTop: 4,
          }}
        >
          {rateLabel}
        </Text>
      </View>

      <View style={{ alignItems: 'flex-end' }}>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 14,
            fontWeight: '700',
            color: shareColor,
            fontVariant: ['tabular-nums'],
          }}
        >
          {myShareFormatted}
        </Text>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 12,
            color: theme.colors.textSecondary,
            marginTop: 2,
          }}
        >
          {totalFormatted}
        </Text>
      </View>
    </Pressable>
  );
}
