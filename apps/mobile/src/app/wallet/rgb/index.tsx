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
  BottomSheet,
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

/** Unpaid invoices older than this move into the collapsed "unpaid invoices" group. */
const STALE_INVOICE_MS = 10 * 60_000;
/** Minimum vanilla sats before preparing colored outputs makes sense. */
const MIN_PREP_SATS = 5_000n;

/** RGB wallet home: setup (create / restore), balances, BTC for fees, and transfer activity. */
export default function RgbWalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const rgb = useRgbWallet();
  const { seedBackedUp } = useWalletBackup();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showOldInvoices, setShowOldInvoices] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<RgbTransferRow | null>(null);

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
  const hasAnyFunds =
    btcSpendable + btcPending + btcColored > 0n ||
    (overview?.assets.some((a) => a.settled + a.pending > 0n) ?? false);
  const canSend = btcSpendable > 0n || (overview?.assets.some((a) => a.spendable > 0n) ?? false);

  const now = Date.now();
  const activity = (overview?.transfers ?? []).filter((t) => t.direction !== 'issuance');
  const isStaleInvoice = (t: RgbTransferRow) =>
    t.direction === 'incoming' && t.status === 'WaitingCounterparty' && now - t.createdAt > STALE_INVOICE_MS;
  const staleInvoices = activity.filter(isStaleInvoice);
  // Cancelled or expired invoices that were never paid are noise; hide them.
  const shownActivity = activity.filter(
    (t) => !isStaleInvoice(t) && !(t.status === 'Failed' && t.direction === 'incoming' && t.txid === null)
  );

  const assetFor = (t: RgbTransferRow) => overview?.assets.find((a) => a.contractId === t.contractId);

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
            <EmptyState title="RGB isn't available" subtitle="This build doesn't include the RGB wallet." />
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
                    accessibilityRole="header"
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
                      • First, set up your recovery phrase. One phrase backs up every wallet in SplitSats.
                    </Text>
                    <Text style={{ fontSize: 13, color: theme.colors.textPrimary }}>
                      • You'll need a little BTC to pay network fees.
                    </Text>
                  </View>
                </View>
              </Card>
              <Button
                label={busy === 'create' ? 'Creating…' : 'Create Recovery Phrase'}
                fullWidth
                disabled={busy !== null}
                onPress={() => void run('create', () => rgb.createWallet(), () => router.push('/wallet/backup'))}
              />
              <Button
                label="Restore From Recovery Phrase"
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
                  subtitle="It's the only way to restore your wallets."
                  actionLabel="Back Up"
                  onPressAction={() => router.push('/wallet/backup')}
                />
              ) : null}

              <Card>
                <View style={{ gap: 14 }}>
                  <View
                    accessible
                    accessibilityLabel={
                      usdt
                        ? `USDT balance, ${formatRgbAmount(usdt.settled, usdt.precision)}`
                        : `Balance, ${formatSats(btcSpendable)}`
                    }
                    style={{ gap: 4 }}
                  >
                    <SectionLabel>{usdt ? 'USDT balance' : 'Balance'}</SectionLabel>
                    <Text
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
                      <Text style={{ fontSize: 13, color: theme.colors.success }}>
                        + {formatRgbAmount(usdt.pending, usdt.precision, 'USDT')} on the way
                      </Text>
                    ) : null}
                    {usdt && rgb.usdtSending > 0n ? (
                      <Text style={{ fontSize: 13, color: theme.colors.textSecondary }}>
                        − {formatRgbAmount(rgb.usdtSending, usdt.precision, 'USDT')} sending
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button label="Receive" style={{ flex: 1 }} onPress={() => router.push('/wallet/rgb/receive')} />
                    <Button
                      label="Send"
                      variant="secondary"
                      style={{ flex: 1 }}
                      disabled={!canSend}
                      onPress={() => router.push('/wallet/rgb/send')}
                    />
                  </View>
                  {!canSend ? (
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary, textAlign: 'center' }}>
                      Add funds to start sending.
                    </Text>
                  ) : null}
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
                            <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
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
                        Anyone can create an RGB asset with any name. Only assets without the
                        "Unverified" label are ones SplitSats recognizes.
                      </Text>
                    </View>
                  </Card>
                </>
              ) : null}

              <Card>
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                        Fee balance: {formatSats(btcSpendable)}
                      </Text>
                      <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                        {btcPending > 0n
                          ? `+ ${formatSats(btcPending)} confirming`
                          : 'Bitcoin used to pay network fees'}
                      </Text>
                    </View>
                    <Button
                      label="Add BTC"
                      variant="secondary"
                      onPress={() => router.push({ pathname: '/wallet/rgb/receive', params: { mode: 'btc' } })}
                    />
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showDetails }}
                    onPress={() => setShowDetails((v) => !v)}
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.accent }}>
                      {showDetails ? 'Hide advanced' : 'Advanced'}
                    </Text>
                  </Pressable>

                  {showDetails ? (
                    <View style={{ gap: 10 }}>
                      <KeyValueRow label="BTC holding your assets" value={formatSats(btcColored)} tone="muted" />
                      <KeyValueRow
                        label="Private receive slots"
                        value={`${freeSlots}`}
                        tone={freeSlots === 0 && hasAnyFunds ? 'warning' : 'muted'}
                      />
                      <Text style={{ fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary }}>
                        Receiving works either way. With private slots ready, senders don't need to add
                        extra Bitcoin and your receive address stays hidden.
                      </Text>
                      <Button
                        label={busy === 'utxos' ? 'Preparing…' : 'Improve Privacy for Receiving'}
                        variant="secondary"
                        fullWidth
                        disabled={busy !== null || btcSpendable < MIN_PREP_SATS}
                        onPress={() => void run('utxos', () => rgb.prepareUtxos())}
                      />
                      {btcSpendable < MIN_PREP_SATS ? (
                        <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                          Needs at least {formatSats(MIN_PREP_SATS)} in your fee balance.
                        </Text>
                      ) : null}
                      <KeyValueRow label="Indexer" value={rgb.controller?.endpoints.indexer ?? '—'} tone="muted" />
                      <KeyValueRow label="Transfer relay" value={rgb.controller?.endpoints.proxy ?? '—'} tone="muted" />
                    </View>
                  ) : null}
                </View>
              </Card>

              <SectionLabel>Activity</SectionLabel>
              {shownActivity.length === 0 && staleInvoices.length === 0 ? (
                <EmptyState title="No transfers yet" subtitle="Payments you send and receive show up here." />
              ) : (
                <Card padded={false}>
                  {shownActivity.map((t, idx) => (
                    <TransferRow
                      key={t.id}
                      row={t}
                      first={idx === 0}
                      ticker={assetFor(t)?.ticker ?? null}
                      precision={assetFor(t)?.precision ?? 0}
                      cancelling={busy === t.id}
                      onCancel={t.status === 'WaitingCounterparty' ? () => setConfirmCancel(t) : undefined}
                    />
                  ))}
                  {staleInvoices.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: showOldInvoices }}
                      onPress={() => setShowOldInvoices((v) => !v)}
                      style={{
                        minHeight: 48,
                        paddingHorizontal: 14,
                        justifyContent: 'center',
                        borderTopWidth: shownActivity.length > 0 ? 1 : 0,
                        borderTopColor: theme.colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.accent }}>
                        {showOldInvoices ? 'Hide' : 'Show'} unpaid invoices ({staleInvoices.length})
                      </Text>
                    </Pressable>
                  ) : null}
                  {showOldInvoices
                    ? staleInvoices.map((t) => (
                        <TransferRow
                          key={t.id}
                          row={t}
                          first={false}
                          ticker={assetFor(t)?.ticker ?? null}
                          precision={assetFor(t)?.precision ?? 0}
                          cancelling={busy === t.id}
                          onCancel={() => setConfirmCancel(t)}
                        />
                      ))
                    : null}
                </Card>
              )}
            </>
          ) : null}
        </ScrollView>

        <BottomSheet
          visible={confirmCancel !== null}
          title={confirmCancel?.direction === 'incoming' ? 'Cancel this invoice?' : 'Cancel this payment?'}
          onClose={() => setConfirmCancel(null)}
        >
          <Text style={{ fontSize: 14, lineHeight: 20, color: theme.colors.textSecondary }}>
            {confirmCancel?.direction === 'incoming'
              ? 'Anyone who tries to pay it afterwards will see the payment fail.'
              : 'The recipient has not accepted it yet. Cancelling returns the funds to your balance.'}
          </Text>
          <Button
            label="Yes, Cancel It"
            variant="danger"
            fullWidth
            onPress={() => {
              const row = confirmCancel;
              setConfirmCancel(null);
              if (row) void run(row.id, () => rgb.cancelTransfer(row.id));
            }}
          />
          <Button label="Keep It" variant="ghost" fullWidth onPress={() => setConfirmCancel(null)} />
        </BottomSheet>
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
  const amountText = row.amount > 0n ? formatRgbAmount(row.amount, precision, ticker ?? undefined) : 'Any amount';
  const amount = row.amount > 0n ? `${incoming ? '+' : '−'}${amountText}` : amountText;
  const status = describeTransferStatus(row);
  const when = formatRelativeTime(row.createdAt);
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
      <View
        accessible
        accessibilityLabel={`${incoming ? 'Receive' : 'Send'} ${amountText}, ${status}, ${when}`}
        style={{ gap: 6 }}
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
        <Text style={{ fontSize: 12, color: statusColor }}>
          {status} · {when}
        </Text>
      </View>
      {open && onCancel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={incoming ? 'Cancel this invoice' : 'Cancel this payment'}
          onPress={onCancel}
          disabled={cancelling}
          style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignSelf: 'flex-end', marginTop: -8 }}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.danger }}>
            {cancelling ? 'Cancelling…' : 'Cancel'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
