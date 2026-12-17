import React from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { resolveTextStyle, Text, useTheme, type TextTone } from '@splitsats/ui';

/** Small uppercase label above a card section. */
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text accessibilityRole="header" variant="label" tone="secondary">
      {children}
    </Text>
  );
}

/**
 * Label / value row used in balance and review cards. `kind` picks the type role: `amount`
 * (tabular digits, default), `text` for words, `code` only for machine strings (txid, address).
 */
export function KeyValueRow({
  label,
  value,
  tone = 'default',
  kind = 'amount',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'muted' | 'warning';
  kind?: 'amount' | 'text' | 'code';
}) {
  const textTone: TextTone =
    tone === 'success' ? 'success' : tone === 'warning' ? 'warning' : tone === 'muted' ? 'secondary' : 'primary';
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text variant="bodySmall" tone="secondary">
        {label}
      </Text>
      <Text
        numberOfLines={1}
        variant={kind === 'code' ? 'code' : kind === 'text' ? 'bodyStrong' : 'amount'}
        tone={textTone}
        align="right"
        style={{ flexShrink: 1 }}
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
            <Text variant="bodyStrong" tone={active ? 'accentContrast' : 'secondary'}>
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
  inputRef,
  ...input
}: TextInputProps & {
  label?: string;
  hint?: string | null;
  error?: string | null;
  large?: boolean;
  /** Ref to the underlying TextInput (focus chaining). */
  inputRef?: React.Ref<TextInput>;
}) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <TextInput
        ref={inputRef}
        placeholderTextColor={theme.colors.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
        {...(label ? { accessibilityLabel: label } : {})}
        style={{
          ...resolveTextStyle(theme, large ? 'amountHero' : 'code'),
          minHeight: large ? 60 : 48,
          paddingHorizontal: 12,
          paddingVertical: input.multiline ? 12 : 0,
          borderRadius: theme.radii.sm,
          borderWidth: 1,
          borderColor: error ? theme.colors.danger : theme.colors.border,
          backgroundColor: theme.colors.surfaceMuted,
          color: theme.colors.textPrimary,
          textAlignVertical: input.multiline ? 'top' : 'center',
        }}
      />
      {error ? (
        <Text variant="caption" tone="danger">{error}</Text>
      ) : hint ? (
        <Text variant="caption" tone="secondary">{hint}</Text>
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
      <Text variant="captionStrong" style={{ color: fg }}>{label}</Text>
    </View>
  );
}
