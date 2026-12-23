import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme-contract/context.js';
import { Text } from './Text.js';

export interface ChipOption<T extends string> {
  value: T;
  label: string;
}

export interface ChipGroupProps<T extends string> {
  options: readonly ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /** Stretch chips to share one row equally instead of wrapping at their own width. */
  fill?: boolean;
}

/** Single-choice chips that wrap onto more lines (radio semantics), for 2–6 short options. */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  fill = false,
}: ChipGroupProps<T>) {
  const { theme } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      style={{ flexDirection: 'row', flexWrap: fill ? 'nowrap' : 'wrap', gap: theme.spacing.sm }}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            accessibilityLabel={opt.label}
            onPress={() => onChange(opt.value)}
            style={({ pressed }) => ({
              ...(fill ? { flex: 1 } : {}),
              minHeight: 44,
              paddingHorizontal: theme.spacing.md,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radii.full,
              borderWidth: theme.borders.cardWidth,
              borderColor: selected ? theme.colors.accent : theme.colors.border,
              backgroundColor: selected
                ? theme.colors.accent
                : pressed
                  ? theme.colors.surfaceMuted
                  : theme.colors.surface,
            })}
          >
            <Text variant="captionStrong" tone={selected ? 'accentContrast' : 'primary'}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
