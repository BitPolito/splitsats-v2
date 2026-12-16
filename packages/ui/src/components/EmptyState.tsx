import React from 'react';
import { Text, View } from 'react-native';
import { Button } from '../primitives/Button.js';
import { Card } from '../primitives/Card.js';
import { useTheme } from '../theme-contract/context.js';

export interface EmptyStateProps {
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  onPressAction?: () => void;
}

/** Modular themed empty-state card used whenever a list or protocol payload has no data yet. */
export function EmptyState({
  title = 'Nothing here yet',
  subtitle = 'Data will appear here once synced.',
  actionLabel,
  onPressAction,
}: EmptyStateProps) {
  const { theme } = useTheme();
  return (
    <Card>
      <View style={{ alignItems: 'center', paddingVertical: 14, gap: 8 }}>
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : 999,
            backgroundColor: theme.colors.border,
            marginBottom: 2,
          }}
        />
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyDisplay,
            fontSize: 15,
            fontWeight: '700',
            color: theme.colors.textPrimary,
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilySans,
            fontSize: 13,
            color: theme.colors.textSecondary,
            textAlign: 'center',
            lineHeight: 19,
          }}
        >
          {subtitle}
        </Text>
        {actionLabel && onPressAction ? (
          <View style={{ width: '100%', paddingTop: 6 }}>
            <Button label={actionLabel} variant="secondary" fullWidth onPress={onPressAction} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
