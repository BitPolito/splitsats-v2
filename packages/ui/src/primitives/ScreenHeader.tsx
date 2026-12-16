import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { BitPolitoBullIcon } from '../icons/BitPolitoLogos.js';
import { useTheme } from '../theme-contract/context.js';

export interface RootScreenHeaderProps {
  title?: string;
  versionTag?: string;
  syncLabel?: string;
  syncStatus?: 'connected' | 'degraded' | 'offline';
  avatarInitials?: string;
  onPressSync?: () => void;
  onPressAvatar?: () => void;
}

/** Root tab header featuring the official BitPolito Bull mark, calm sync status, and Profile avatar. */
export function RootScreenHeader({
  title = 'SplitSats',
  versionTag = 'v2',
  syncLabel = 'Not connected',
  syncStatus = 'offline',
  avatarInitials = '--',
  onPressSync,
  onPressAvatar,
}: RootScreenHeaderProps) {
  const { theme } = useTheme();
  const ledColor =
    syncStatus === 'connected'
      ? theme.colors.success
      : syncStatus === 'degraded'
        ? theme.colors.warning
        : theme.colors.danger;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: theme.spacing.lg,
        paddingTop: theme.spacing.sm,
        paddingBottom: theme.spacing.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: theme.radii.sm,
            backgroundColor: theme.colors.brandMarkBg,
            borderWidth: theme.colors.brandMarkBorder !== 'transparent' ? 1 : 0,
            borderColor: theme.colors.brandMarkBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <BitPolitoBullIcon size={24} color={theme.colors.brandMarkFg} />
        </View>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyDisplay,
                fontSize: 16,
                fontWeight: '700',
                color: theme.colors.textPrimary,
              }}
            >
              {title}
            </Text>
            <View
              style={{
                backgroundColor: theme.colors.surfaceElevated,
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: theme.radii.xs,
              }}
            >
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 11,
                  fontWeight: '700',
                  color: theme.colors.accent,
                }}
              >
                {versionTag}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onPressSync}
            hitSlop={8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginTop: 4,
              paddingHorizontal: syncStatus === 'connected' ? 0 : 8,
              paddingVertical: syncStatus === 'connected' ? 0 : 2,
              borderRadius: theme.radii.xs,
              backgroundColor:
                syncStatus === 'connected' ? 'transparent' : theme.colors.warningBg,
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : 999,
                backgroundColor: ledColor,
              }}
            />
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                fontWeight: syncStatus === 'connected' ? '500' : '600',
                color:
                  syncStatus === 'connected'
                    ? theme.colors.textSecondary
                    : theme.colors.warning,
              }}
            >
              {syncLabel}
            </Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        onPress={onPressAvatar}
        accessibilityRole="button"
        accessibilityLabel="Profile and Settings"
        style={{
          width: 44,
          height: 44,
          borderRadius: theme.radii.sm,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 12,
            fontWeight: '700',
            color: theme.colors.accent,
          }}
        >
          {avatarInitials}
        </Text>
      </Pressable>
    </View>
  );
}

export interface StackScreenHeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
}

/** Stack/modal screen header with >= 44pt Back button and optional right action. */
export function StackScreenHeader({
  title = '',
  subtitle,
  onBack,
  rightSlot,
}: StackScreenHeaderProps) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: theme.spacing.lg,
        paddingTop: theme.spacing.sm,
        paddingBottom: theme.spacing.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={{
            width: 44,
            height: 44,
            borderRadius: theme.radii.sm,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary }}>
            ←
          </Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: theme.typography.fontFamilyDisplay,
              fontSize: 16,
              fontWeight: '700',
              color: theme.colors.textPrimary,
            }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                color: theme.colors.textSecondary,
                marginTop: 2,
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightSlot}
    </View>
  );
}
