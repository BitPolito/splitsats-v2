import React from 'react';
import { View } from 'react-native';
import { Text, useTheme } from '@splitsats/ui';

export interface RecoveryWordGridProps {
  words: readonly string[];
  /** When false, each word is masked (backup screen before reveal). */
  revealed?: boolean;
}

/** Numbered 3-column grid of recovery words, in reading order (1, 2, 3 across). */
export function RecoveryWordGrid({ words, revealed = true }: RecoveryWordGridProps) {
  const { theme } = useTheme();
  return (
    <View
      accessibilityLabel={revealed ? `Recovery phrase, ${words.length} words` : 'Recovery phrase hidden'}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
    >
      {words.map((word, idx) => (
        <View
          key={`${idx}-${word}`}
          accessible
          accessibilityLabel={revealed ? `Word ${idx + 1}: ${word}` : `Word ${idx + 1}, hidden`}
          style={{
            width: '31%',
            minHeight: 44,
            paddingHorizontal: 10,
            borderRadius: theme.radii.sm,
            backgroundColor: theme.colors.surfaceMuted,
            borderWidth: 1,
            borderColor: theme.colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Text variant="code" tone="secondary">
            {`${idx + 1}.`}
          </Text>
          <Text variant="code" numberOfLines={1} style={{ flexShrink: 1 }}>
            {revealed ? word : '•••••'}
          </Text>
        </View>
      ))}
    </View>
  );
}
