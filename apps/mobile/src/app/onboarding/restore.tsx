import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { splitRecoveryInput, useRecoveryPhrase, useWalletSelection } from '@splitsats/app-state';
import { Button, Card, HealthBanner, Text } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import { Field } from '../../components/WalletFormParts.js';
import { onboardingStepCount } from '../../components/onboarding-steps.js';

/** Restore every wallet from an existing 12 or 24-word recovery phrase. */
export default function OnboardingRestorePhraseScreen() {
  const router = useRouter();
  const phrase = useRecoveryPhrase();
  const { hasAvailableWallets, completeWalletOnboarding } = useWalletSelection();

  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const words = splitRecoveryInput(input);
  // Don't flag the word still being typed: the field has focus, no space follows it, and the
  // phrase isn't 12 or 24 words yet (a pasted phrase is judged whole straight away).
  const typing =
    focused && input.length > 0 && !/\s$/.test(input) && words.length !== 12 && words.length !== 24;
  const unknown = phrase.unknownWords(typing ? words.slice(0, -1) : words);
  const complete = words.length === 12 || words.length === 24;
  const valid = complete && phrase.unknownWords(words).length === 0 && phrase.isValid(words);

  const hint =
    words.length === 0
      ? 'Recovery phrases have 12 or 24 words.'
      : valid
        ? `${words.length} words. Looks good.`
        : words.length < 12
          ? `${words.length} of 12 words`
          : words.length < 24 && words.length !== 12
            ? `${words.length} words. Recovery phrases have 12 or 24.`
            : `${words.length} words`;
  const fieldError =
    unknown.length > 0
      ? `Not a recovery word: ${unknown.slice(0, 3).join(', ')}${unknown.length > 3 ? '…' : ''}`
      : complete && !valid
        ? "This phrase isn't valid. Check the spelling and order of each word."
        : words.length > 24
          ? 'Too many words. Recovery phrases have 12 or 24.'
          : null;

  const restore = async () => {
    setBusy(true);
    setError(null);
    try {
      await phrase.save(words);
      if (hasAvailableWallets) {
        router.replace({ pathname: '/onboarding/wallets', params: { flow: 'restore' } });
      }
      else completeWalletOnboarding([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not restore your recovery phrase');
      setBusy(false);
    }
  };

  return (
    <OnboardingFrame
      step={1}
      totalSteps={onboardingStepCount('restore', hasAvailableWallets)}
      footer={
        <>
          <Button
            label={busy ? 'Restoring…' : 'Restore'}
            fullWidth
            disabled={!valid || busy}
            onPress={() => void restore()}
          />
          <Button label="Back" variant="ghost" fullWidth disabled={busy} onPress={() => router.back()} />
        </>
      }
    >
      <Text variant="title" accessibilityRole="header">
        Restore your wallets
      </Text>
      <Text variant="body" tone="secondary">
        Enter your SplitSats recovery phrase. It restores every wallet and your Nostr identity.
      </Text>
      <Card>
        <View style={{ gap: 12 }}>
          <Field
            label="Recovery phrase"
            value={input}
            onChangeText={setInput}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="word1 word2 word3 …"
            multiline
            numberOfLines={4}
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
    </OnboardingFrame>
  );
}
