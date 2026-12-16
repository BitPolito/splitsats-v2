import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { NavIcon, type NavIconName } from '../icons/NavIcons.js';
import { shadowToStyle, useTheme } from '../theme-contract/context.js';

export interface DockTabItem {
  id: NavIconName;
  label: string;
  hasBadge?: boolean;
}

export interface FloatingDockProps {
  tabs: readonly DockTabItem[];
  activeTabId: NavIconName;
  bottomInset?: number;
  onSelectTab: (id: NavIconName) => void;
}

/** Floating 4-tab pill dock with safe-area bottom clearance and pixel micro-icons. */
export function FloatingDock({
  tabs,
  activeTabId,
  bottomInset = 12,
  onSelectTab,
}: FloatingDockProps) {
  const { theme } = useTheme();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: theme.spacing.md,
        right: theme.spacing.md,
        bottom: Math.max(bottomInset, 12) + 8,
      }}
    >
      <View
        style={[
          {
            flexDirection: 'row',
            backgroundColor: theme.colors.dockSurface,
            borderWidth: 1,
            borderColor: theme.colors.dockBorder,
            borderRadius: theme.radii.xl,
            padding: 6,
            gap: 4,
          },
          shadowToStyle(theme.shadows.dock),
        ]}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          const activeBg = active ? theme.colors.surfaceElevated : 'transparent';
          const fg = active ? theme.colors.accent : theme.colors.textSecondary;
          return (
            <Pressable
              key={tab.id}
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: Math.max(theme.radii.sm, theme.radii.md),
                backgroundColor: activeBg,
                borderWidth: active && theme.surfaceStyle.activeDockBorder ? 1 : 0,
                borderColor: theme.colors.accent,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                position: 'relative',
              }}
            >
              {tab.hasBadge ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 16,
                    width: 7,
                    height: 7,
                    borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : 999,
                    backgroundColor: theme.colors.danger,
                  }}
                />
              ) : null}
              <NavIcon
                name={tab.id}
                size={17}
                color={fg}
                cutoutColor={active ? theme.colors.surfaceElevated : theme.colors.surface}
              />
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilySans,
                  fontSize: 11,
                  fontWeight: '600',
                  color: fg,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
