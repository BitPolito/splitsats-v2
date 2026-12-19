import React from 'react';
import { Pressable, View } from 'react-native';
import { ProtocolBadge, Text, type UiProtocolId, useTheme } from '@splitsats/ui';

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
        <Text variant="caption" tone="secondary">
          {subtitle}
        </Text>
        {note ? (
          <Text variant="captionStrong" tone="warning">
            {note}
          </Text>
        ) : null}
      </View>
      <View
        pointerEvents="none"
        style={{
          width: theme.spacing.xl + theme.spacing.md,
          height: theme.spacing.lg,
          padding: (theme.spacing.lg - theme.spacing.md) / 2,
          borderRadius: theme.radii.full,
          justifyContent: 'center',
          backgroundColor: enabled ? theme.colors.accent : theme.colors.toggleTrackOff,
        }}
      >
        <View
          style={{
            width: theme.spacing.md,
            height: theme.spacing.md,
            borderRadius: theme.radii.full,
            alignSelf: enabled ? 'flex-end' : 'flex-start',
            backgroundColor: enabled ? theme.colors.accentContrast : theme.colors.surface,
          }}
        />
      </View>
    </Pressable>
  );
}
