import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useTheme } from '@splitsats/ui';

export interface OnboardingFrameProps {
  /** Zero-based index of the current step, used for the accessible label and decorative dots. */
  step: number;
  totalSteps: number;
  /** Branch-neutral label for Welcome before the user chooses Create or Restore. */
  progressLabel?: string;
  /** Scrollable body content. */
  children: React.ReactNode;
  /** Primary action(s), pinned above the bottom safe area. */
  footer: React.ReactNode;
  /** Vertically centre the body (welcome screen) instead of top-aligning it (lists). */
  centered?: boolean;
}

/** Shared first-run layout: progress dots on top, scrollable body, sticky bottom action bar. */
export function OnboardingFrame({
  step,
  totalSteps,
  progressLabel,
  children,
  footer,
  centered = false,
}: OnboardingFrameProps) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
      <View
        style={{
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingTop: theme.spacing.md,
          paddingBottom: theme.spacing.sm,
        }}
      >
        <Text variant="caption" tone="secondary">
          {progressLabel ?? `Step ${step + 1} of ${totalSteps}`}
        </Text>
        {!progressLabel ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}
          >
            {Array.from({ length: totalSteps }, (_, idx) => (
              <View
                key={idx}
                style={{
                  width: idx === step ? 20 : 6,
                  height: 6,
                  borderRadius: theme.radii.xs,
                  backgroundColor: idx === step ? theme.colors.accent : theme.colors.border,
                }}
              />
            ))}
          </View>
        ) : null}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: centered ? 'center' : 'flex-start',
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.lg,
          gap: 14,
        }}
      >
        {children}
      </ScrollView>

      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.md,
          paddingBottom: insets.bottom + theme.spacing.md,
          borderTopWidth: centered ? 0 : 1,
          borderTopColor: theme.colors.border,
          backgroundColor: theme.colors.background,
          gap: 10,
        }}
      >
        {footer}
      </View>
    </View>
  );
}
