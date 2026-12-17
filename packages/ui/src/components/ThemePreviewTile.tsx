import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../primitives/Text.js';
import { useTheme } from '../theme-contract/context.js';
import type { ThemeContract } from '../theme-contract/index.js';

export interface ThemePreviewTileProps {
  /** Theme to preview; the mini mock is drawn from its own tokens. */
  preview: ThemeContract;
  selected: boolean;
  /** This tile's theme is the one currently on screen. */
  inUse?: boolean;
  /** De-emphasise the tile (its side isn't shown in the current pinned mode). */
  dimmed?: boolean;
  onPress: () => void;
  /** Extra screen-reader context, e.g. "light theme". */
  accessibilityContext?: string;
}

/**
 * Tappable theme swatch: a miniature card + accent button rendered with the previewed theme's
 * real tokens, framed and labelled with the active theme's tokens.
 */
export function ThemePreviewTile({
  preview,
  selected,
  inUse = false,
  dimmed = false,
  onPress,
  accessibilityContext,
}: ThemePreviewTileProps) {
  const { theme } = useTheme();
  const c = preview.colors;
  const line = (width: `${number}%`, color: string, height = 6) => (
    <View style={{ width, height, borderRadius: preview.radii.xs, backgroundColor: color }} />
  );

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={[preview.shortName, accessibilityContext, inUse ? 'in use' : null]
        .filter(Boolean)
        .join(', ')}
      style={{
        flex: 1,
        padding: theme.spacing.sm,
        gap: theme.spacing.sm,
        borderRadius: theme.radii.lg,
        borderWidth: selected ? theme.borders.activeWidth : theme.borders.cardWidth,
        borderColor: selected ? theme.colors.accent : theme.colors.border,
        backgroundColor: theme.colors.surface,
        opacity: dimmed ? 0.55 : 1,
      }}
    >
      <View
        style={{
          height: 104,
          padding: theme.spacing.sm,
          gap: theme.spacing.sm,
          borderRadius: theme.radii.md,
          backgroundColor: c.background,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            padding: theme.spacing.sm,
            gap: 5,
            borderRadius: preview.radii.sm,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          {line('55%', c.textPrimary)}
          {line('80%', c.textSecondary, 4)}
          <View
            style={{
              height: 14,
              marginTop: 2,
              borderRadius: preview.radii.xs,
              backgroundColor: c.accent,
            }}
          />
        </View>
        <View
          style={{
            padding: theme.spacing.sm,
            borderRadius: preview.radii.sm,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          {line('60%', c.textSecondary, 4)}
        </View>
        {selected ? (
          <View
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              width: 22,
              height: 22,
              borderRadius: theme.radii.full,
              backgroundColor: theme.colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text variant="captionStrong" tone="accentContrast">
              ✓
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {preview.shortName}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {preview.tagline}
        </Text>
        {inUse ? (
          <View
            style={{
              alignSelf: 'flex-start',
              marginTop: 6,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: theme.radii.xs,
              backgroundColor: theme.colors.successBg,
            }}
          >
            <Text variant="captionStrong" tone="success">
              In use
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
