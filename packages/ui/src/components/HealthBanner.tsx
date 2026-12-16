import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../theme-contract/context.js';

export type HealthBannerTone = 'info' | 'warning' | 'danger' | 'success';

export interface HealthBannerProps {
  title?: string;
  subtitle?: string;
  tone?: HealthBannerTone;
  actionLabel?: string;
  onPressAction?: () => void;
}

/**
 * Calm, plain-English action alert banner (>=44pt CTA) for Seed Backup, Ark VTXO Refresh,
 * offline Nostr sync queue, or incoming RGB20 consignments.
 */
export function HealthBanner({
  title = 'Status update',
  subtitle,
  tone = 'warning',
  actionLabel,
  onPressAction,
}: HealthBannerProps) {
  const { theme } = useTheme();

  const palette = {
    info: { bg: theme.colors.surfaceElevated, fg: theme.colors.accent, btnBg: theme.colors.accent },
    warning: { bg: theme.colors.warningBg, fg: theme.colors.warning, btnBg: theme.colors.warning },
    danger: { bg: theme.colors.dangerBg, fg: theme.colors.danger, btnBg: theme.colors.danger },
    success: { bg: theme.colors.successBg, fg: theme.colors.success, btnBg: theme.colors.success },
  }[tone];

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: 14,
        borderRadius: theme.radii.lg,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.fg,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyDisplay,
            fontSize: 13,
            fontWeight: '700',
            color: palette.fg,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              color: theme.colors.textSecondary,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {actionLabel && onPressAction ? (
        <Pressable
          onPress={onPressAction}
          accessibilityRole="button"
          style={({ pressed }) => ({
            minHeight: 44,
            paddingHorizontal: 14,
            borderRadius: theme.radii.sm,
            backgroundColor: palette.btnBg,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.88 : 1,
          })}
        >
          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              fontWeight: '700',
              color: theme.colors.accentContrast,
            }}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
