import React from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme-contract/context.js';
import type { ThemeContract, TypeVariant } from '../theme-contract/index.js';

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'accentContrast'
  | 'success'
  | 'warning'
  | 'danger'
  | 'heroText'
  | 'heroTextMuted';

export interface TextProps extends RNTextProps {
  /** Type-scale role; sets family, size, weight and line height from the active theme. */
  variant?: TypeVariant;
  tone?: TextTone;
  align?: TextStyle['textAlign'];
}

const TONE_TO_COLOR: Record<TextTone, keyof ThemeContract['colors']> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  accent: 'accentText',
  accentContrast: 'accentContrast',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  heroText: 'heroText',
  heroTextMuted: 'heroTextMuted',
};

/** Resolves a type-scale variant to a concrete RN text style for the given theme. */
export function resolveTextStyle(theme: ThemeContract, variant: TypeVariant): TextStyle {
  const t = theme.typography.scale[variant];
  const fontFamily =
    t.family === 'mono'
      ? theme.typography.fontFamilyMono
      : t.family === 'display'
        ? theme.typography.fontFamilyDisplay
        : theme.typography.fontFamilySans;
  return {
    fontFamily,
    fontSize: t.fontSize,
    lineHeight: t.lineHeight,
    fontWeight: t.fontWeight,
    ...(t.letterSpacing !== undefined ? { letterSpacing: t.letterSpacing } : {}),
    ...(t.textTransform ? { textTransform: t.textTransform } : {}),
    ...(t.tabularNums ? { fontVariant: ['tabular-nums'] } : {}),
  };
}

/**
 * Themed text primitive. Always applies the theme's font family for its variant, so no text
 * silently falls back to the platform default. Use `style` only for layout and one-off color.
 */
export function Text({ variant = 'body', tone = 'primary', align, style, ...rest }: TextProps) {
  const { theme } = useTheme();
  const color = theme.colors[TONE_TO_COLOR[tone]] as string;
  return (
    <RNText
      {...rest}
      style={[
        resolveTextStyle(theme, variant),
        { color },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
