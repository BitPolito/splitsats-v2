import React from 'react';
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

const MODE_HINT: Record<ThemeMode, string> = {
  system: "Switches between your light and dark theme with your phone's setting.",
  light: 'Always uses your light theme.',
  dark: 'Always uses your dark theme.',
};

/** Appearance — light/dark mode (follows the phone by default) and a theme pick per mode. */
export default function AppearanceScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, themes, appearance, setThemeMode, selectTheme } = useTheme();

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
            onChange={setThemeMode}
          />
          <Text variant="bodySmall" tone="secondary">
            {MODE_HINT[appearance.mode]}
          </Text>

          {sections.map((section) => {
            const candidates = themes.filter((t) => t.mode === section.scheme);
            return (
              <View key={section.scheme} style={{ gap: 10, paddingTop: theme.spacing.sm }}>
                <Text variant="label" tone="secondary" accessibilityRole="header">
                  {section.title}
                </Text>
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
                      accessibilityContext={`${section.scheme} theme`}
                      onPress={() => selectTheme(candidate.id)}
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
