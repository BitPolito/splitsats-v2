import React from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme-contract/context.js';
import { Text } from './Text.js';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}

/** Single-choice pill group (radio semantics) for 2–4 short options. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const { theme } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      style={{
        flexDirection: 'row',
        padding: theme.spacing.xs,
        gap: theme.spacing.xs,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.surfaceMuted,
      }}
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
            style={{
              flex: 1,
              minHeight: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radii.sm,
              backgroundColor: selected ? theme.colors.surface : 'transparent',
              borderWidth: selected ? theme.borders.activeWidth : 0,
              borderColor: theme.colors.accent,
            }}
          >
            <Text variant="bodyStrong" tone={selected ? 'accent' : 'secondary'}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
