import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatExpiry,
  formatRgbAmount,
  formatSats,
  middleTruncate,
  parseRgbAmountInput,
  useRgbWallet,
  type RgbAssetView,
  type RgbDestinationPreview,
  type RgbSendEstimate,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';
import { CopyShareActions } from '../../../components/CopyShareActions.js';
import { Field, KeyValueRow, Pill, SectionLabel } from '../../../components/WalletFormParts.js';

interface SentSummary {
  kind: 'asset' | 'btc';
  txid: string;
  label: string;
}

/** Pay an RGB invoice or send BTC from the RGB wallet, with a review step before broadcasting. */
export default function RgbSendScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const rgb = useRgbWallet();
  const [destination, setDestination] = useState('');
  const [preview, setPreview] = useState<RgbDestinationPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [chosenContract, setChosenContract] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<RgbSendEstimate | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SentSummary | null>(null);

  // Validate the destination shortly after the user stops typing.
  useEffect(() => {
    const value = destination.trim();
    setPreview(null);
    setError(null);
    if (value.length < 10 || rgb.phase !== 'ready') return;
    let cancelled = false;
    setChecking(true);
    const timer = setTimeout(() => {
      rgb
        .previewDestination(value)
        .then((p) => {
          if (cancelled) return;
          setPreview(p);
          if (p.kind === 'btc-address' && p.amountSats !== null) setAmountInput(p.amountSats.toString());
        })
        .catch(() => !cancelled && setPreview({ kind: 'unknown', reason: 'Could not read this destination.' }))
        .finally(() => !cancelled && setChecking(false));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setChecking(false);
    };
  }, [destination, rgb.phase, rgb.previewDestination]);

  const ownedAssets = (rgb.overview?.assets ?? []).filter((a) => a.spendable > 0n);
  const invoice = preview?.kind === 'rgb-invoice' ? preview.invoice : null;
  const needsAssetChoice = invoice !== null && invoice.contractId === null;
  const asset: RgbAssetView | undefined = invoice
    ? rgb.overview?.assets.find((a) => a.contractId === (invoice.contractId ?? chosenContract))
    : undefined;
  const ownInvoice = invoice !== null && rgb.isOwnInvoice(invoice.invoice);

  const isBtc = preview?.kind === 'btc-address';
  const precision = isBtc ? 0 : asset?.precision ?? 0;
  const ticker = isBtc ? 'sats' : asset?.ticker;
  const fixedAmount = invoice?.amount ?? null;
  const typedAmount = amountInput.trim() === '' ? null : parseRgbAmountInput(amountInput, precision);
  const amount = fixedAmount ?? typedAmount;
  const spendable = isBtc ? rgb.overview?.btc.vanilla.spendable ?? 0n : asset?.spendable ?? 0n;
  const unknownInvoiceAsset = invoice !== null && invoice.contractId !== null && !asset;

  const formatted = (value: bigint) => (isBtc ? formatSats(value) : formatRgbAmount(value, precision, ticker));

  const amountError =
    amountInput.trim() !== '' && typedAmount === null
      ? isBtc
        ? 'Enter whole sats, like 20000'
        : 'Enter an amount like 5.50'
      : amount !== null && amount > spendable
        ? `That's more than you have (${formatted(spendable)})`
        : null;

  const ready =
    preview !== null &&
    preview.kind !== 'unknown' &&
    !unknownInvoiceAsset &&
    (isBtc || asset !== undefined) &&
    amount !== null &&
    amount > 0n &&
    amount <= spendable;

  const sendParams = () => ({
    destination: destination.trim(),
    ...(fixedAmount === null && amount !== null ? { amount } : {}),
    ...(needsAssetChoice && asset ? { contractId: asset.contractId } : {}),
  });

  const review = async () => {
    if (!ready) return;
    setError(null);
    setEstimate(null);
    setReviewing(true);
    try {
      setEstimate(await rgb.estimateSend(sendParams()));
    } catch (e) {
      setReviewing(false);
      setError(e instanceof Error ? e.message : 'Could not prepare the payment');
    }
  };

  const send = async () => {
    if (!ready || amount === null) return;
    setSending(true);
    setError(null);
    try {
      const out = await rgb.send(sendParams());
      setReviewing(false);
      setResult({ kind: out.kind, txid: out.txid, label: formatted(amount) });
    } catch (e) {
      setReviewing(false);
      setError(e instanceof Error ? e.message : 'The payment failed');
    } finally {
      setSending(false);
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

  const needsBtc = estimate !== null && !estimate.enoughBtc;

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader title="Send" subtitle="From your RGB wallet" onBack={() => router.back()} />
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
          ) : result ? (
            <Card>
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <Text
                  accessibilityRole="header"
                  style={{ fontSize: 22, fontWeight: '800', color: theme.colors.success }}
                >
                  {result.label} sent
                </Text>
                <Text style={{ fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary, textAlign: 'center' }}>
                  It's on its way. It settles when the Bitcoin transaction confirms, usually in 10 to 60
                  minutes.
                </Text>
                <KeyValueRow label="Transaction" value={middleTruncate(result.txid, 10, 10)} tone="muted" />
                <CopyShareActions value={result.txid} copyLabel="Copy Transaction ID" />
                <Button label="Done" variant="ghost" fullWidth onPress={() => router.back()} />
              </View>
            </Card>
          ) : (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SectionLabel>Pay to</SectionLabel>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Paste from clipboard"
                      onPress={() => void paste()}
                      style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.accent }}>Paste</Text>
                    </Pressable>
                  </View>
                  <Field
                    value={destination}
                    onChangeText={setDestination}
                    accessibilityLabel="Pay to"
                    placeholder={`RGB invoice or ${rgb.controller?.network ?? ''} Bitcoin address`}
                    multiline
                    numberOfLines={3}
                    error={preview?.kind === 'unknown' ? preview.reason : null}
                  />
                  {checking ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator size="small" color={theme.colors.accent} />
                      <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>Checking…</Text>
                    </View>
                  ) : null}
                </View>
              </Card>

              {ownInvoice ? (
                <HealthBanner
                  tone="warning"
                  title="This is your own invoice"
                  subtitle="Paying it sends the money back to you and only costs a network fee."
                />
              ) : null}

              {invoice ? (
                <Card>
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <SectionLabel>RGB invoice</SectionLabel>
                      {asset && !asset.verified ? <Pill label="Unverified asset" tone="warning" /> : null}
                    </View>
                    {asset ? <KeyValueRow label="Asset" value={asset.name} mono={false} /> : null}
                    {fixedAmount !== null ? (
                      <KeyValueRow label="Amount requested" value={formatted(fixedAmount)} />
                    ) : null}
                    {formatExpiry(invoice.expiresAt) ? (
                      <KeyValueRow label="Invoice" value={formatExpiry(invoice.expiresAt)!} mono={false} tone="muted" />
                    ) : null}
                    {unknownInvoiceAsset ? (
                      <Text style={{ fontSize: 12, color: theme.colors.danger }}>
                        This invoice asks for an asset you don't hold.
                      </Text>
                    ) : null}
                    {fixedAmount !== null && amountError ? (
                      <Text style={{ fontSize: 12, color: theme.colors.danger }}>{amountError}</Text>
                    ) : null}
                  </View>
                </Card>
              ) : null}

              {needsAssetChoice ? (
                ownedAssets.length === 0 ? (
                  <EmptyState title="No assets to send" subtitle="This invoice accepts any RGB asset, but you don't hold any yet." />
                ) : (
                  <Card>
                    <View style={{ gap: 8 }}>
                      <SectionLabel>Which asset do you want to send?</SectionLabel>
                      {ownedAssets.map((a) => {
                        const active = a.contractId === chosenContract;
                        return (
                          <Pressable
                            key={a.contractId}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: active }}
                            accessibilityLabel={`${a.name}${a.verified ? '' : ', unverified'}`}
                            onPress={() => setChosenContract(a.contractId)}
                            style={{
                              minHeight: 48,
                              paddingHorizontal: 12,
                              borderRadius: theme.radii.sm,
                              borderWidth: active ? theme.borders.activeWidth : theme.borders.cardWidth,
                              borderColor: active ? theme.colors.accent : theme.colors.border,
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 8,
                            }}
                          >
                            <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                              {a.name}
                            </Text>
                            {!a.verified ? <Pill label="Unverified" tone="warning" /> : null}
                            <Text style={{ fontFamily: theme.typography.fontFamilyMono, fontSize: 12, color: theme.colors.textSecondary }}>
                              {formatRgbAmount(a.spendable, a.precision, a.ticker)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Card>
                )
              ) : null}

              {preview && preview.kind !== 'unknown' && (isBtc || asset) && fixedAmount === null ? (
                <Card>
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <SectionLabel>{`Amount (${ticker ?? ''})`}</SectionLabel>
                      {!isBtc && spendable > 0n ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Use maximum amount"
                          onPress={() => setAmountInput(formatRgbAmount(spendable, precision).replace(/,/g, ''))}
                          style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.accent }}>Max</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <Field
                      value={amountInput}
                      onChangeText={setAmountInput}
                      accessibilityLabel={`Amount in ${ticker ?? ''}`}
                      keyboardType={isBtc ? 'number-pad' : 'decimal-pad'}
                      placeholder={isBtc ? '0' : '0.00'}
                      large
                      error={amountError}
                    />
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                      Available: {formatted(spendable)}
                    </Text>
                  </View>
                </Card>
              ) : null}

              {error ? <HealthBanner tone="danger" title="Payment not sent" subtitle={error} /> : null}

              <Button
                label={ready && amount !== null ? `Review ${formatted(amount)}` : 'Review'}
                fullWidth
                disabled={!ready}
                onPress={() => void review()}
              />
              {!ready && preview === null && destination.trim() === '' ? (
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary, textAlign: 'center' }}>
                  Paste an invoice or address to continue.
                </Text>
              ) : null}
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={reviewing}
          title="Review payment"
          onClose={() => (sending ? undefined : setReviewing(false))}
        >
          {estimate === null ? (
            <View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <ActivityIndicator color={theme.colors.accent} />
            </View>
          ) : (
            <>
              <Card muted>
                <View style={{ gap: 10 }}>
                  <KeyValueRow label="To" value={middleTruncate(destination.trim(), 12, 8)} tone="muted" />
                  <KeyValueRow label="Amount" value={amount !== null ? formatted(amount) : '—'} />
                  <KeyValueRow label="Network fee" value={`~${formatSats(estimate.feeSats)}`} />
                  {estimate.witnessSats > 0n ? (
                    <KeyValueRow label="Bitcoin sent with it" value={formatSats(estimate.witnessSats)} />
                  ) : null}
                  <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border, paddingTop: 10 }}>
                    {estimate.kind === 'btc' ? (
                      <KeyValueRow label="Total" value={formatSats(estimate.btcRequired)} />
                    ) : (
                      <KeyValueRow
                        label="Total"
                        value={`${amount !== null ? formatted(amount) : ''} + ${formatSats(estimate.btcRequired)}`}
                      />
                    )}
                  </View>
                </View>
              </Card>
              {estimate.witnessSats > 0n ? (
                <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary }}>
                  This invoice asks you to include a little Bitcoin so the recipient can hold the asset.
                </Text>
              ) : null}
              {needsBtc ? (
                <HealthBanner
                  tone="warning"
                  title="Add a little BTC for the fee"
                  subtitle={`You need ${formatSats(estimate.btcRequired)} and have ${formatSats(estimate.btcAvailable)}.`}
                  actionLabel="Add BTC"
                  onPressAction={() => {
                    setReviewing(false);
                    router.push({ pathname: '/wallet/rgb/receive', params: { mode: 'btc' } });
                  }}
                />
              ) : null}
              <Button
                label={sending ? 'Sending…' : amount !== null ? `Send ${formatted(amount)}` : 'Send'}
                fullWidth
                disabled={sending || needsBtc}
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
