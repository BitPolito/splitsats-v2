import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme-contract/context.js';
import { Text } from './Text.js';

export interface SettingsRowProps {
  title: string;
  subtitle?: string;
  /** Current value shown on the right (e.g. "PoliTo Light · System"). */
  value?: string;
  /** Optional element before the value, such as a colour swatch. */
  valueAccessory?: React.ReactNode;
  /** Replaces the value/chevron area entirely (e.g. an ON/OFF pill). */
  trailing?: React.ReactNode;
  /** Shows a disclosure chevron; set for rows that open another screen. */
  chevron?: boolean;
  /** Makes the whole row a switch (role + checked state) for on/off settings. */
  switchValue?: boolean;
  showDivider?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
}

/** Summary row for settings lists: title + optional subtitle, current value, and chevron. */
export function SettingsRow({
  title,
  subtitle,
  value,
  valueAccessory,
  trailing,
  chevron = false,
  switchValue,
  showDivider = false,
  onPress,
  accessibilityHint,
}: SettingsRowProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={switchValue !== undefined ? 'switch' : chevron ? 'link' : 'button'}
      {...(switchValue !== undefined
        ? { accessibilityState: { checked: switchValue }, 'aria-checked': switchValue }
        : {})}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      style={({ pressed }) => ({
        minHeight: 56,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.colors.border,
        backgroundColor: pressed && onPress ? theme.colors.surfaceMuted : 'transparent',
      })}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="secondary" style={{ marginTop: 2 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing ?? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          {valueAccessory}
          {value ? (
            <Text variant="bodySmall" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {value}
            </Text>
          ) : null}
          {chevron ? (
            <Text variant="heading" tone="secondary">
              ›
            </Text>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}
