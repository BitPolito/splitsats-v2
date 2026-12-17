import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBalances } from '@splitsats/app-state';
import {
  Button,
  Card,
  EmptyState,
  PixelQrGraphic,
  ScreenTransition,
  StackScreenHeader,
  Text,
  type UiProtocolId,
  useTheme,
} from '@splitsats/ui';

const BTC_PROTOCOLS: readonly UiProtocolId[] = ['spark', 'ark', 'lightning'];
const USDT_PROTOCOLS: readonly UiProtocolId[] = ['liquid', 'rgb'];

/** Unified Self-Custodial Receive QR Modal Screen — only offers the user's enabled wallets. */
export default function ReceiveQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { wallets } = useBalances();

  const enabledIds = wallets.map((w) => w.protocol);
  const btcProtos = BTC_PROTOCOLS.filter((p) => enabledIds.includes(p));
  const usdtProtos = USDT_PROTOCOLS.filter((p) => enabledIds.includes(p));
  const assetTabs = (
    [
      ['BTC', 'Bitcoin (sats)', btcProtos],
      ['USDT', 'Stablecoins (USDT)', usdtProtos],
    ] as const
  ).filter(([, , protos]) => protos.length > 0);

  const [assetTab, setAssetTab] = useState<'BTC' | 'USDT'>(btcProtos.length > 0 ? 'BTC' : 'USDT');
  const [protocol, setProtocol] = useState<UiProtocolId>(enabledIds[0] ?? 'spark');

  const activeAsset = assetTabs.some(([key]) => key === assetTab)
    ? assetTab
    : (assetTabs[0]?.[0] ?? 'BTC');
  const availableProtos: readonly UiProtocolId[] = activeAsset === 'BTC' ? btcProtos : usdtProtos;

  const activeProtocol: UiProtocolId = availableProtos.includes(protocol)
    ? protocol
    : (availableProtos[0] ?? 'spark');

  const activeWallet = wallets.find((w) => w.protocol === activeProtocol);
  const receiveAddress = activeWallet?.receiveAddress ?? null;

  return (
    <ScreenTransition variant="modal" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Receive Funds"
          subtitle="Self-custodial unified address"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 32,
            gap: 14,
          }}
        >
          {wallets.length === 0 ? (
            <EmptyState
              title="No wallets turned on"
              subtitle="Turn on a wallet to get a receive address."
            />
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(assetTabs.length > 1 ? assetTabs : []).map(([key, label]) => {
              const active = activeAsset === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setAssetTab(key)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: theme.radii.sm,
                    backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                    borderWidth: active ? 0 : 1,
                    borderColor: theme.colors.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    variant="captionStrong"
                    style={{
                      color: active ? theme.colors.accentContrast : theme.colors.textSecondary,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {wallets.length === 0 ? null : (
            <Card>
              <View style={{ alignItems: 'center', gap: 16 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {availableProtos.map((p) => {
                    const active = activeProtocol === p;
                    return (
                      <Pressable
                        key={p}
                        onPress={() => setProtocol(p)}
                        style={{
                          minHeight: 44,
                          paddingHorizontal: 14,
                          borderRadius: theme.radii.sm,
                          borderWidth: 1,
                          borderColor: active ? theme.colors.accent : theme.colors.border,
                          backgroundColor: active
                            ? theme.colors.surfaceElevated
                            : theme.colors.surface,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          variant="captionStrong"
                          style={{
                            textTransform: 'capitalize',
                            color: active ? theme.colors.accentText : theme.colors.textSecondary,
                          }}
                        >
                          {p === 'rgb' ? 'RGB20' : p}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {activeProtocol === 'spark' ? (
                  <View style={{ width: '100%' }}>
                    <EmptyState
                      title="Receive with Spark"
                      subtitle="Get a Spark address, a Lightning invoice or a Bitcoin address."
                      actionLabel="Open Spark"
                      onPressAction={() => router.replace('/wallet/spark/receive')}
                    />
                  </View>
                ) : receiveAddress ? (
                  <>
                    <View
                      style={{
                        padding: 16,
                        borderRadius: theme.radii.lg,
                        borderWidth: 2,
                        borderColor: theme.colors.accent,
                        backgroundColor: theme.colors.surface,
                      }}
                    >
                      <PixelQrGraphic
                        size={184}
                        seed={receiveAddress}
                        primaryColor={theme.colors.accent}
                        inkColor={theme.colors.textPrimary}
                        surfaceColor={theme.colors.surface}
                      />
                    </View>

                    <View
                      style={{
                        width: '100%',
                        padding: 12,
                        borderRadius: theme.radii.sm,
                        backgroundColor: theme.colors.surfaceMuted,
                      }}
                    >
                      <Text variant="code" tone="secondary" align={'center'} numberOfLines={1}>
                        {receiveAddress}
                      </Text>
                    </View>

                    <Button
                      label="Copy Address"
                      variant="primary"
                      fullWidth
                      onPress={() => router.back()}
                    />
                  </>
                ) : (
                  <View style={{ width: '100%' }}>
                    <EmptyState
                      title={`No ${activeProtocol === 'rgb' ? 'RGB20' : activeProtocol.toUpperCase()} address yet`}
                      subtitle="Initialize your wallet seed and sync this protocol to generate a receive address."
                    />
                  </View>
                )}
              </View>
            </Card>
          )}
        </ScrollView>
      </View>
    </ScreenTransition>
  );
}
