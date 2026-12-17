import React, { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  describeSparkTransfer,
  formatSats,
  formatSparkTokenAmount,
  formatTimeAgo,
  shortenMiddle,
  useSparkWallet,
  useWalletBackup,
  type SparkDepositOffer,
  type SparkOpenPaymentRow,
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
  Text,
  TextButton,
  useTheme,
} from '@splitsats/ui';
import { KeyValueRow, Pill, SectionLabel } from '../../../components/WalletFormParts.js';

/** Spark wallet home: setup, balance, deposits to claim, unresolved payments and activity. */
export default function SparkWalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const spark = useSparkWallet({ live: true });
  const { seedBackedUp } = useWalletBackup();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [offer, setOffer] = useState<SparkDepositOffer | null>(null);
  const [checking, setChecking] = useState<SparkOpenPaymentRow | null>(null);
  const [noticeSeen, setNoticeSeen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const run = async <T,>(key: string, action: () => Promise<T>, then?: (result: T) => void) => {
    setBusy(key);
    setActionError(null);
    try {
      const result = await action();
      then?.(result);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  const overview = spark.overview;
  const available = overview?.btc.available ?? 0n;
  const incoming = overview?.btc.incoming ?? 0n;
  const locked = (overview?.btc.owned ?? 0n) - available;
  const unknownPayments = (overview?.openPayments ?? []).filter((p) => p.state === 'unknown');
  const isEmpty = overview !== null && overview.btc.owned + incoming === 0n && overview.deposits.length === 0;

  const offerDeposit = overview?.deposits.find(
    (d) => d.txid === offer?.txid && d.vout === offer.vout
  )?.amountSats;

  const subtitle =
    spark.controller === null
      ? 'Not available in this build'
      : spark.controller.simulated
        ? 'Simulated · test network'
        : spark.controller.network === 'mainnet'
          ? 'Bitcoin mainnet'
          : 'Test network, no real money';

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Spark Wallet"
          subtitle={subtitle}
          onBack={() => router.back()}
          rightSlot={<ProtocolBadge protocol="spark" />}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            spark.phase === 'ready' ? (
              <RefreshControl refreshing={spark.refreshing} onRefresh={() => void spark.refresh()} />
            ) : undefined
          }
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 40,
            gap: 14,
          }}
        >
          {spark.controller?.simulated ? (
            <HealthBanner
              tone="warning"
              title="Simulated wallet"
              subtitle="The web preview has no real Spark connection. Balances and payments are pretend."
            />
          ) : null}

          {actionError ? <HealthBanner tone="danger" title="That didn't work" subtitle={actionError} /> : null}

          {spark.phase === 'unavailable' ? (
            <EmptyState title="Spark isn't available" subtitle="This build doesn't include the Spark wallet." />
          ) : null}

          {spark.phase === 'loading' ? (
            <View style={{ paddingVertical: 48, alignItems: 'center', gap: 12 }}>
              <ActivityIndicator color={theme.colors.accent} />
              <Text variant="bodySmall" tone="secondary">
                Opening your wallet…
              </Text>
            </View>
          ) : null}

          {spark.phase === 'error' ? (
            <EmptyState
              title="Couldn't open the wallet"
              subtitle={spark.error ?? 'Check your connection and try again.'}
              actionLabel="Try Again"
              onPressAction={() => void spark.refresh()}
            />
          ) : null}

          {spark.phase === 'needs-setup' ? (
            <>
              <Card>
                <View style={{ gap: 10 }}>
                  <Text accessibilityRole="header" variant="title">
                    Instant Bitcoin, on your own keys
                  </Text>
                  <Text variant="body" tone="secondary">
                    Pay other Spark wallets in seconds with no fee, and pay or receive from any
                    Lightning wallet.
                  </Text>
                  <View style={{ gap: 6, paddingTop: 4 }}>
                    <Text variant="bodySmall">
                      • First, set up your recovery phrase. One phrase backs up every wallet in SplitSats.
                    </Text>
                    <Text variant="bodySmall">
                      • Spark's operators help move payments. They can't spend your Bitcoin on their own.
                    </Text>
                  </View>
                </View>
              </Card>
              <Button
                label={busy === 'create' ? 'Creating…' : 'Create Recovery Phrase'}
                fullWidth
                disabled={busy !== null}
                onPress={() =>
                  void run('create', () => spark.createWallet(), () => router.push('/wallet/backup'))
                }
              />
              <Button
                label="Restore From Recovery Phrase"
                variant="secondary"
                fullWidth
                disabled={busy !== null}
                onPress={() => router.push('/wallet/spark/restore')}
              />
            </>
          ) : null}

          {spark.phase === 'ready' && overview ? (
            <>
              {spark.error ? (
                <HealthBanner
                  tone="warning"
                  title="Showing your last known balance"
                  subtitle={spark.error}
                  actionLabel="Retry"
                  onPressAction={() => void spark.refresh()}
                />
              ) : null}

              {unknownPayments.map((p) => (
                <HealthBanner
                  key={p.id}
                  tone="warning"
                  title={`We're not sure ${formatSats(p.amountSats)} was sent`}
                  subtitle="Don't pay again yet. Check this payment first."
                  actionLabel="Check"
                  onPressAction={() => setChecking(p)}
                />
              ))}

              {!seedBackedUp ? (
                <HealthBanner
                  tone="info"
                  title="Write down your recovery phrase"
                  subtitle="It's the only way to restore your wallets."
                  actionLabel="Back Up"
                  onPressAction={() => router.push('/wallet/backup')}
                />
              ) : null}

              {overview.btc.owned > 0n && !noticeSeen ? (
                <HealthBanner
                  tone="info"
                  title="Keep your 12 words at hand"
                  subtitle="SplitSats doesn't save your wallet yet. After you close the app, you need your recovery phrase to open it again."
                  actionLabel="Got It"
                  onPressAction={() => setNoticeSeen(true)}
                />
              ) : null}

              <Card>
                <View style={{ gap: 14 }}>
                  <View
                    accessible
                    accessibilityLabel={`Balance, ${formatSats(available)}`}
                    style={{ gap: 4 }}
                  >
                    <SectionLabel>Balance</SectionLabel>
                    <Text variant="amountHero">{formatSats(available)}</Text>
                    {incoming > 0n ? (
                      <Text variant="bodySmall" tone="success">
                        + {formatSats(incoming)} on the way
                      </Text>
                    ) : null}
                    {locked > 0n ? (
                      <Text variant="bodySmall" tone="secondary">
                        {formatSats(locked)} held by a payment in progress
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button
                      label="Receive"
                      style={{ flex: 1 }}
                      onPress={() => router.push('/wallet/spark/receive')}
                    />
                    <Button
                      label="Send"
                      variant="secondary"
                      style={{ flex: 1 }}
                      disabled={available === 0n}
                      onPress={() => router.push('/wallet/spark/send')}
                    />
                  </View>
                  {available === 0n ? (
                    <Text variant="caption" tone="secondary" align="center">
                      Add funds to start sending.
                    </Text>
                  ) : null}
                </View>
              </Card>

              {spark.requestTestFunds && isEmpty ? (
                <Button
                  label={busy === 'faucet' ? 'Adding…' : 'Add Test Funds'}
                  variant="ghost"
                  fullWidth
                  disabled={busy !== null}
                  onPress={() => void run('faucet', () => spark.requestTestFunds!())}
                />
              ) : null}

              {overview.deposits.length > 0 ? (
                <>
                  <SectionLabel>Bitcoin deposits</SectionLabel>
                  <Card>
                    <View style={{ gap: 12 }}>
                      {overview.deposits.map((d) => {
                        const key = `${d.txid}:${d.vout}`;
                        return (
                          <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text variant="bodyStrong">
                                {d.amountSats === null ? 'Bitcoin deposit' : formatSats(d.amountSats)}
                              </Text>
                              <Text variant="caption" tone="secondary">
                                {d.confirmed ? 'Ready to claim' : 'Waiting for confirmations'}
                              </Text>
                            </View>
                            {d.confirmed ? (
                              <Button
                                label={busy === key ? 'Checking…' : 'Claim'}
                                variant="secondary"
                                disabled={busy !== null}
                                onPress={() => void run(key, () => spark.quoteDeposit(d), setOffer)}
                              />
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  </Card>
                </>
              ) : null}

              {overview.tokens.length > 0 ? (
                <>
                  <SectionLabel>Tokens</SectionLabel>
                  <Card>
                    <View style={{ gap: 12 }}>
                      {overview.tokens.map((t) => (
                        <View key={t.tokenIdentifier} style={{ gap: 4 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text variant="bodyStrong" style={{ flex: 1 }}>
                              {t.name}
                            </Text>
                            {!t.verified ? <Pill label="Unverified" tone="warning" /> : null}
                          </View>
                          <KeyValueRow
                            label={shortenMiddle(t.tokenIdentifier, 10, 6)}
                            value={formatSparkTokenAmount(t)}
                          />
                        </View>
                      ))}
                      <Text variant="caption" tone="secondary">
                        Anyone can create a Spark token with any name. Sending tokens isn't supported yet.
                      </Text>
                    </View>
                  </Card>
                </>
              ) : null}

              <SectionLabel>Activity</SectionLabel>
              {overview.transfers.length === 0 ? (
                <EmptyState title="No payments yet" subtitle="Payments you send and receive show up here." />
              ) : (
                <Card>
                  <View style={{ gap: 14 }}>
                    {overview.transfers.map((t) => {
                      const text = describeSparkTransfer(t);
                      const received = t.direction === 'incoming';
                      return (
                        <View
                          key={`${t.direction}-${t.id}`}
                          accessible
                          accessibilityLabel={`${text.title}, ${formatSats(t.amountSats)}, ${text.status}, ${formatTimeAgo(t.createdAt)}`}
                          style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text variant="bodyStrong">{text.title}</Text>
                            <Text variant="caption" tone={t.status === 'failed' ? 'danger' : 'secondary'}>
                              {t.status === 'completed' ? '' : `${text.status} · `}
                              {formatTimeAgo(t.createdAt)}
                              {t.feeSats > 0n ? ` · fee ${formatSats(t.feeSats)}` : ''}
                            </Text>
                          </View>
                          <Text
                            variant="amount"
                            tone={t.status === 'failed' ? 'secondary' : received ? 'success' : 'primary'}
                          >
                            {received ? '+' : '−'} {formatSats(t.amountSats)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </Card>
              )}

              <Card>
                <TextButton
                  label={showAdvanced ? 'Hide recovery details' : 'Recovery details'}
                  expanded={showAdvanced}
                  onPress={() => setShowAdvanced((v) => !v)}
                />
                {showAdvanced ? (
                  <View style={{ gap: 10, paddingTop: 6 }}>
                    <KeyValueRow
                      label="Exit transactions"
                      kind="text"
                      value={
                        overview.exitKitSavedAt === null
                          ? 'None yet'
                          : `Saved ${formatTimeAgo(overview.exitKitSavedAt).toLowerCase()}`
                      }
                      tone="muted"
                    />
                    <KeyValueRow
                      label="Connected to"
                      kind="text"
                      value={spark.controller?.endpoint ?? ''}
                      tone="muted"
                    />
                    <Text variant="caption" tone="secondary">
                      If Spark's operators ever disappear, pre-signed transactions can move your balance back
                      to Bitcoin without them. For now they are kept only while the app is open.
                    </Text>
                  </View>
                ) : null}
              </Card>
            </>
          ) : null}
        </ScrollView>

        <BottomSheet visible={offer !== null} title="Claim deposit" onClose={() => setOffer(null)}>
          {offer ? (
            <>
              <Card muted>
                <View style={{ gap: 10 }}>
                  {offerDeposit != null ? (
                    <>
                      <KeyValueRow label="Deposit" value={formatSats(offerDeposit)} />
                      <KeyValueRow label="Claim fee" value={formatSats(offerDeposit - offer.creditSats)} />
                    </>
                  ) : null}
                  <KeyValueRow label="You'll receive" value={formatSats(offer.creditSats)} />
                  <KeyValueRow
                    label="Transaction"
                    value={shortenMiddle(offer.txid, 8, 8)}
                    kind="code"
                    tone="muted"
                  />
                </View>
              </Card>
              {offerDeposit == null ? (
                <Text variant="caption" tone="secondary">
                  This is what's left after the fee for moving the deposit into Spark.
                </Text>
              ) : null}
              <Button
                label={busy === 'claim' ? 'Claiming…' : `Claim ${formatSats(offer.creditSats)}`}
                fullWidth
                disabled={busy !== null}
                onPress={() =>
                  void run('claim', () => spark.claimDeposit(offer)).finally(() => setOffer(null))
                }
              />
              <Button label="Not Now" variant="ghost" fullWidth onPress={() => setOffer(null)} />
            </>
          ) : null}
        </BottomSheet>

        <BottomSheet visible={checking !== null} title="Check this payment" onClose={() => setChecking(null)}>
          {checking ? (
            <>
              <Card muted>
                <View style={{ gap: 10 }}>
                  <KeyValueRow label="Amount" value={formatSats(checking.amountSats)} />
                  <KeyValueRow label="To" value={shortenMiddle(checking.target, 12, 8)} kind="code" tone="muted" />
                  <KeyValueRow label="Started" value={formatTimeAgo(checking.createdAt)} kind="text" tone="muted" />
                </View>
              </Card>
              <Text variant="bodySmall" tone="secondary">
                {checking.canRetry
                  ? 'Spark never answered, so this may or may not have gone through. Finishing it is safe: it can only be paid once.'
                  : "Spark never answered, so this withdrawal may or may not have gone through. Look for it in Activity and at the receiving address before you pay again."}
              </Text>
              {checking.canRetry ? (
                <Button
                  label={busy === 'retry' ? 'Finishing…' : 'Finish Payment'}
                  fullWidth
                  disabled={busy !== null}
                  onPress={() =>
                    void run('retry', () => spark.retryPayment(checking.id)).finally(() => setChecking(null))
                  }
                />
              ) : (
                <Button
                  label="I've Checked, Dismiss"
                  fullWidth
                  disabled={busy !== null}
                  onPress={() =>
                    void run('dismiss', () => spark.dismissPayment(checking.id)).finally(() => setChecking(null))
                  }
                />
              )}
              <Button label="Close" variant="ghost" fullWidth onPress={() => setChecking(null)} />
            </>
          ) : null}
        </BottomSheet>
      </View>
    </ScreenTransition>
  );
}
