import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ScreenTransition,
  SegmentedControl,
  StackScreenHeader,
  Text,
  ThemePreviewTile,
  type ThemeMode,
  useTheme,
} from '@splitsats/ui';

const MODE_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemeMode; label: string }[];

/** Appearance — light/dark mode (follows the phone by default) and a theme pick per mode. */
export default function AppearanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, themes, appearance, resolvedScheme, setThemeMode, selectTheme } = useTheme();
  /** Set when a tap on the other side's theme flipped a pinned mode, so the change is explained. */
  const [modeSwitchedTo, setModeSwitchedTo] = useState<'light' | 'dark' | null>(null);

  const hint =
    modeSwitchedTo !== null
      ? `Switched to ${modeSwitchedTo === 'light' ? 'Light' : 'Dark'} mode to show ${theme.shortName}.`
      : appearance.mode === 'system'
        ? `Your phone is in ${resolvedScheme} mode, so ${theme.shortName} is showing. The other pick shows when your phone switches.`
        : `Always uses your ${appearance.mode} theme, ${theme.shortName}.`;

  const onSelect = (id: string, scheme: 'light' | 'dark') => {
    const flips = appearance.mode !== 'system' && appearance.mode !== scheme;
    selectTheme(id);
    setModeSwitchedTo(flips ? scheme : null);
  };

  const onMode = (mode: ThemeMode) => {
    setModeSwitchedTo(null);
    setThemeMode(mode);
  };

  const sections = [
    { scheme: 'light', title: 'Light Theme', pickedId: appearance.lightThemeId },
    { scheme: 'dark', title: 'Dark Theme', pickedId: appearance.darkThemeId },
  ] as const;

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Appearance"
          subtitle="Theme and light/dark mode"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + theme.spacing.xl,
            gap: 14,
          }}
        >
          <Text variant="label" tone="secondary" accessibilityRole="header">
            Mode
          </Text>
          <SegmentedControl
            accessibilityLabel="Appearance mode"
            options={MODE_OPTIONS}
            value={appearance.mode}
            onChange={onMode}
          />
          <Text variant="bodySmall" tone="secondary" accessibilityLiveRegion="polite">
            {hint}
          </Text>

          {sections.map((section) => {
            const candidates = themes.filter((t) => t.mode === section.scheme);
            const sideHidden = appearance.mode !== 'system' && appearance.mode !== section.scheme;
            return (
              <View key={section.scheme} style={{ gap: 10, paddingTop: theme.spacing.sm }}>
                <Text variant="label" tone="secondary" accessibilityRole="header">
                  {section.title}
                </Text>
                {sideHidden ? (
                  <Text variant="caption" tone="secondary">
                    Used in {section.scheme === 'light' ? 'Light' : 'Dark'} mode. Tap one to switch.
                  </Text>
                ) : null}
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={section.title}
                  style={{ flexDirection: 'row', gap: 12 }}
                >
                  {candidates.map((candidate) => (
                    <ThemePreviewTile
                      key={candidate.id}
                      preview={candidate}
                      selected={candidate.id === section.pickedId}
                      inUse={candidate.id === theme.id}
                      dimmed={sideHidden}
                      accessibilityContext={`${section.scheme} theme`}
                      onPress={() => onSelect(candidate.id, section.scheme)}
                    />
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
