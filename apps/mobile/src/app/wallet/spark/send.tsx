import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatSats,
  formatSatsInput,
  formatTimeLeft,
  isHighFee,
  isUnresolvedSendError,
  parseSatsInput,
  shortenMiddle,
  useSparkWallet,
  type SparkDestinationPreview,
  type SparkSendOutcome,
  type SparkSendQuote,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ScreenTransition,
  StackScreenHeader,
  Text,
  TextButton,
  useTheme,
} from '@splitsats/ui';
import { CopyShareActions } from '../../../components/CopyShareActions.js';
import { Field, KeyValueRow, SectionLabel } from '../../../components/WalletFormParts.js';

const RAIL_LABEL = { spark: 'Spark', lightning: 'Lightning', bitcoin: 'Bitcoin' } as const;

/** Pay a Spark address or request, a Lightning invoice, or a Bitcoin address. */
export default function SparkSendScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const spark = useSparkWallet();
  const params = useLocalSearchParams<{ destination?: string }>();
  const [destination, setDestination] = useState(params.destination ?? '');
  const [amountInput, setAmountInput] = useState('');
  const [preview, setPreview] = useState<SparkDestinationPreview | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [quote, setQuote] = useState<SparkSendQuote | null>(null);
  const [findingMax, setFindingMax] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unresolved, setUnresolved] = useState(false);
  const [result, setResult] = useState<SparkSendOutcome | null>(null);

  const ready = spark.phase === 'ready';
  const { previewDestination } = spark;
  const target = destination.trim();
  useEffect(() => {
    setPreview(null);
    if (!ready || target === '') return;
    let cancelled = false;
    const timer = setTimeout(() => {
      previewDestination(target)
        .then((next) => {
          if (cancelled) return;
          setPreview(next);
          if (next.kind === 'payable' && next.suggestedAmountSats !== null) {
            setAmountInput(formatSatsInput(next.suggestedAmountSats.toString()));
          }
        })
        .catch(() => !cancelled && setPreview({ kind: 'unknown', reason: 'Could not read this.' }));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [target, ready, previewDestination]);

  const payable = preview?.kind === 'payable' ? preview : null;
  const available = spark.overview?.btc.available ?? 0n;
  const typed = amountInput.trim() === '' ? null : parseSatsInput(amountInput);
  const amount = payable?.fixedAmountSats ?? typed;
  const amountError =
    payable?.fixedAmountSats == null && amountInput.trim() !== '' && typed === null
      ? 'Enter a whole number of sats'
      : amount !== null && amount > available
        ? 'More than your balance'
        : null;
  const canReview = payable !== null && amount !== null && amountError === null;

  const sendParams = {
    destination: target,
    ...(payable?.fixedAmountSats == null && amount !== null ? { amountSats: amount } : {}),
  };

  const review = async () => {
    setError(null);
    setQuote(null);
    setReviewing(true);
    try {
      setQuote(await spark.estimateSend(sendParams));
    } catch (e) {
      setReviewing(false);
      setError(e instanceof Error ? e.message : 'Could not get a fee for this payment');
    }
  };

  const send = async () => {
    if (!quote) return;
    setSending(true);
    try {
      setResult(await spark.send({ ...sendParams, maxFeeSats: quote.feeSats }));
    } catch (e) {
      if (isUnresolvedSendError(e)) setUnresolved(true);
      else setError(e instanceof Error ? e.message : 'The payment failed');
    } finally {
      setSending(false);
      setReviewing(false);
    }
  };

  const fillMax = async () => {
    setFindingMax(true);
    setError(null);
    try {
      const max = await spark.estimateMax(target);
      if (max > 0n) setAmountInput(formatSatsInput(max.toString()));
      else setError('The fee is higher than your balance.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not get a fee for this payment');
    } finally {
      setFindingMax(false);
    }
  };

  const paste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) setDestination(text.trim());
    } catch {
      setError('Could not read the clipboard. Long-press the field to paste instead.');
    }
  };

  const outcomeText = (r: SparkSendOutcome): string => {
    if (r.settled) return r.rail === 'lightning' ? 'The recipient has been paid.' : 'It arrived instantly.';
    return r.rail === 'bitcoin'
      ? 'It arrives once the Bitcoin transaction confirms, usually in 10 to 60 minutes.'
      : "It's on its way. If it can't be delivered, the money comes back to your balance.";
  };

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader title="Send" subtitle="From your Spark wallet" onBack={() => router.back()} />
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
          ) : result ? (
            <Card>
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <Text accessibilityRole="header" variant="title" tone="success" align="center">
                  {formatSats(result.amountSats)} {result.settled ? 'sent' : 'on its way'}
                </Text>
                <Text variant="bodySmall" tone="secondary" align="center">
                  {outcomeText(result)}
                </Text>
                {quote && quote.feeSats > 0n ? (
                  <Text variant="caption" tone="secondary">
                    {quote.rail === 'lightning' ? 'Fee: at most' : 'Fee:'} {formatSats(quote.feeSats)}
                  </Text>
                ) : null}
                {result.txid ? <CopyShareActions value={result.txid} copyLabel="Copy Transaction ID" /> : null}
                <Button label="Done" fullWidth onPress={() => router.back()} />
              </View>
            </Card>
          ) : unresolved ? (
            <Card>
              <View style={{ gap: 12, paddingVertical: 8 }}>
                <Text accessibilityRole="header" variant="title" tone="warning" align="center">
                  We're not sure this was sent
                </Text>
                <Text variant="bodySmall" tone="secondary" align="center">
                  Spark didn't answer in time, so it may have gone through. Don't pay again yet. Your Spark
                  wallet shows the payment until it's settled.
                </Text>
                <Button label="Open Spark Wallet" fullWidth onPress={() => router.dismissTo('/wallet/spark')} />
              </View>
            </Card>
          ) : (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SectionLabel>Pay to</SectionLabel>
                    <TextButton
                      label="Paste"
                      accessibilityLabel="Paste from clipboard"
                      onPress={() => void paste()}
                    />
                  </View>
                  <Field
                    value={destination}
                    onChangeText={setDestination}
                    accessibilityLabel="Pay to"
                    placeholder="Spark address, Lightning invoice or Bitcoin address"
                    multiline
                    numberOfLines={3}
                    error={preview?.kind === 'unknown' ? preview.reason : null}
                  />
                </View>
              </Card>

              {payable?.isOwn ? (
                <HealthBanner
                  tone="warning"
                  title="This is your own wallet"
                  subtitle="Paying it only sends the money back to you."
                />
              ) : null}

              {payable ? (
                <Card>
                  <View style={{ gap: 10 }}>
                    <KeyValueRow label="Pays with" value={RAIL_LABEL[payable.rail]} kind="text" />
                    {payable.memo ? <KeyValueRow label="Note" value={payable.memo} kind="text" /> : null}
                    {payable.expiresAt !== null ? (
                      <KeyValueRow
                        label="Invoice"
                        value={formatTimeLeft(payable.expiresAt) ?? ''}
                        kind="text"
                        tone="muted"
                      />
                    ) : null}
                    {payable.fixedAmountSats !== null ? (
                      <>
                        <KeyValueRow label="Amount requested" value={formatSats(payable.fixedAmountSats)} />
                        {amountError ? (
                          <Text variant="caption" tone="danger">
                            You have {formatSats(available)}, which isn't enough.
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <View style={{ gap: 8 }}>
                        <View
                          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                        >
                          <SectionLabel>Amount (sats)</SectionLabel>
                          {available > 0n ? (
                            <TextButton
                              label={findingMax ? 'Checking…' : payable.rail === 'spark' ? 'Max' : 'Max after fee'}
                              accessibilityLabel="Use maximum amount"
                              disabled={findingMax}
                              onPress={() => void fillMax()}
                            />
                          ) : null}
                        </View>
                        <Field
                          value={amountInput}
                          onChangeText={(text) => setAmountInput(formatSatsInput(text))}
                          accessibilityLabel="Amount in sats"
                          keyboardType="number-pad"
                          placeholder="0"
                          large
                          error={amountError}
                        />
                        <Text variant="caption" tone="secondary">
                          Available: {formatSats(available)}
                        </Text>
                      </View>
                    )}
                  </View>
                </Card>
              ) : null}

              {error ? <HealthBanner tone="danger" title="Payment not sent" subtitle={error} /> : null}

              <Button
                label={canReview && amount !== null ? `Review ${formatSats(amount)}` : 'Review'}
                fullWidth
                disabled={!canReview}
                onPress={() => void review()}
              />
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={reviewing}
          title="Review payment"
          onClose={() => (sending ? undefined : setReviewing(false))}
        >
          {quote === null ? (
            <View style={{ paddingVertical: 24, alignItems: 'center', gap: 10 }}>
              <ActivityIndicator color={theme.colors.accent} />
              <Text variant="caption" tone="secondary">
                Getting the fee…
              </Text>
            </View>
          ) : (
            <>
              <Card muted>
                <View style={{ gap: 10 }}>
                  <KeyValueRow label="To" value={shortenMiddle(target, 12, 8)} tone="muted" kind="code" />
                  <KeyValueRow label="Amount" value={formatSats(quote.amountSats)} />
                  <KeyValueRow
                    label={quote.rail === 'lightning' ? 'Fee (at most)' : 'Fee'}
                    value={quote.feeSats === 0n ? 'Free' : formatSats(quote.feeSats)}
                  />
                  <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 10 }}>
                    <KeyValueRow label="Total" value={formatSats(quote.totalSats)} />
                  </View>
                </View>
              </Card>
              {quote.enough && isHighFee(quote) ? (
                <Text variant="caption" tone="warning">
                  The fee is high for an amount this small.
                </Text>
              ) : null}
              {quote.enough ? null : (
                <HealthBanner
                  tone="warning"
                  title="Not enough for the fee"
                  subtitle={`You need ${formatSats(quote.totalSats)} and have ${formatSats(quote.availableSats)}.`}
                />
              )}
              <Button
                label={sending ? 'Sending…' : `Send ${formatSats(quote.amountSats)}`}
                fullWidth
                disabled={sending || !quote.enough}
                onPress={() => void send()}
              />
              <Button
                label="Cancel"
                variant="ghost"
                fullWidth
                disabled={sending}
                onPress={() => setReviewing(false)}
              />
            </>
          )}
        </BottomSheet>
      </View>
    </ScreenTransition>
  );
}
