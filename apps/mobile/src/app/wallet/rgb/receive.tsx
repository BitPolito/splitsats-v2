import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatExpiry,
  formatRgbAmount,
  parseRgbAmountInput,
  useRgbWallet,
  type RgbInvoice,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  QrCode,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';
import { CopyShareActions } from '../../../components/CopyShareActions.js';
import { Field, Segmented } from '../../../components/WalletFormParts.js';

type Mode = 'asset' | 'btc';

/** Receive RGB assets (invoice) or BTC for fees (address). */
export default function RgbReceiveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const rgb = useRgbWallet();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'btc' ? 'btc' : 'asset');
  const [amountInput, setAmountInput] = useState('');
  const [invoice, setInvoice] = useState<RgbInvoice | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usdt = rgb.usdt;
  // Without a configured USDT contract the invoice accepts any asset (sender picks).
  const precision = usdt?.precision ?? 0;
  const parsedAmount = amountInput.trim() === '' ? null : parseRgbAmountInput(amountInput, precision);
  const amountError =
    amountInput.trim() !== '' && parsedAmount === null
      ? precision > 0
        ? 'Enter an amount like 5.50'
        : 'Enter a whole number'
      : null;

  useEffect(() => {
    if (mode !== 'btc' || address || rgb.phase !== 'ready') return;
    let cancelled = false;
    rgb
      .getBtcAddress()
      .then((a) => !cancelled && setAddress(a))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'No address'));
    return () => {
      cancelled = true;
    };
  }, [mode, address, rgb.phase, rgb.getBtcAddress]);

  const createInvoice = async () => {
    setBusy(true);
    setError(null);
    try {
      setInvoice(
        await rgb.createAssetInvoice({
          contractId: usdt?.contractId ?? null,
          ...(parsedAmount !== null && parsedAmount > 0n ? { amount: parsedAmount } : {}),
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the invoice');
    } finally {
      setBusy(false);
    }
  };

  const shareValue = mode === 'btc' ? address : invoice?.invoice;
  const expiry = formatExpiry(invoice?.expiresAt ?? null);

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Receive"
          subtitle={mode === 'btc' ? 'Bitcoin for fees' : usdt ? 'USDT over RGB' : 'RGB asset'}
          onBack={() => router.back()}
        />
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 40,
            gap: 14,
          }}
        >
          {rgb.phase !== 'ready' ? (
            <EmptyState
              title="Set up your RGB wallet first"
              actionLabel="Open RGB Wallet"
              onPressAction={() => router.replace('/wallet/rgb')}
            />
          ) : (
            <>
              <Segmented<Mode>
                options={[
                  { key: 'asset', label: usdt ? 'USDT' : 'RGB Asset' },
                  { key: 'btc', label: 'Bitcoin' },
                ]}
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setError(null);
                }}
              />

              {error ? <HealthBanner tone="danger" title="That didn't work" subtitle={error} /> : null}

              {mode === 'asset' && !invoice ? (
                <Card>
                  <View style={{ gap: 14 }}>
                    <Field
                      label={usdt ? 'Amount (USDT)' : 'Amount'}
                      value={amountInput}
                      onChangeText={setAmountInput}
                      keyboardType="decimal-pad"
                      placeholder={precision > 0 ? '0.00' : '0'}
                      large
                      error={amountError}
                      hint="Leave empty to let the sender choose."
                    />
                    {!usdt ? (
                      <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary }}>
                        This invoice accepts any RGB asset. Check what arrived before treating it as USDT.
                      </Text>
                    ) : null}
                    <Button
                      label={busy ? 'Creating…' : 'Create Invoice'}
                      fullWidth
                      disabled={busy || amountError !== null}
                      onPress={() => void createInvoice()}
                    />
                  </View>
                </Card>
              ) : null}

              {shareValue ? (
                <Card>
                  <View style={{ alignItems: 'center', gap: 14 }}>
                    {mode === 'asset' && invoice ? (
                      <Text
                        style={{
                          fontFamily: theme.typography.fontFamilyDisplay,
                          fontSize: 20,
                          fontWeight: '800',
                          color: theme.colors.textPrimary,
                        }}
                      >
                        {invoice.amount !== null
                          ? formatRgbAmount(invoice.amount, precision, usdt ? 'USDT' : undefined)
                          : 'Any amount'}
                      </Text>
                    ) : null}
                    <QrCode
                      value={shareValue}
                      size={232}
                      accessibilityLabel={mode === 'btc' ? 'Bitcoin address QR code' : 'RGB invoice QR code'}
                    />
                    <Text
                      selectable
                      style={{
                        width: '100%',
                        padding: 12,
                        borderRadius: theme.radii.sm,
                        backgroundColor: theme.colors.surfaceMuted,
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        lineHeight: 17,
                        color: theme.colors.textSecondary,
                      }}
                    >
                      {shareValue}
                    </Text>
                    {mode === 'asset' ? (
                      <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary, textAlign: 'center' }}>
                        {expiry ? `${expiry}. ` : ''}Each invoice works once. Keep the app open or come
                        back later to see the payment confirm.
                      </Text>
                    ) : (
                      <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary, textAlign: 'center' }}>
                        Send only Bitcoin on {rgb.controller?.network} to this address. It pays fees for
                        RGB transfers.
                      </Text>
                    )}
                    <CopyShareActions
                      value={shareValue}
                      copyLabel={mode === 'btc' ? 'Copy Address' : 'Copy Invoice'}
                    />
                    {mode === 'asset' ? (
                      <Button
                        label="New Invoice"
                        variant="ghost"
                        fullWidth
                        onPress={() => {
                          setInvoice(null);
                          setAmountInput('');
                        }}
                      />
                    ) : null}
                  </View>
                </Card>
              ) : null}
            </>
          )}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
