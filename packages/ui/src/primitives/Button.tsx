import React from 'react';
import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { shadowToStyle, useTheme } from '../theme-contract/context.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'heroLight' | 'heroGhost';

export interface ButtonProps {
  label?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  fullWidth?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Accessible (>= 44pt) themed action button. */
export function Button({
  label = 'Continue',
  variant = 'primary',
  disabled = false,
  fullWidth = false,
  onPress,
  style,
}: ButtonProps) {
  const { theme } = useTheme();

  const variantColors: Record<
    ButtonVariant,
    { bg: string; fg: string; borderColor?: string; shadow?: boolean }
  > = {
    primary: {
      bg: theme.colors.accent,
      fg: theme.colors.accentContrast,
      shadow: true,
    },
    secondary: {
      bg: theme.colors.surfaceElevated,
      fg: theme.colors.accentText,
    },
    ghost: {
      bg: theme.colors.surface,
      fg: theme.colors.textPrimary,
      borderColor: theme.colors.border,
    },
    danger: {
      bg: theme.colors.dangerBg,
      fg: theme.colors.danger,
      borderColor: theme.colors.danger,
    },
    heroLight: {
      bg: theme.colors.heroPrimaryBtnBg,
      fg: theme.colors.heroPrimaryBtnFg,
    },
    heroGhost: {
      bg: theme.colors.heroSecondaryBtnBg,
      fg: theme.colors.heroSecondaryBtnFg,
      borderColor: theme.colors.heroSecondaryBtnBorder,
    },
  };

  const v = variantColors[variant];

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          minHeight: 44,
          paddingHorizontal: theme.spacing.md,
          paddingVertical: 10,
          borderRadius: theme.radii.md,
          backgroundColor: v.bg,
          borderWidth: v.borderColor ? 1 : 0,
          borderColor: v.borderColor,
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: fullWidth ? 'stretch' : 'auto',
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        v.shadow && !disabled ? shadowToStyle(theme.shadows.primaryButton) : null,
        style,
      ]}
    >
      <Text
        style={{
          color: v.fg,
          fontFamily: theme.typography.fontFamilySans,
          fontSize: 13,
          fontWeight: '700',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
