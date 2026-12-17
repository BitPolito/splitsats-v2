import React, { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  describeTransferStatus,
  formatRelativeTime,
  formatRgbAmount,
  formatSats,
  isOpenTransfer,
  middleTruncate,
  useRgbWallet,
  useWalletBackup,
  type RgbTransferRow,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ProtocolBadge,
  ScreenTransition,
  StackScreenHeader,
  useTheme,
} from '@splitsats/ui';
import { KeyValueRow, Pill, SectionLabel } from '../../../components/WalletFormParts.js';

/** RGB wallet home: setup (create / restore), balances, BTC for fees, and transfer activity. */
export default function RgbWalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const rgb = useRgbWallet();
  const { seedBackedUp } = useWalletBackup();
  const [busy, setBusy] = useState<null | 'create' | 'utxos' | 'faucet' | string>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const run = async (key: string, action: () => Promise<unknown>, after?: () => void) => {
    setBusy(key);
    setActionError(null);
    try {
      await action();
      after?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  const overview = rgb.overview;
  const usdt = rgb.usdt;
  const btcSpendable = overview?.btc.vanilla.spendable ?? 0n;
  const btcPending = (overview?.btc.vanilla.pending ?? 0n) + (overview?.btc.colored.pending ?? 0n);
  const btcColored = overview?.btc.colored.settled ?? 0n;
  const freeSlots = overview?.utxos.freeColorable ?? 0;
  const activity = overview?.transfers.filter((t) => t.direction !== 'issuance') ?? [];
  const hasAnyFunds =
    btcSpendable + btcPending + btcColored > 0n ||
    (overview?.assets.some((a) => a.settled + a.pending > 0n) ?? false);

  const subtitle =
    rgb.controller === null
      ? 'Not available in this build'
      : `${rgb.controller.simulated ? 'Simulated · ' : ''}Bitcoin ${rgb.controller.network}`;

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="RGB Wallet"
          subtitle={subtitle}
          onBack={() => router.back()}
          rightSlot={<ProtocolBadge protocol="rgb" />}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            rgb.phase === 'ready' ? (
              <RefreshControl refreshing={rgb.refreshing} onRefresh={() => void rgb.refresh()} />
            ) : undefined
          }
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 40,
            gap: 14,
          }}
        >
          {rgb.controller?.simulated ? (
            <HealthBanner
              tone="warning"
              title="Simulated wallet"
              subtitle="This build has no native RGB engine. Balances and transfers are pretend; nothing touches Bitcoin."
            />
          ) : null}

          {actionError ? <HealthBanner tone="danger" title="That didn't work" subtitle={actionError} /> : null}

          {rgb.phase === 'unavailable' ? (
            <EmptyState
              title="RGB isn't available"
              subtitle="This build doesn't include the RGB wallet."
            />
          ) : null}

          {rgb.phase === 'loading' ? (
            <View style={{ paddingVertical: 48, alignItems: 'center', gap: 12 }}>
              <ActivityIndicator color={theme.colors.accent} />
              <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>Opening your wallet…</Text>
            </View>
          ) : null}

          {rgb.phase === 'error' ? (
            <EmptyState
              title="Couldn't open the wallet"
              subtitle={rgb.error ?? 'Check your connection and try again.'}
              actionLabel="Try Again"
              onPressAction={() => void rgb.refresh()}
            />
          ) : null}

          {rgb.phase === 'needs-setup' ? (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyDisplay,
                      fontSize: 20,
                      fontWeight: '800',
                      color: theme.colors.textPrimary,
                    }}
                  >
                    Hold USDT on Bitcoin, privately
                  </Text>
                  <Text style={{ fontSize: 14, lineHeight: 20, color: theme.colors.textSecondary }}>
                    RGB keeps stablecoins on your own Bitcoin outputs. Transfers go straight to the
                    person you pay; no exchange or custodian holds your funds.
                  </Text>
                  <View style={{ gap: 6, paddingTop: 4 }}>
                    <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>
                      • You need a little BTC to pay network fees.
                    </Text>
                    <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>
                      • Your 12-word recovery phrase is the only way back in.
                    </Text>
                  </View>
                </View>
              </Card>
              <Button
                label={busy === 'create' ? 'Creating…' : 'Create New Wallet'}
                fullWidth
                disabled={busy !== null}
                onPress={() =>
                  void run('create', () => rgb.createWallet(), () => router.push('/wallet/backup'))
                }
              />
              <Button
                label="I Have a Recovery Phrase"
                variant="secondary"
                fullWidth
                disabled={busy !== null}
                onPress={() => router.push('/wallet/rgb/restore')}
              />
            </>
          ) : null}

          {rgb.phase === 'ready' && overview ? (
            <>
              {rgb.error ? (
                <HealthBanner
                  tone="warning"
                  title="Showing saved balances"
                  subtitle={`Couldn't sync: ${rgb.error}`}
                  actionLabel="Retry"
                  onPressAction={() => void rgb.refresh()}
                />
              ) : null}

              {!seedBackedUp ? (
                <HealthBanner
                  tone="info"
                  title="Write down your recovery phrase"
                  subtitle="It's the only way to restore this wallet."
                  actionLabel="Back Up"
                  onPressAction={() => router.push('/wallet/backup')}
                />
              ) : null}

              <Card>
                <View style={{ gap: 14 }}>
                  <View style={{ gap: 4 }}>
                    <SectionLabel>{usdt ? 'USDT balance' : 'Balance'}</SectionLabel>
                    <Text
                      accessibilityRole="text"
                      style={{
                        fontFamily: theme.typography.fontFamilyDisplay,
                        fontSize: 32,
                        fontWeight: '800',
                        color: theme.colors.textPrimary,
                      }}
                    >
                      {usdt ? formatRgbAmount(usdt.settled, usdt.precision, 'USDT') : formatSats(btcSpendable)}
                    </Text>
                    {usdt && usdt.pending > 0n ? (
                      <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                        + {formatRgbAmount(usdt.pending, usdt.precision, 'USDT')} on the way
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button
                      label="Receive"
                      style={{ flex: 1 }}
                      onPress={() => router.push('/wallet/rgb/receive')}
                    />
                    <Button
                      label="Send"
                      variant="secondary"
                      style={{ flex: 1 }}
                      disabled={!hasAnyFunds}
                      onPress={() => router.push('/wallet/rgb/send')}
                    />
                  </View>
                </View>
              </Card>

              {rgb.requestTestFunds && !hasAnyFunds ? (
                <Button
                  label={busy === 'faucet' ? 'Adding…' : 'Add Test Funds'}
                  variant="ghost"
                  fullWidth
                  disabled={busy !== null}
                  onPress={() => void run('faucet', () => rgb.requestTestFunds!())}
                />
              ) : null}

              {rgb.otherAssets.length > 0 ? (
                <>
                  <SectionLabel>Other assets</SectionLabel>
                  <Card>
                    <View style={{ gap: 12 }}>
                      {rgb.otherAssets.map((a) => (
                        <View key={a.contractId} style={{ gap: 4 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text
                              style={{ flex: 1, fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}
                            >
                              {a.name}
                            </Text>
                            {!a.verified ? <Pill label="Unverified" tone="warning" /> : null}
                          </View>
                          <KeyValueRow
                            label={middleTruncate(a.contractId, 12, 6)}
                            value={formatRgbAmount(a.settled, a.precision, a.ticker)}
                          />
                        </View>
                      ))}
                      <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary }}>
                        Anyone can issue an RGB asset with any name. Only assets marked verified are
                        the ones SplitSats recognizes.
                      </Text>
                    </View>
                  </Card>
                </>
              ) : null}

              <SectionLabel>Bitcoin for fees</SectionLabel>
              <Card>
                <View style={{ gap: 10 }}>
                  <KeyValueRow label="Available" value={formatSats(btcSpendable)} tone="success" />
                  {btcPending > 0n ? (
                    <KeyValueRow label="Confirming" value={formatSats(btcPending)} tone="muted" />
                  ) : null}
                  <KeyValueRow label="Holding assets" value={formatSats(btcColored)} tone="muted" />
                  <KeyValueRow
                    label="Ready for private receives"
                    value={`${freeSlots}`}
                    tone={freeSlots === 0 ? 'warning' : 'default'}
                  />
                  {freeSlots === 0 ? (
                    <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary }}>
                      Without prepared outputs, invoices still work but the sender pays a small extra
                      Bitcoin amount and the receive is less private.
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 10, paddingTop: 4 }}>
                    <Button
                      label="Add BTC"
                      variant="secondary"
                      style={{ flex: 1 }}
                      onPress={() => router.push({ pathname: '/wallet/rgb/receive', params: { mode: 'btc' } })}
                    />
                    <Button
                      label={busy === 'utxos' ? 'Preparing…' : 'Prepare Outputs'}
                      variant="secondary"
                      style={{ flex: 1 }}
                      disabled={busy !== null || btcSpendable < 5_000n}
                      onPress={() => void run('utxos', () => rgb.prepareUtxos())}
                    />
                  </View>
                </View>
              </Card>

              <SectionLabel>Activity</SectionLabel>
              {activity.length === 0 ? (
                <EmptyState
                  title="No transfers yet"
                  subtitle="Invoices you create and payments you send show up here."
                />
              ) : (
                <Card padded={false}>
                  {activity.map((t, idx) => (
                    <TransferRow
                      key={t.id}
                      row={t}
                      first={idx === 0}
                      ticker={overview.assets.find((a) => a.contractId === t.contractId)?.ticker ?? null}
                      precision={overview.assets.find((a) => a.contractId === t.contractId)?.precision ?? 0}
                      cancelling={busy === t.id}
                      onCancel={
                        t.status === 'WaitingCounterparty'
                          ? () => void run(t.id, () => rgb.cancelTransfer(t.id))
                          : undefined
                      }
                    />
                  ))}
                </Card>
              )}

              <Text style={{ fontSize: 11, color: theme.colors.textSecondary, textAlign: 'center' }}>
                Indexer {rgb.controller?.endpoints.indexer} · Proxy {rgb.controller?.endpoints.proxy}
              </Text>
            </>
          ) : null}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}

