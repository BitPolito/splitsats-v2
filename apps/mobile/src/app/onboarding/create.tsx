import React, { useRef, useState } from 'react';
import { View, type TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import {
  isRecoveryWordAt,
  pickRecoveryCheckPositions,
  useRecoveryPhrase,
  useWalletSelection,
} from '@splitsats/app-state';
import { Button, Card, HealthBanner, Text } from '@splitsats/ui';
import { OnboardingFrame } from '../../components/OnboardingFrame.js';
import { RecoveryWordGrid } from '../../components/RecoveryWordGrid.js';
import { Field } from '../../components/WalletFormParts.js';
import { onboardingStepCount } from '../../components/onboarding-steps.js';

/**
 * New recovery phrase: show the 12 words, then ask for three of them back before saving.
 * The words stay in app-state memory (never in a route param) until they are saved, so going
 * Back and returning shows the same phrase. They are hidden until the user taps Reveal.
 * Copy is deliberately not offered: the phrase belongs on paper, not on the clipboard.
 */
export default function OnboardingCreatePhraseScreen() {
  const router = useRouter();
  const phrase = useRecoveryPhrase();
  const { hasAvailableWallets, completeWalletOnboarding } = useWalletSelection();

  const [words] = useState(() => phrase.draft());
  const [revealed, setRevealed] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);
  const [positions] = useState(() => pickRecoveryCheckPositions(words.length));
  const [phase, setPhase] = useState<'write' | 'check'>('write');
  const [answers, setAnswers] = useState<string[]>(() => positions.map(() => ''));
  // Judge a word only once the user leaves its field, not while they type.
  const [checked, setChecked] = useState<boolean[]>(() => positions.map(() => false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalSteps = onboardingStepCount('create', hasAvailableWallets);
  const allCorrect = positions.every((p, i) => isRecoveryWordAt(words, p, answers[i] ?? ''));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await phrase.save(words);
      if (hasAvailableWallets) {
        router.replace({ pathname: '/onboarding/wallets', params: { flow: 'create' } });
      }
      else completeWalletOnboarding([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the recovery phrase');
      setBusy(false);
    }
  };

  if (phase === 'write') {
    return (
      <OnboardingFrame
        step={1}
        totalSteps={totalSteps}
        footer={
          <>
            {revealed ? (
              <Button label="I've Written Them Down" fullWidth onPress={() => setPhase('check')} />
            ) : (
              <Button label="Reveal the 12 Words" fullWidth onPress={() => setRevealed(true)} />
            )}
            <Button label="Back" variant="ghost" fullWidth onPress={() => router.back()} />
          </>
        }
      >
        <Text variant="title" accessibilityRole="header">
          Your recovery phrase
        </Text>
        <Text variant="body" tone="secondary">
          These 12 words back up every wallet in SplitSats and your Nostr identity. Make sure no one
          can see your screen, then write them on paper, in order, and keep them offline.
        </Text>
        <Card>
          <RecoveryWordGrid words={words} revealed={revealed} />
        </Card>
        <HealthBanner
          tone="warning"
          title="Anyone with these words controls your funds"
          subtitle="Don't screenshot them or store them online. SplitSats has no servers and cannot recover them for you."
        />
      </OnboardingFrame>
    );
  }

  return (
    <OnboardingFrame
      step={2}
      totalSteps={totalSteps}
      footer={
        <>
          <Button
            label={busy ? 'Saving…' : allCorrect ? 'Confirm and Continue' : 'Enter the 3 words'}
            fullWidth
            disabled={!allCorrect || busy}
            onPress={() => void save()}
          />
          <Button
            label="Show the Words Again"
            variant="ghost"
            fullWidth
            disabled={busy}
            onPress={() => setPhase('write')}
          />
        </>
      }
    >
      <Text variant="title" accessibilityRole="header">
        Check your backup
      </Text>
      <Text variant="body" tone="secondary">
        Type these words from the paper you wrote down.
      </Text>
      <Card>
        <View style={{ gap: 14 }}>
          {positions.map((position, i) => {
            const value = answers[i] ?? '';
            const wrong =
              (checked[i] ?? false) &&
              value.trim().length > 0 &&
              !isRecoveryWordAt(words, position, value);
            return (
              <Field
                key={position}
                label={`Word #${position + 1}`}
                value={value}
                onChangeText={(text) => {
                  setAnswers((prev) => prev.map((a, j) => (j === i ? text : a)));
                  setChecked((prev) => prev.map((c, j) => (j === i ? false : c)));
                }}
                onBlur={() => setChecked((prev) => prev.map((c, j) => (j === i ? true : c)))}
                inputRef={(el: TextInput | null) => {
                  inputs.current[i] = el;
                }}
                blurOnSubmit={false}
                onSubmitEditing={() => {
                  setChecked((prev) => prev.map((c, j) => (j === i ? true : c)));
                  const next = inputs.current[i + 1];
                  if (next) next.focus();
                  else if (allCorrect && !busy) void save();
                }}
                autoComplete="off"
                importantForAutofill="no"
                returnKeyType={i === positions.length - 1 ? 'done' : 'next'}
                error={wrong ? `That's not word #${position + 1}.` : null}
              />
            );
          })}
        </View>
      </Card>
      {error ? <HealthBanner tone="danger" title="Couldn't save" subtitle={error} /> : null}
    </OnboardingFrame>
  );
}
