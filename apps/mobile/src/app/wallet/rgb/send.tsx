import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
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
  type RgbSendOutcome,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';
import { Field, KeyValueRow, Pill, Segmented, SectionLabel } from '../../../components/WalletFormParts.js';

/** Pay an RGB invoice or send BTC from the RGB wallet. */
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
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RgbSendOutcome | null>(null);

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
  const invoiceAsset: RgbAssetView | undefined = invoice
    ? rgb.overview?.assets.find((a) => a.contractId === (invoice.contractId ?? chosenContract))
    : undefined;
  const needsAssetChoice = invoice !== null && invoice.contractId === null;
  const asset = invoice ? invoiceAsset : undefined;

  const isBtc = preview?.kind === 'btc-address';
  const precision = isBtc ? 0 : asset?.precision ?? 0;
  const fixedAmount = invoice?.amount ?? null;
  const typedAmount = amountInput.trim() === '' ? null : parseRgbAmountInput(amountInput, precision);
  const amount = fixedAmount ?? typedAmount;
  const spendable = isBtc ? rgb.overview?.btc.vanilla.spendable ?? 0n : asset?.spendable ?? 0n;
  const unknownInvoiceAsset = invoice !== null && invoice.contractId !== null && !invoiceAsset;

  const amountError =
    amountInput.trim() !== '' && typedAmount === null
      ? isBtc
        ? 'Whole sats only'
        : `Up to ${precision} decimals`
      : amount !== null && amount > spendable
        ? 'More than you can spend'
        : null;

  const canSend =
    preview !== null &&
    preview.kind !== 'unknown' &&
    !unknownInvoiceAsset &&
    (isBtc || asset !== undefined) &&
    amount !== null &&
    amount > 0n &&
    amount <= spendable &&
    !sending;

  const send = async () => {
    if (!canSend || amount === null) return;
    setSending(true);
    setError(null);
    try {
      setResult(
        await rgb.send({
          destination: destination.trim(),
          ...(fixedAmount === null ? { amount } : {}),
          ...(needsAssetChoice && asset ? { contractId: asset.contractId } : {}),
        })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The payment failed');
    } finally {
      setSending(false);
    }
  };

  const formatted = (value: bigint) =>
    isBtc ? formatSats(value) : formatRgbAmount(value, precision, asset?.ticker);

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
                <Text style={{ fontSize: 20, fontWeight: '800', color: theme.colors.success }}>
                  {result.kind === 'btc' ? 'Bitcoin sent' : 'Payment sent'}
                </Text>
                <Text style={{ fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary, textAlign: 'center' }}>
                  {result.kind === 'btc'
                    ? 'It will confirm on Bitcoin in about 10–60 minutes.'
                    : 'The recipient now has the transfer. It settles once the Bitcoin transaction confirms.'}
                </Text>
                <Text selectable style={{ fontFamily: theme.typography.fontFamilyMono, fontSize: 11, color: theme.colors.textSecondary }}>
                  {middleTruncate(result.txid, 12, 12)}
                </Text>
                <Button label="Done" fullWidth onPress={() => router.back()} />
              </View>
            </Card>
          ) : (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <Field
                    label="Pay to"
                    value={destination}
                    onChangeText={setDestination}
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

              {invoice ? (
                <Card>
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <SectionLabel>RGB invoice</SectionLabel>
                      {invoiceAsset && !invoiceAsset.verified ? <Pill label="Unverified asset" tone="warning" /> : null}
                    </View>
                    {invoiceAsset ? <KeyValueRow label="Asset" value={invoiceAsset.name} mono={false} /> : null}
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
                  </View>
                </Card>
              ) : null}

              {needsAssetChoice ? (
                ownedAssets.length === 0 ? (
                  <EmptyState title="No assets to send" subtitle="This invoice accepts any RGB asset, but you don't hold any yet." />
                ) : (
                  <View style={{ gap: 8 }}>
                    <SectionLabel>Asset to send</SectionLabel>
                    <Segmented<string>
                      options={ownedAssets.map((a) => ({ key: a.contractId, label: a.verified ? a.ticker : `${a.ticker}?` }))}
                      value={chosenContract ?? ''}
                      onChange={setChosenContract}
                    />
                  </View>
                )
              ) : null}

              {preview && preview.kind !== 'unknown' && (isBtc || asset) && fixedAmount === null ? (
                <Card>
                  <View style={{ gap: 8 }}>
                    <Field
                      label={isBtc ? 'Amount (sats)' : `Amount (${asset?.ticker ?? ''})`}
                      value={amountInput}
                      onChangeText={setAmountInput}
                      keyboardType={isBtc ? 'number-pad' : 'decimal-pad'}
                      placeholder="0"
                      large
                      error={amountError}
                      hint={`Available: ${formatted(spendable)}`}
                    />
                  </View>
                </Card>
              ) : null}

              {preview && preview.kind !== 'unknown' && (isBtc || asset) ? (
                <Card muted>
                  <View style={{ gap: 8 }}>
                    <KeyValueRow label="You send" value={amount !== null ? formatted(amount) : '—'} />
                    <KeyValueRow label="Network fee" value="Paid in BTC, set by the network" mono={false} tone="muted" />
                    {fixedAmount !== null && amountError ? (
                      <Text style={{ fontSize: 12, color: theme.colors.danger }}>{amountError}</Text>
                    ) : null}
                  </View>
                </Card>
              ) : null}

              {error ? <HealthBanner tone="danger" title="Payment failed" subtitle={error} /> : null}

              <Button
                label={sending ? 'Sending…' : 'Send'}
                fullWidth
                disabled={!canSend}
                onPress={() => void send()}
              />
            </>
          )}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
