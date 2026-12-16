import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ProtocolBadge, useTheme, type UiProtocolId } from '@splitsats/ui';

export interface WalletToggleRowProps {
  protocol: UiProtocolId;
  title: string;
  subtitle: string;
  enabled: boolean;
  /** Shown under the subtitle when the wallet cannot be switched off (e.g. it still holds funds). */
  note?: string;
  showDivider?: boolean;
  onPress: () => void;
}

/** Wallet on/off row shared by the first-run wallet picker and the Settings wallet list. */
export function WalletToggleRow({
  protocol,
  title,
  subtitle,
  enabled,
  note,
  showDivider = false,
  onPress,
}: WalletToggleRowProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      aria-checked={enabled}
      accessibilityLabel={`${title} wallet`}
      {...(note ? { accessibilityHint: note } : {})}
      onPress={onPress}
      style={{
        minHeight: 56,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.colors.border,
      }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ alignSelf: 'flex-start' }}>
          <ProtocolBadge protocol={protocol} label={title} />
        </View>
        <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>{subtitle}</Text>
        {note ? (
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.warning }}>
            {note}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderRadius: theme.radii.xs,
          backgroundColor: enabled ? theme.colors.accent : theme.colors.surfaceMuted,
        }}
      >
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 12,
            fontWeight: '700',
            color: enabled ? theme.colors.accentContrast : theme.colors.textSecondary,
          }}
        >
          {enabled ? 'ON' : 'OFF'}
        </Text>
      </View>
    </Pressable>
  );
}
