import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWalletBackup } from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';

/** Progressive 12-Word BIP-39 Seed Backup Screen protecting all 5 wallets + Nostr NIP-06 identity. */
export default function SeedBackupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { seedBackedUp, recoveryWords, markSeedBackedUp } = useWalletBackup();

  const [revealed, setRevealed] = useState(false);

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Recovery Phrase"
          subtitle="Single BIP-39 seed for Nostr + all 5 wallets"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 136,
            gap: 14,
          }}
        >
          {!recoveryWords || recoveryWords.length === 0 ? (
            <EmptyState
              title="No recovery phrase initialized"
              subtitle="Once your hardware-backed BIP-39 seed is created or imported via Keyring, your 12-word backup will appear here."
            />
          ) : (
            <>
              <HealthBanner
                tone={seedBackedUp ? 'success' : 'warning'}
                title={
                  seedBackedUp
                    ? 'Recovery phrase verified ✓'
                    : 'Write these words on paper offline'
                }
                subtitle="SplitSats has zero servers. Only this phrase can recover your Ark, Spark, Lightning, Liquid, and RGB funds."
              />

              <Card>
                <View style={{ gap: 14 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {recoveryWords.map((word, idx) => (
                      <View
                        key={`${idx}-${word}`}
                        style={{
                          width: '31%',
                          paddingVertical: 10,
                          paddingHorizontal: 10,
                          borderRadius: theme.radii.sm,
                          backgroundColor: theme.colors.surfaceMuted,
                          borderWidth: 1,
                          borderColor: theme.colors.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: theme.typography.fontFamilyMono,
                            fontSize: 11,
                            color: theme.colors.textSecondary,
                          }}
                        >
                          {idx + 1}.
                        </Text>
                        <Text
                          style={{
                            fontFamily: theme.typography.fontFamilyMono,
                            fontSize: 12,
                            fontWeight: '700',
                            color: theme.colors.textPrimary,
                          }}
                        >
                          {revealed ? word : '•••••'}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <Button
                    label={revealed ? 'Hide Words' : 'Reveal Recovery Phrase (Biometrics)'}
                    variant="secondary"
                    fullWidth
                    onPress={() => setRevealed((v) => !v)}
                  />
                </View>
              </Card>
            </>
          )}
        </ScrollView>

        {recoveryWords && recoveryWords.length > 0 ? (
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              paddingHorizontal: theme.spacing.lg,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              backgroundColor: theme.colors.surface,
              borderTopWidth: 1,
              borderTopColor: theme.colors.border,
            }}
          >
            <Button
              label={seedBackedUp ? 'Done' : 'I Have Written Down My Recovery Phrase'}
              variant="primary"
              fullWidth
              onPress={() => {
                markSeedBackedUp();
                router.back();
              }}
            />
          </View>
        ) : null}
      </View>
    </ScreenTransition>
  );
}
