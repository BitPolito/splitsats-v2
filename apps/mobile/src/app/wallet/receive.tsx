import React, { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, Share, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  parseReceiveAmount,
  useBalances,
  useReceiveCode,
  useReceiveRoutes,
  type ReceiveSelection,
  type ProtocolId,
  type ReceiveMethod,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  QrCode,
  ScreenTransition,
  SegmentedControl,
  SettingsRow,
  StackScreenHeader,
  Text,
  resolveTextStyle,
  useTheme,
} from '@splitsats/ui';
import {
  METHOD_CODE_COPY,
  METHOD_LABEL,
  arrivalNote,
  walletName,
} from '../../components/receive-copy.js';
import { Pill } from '../../components/WalletFormParts.js';

type AssetClass = 'btc' | 'usdt';

/**
 * Receive — the payer's method decides the code, and each method lands in one wallet
 * (Settings › Receiving). Bitcoin opens on one unified QR; stablecoins always name the network.
 */
export default function ReceiveScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { wallets } = useBalances();
  const { btcRoutes, usdtRoutes, preview } = useReceiveRoutes();

  const assetTabs = (
    [
      { value: 'btc', label: 'Bitcoin', routes: btcRoutes },
      { value: 'usdt', label: 'Stablecoins', routes: usdtRoutes },
    ] as const
  ).filter((t) => t.routes.length > 0);

  const [assetPick, setAssetPick] = useState<AssetClass>('btc');
  const assetClass: AssetClass = assetTabs.some((t) => t.value === assetPick)
    ? assetPick
    : (assetTabs[0]?.value ?? 'btc');
  const routes = assetClass === 'btc' ? btcRoutes : usdtRoutes;

  const [btcPick, setBtcPick] = useState<ReceiveSelection>('all');
  const [usdtPick, setUsdtPick] = useState<ReceiveMethod>('liquid');
  const wanted: ReceiveSelection = assetClass === 'btc' ? btcPick : usdtPick;
  // Fall back when the picked method's wallet was turned off; one Bitcoin method needs no "All".
  const selection: ReceiveSelection =
    wanted === 'all'
      ? routes.length > 1
        ? 'all'
        : (routes[0]?.method ?? 'all')
      : routes.some((r) => r.method === wanted)
        ? wanted
        : assetClass === 'btc' && routes.length > 1
          ? 'all'
          : (routes[0]?.method ?? 'all');

  const [amountText, setAmountText] = useState('');
  const parsed = parseReceiveAmount(amountText, assetClass);
  const amount = parsed === 'invalid' ? null : parsed;

  const [overrides, setOverrides] = useState<Partial<Record<ReceiveMethod, ProtocolId>>>({});
  const [sheetOpen, setSheetOpen] = useState(false);

  const { status, code, onchainLeftOut, refresh } = useReceiveCode({
    assetClass,
    selection,
    routes,
    overrides,
    amount,
  });

  // Re-render when a code expires so Refresh shows up.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!code?.expiresAt) return;
    const ms = code.expiresAt - Date.now();
    if (ms <= 0) return;
    const t = setTimeout(() => setNow(Date.now()), Math.min(ms + 250, 2_147_000_000));
    return () => clearTimeout(t);
  }, [code?.expiresAt]);
  const expired = code?.expiresAt != null && code.expiresAt <= Math.max(now, Date.now());

  const titleOf = (p: ProtocolId) =>
    walletName(wallets.find((w) => w.protocol === p)?.title, METHOD_LABEL[p as ReceiveMethod] ?? p);

  const selectedRoute = selection === 'all' ? null : routes.find((r) => r.method === selection);
  const landsIn = selectedRoute
    ? (() => {
        const o = overrides[selectedRoute.method];
        const use = selectedRoute.candidates.find((c) => c.protocol === o) ?? {
          protocol: selectedRoute.protocol,
          info: selectedRoute.info,
        };
        return use;
      })()
    : null;

  const methodChips = [
    ...(assetClass === 'btc' && routes.length > 1 ? [{ value: 'all' as const, label: 'All methods' }] : []),
    ...routes.map((r) => ({ value: r.method, label: METHOD_LABEL[r.method] })),
  ];

  const cardCopy =
    selection === 'all'
      ? {
          title: 'One code for any Bitcoin wallet',
          hint: 'Their wallet picks a method it supports. Pick one above to show just that code.',
        }
      : assetClass === 'usdt'
        ? {
            title: `USDT on ${METHOD_LABEL[selection]}`,
            hint: `Show this only to someone sending USDT on ${METHOD_LABEL[selection]}.`,
          }
        : METHOD_CODE_COPY[selection];

  const onShare = async () => {
    if (!code) return;
    try {
      await Share.share({ message: code.copyValue });
    } catch {
      // Web without the Share API, or the user closed the sheet.
    }
  };

  const expiryLabel =
    code?.expiresAt != null
      ? `Expires ${new Date(code.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : null;

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader title="Receive" onBack={() => router.back()} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + theme.spacing.xl,
            gap: 14,
          }}
        >
          {assetTabs.length === 0 ? (
            <EmptyState
              title="No wallet can receive yet"
              subtitle="Turn on a wallet in Settings to get a code."
            />
          ) : (
            <>
              {assetTabs.length > 1 ? (
                <SegmentedControl
                  accessibilityLabel="What to receive"
                  options={assetTabs.map((t) => ({ value: t.value, label: t.label }))}
                  value={assetClass}
                  onChange={(v) => {
                    setAssetPick(v);
                    setAmountText('');
                  }}
                />
              ) : null}

              <View style={{ gap: 6 }}>
                <Text variant="label" tone="secondary">
                  {assetClass === 'btc' ? 'Amount in sats (optional)' : 'Amount in USDT (optional)'}
                </Text>
                <TextInput
                  value={amountText}
                  onChangeText={setAmountText}
                  placeholder="Any amount"
                  placeholderTextColor={theme.colors.textSecondary}
                  keyboardType={assetClass === 'btc' ? 'number-pad' : 'decimal-pad'}
                  accessibilityLabel={assetClass === 'btc' ? 'Amount in sats' : 'Amount in USDT'}
                  style={{
                    ...resolveTextStyle(theme, 'amount'),
                    minHeight: 48,
                    paddingHorizontal: 12,
                    borderRadius: theme.radii.sm,
                    borderWidth: 1,
                    borderColor: parsed === 'invalid' ? theme.colors.danger : theme.colors.border,
                    backgroundColor: theme.colors.surfaceMuted,
                    color: theme.colors.textPrimary,
                  }}
                />
                {parsed === 'invalid' ? (
                  <Text variant="caption" tone="danger">
                    {assetClass === 'btc'
                      ? 'Enter whole sats, like 25000.'
                      : 'Enter USDT with up to 2 decimals, like 12.50.'}
                  </Text>
                ) : null}
              </View>

              {methodChips.length > 1 ? (
                <View style={{ gap: 6 }}>
                  {assetClass === 'usdt' ? (
                    <Text variant="label" tone="secondary">
                      Which network will they send USDT on?
                    </Text>
                  ) : null}
                  <ChipGroup
                    accessibilityLabel={assetClass === 'btc' ? 'Payment method' : 'USDT network'}
                    options={methodChips}
                    value={selection}
                    fill={assetClass === 'usdt'}
                    onChange={(v) => {
                      if (assetClass === 'btc') setBtcPick(v);
                      else if (v !== 'all') setUsdtPick(v);
                    }}
                  />
                </View>
              ) : null}

              {preview ? (
                <Notice tone="warning">
                  Preview build: these are sample codes. Nobody can pay them.
                </Notice>
              ) : null}

              <Card>
                <View style={{ alignItems: 'center', gap: 12 }}>
                  <View style={{ gap: 4, alignSelf: 'stretch' }}>
                    <Text variant="heading" align="center">
                      {cardCopy.title}
                    </Text>
                    <Text variant="bodySmall" tone="secondary" align="center">
                      {cardCopy.hint}
                    </Text>
                  </View>

                  {status === 'ready' && code && !expired ? (
                    <>
                      <QrCode value={code.qrValue} accessibilityLabel={`QR code: ${cardCopy.title}`} />
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                        {selection === 'all' ? <Pill label="Unified (BIP-321)" /> : null}
                        {code.reusable ? <Pill label="Reusable" tone="success" /> : <Pill label="One payment" />}
                        {expiryLabel ? <Pill label={expiryLabel} tone="warning" /> : null}
                      </View>
                      <View
                        style={{
                          alignSelf: 'stretch',
                          padding: 12,
                          borderRadius: theme.radii.sm,
                          backgroundColor: theme.colors.surfaceMuted,
                        }}
                      >
                        <Text variant="code" tone="secondary" align="center" numberOfLines={3} selectable>
                          {code.copyValue}
                        </Text>
                      </View>
                      {code.failed.length > 0 ? (
                        <Text variant="caption" tone="secondary" align="center">
                          Left out: {code.failed.map((m) => METHOD_LABEL[m]).join(', ')} (wallet not responding).
                        </Text>
                      ) : null}
                      <Button
                        label={Platform.OS === 'web' ? 'Share or copy' : 'Share'}
                        variant="primary"
                        fullWidth
                        onPress={onShare}
                      />
                    </>
                  ) : status === 'loading' ? (
                    <Text variant="bodySmall" tone="secondary" accessibilityLiveRegion="polite">
                      Creating your code…
                    </Text>
                  ) : status === 'not-connected' ? (
                    <EmptyState
                      title="Wallets aren't connected yet"
                      subtitle="Codes appear here once this wallet is set up on your phone."
                    />
                  ) : status === 'no-wallet' ? (
                    <EmptyState title="No wallet for this method" subtitle="Turn one on in Settings." />
                  ) : (
                    <View style={{ alignSelf: 'stretch', gap: 10 }}>
                      <Text variant="bodySmall" tone="danger" align="center">
                        The wallet couldn&apos;t create a code.
                      </Text>
                      <Button label="Get a new code" variant="secondary" fullWidth onPress={refresh} />
                    </View>
                  )}
                  {status === 'ready' && code && expired ? (
                    <View style={{ alignSelf: 'stretch', gap: 10 }}>
                      <Text variant="bodySmall" tone="secondary" align="center">
                        This code expired.
                      </Text>
                      <Button label="Get a new code" variant="secondary" fullWidth onPress={refresh} />
                    </View>
                  ) : null}
                </View>
              </Card>

              {assetClass === 'usdt' && selection !== 'all' ? (
                <Notice tone="warning">
                  Only send USDT on {METHOD_LABEL[selection]} to this code. USDT on another network
                  can&apos;t arrive here.
                </Notice>
              ) : null}
              {onchainLeftOut ? (
                <Notice tone="warning">
                  Bitcoin on-chain is left out: under 10,000 sats the network fee would take too much.
                </Notice>
              ) : null}

              <Card padded={false}>
                {selection === 'all'
                  ? routes
                      .filter((r) => r.method !== 'liquid')
                      .map((r, i) => (
                        <SettingsRow
                          key={r.method}
                          title={`${METHOD_LABEL[r.method]} lands in`}
                          subtitle={arrivalNote(r.info)}
                          value={titleOf(r.protocol)}
                          showDivider={i > 0}
                        />
                      ))
                  : selectedRoute && landsIn ? (
                      <SettingsRow
                        title={`Lands in ${titleOf(landsIn.protocol)}`}
                        subtitle={arrivalNote(landsIn.info)}
                        {...(selectedRoute.candidates.length > 1
                          ? {
                              trailing: (
                                <Text variant="captionStrong" tone="accent">
                                  Change
                                </Text>
                              ),
                              onPress: () => setSheetOpen(true),
                              accessibilityHint: 'Pick another wallet for this payment only',
                            }
                          : {})}
                      />
                    ) : null}
                <SettingsRow
                  title="Receiving settings"
                  subtitle="Default wallet for each method"
                  chevron
                  showDivider
                  onPress={() => router.push('/settings/receiving')}
                />
              </Card>
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={sheetOpen && selectedRoute !== null && selectedRoute !== undefined}
          title={`Where should this ${selectedRoute ? METHOD_LABEL[selectedRoute.method] : ''} payment land?`}
          onClose={() => setSheetOpen(false)}
        >
          <Text variant="bodySmall" tone="secondary">
            Only for this payment. Your default stays in Settings › Receiving.
          </Text>
          <Card padded={false}>
            {selectedRoute?.candidates.map((c, i) => {
              const selected = c.protocol === landsIn?.protocol;
              return (
                <SettingsRow
                  key={c.protocol}
                  title={titleOf(c.protocol)}
                  subtitle={arrivalNote(c.info)}
                  showDivider={i > 0}
                  trailing={
                    <Text variant="captionStrong" tone={selected ? 'accent' : 'secondary'}>
                      {selected ? 'Selected' : c.protocol === selectedRoute.protocol ? 'Default' : ''}
                    </Text>
                  }
                  onPress={() => {
                    setOverrides((prev) => ({ ...prev, [selectedRoute.method]: c.protocol }));
                    setSheetOpen(false);
                  }}
                />
              );
            })}
          </Card>
        </BottomSheet>
      </View>
    </ScreenTransition>
  );
}

function Notice({ tone, children }: { tone: 'warning'; children: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={{
        padding: 12,
        borderRadius: theme.radii.sm,
        backgroundColor: tone === 'warning' ? theme.colors.warningBg : theme.colors.surfaceMuted,
      }}
    >
      <Text variant="bodySmall" tone="warning">
        {children}
      </Text>
    </View>
  );
}
