import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatSats,
  formatSatsInput,
  formatTimeLeft,
  parseSatsInput,
  shortenMiddle,
  useSparkWallet,
  type SparkReceiveRequest,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  QrCode,
  ScreenTransition,
  StackScreenHeader,
  Text,
  useTheme,
} from '@splitsats/ui';
import { CopyShareActions } from '../../../components/CopyShareActions.js';
import { Field, Segmented } from '../../../components/WalletFormParts.js';

type Rail = 'spark' | 'lightning' | 'bitcoin';

const RAILS = [
  { key: 'spark', label: 'Spark' },
  { key: 'lightning', label: 'Lightning' },
  { key: 'bitcoin', label: 'Bitcoin' },
] as const;

const HELP: Record<Rail, string> = {
  spark: 'From another Spark wallet. Instant, with no fee. This address never expires.',
  lightning: 'From any Lightning wallet. Lightning needs an amount first.',
  bitcoin:
    'From any Bitcoin wallet. Wait for confirmations, then claim the deposit in your Spark wallet. A fee is taken when you claim.',
};

const QR_LABEL: Record<Rail, string> = {
  spark: 'Spark address QR code',
  lightning: 'Lightning invoice QR code',
  bitcoin: 'Bitcoin address QR code',
};

/** Receive with a Spark address or request, a Lightning invoice, or a Bitcoin deposit address. */
export default function SparkReceiveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const spark = useSparkWallet({ live: true });
  const [rail, setRail] = useState<Rail>('spark');
  const [amountInput, setAmountInput] = useState('');
  const [memo, setMemo] = useState('');
  const [invoice, setInvoice] = useState<SparkReceiveRequest | null>(null);
  const [depositAddress, setDepositAddress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = spark.phase === 'ready';
  const { getDepositAddress } = spark;
  useEffect(() => {
    if (rail !== 'bitcoin' || depositAddress || error || !ready) return;
    let cancelled = false;
    getDepositAddress()
      .then((address) => !cancelled && setDepositAddress(address))
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not get an address');
      });
    return () => {
      cancelled = true;
    };
  }, [rail, depositAddress, error, ready, getDepositAddress]);

  // Payments that arrive while this screen is open, so the user sees it without leaving.
  const openedAt = useRef(Date.now()).current;
  const arrived = (spark.overview?.transfers ?? []).find(
    (t) => t.direction === 'incoming' && t.status === 'completed' && t.createdAt >= openedAt
  );

  const amount = amountInput.trim() === '' ? null : parseSatsInput(amountInput);
  const amountError = amountInput.trim() !== '' && amount === null ? 'Enter a whole number of sats' : null;

  const createInvoice = async () => {
    if (amount === null) return;
    setBusy(true);
    setError(null);
    try {
      const note = memo.trim();
      setInvoice(await spark.createLightningRequest({ amountSats: amount, ...(note ? { memo: note } : {}) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the invoice');
    } finally {
      setBusy(false);
    }
  };

  const code =
    rail === 'spark'
      ? (spark.overview?.sparkAddress ?? null)
      : rail === 'lightning'
        ? (invoice?.uri ?? null)
        : depositAddress;
  const copyLabel = rail === 'lightning' ? 'Copy Invoice' : 'Copy Address';

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader title="Receive" subtitle="Into your Spark wallet" onBack={() => router.back()} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 40,
            gap: 14,
          }}
        >
          {!ready ? (
            <EmptyState
              title="Set up your Spark wallet first"
              subtitle="It takes a few seconds."
              actionLabel="Open Spark Wallet"
              onPressAction={() => router.replace('/wallet/spark')}
            />
          ) : (
            <>
              <Segmented
                options={RAILS}
                value={rail}
                onChange={(next) => {
                  setRail(next);
                  setError(null);
                }}
              />
              <Text variant="bodySmall" tone="secondary">
                {HELP[rail]}
              </Text>

              {arrived ? (
                <HealthBanner
                  tone="success"
                  title={`Received ${formatSats(arrived.amountSats)}`}
                  subtitle="It's in your Spark wallet."
                  actionLabel="Done"
                  onPressAction={() => router.back()}
                />
              ) : null}

              {error ? (
                <HealthBanner
                  tone="danger"
                  title="That didn't work"
                  subtitle={error}
                  {...(rail === 'bitcoin' ? { actionLabel: 'Retry', onPressAction: () => setError(null) } : {})}
                />
              ) : null}

              {rail === 'lightning' && !invoice ? (
                <>
                  <Card>
                    <View style={{ gap: 14 }}>
                      <Field
                        label="Amount (sats)"
                        value={amountInput}
                        onChangeText={(text) => setAmountInput(formatSatsInput(text))}
                        keyboardType="number-pad"
                        placeholder="0"
                        large
                        error={amountError}
                      />
                      <Field
                        label="Note (optional)"
                        value={memo}
                        onChangeText={setMemo}
                        placeholder="Dinner on Friday"
                        maxLength={120}
                        autoCapitalize="sentences"
                        hint="The payer sees this note."
                      />
                    </View>
                  </Card>
                  <Button
                    label={busy ? 'Creating…' : 'Create Invoice'}
                    fullWidth
                    disabled={amount === null || busy}
                    onPress={() => void createInvoice()}
                  />
                </>
              ) : code ? (
                <Card>
                  <View style={{ alignItems: 'center', gap: 14 }}>
                    {rail === 'lightning' && invoice?.amountSats ? (
                      <Text variant="amountHero" align="center">
                        {formatSats(invoice.amountSats)}
                      </Text>
                    ) : null}
                    <QrCode value={code} accessibilityLabel={QR_LABEL[rail]} />
                    <Text variant="code" tone="secondary" align="center">
                      {shortenMiddle(code, 14, 12)}
                    </Text>
                    {rail === 'lightning' && invoice ? (
                      <Text variant="caption" tone="secondary" align="center">
                        {formatTimeLeft(invoice.expiresAt)}
                      </Text>
                    ) : null}
                    <CopyShareActions value={code} copyLabel={copyLabel} />
                    {rail === 'lightning' ? (
                      <Button label="New Invoice" variant="ghost" fullWidth onPress={() => setInvoice(null)} />
                    ) : null}
                  </View>
                </Card>
              ) : error ? null : (
                <View style={{ paddingVertical: 48, alignItems: 'center' }}>
                  <ActivityIndicator color={theme.colors.accent} />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
