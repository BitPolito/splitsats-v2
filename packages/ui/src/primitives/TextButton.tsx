import React from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '../theme-contract/context.js';
import { Text } from './Text.js';

export interface TextButtonProps {
  label?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Set for buttons that open and close a section. */
  expanded?: boolean;
  onPress?: () => void;
}

/**
 * Small inline action (Paste, Max). The tinted plate marks it as a button in themes whose accent
 * is close to the text color.
 */
export function TextButton({
  label = 'Action',
  accessibilityLabel,
  disabled = false,
  expanded,
  onPress,
}: TextButtonProps) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        minWidth: 44,
        alignSelf: 'flex-start',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: theme.spacing.md,
        borderRadius: theme.radii.sm,
        backgroundColor: theme.colors.surfaceElevated,
        borderWidth: 1,
        borderColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text variant="bodyStrong" tone={disabled ? 'secondary' : 'accent'}>
        {label}
      </Text>
    </Pressable>
  );
}
