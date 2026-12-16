import React from 'react';
import { Text, View } from 'react-native';
import { Button } from '../primitives/Button.js';
import { useTheme } from '../theme-contract/context.js';

export interface DebtRowProps {
  title?: string;
  subtitle?: string;
  direction?: 'outgoing' | 'incoming';
  actionLabel?: string;
  highlighted?: boolean;
  onPressAction?: () => void;
}

/** Pure presentational simplified debt row with >=44pt Pay Now or Remind CTA. */
export function DebtRow({
  title = 'No open debt',
  subtitle = '',
  direction = 'outgoing',
  actionLabel = 'View',
  highlighted = false,
  onPressAction,
}: DebtRowProps) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: highlighted ? 14 : 10,
        borderRadius: theme.radii.md,
        backgroundColor: highlighted ? theme.colors.surfaceMuted : 'transparent',
      }}
    >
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
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 12,
            color: direction === 'outgoing' ? theme.colors.danger : theme.colors.success,
            marginTop: 3,
          }}
        >
          {subtitle}
        </Text>
      </View>

      <Button
        label={actionLabel}
        variant={direction === 'outgoing' ? 'primary' : 'secondary'}
        {...(onPressAction ? { onPress: onPressAction } : {})}
      />
    </View>
  );
}
