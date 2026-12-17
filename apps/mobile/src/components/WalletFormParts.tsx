import React from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@splitsats/ui';

/** Small uppercase label above a card section. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: theme.typography.fontFamilySans,
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.8,
        color: theme.colors.textSecondary,
      }}
    >
      {children}
    </Text>
  );
}

/** Label / value row used in balance and review cards. */
export function KeyValueRow({
  label,
  value,
  tone = 'default',
  mono = true,
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'muted' | 'warning';
  mono?: boolean;
}) {
  const { theme } = useTheme();
  const color =
    tone === 'success'
      ? theme.colors.success
      : tone === 'warning'
        ? theme.colors.warning
        : tone === 'muted'
          ? theme.colors.textSecondary
          : theme.colors.textPrimary;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>{label}</Text>
      <Text
        numberOfLines={1}
        style={{
          flexShrink: 1,
          textAlign: 'right',
          fontFamily: mono ? theme.typography.fontFamilyMono : theme.typography.fontFamilySans,
          fontSize: 13,
          fontWeight: '700',
          color,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

/** Two-to-three option segmented control (44pt targets). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const { theme } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.key)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: theme.radii.sm,
              backgroundColor: active ? theme.colors.accent : theme.colors.surface,
              borderWidth: active ? 0 : 1,
              borderColor: theme.colors.border,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: '700',
                color: active ? theme.colors.accentContrast : theme.colors.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Themed text field with optional label, hint and error. */
export function Field({
  label,
  hint,
  error,
  large,
  ...input
}: TextInputProps & { label?: string; hint?: string | null; error?: string | null; large?: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <TextInput
        placeholderTextColor={theme.colors.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
        {...(label ? { accessibilityLabel: label } : {})}
        style={{
          minHeight: large ? 56 : 48,
          paddingHorizontal: 12,
          paddingVertical: input.multiline ? 12 : 0,
          borderRadius: theme.radii.sm,
          borderWidth: 1,
          borderColor: error ? theme.colors.danger : theme.colors.border,
          backgroundColor: theme.colors.surfaceMuted,
          color: theme.colors.textPrimary,
          fontFamily: large ? theme.typography.fontFamilyDisplay : theme.typography.fontFamilyMono,
          fontSize: large ? 24 : 13,
          fontWeight: large ? '800' : '400',
          textAlignVertical: input.multiline ? 'top' : 'center',
        }}
      />
      {error ? (
        <Text style={{ fontSize: 12, color: theme.colors.danger }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Pill label (e.g. "Unverified", "Simulated"). */
export function Pill({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'warning' | 'success' }) {
  const { theme } = useTheme();
  const fg =
    tone === 'warning' ? theme.colors.warning : tone === 'success' ? theme.colors.success : theme.colors.textSecondary;
  const bg =
    tone === 'warning' ? theme.colors.warningBg : tone === 'success' ? theme.colors.successBg : theme.colors.surfaceMuted;
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radii.full, backgroundColor: bg }}>
      <Text style={{ fontSize: 11, fontWeight: '700', color: fg }}>{label}</Text>
    </View>
  );
}
