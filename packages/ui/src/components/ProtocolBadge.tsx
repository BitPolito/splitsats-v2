import React from 'react';
import { Text, View } from 'react-native';
import { ProtocolIcon } from '../icons/ProtocolIcons.js';
import { useTheme } from '../theme-contract/context.js';
import type { UiProtocolId } from '../theme-contract/index.js';

export interface ProtocolBadgeProps {
  protocol?: UiProtocolId;
  label?: string;
}

const DEFAULT_LABELS: Record<UiProtocolId, string> = {
  ark: 'Ark',
  spark: 'Spark',
  lightning: 'Lightning',
  liquid: 'Liquid',
  rgb: 'RGB20',
};

/** Pure presentational protocol pill using active ThemeContract protocol tokens. */
export function ProtocolBadge({ protocol = 'lightning', label }: ProtocolBadgeProps) {
  const { theme } = useTheme();
  const palette = theme.colors.protocols[protocol];

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: theme.radii.sm,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.border,
      }}
    >
      <ProtocolIcon protocol={protocol} size={13} color={palette.fg} />
      <Text
        style={{
          fontFamily: theme.typography.fontFamilySans,
          fontSize: 12,
          fontWeight: '600',
          color: palette.fg,
        }}
      >
        {label ?? DEFAULT_LABELS[protocol]}
      </Text>
    </View>
  );
}
