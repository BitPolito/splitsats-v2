import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ProtocolIcon } from '../icons/ProtocolIcons.js';
import { useTheme } from '../theme-contract/context.js';
import type { UiProtocolId } from '../theme-contract/index.js';

export interface ProtocolRowProps {
  protocol?: UiProtocolId;
  title?: string;
  subtitle?: string;
  primaryBalance?: string;
  secondaryBalance?: string;
  statusLabel?: string;
  showDivider?: boolean;
  onPress?: () => void;
}

/**
 * Tappable wallet protocol row supporting stacked multi-asset balances (e.g. Liquid L-USDT + L-BTC)
 * so totals reconcile visibly to the exact sat.
 */
export function ProtocolRow({
  protocol = 'lightning',
  title = 'Protocol',
  subtitle = 'Not synced',
  primaryBalance = '0 sat',
  secondaryBalance,
  statusLabel = '● Ready',
  showDivider = false,
  onPress,
}: ProtocolRowProps) {
  const { theme } = useTheme();
  const protoColors = theme.colors.protocols[protocol];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 68,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.colors.border,
        backgroundColor: pressed ? theme.colors.surfaceMuted : 'transparent',
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: theme.radii.sm,
            backgroundColor: protoColors.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ProtocolIcon protocol={protocol} size={16} color={protoColors.fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: theme.typography.fontFamilyDisplay,
              fontSize: 14,
              fontWeight: '700',
              color: theme.colors.textPrimary,
            }}
          >
            {title}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              color: theme.colors.textSecondary,
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ alignItems: 'flex-end' }}>
          <Text
            style={{
              fontFamily: theme.typography.fontFamilyMono,
              fontSize: 13,
              fontWeight: '700',
              color: theme.colors.textPrimary,
              fontVariant: ['tabular-nums'],
            }}
          >
            {primaryBalance}
          </Text>
          {secondaryBalance ? (
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyMono,
                fontSize: 12,
                color: theme.colors.textSecondary,
                marginTop: 2,
              }}
            >
              {secondaryBalance}
            </Text>
          ) : (
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                color: theme.colors.success,
                marginTop: 2,
              }}
            >
              {statusLabel}
            </Text>
          )}
        </View>
        <Text style={{ fontSize: 16, fontWeight: '700', color: theme.colors.textSecondary }}>
          ›
        </Text>
      </View>
    </Pressable>
  );
}
