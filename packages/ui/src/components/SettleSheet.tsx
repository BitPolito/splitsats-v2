import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from '../primitives/Card.js';
import { useTheme } from '../theme-contract/context.js';
import type { UiProtocolId } from '../theme-contract/index.js';
import { ProtocolBadge } from './ProtocolBadge.js';

export interface SettleRouteDisplayItem {
  id: string;
  title: string;
  feeLabel: string;
  feeTone: 'free' | 'standard';
  sourceProtocol: UiProtocolId;
  bridgeProtocol?: UiProtocolId;
  targetProtocol: UiProtocolId;
  etaLabel: string;
  availableBalanceLabel: string;
  isAffordable: boolean;
  shortfallLabel?: string;
  technicalSummary: string;
  proofSummary: string;
}

export interface SettleSheetProps {
  routes?: readonly SettleRouteDisplayItem[];
  selectedRouteId?: string;
  onSelectRoute?: (routeId: string) => void;
  techExpanded?: boolean;
  onToggleTech?: () => void;
  emptyMessage?: string;
  onPressExternalFallback?: () => void;
}

/**
 * Pure presentational multi-protocol route selector featuring:
 * - Source rail spendable balance on every card
 * - Disabled unaffordable guard
 * - 2-tier progressive disclosure (plain English default + expandable Technical details)
 */
export function SettleSheet({
  routes = [],
  selectedRouteId = '',
  onSelectRoute,
  techExpanded = false,
  onToggleTech,
  emptyMessage = 'No settlement routes available yet.',
  onPressExternalFallback,
}: SettleSheetProps) {
  const { theme } = useTheme();
  const activeRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];

  if (routes.length === 0) {
    return (
      <Card>
        <Text
          style={{
            fontFamily: theme.typography.fontFamilySans,
            fontSize: 13,
            color: theme.colors.textSecondary,
            textAlign: 'center',
            paddingVertical: 8,
          }}
        >
          {emptyMessage}
        </Text>
      </Card>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {routes.map((route) => {
        const isSelected = route.id === selectedRouteId && route.isAffordable;
        if (!route.isAffordable) {
          return (
            <Card key={route.id} muted style={{ opacity: 0.65 }}>
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyDisplay,
                      fontSize: 14,
                      fontWeight: '600',
                      color: theme.colors.textSecondary,
                    }}
                  >
                    {route.title}
                  </Text>
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilySans,
                      fontSize: 12,
                      fontWeight: '700',
                      color: theme.colors.danger,
                    }}
                  >
                    Insufficient balance
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                    Available: {route.availableBalanceLabel}
                  </Text>
                  {route.shortfallLabel ? (
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        color: theme.colors.textSecondary,
                      }}
                    >
                      {route.shortfallLabel}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Card>
          );
        }

        return (
          <Card
            key={route.id}
            active={isSelected}
            onPress={() => onSelectRoute?.(route.id)}
          >
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {isSelected ? (
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: theme.surfaceStyle.squareStatusLeds ? 0 : 999,
                        backgroundColor: theme.colors.accent,
                      }}
                    />
                  ) : null}
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyDisplay,
                      fontSize: 14,
                      fontWeight: '700',
                      color: isSelected ? theme.colors.accent : theme.colors.textPrimary,
                    }}
                  >
                    {route.title}
                  </Text>
                </View>

                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: theme.radii.sm,
                    backgroundColor:
                      route.feeTone === 'free' ? theme.colors.successBg : theme.colors.surfaceMuted,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: theme.typography.fontFamilyMono,
                      fontSize: 12,
                      fontWeight: '700',
                      color:
                        route.feeTone === 'free'
                          ? theme.colors.success
                          : theme.colors.textSecondary,
                    }}
                  >
                    {route.feeLabel}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                <ProtocolBadge protocol={route.sourceProtocol} />
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>→</Text>
                {route.bridgeProtocol ? (
                  <>
                    <ProtocolBadge protocol={route.bridgeProtocol} />
                    <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>→</Text>
                  </>
                ) : null}
                <ProtocolBadge protocol={route.targetProtocol} />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: theme.colors.border,
                }}
              >
                <Text style={{ fontSize: 12, color: theme.colors.textSecondary }}>
                  Bal: {route.availableBalanceLabel}
                </Text>
                <Text
                  style={{
                    fontFamily: theme.typography.fontFamilyMono,
                    fontSize: 12,
                    fontWeight: '700',
                    color: isSelected ? theme.colors.success : theme.colors.textSecondary,
                  }}
                >
                  {route.etaLabel}
                </Text>
              </View>
            </View>
          </Card>
        );
      })}

      {/* 2-Tier Progressive Disclosure Accordion */}
      {activeRoute ? (
        <Card padded={false}>
          <Pressable
            onPress={onToggleTech}
            style={{
              minHeight: 44,
              paddingHorizontal: theme.spacing.md,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                fontWeight: '600',
                color: theme.colors.textSecondary,
              }}
            >
              Technical details (Protocol &amp; Proof)
            </Text>
            <Text style={{ fontSize: 14, color: theme.colors.textSecondary }}>
              {techExpanded ? '▴' : '▾'}
            </Text>
          </Pressable>

          {techExpanded ? (
            <View
              style={{
                paddingHorizontal: theme.spacing.md,
                paddingBottom: theme.spacing.md,
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
                gap: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 12,
                  color: theme.colors.textSecondary,
                }}
              >
                Route: {activeRoute.technicalSummary}
              </Text>
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 12,
                  color: theme.colors.textSecondary,
                }}
              >
                Proof: {activeRoute.proofSummary}
              </Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {onPressExternalFallback ? (
        <Pressable
          onPress={onPressExternalFallback}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text
            style={{
              fontFamily: theme.typography.fontFamilySans,
              fontSize: 12,
              fontWeight: '600',
              color: theme.colors.textSecondary,
              textDecorationLine: 'underline',
            }}
          >
            Already paid outside SplitSats? Mark settled
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