function TransferRow({
  row,
  first,
  ticker,
  precision,
  cancelling,
  onCancel,
}: {
  row: RgbTransferRow;
  first: boolean;
  ticker: string | null;
  precision: number;
  cancelling: boolean;
  onCancel: (() => void) | undefined;
}) {
  const { theme } = useTheme();
  const incoming = row.direction === 'incoming';
  const open = isOpenTransfer(row.status);
  const amount =
    row.amount > 0n
      ? `${incoming ? '+' : '−'}${formatRgbAmount(row.amount, precision, ticker ?? undefined)}`
      : 'Any amount';
  const statusColor =
    row.status === 'Settled'
      ? theme.colors.success
      : row.status === 'Failed'
        ? theme.colors.textSecondary
        : theme.colors.warning;
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 6,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: theme.colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
          {incoming ? 'Receive' : 'Send'}
          {ticker ? ` ${ticker}` : ''}
        </Text>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilyMono,
            fontSize: 13,
            fontWeight: '700',
            color: incoming && row.status === 'Settled' ? theme.colors.success : theme.colors.textPrimary,
          }}
        >
          {amount}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <Text style={{ fontSize: 12, color: statusColor }}>
          {describeTransferStatus(row)} · {formatRelativeTime(row.createdAt)}
        </Text>
        {open && onCancel ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancel this transfer"
            onPress={onCancel}
            disabled={cancelling}
            style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.danger }}>
              {cancelling ? 'Cancelling…' : 'Cancel'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
