import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useBalances,
  useReceiveRoutes,
  type ProtocolId,
  type ReceiveMethod,
} from '@splitsats/app-state';
import {
  BottomSheet,
  Card,
  EmptyState,
  ScreenTransition,
  SettingsRow,
  StackScreenHeader,
  Text,
  useTheme,
} from '@splitsats/ui';
import {
  METHOD_LABEL,
  METHOD_LONG_LABEL,
  arrivalNote,
  walletName,
} from '../../components/receive-copy.js';

/** Settings › Receiving — one wallet per receive method, and the order the user prefers to be paid. */
export default function ReceivingSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const { wallets } = useBalances();
  const { btcRoutes, usdtRoutes, priority, setPick, movePriority } = useReceiveRoutes();
  const [editing, setEditing] = useState<ReceiveMethod | null>(null);

  const titleOf = (p: ProtocolId) =>
    walletName(wallets.find((w) => w.protocol === p)?.title, METHOD_LABEL[p as ReceiveMethod] ?? p);
  const editRoute = btcRoutes.find((r) => r.method === editing) ?? null;
  const routeRows = [
    ...btcRoutes.map((r) => ({ route: r, label: METHOD_LONG_LABEL[r.method] })),
    ...usdtRoutes.map((r) => ({ route: r, label: `USDT on ${METHOD_LABEL[r.method]}` })),
  ];

  return (
    <ScreenTransition variant="push" style={{ backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <StackScreenHeader
          title="Receiving"
          subtitle="Where incoming payments land"
          onBack={() => router.back()}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + theme.spacing.xl,
            gap: 14,
          }}
        >
          {routeRows.length === 0 ? (
            <EmptyState
              title="No wallet can receive yet"
              subtitle="Turn on a wallet in Settings first."
            />
          ) : (
            <>
              <Text variant="label" tone="secondary" accessibilityRole="header">
                Where payments land
              </Text>
              <Text variant="bodySmall" tone="secondary">
                One wallet per method, so you never get two invoices or two addresses for the same
                thing.
              </Text>
              <Card padded={false}>
                {routeRows.map(({ route, label }, i) => {
                  const canChange = route.candidates.length > 1;
                  return (
                    <SettingsRow
                      key={`${route.asset}-${route.method}`}
                      title={label}
                      subtitle={titleOf(route.protocol)}
                      showDivider={i > 0}
                      {...(canChange
                        ? {
                            trailing: (
                              <Text variant="captionStrong" tone="accent">
                                Change
                              </Text>
                            ),
                            onPress: () => setEditing(route.method),
                          }
                        : {})}
                    />
                  );
                })}
              </Card>

              {priority.length > 1 ? (
                <>
                  <Text
                    variant="label"
                    tone="secondary"
                    accessibilityRole="header"
                    style={{ paddingTop: theme.spacing.sm }}
                  >
                    How you prefer to be paid
                  </Text>
                  <Text variant="bodySmall" tone="secondary">
                    When group sync arrives, people settling with you in SplitSats will use your
                    first choice they can send to.
                  </Text>
                  <Card padded={false}>
                    {priority.map((method, i) => (
                      <PriorityRow
                        key={method}
                        position={i + 1}
                        label={METHOD_LONG_LABEL[method]}
                        canUp={i > 0}
                        canDown={i < priority.length - 1}
                        showDivider={i > 0}
                        onUp={() => movePriority(method, -1)}
                        onDown={() => movePriority(method, 1)}
                      />
                    ))}
                  </Card>
                </>
              ) : null}
            </>
          )}
        </ScrollView>

        <BottomSheet
          visible={editRoute !== null}
          title={editRoute ? `${METHOD_LONG_LABEL[editRoute.method]} lands in` : ''}
          onClose={() => setEditing(null)}
        >
          <Card padded={false}>
            {editRoute?.candidates.map((c, i) => {
              const selected = c.protocol === editRoute.protocol;
              return (
                <SettingsRow
                  key={c.protocol}
                  title={titleOf(c.protocol)}
                  subtitle={arrivalNote(c.info)}
                  showDivider={i > 0}
                  trailing={
                    <Text variant="captionStrong" tone={selected ? 'accent' : 'secondary'}>
                      {selected ? 'Selected' : i === 0 ? 'Recommended' : ''}
                    </Text>
                  }
                  onPress={() => {
                    // Picking the recommended wallet clears the pick, so future defaults apply.
                    setPick(editRoute.method, i === 0 ? null : c.protocol);
                    setEditing(null);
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

function PriorityRow({
  position,
  label,
  canUp,
  canDown,
  showDivider,
  onUp,
  onDown,
}: {
  position: number;
  label: string;
  canUp: boolean;
  canDown: boolean;
  showDivider: boolean;
  onUp: () => void;
  onDown: () => void;
}) {
  const { theme } = useTheme();
  const arrow = (dir: 'up' | 'down', enabled: boolean, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={`Move ${label} ${dir}`}
      accessibilityState={{ disabled: !enabled }}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.sm,
        backgroundColor: pressed && enabled ? theme.colors.surfaceMuted : 'transparent',
        opacity: enabled ? 1 : 0.35,
      })}
    >
      <Text variant="bodyStrong" tone="secondary">
        {dir === 'up' ? '↑' : '↓'}
      </Text>
    </Pressable>
  );
  return (
    <View
      style={{
        minHeight: 52,
        paddingLeft: theme.spacing.md,
        paddingRight: theme.spacing.xs,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderTopWidth: showDivider ? 1 : 0,
        borderTopColor: theme.colors.border,
      }}
    >
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: theme.radii.full,
          backgroundColor: theme.colors.surfaceElevated,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="amount" tone="accent">
          {position}
        </Text>
      </View>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      {arrow('up', canUp, onUp)}
      {arrow('down', canDown, onDown)}
    </View>
  );
}
