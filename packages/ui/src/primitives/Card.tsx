import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { shadowToStyle, useTheme } from '../theme-contract/context.js';

export interface CardProps {
  children: React.ReactNode;
  active?: boolean;
  muted?: boolean;
  padded?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Modular themed surface card. Zero hardcoded colors or radii. */
export function Card({
  children,
  active = false,
  muted = false,
  padded = true,
  onPress,
  style,
}: CardProps) {
  const { theme } = useTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: muted ? theme.colors.surfaceMuted : theme.colors.surface,
    borderColor: active ? theme.colors.accent : theme.colors.border,
    borderWidth: active ? theme.borders.activeWidth : theme.borders.cardWidth,
    borderRadius: theme.radii.lg,
    padding: padded ? theme.spacing.md : 0,
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          baseStyle,
          !muted && shadowToStyle(theme.shadows.card),
          pressed ? { opacity: 0.92 } : null,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[baseStyle, !muted && shadowToStyle(theme.shadows.card), style]}>
      {children}
    </View>
  );
}
