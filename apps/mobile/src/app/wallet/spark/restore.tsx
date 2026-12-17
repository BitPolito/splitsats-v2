import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSparkWallet } from '@splitsats/app-state';
import { Button, Card, HealthBanner, ScreenTransition, StackScreenHeader, Text, useTheme } from '@splitsats/ui';
import { Field } from '../../../components/WalletFormParts.js';

function splitWords(input: string): string[] {
  return input
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** Restore the Spark wallet from a 12 or 24-word recovery phrase. */
export default function SparkRestoreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const spark = useSparkWallet();
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const words = splitWords(phrase);
  const complete = words.length === 12 || words.length === 24;
  const valid = complete && spark.isValidRecoveryPhrase(words);
  const hint = complete
    ? valid
      ? 'Looks good.'
      : null
    : words.length === 0
      ? 'Recovery phrases have 12 or 24 words.'
      : words.length < 12
        ? `${words.length} of 12 words`
        : `${words.length} words. Recovery phrases have 12 or 24.`;
  const fieldError =
    complete && !valid ? "This phrase isn't valid. Check the spelling and order of each word." : null;

  const restore = async () => {
    setBusy(true);
    setError(null);
    try {
      await spark.restoreWallet(words);
      router.dismissTo('/wallet/spark');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not restore the wallet');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader title="Restore Wallet" subtitle="12 or 24 words" onBack={() => router.back()} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingBottom: insets.bottom + 40, gap: 14 }}
        >
          <Card>
            <View style={{ gap: 12 }}>
              <Field
                label="Recovery phrase"
                value={phrase}
                onChangeText={setPhrase}
                placeholder="word1 word2 word3 …"
                multiline
                numberOfLines={4}
                secureTextEntry={false}
                autoComplete="off"
                importantForAutofill="no"
                hint={hint}
                error={fieldError}
              />
              <Text variant="caption" tone="secondary">
                Type the words in order, separated by spaces. Never share them: anyone with these words
                controls your funds.
              </Text>
            </View>
          </Card>
          {error ? <HealthBanner tone="danger" title="Restore failed" subtitle={error} /> : null}
          <Button
            label={busy ? 'Restoring…' : 'Restore Wallet'}
            fullWidth
            disabled={!valid || busy}
            onPress={() => void restore()}
          />
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
