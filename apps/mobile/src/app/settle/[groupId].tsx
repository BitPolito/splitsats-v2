import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  formatAssetAmount,
  formatBigIntGrouped,
  formatMinorCurrency,
  formatSats,
  useSettleFlow,
} from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  HealthBanner,
  ScreenTransition,
  SettleSheet,
  StackScreenHeader,
  type SettleRouteDisplayItem,
  useTheme,
} from '@splitsats/ui';

/**
 * Cross-Protocol Settlement Checkout Screen (Bottom Dock Hidden).
 * Enforces source-rail affordability checks, progressive disclosure, and offline double-pay lock.
 */
export default function SettleDebtScreen() {
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const {
    debt,
    routes,
    selectedRouteId,
    selectedRoute,
    selectRoute,
    status,
    techExpanded,
    toggleTechExpanded,
    confirmPayment,
    quoteExpiresLabel,
  } = useSettleFlow(groupId);

  const routeDisplayItems: SettleRouteDisplayItem[] = routes.map((r) => ({
    id: r.id,
    title: r.title,
    feeLabel: r.estimatedFee === 0n ? 'Free (0 sats)' : `~${formatSats(r.estimatedFee)}`,
    feeTone: r.estimatedFee === 0n ? 'free' : 'standard',
    sourceProtocol: r.sourceProtocol,
    ...(r.bridgeProtocol ? { bridgeProtocol: r.bridgeProtocol } : {}),
    targetProtocol: r.targetProtocol,
    etaLabel: r.etaLabel,
    availableBalanceLabel: formatAssetAmount(r.asset, r.availableSpendable),
    isAffordable: r.isAffordable,
    ...(r.shortfall > 0n
      ? { shortfallLabel: `Need ${formatBigIntGrouped(r.shortfall)} more` }
      : {}),
    technicalSummary: r.technicalSummary,
    proofSummary: r.proofSummary,
  }));

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Settle Debt"
          subtitle={
            status === 'settled'
              ? 'Payment complete'
              : status === 'receipt-sync-pending'
                ? 'Paid · Receipt queued locally'
                : quoteExpiresLabel
                  ? `Quote expires in ${quoteExpiresLabel}`
                  : 'No open debt selected'
          }
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 136,
            gap: 14,
          }}
        >
          {status === 'receipt-sync-pending' ? (
            <Card>
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: theme.colors.textPrimary }}>
                  Paid! Syncing Receipt…
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: theme.colors.textSecondary,
                    textAlign: 'center',
                    lineHeight: 20,
                  }}
                >
                  Your payment succeeded. Because Nostr relays are offline, your signed settlement
                  proof is queued locally and will auto-publish when reconnected.
                </Text>
                <HealthBanner
                  tone="success"
                  title="Double-pay protection active"
                  subtitle="This debt is locked locally so you cannot pay twice."
                />
                <Button
                  label="Back to Activity"
                  variant="primary"
                  fullWidth
                  onPress={() => router.replace('/(tabs)/activity')}
                />
              </View>
            </Card>
          ) : status === 'settled' ? (
            <Card>
              <View style={{ alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: theme.colors.success }}>
                  Debt Settled!
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: theme.colors.textSecondary,
                    textAlign: 'center',
                    lineHeight: 20,
                  }}
                >
                  Payment confirmed and cryptographic receipt published to the encrypted group
                  ledger.
                </Text>
                <Button
                  label="Back to Groups"
                  variant="primary"
                  fullWidth
                  onPress={() => router.replace('/(tabs)')}
                />
              </View>
            </Card>
          ) : debt ? (
            <>
              <View style={{ alignItems: 'center', paddingVertical: 8, gap: 6 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderRadius: theme.radii.sm,
                    backgroundColor: theme.colors.surfaceElevated,
                  }}
                >
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : 999,
                      backgroundColor: theme.colors.accent,
                    }}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.accent }}>
                    Best route · Self-custodial
                  </Text>
                </View>

                <Text
                  style={{
                    fontFamily: theme.typography.fontFamilyDisplay,
                    fontSize: 32,
                    fontWeight: '800',
                    color: theme.colors.textPrimary,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {formatAssetAmount(debt.asset, debt.amount)}
                </Text>
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  ≈ {formatMinorCurrency(debt.fiatMinorEstimate, '€')} (
                  {debt.rateMode === 'locked' ? 'Fixed rate' : 'Tracks BTC'}) · Paying {debt.toName}
                </Text>
              </View>

              <SettleSheet
                routes={routeDisplayItems}
                selectedRouteId={selectedRouteId}
                onSelectRoute={selectRoute}
                techExpanded={techExpanded}
                onToggleTech={toggleTechExpanded}
                onPressExternalFallback={() => router.back()}
              />
            </>
          ) : (
            <EmptyState
              title="No open debts to settle"
              subtitle="Once you owe someone in a group, cross-protocol settlement quotes will appear here."
              actionLabel="Back to Groups"
              onPressAction={() => router.back()}
            />
          )}
        </ScrollView>

        {debt && (status === 'ready' || status === 'sending') ? (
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
              label={
                status === 'sending'
                  ? 'Authorizing with Biometrics…'
                  : `Confirm & Pay ${formatAssetAmount(debt.asset, debt.amount)} (${
                      selectedRoute?.estimatedFee === 0n
                        ? '0 sat fee'
                        : `~${formatSats(selectedRoute?.estimatedFee ?? 0n)} fee`
                    })`
              }
              variant="primary"
              fullWidth
              disabled={!selectedRoute?.isAffordable || status === 'sending'}
              onPress={confirmPayment}
            />
          </View>
        ) : null}
      </View>
    </ScreenTransition>
  );
}
