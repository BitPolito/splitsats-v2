import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatAssetAmount, useBalances } from '@splitsats/app-state';
import {
  Button,
  Card,
  HealthBanner,
  ProtocolBadge,
  ScreenTransition,
  StackScreenHeader,
  type UiProtocolId,
  useTheme,
} from '@splitsats/ui';

/** Self-Custodial Send / Paste Invoice / Scan QR Modal Screen across the user's enabled wallets. */
export default function WalletSendScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { wallets } = useBalances();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const initialSource = wallets.find((w) => w.protocol === from)?.protocol ?? 'spark';

  const [destination, setDestination] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [sourceProtocol, setSourceProtocol] = useState<UiProtocolId>(initialSource);
  const [sent, setSent] = useState(false);

  const selectedWallet = wallets.find((w) => w.protocol === sourceProtocol) ?? wallets[0];

  const detectedProtocol: UiProtocolId | null = destination.toLowerCase().startsWith('lnbc')
    ? 'lightning'
    : destination.toLowerCase().startsWith('ark')
      ? 'ark'
      : destination.toLowerCase().startsWith('lq1')
        ? 'liquid'
        : destination.toLowerCase().startsWith('rgb:')
          ? 'rgb'
          : destination.toLowerCase().startsWith('sp1')
            ? 'spark'
            : null;

  const canSend =
    destination.trim().length > 0 &&
    amountInput.trim().length > 0 &&
    (selectedWallet?.primarySpendable ?? 0n) > 0n;

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Send / Scan"
          subtitle={
            wallets.length > 0
              ? `Pay from ${wallets.map((w) => w.title).join(', ')}`
              : 'No wallets turned on'
          }
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 140,
            gap: 14,
          }}
        >
          {sent ? (
            <Card>
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: theme.colors.success }}>
                  Payment Sent!
                </Text>
                <Text
                  style={{ fontSize: 13, color: theme.colors.textSecondary, textAlign: 'center' }}
                >
                  Broadcasted from your self-custodial {selectedWallet?.title ?? 'embedded'} wallet.
                </Text>
                <Button
                  label="Back to Wallet"
                  variant="primary"
                  fullWidth
                  onPress={() => router.back()}
                />
              </View>
            </Card>
          ) : (
            <>
              <Card>
                <View style={{ gap: 12 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: theme.colors.textSecondary,
                    }}
                  >
                    RECIPIENT / INVOICE
                  </Text>

                  <TextInput
                    value={destination}
                    onChangeText={setDestination}
                    placeholder="Paste BOLT11, Ark, Spark, Liquid, or RGB URI"
                    placeholderTextColor={theme.colors.textSecondary}
                    style={{
                      minHeight: 48,
                      paddingHorizontal: 12,
                      borderRadius: theme.radii.sm,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surfaceMuted,
                      color: theme.colors.textPrimary,
                      fontFamily: theme.typography.fontFamilyMono,
                      fontSize: 12,
                    }}
                  />

                  {detectedProtocol ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                        Detected target:
                      </Text>
                      <ProtocolBadge protocol={detectedProtocol} />
                    </View>
                  ) : null}
                </View>
              </Card>

              <Card>
                <View style={{ gap: 10 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary }}
                  >
                    AMOUNT (SATS OR USDT)
                  </Text>
                  <TextInput
                    value={amountInput}
                    onChangeText={setAmountInput}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={theme.colors.textSecondary}
                    style={{
                      minHeight: 52,
                      paddingHorizontal: 14,
                      borderRadius: theme.radii.sm,
                      borderWidth: 1,
                      borderColor: theme.colors.border,
                      backgroundColor: theme.colors.surfaceMuted,
                      color: theme.colors.textPrimary,
                      fontFamily: theme.typography.fontFamilyDisplay,
                      fontSize: 24,
                      fontWeight: '800',
                    }}
                  />
                </View>
              </Card>

              <Card>
                <View style={{ gap: 10 }}>
                  <Text
                    style={{ fontSize: 12, fontWeight: '700', color: theme.colors.textSecondary }}
                  >
                    PAY FROM EMBEDDED WALLET
                  </Text>
                  <View style={{ gap: 8 }}>
                    {wallets.map((w) => {
                      const active = w.protocol === sourceProtocol;
                      return (
                        <Pressable
                          key={w.protocol}
                          onPress={() => setSourceProtocol(w.protocol)}
                          style={{
                            minHeight: 50,
                            paddingHorizontal: 12,
                            borderRadius: theme.radii.sm,
                            borderWidth: active
                              ? theme.borders.activeWidth
                              : theme.borders.cardWidth,
                            borderColor: active ? theme.colors.accent : theme.colors.border,
                            backgroundColor: active
                              ? theme.colors.surfaceElevated
                              : theme.colors.surface,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <ProtocolBadge protocol={w.protocol} label={w.title} />
                          <Text
                            style={{
                              fontFamily: theme.typography.fontFamilyMono,
                              fontSize: 12,
                              fontWeight: '700',
                              color: theme.colors.textPrimary,
                            }}
                          >
                            {formatAssetAmount(w.primaryAsset, w.primarySpendable)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </Card>

              <HealthBanner
                tone="info"
                title="Trust-minimized cross-protocol send"
                subtitle="Same-rail sends settle directly; cross-rail BTC uses atomic BOLT11 / Boltz swaps."
              />
            </>
          )}
        </ScrollView>

        {!sent ? (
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
              label={`Send from ${selectedWallet?.title ?? 'Wallet'}`}
              variant="primary"
              fullWidth
              disabled={!canSend}
              onPress={() => setSent(true)}
            />
          </View>
        ) : null}
      </View>
    </ScreenTransition>
  );
}
