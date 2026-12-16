import React from 'react';
import { Text, View } from 'react-native';
import { GroupGlyph, type GroupGlyphName } from '../icons/NavIcons.js';
import { Button } from '../primitives/Button.js';
import { Card } from '../primitives/Card.js';
import { useTheme } from '../theme-contract/context.js';
import type { UiProtocolId } from '../theme-contract/index.js';
import { ProtocolBadge } from './ProtocolBadge.js';

export interface GroupCardProps {
  name?: string;
  metaText?: string;
  glyph?: GroupGlyphName;
  balanceLabel?: string;
  balanceSubLabel?: string;
  balanceTone?: 'positive' | 'negative' | 'settled';
  memberInitials?: readonly string[];
  extraMemberCount?: number;
  protocols?: readonly UiProtocolId[];
  onPress?: () => void;
  onPressQuickPay?: () => void;
}

/** Modular group summary card with consistent tap-to-open and optional >=44pt quick Pay action. */
export function GroupCard({
  name = 'Untitled Group',
  metaText = '0 members · 0 splits',
  glyph = 'coffee',
  balanceLabel = 'Settled',
  balanceSubLabel = '',
  balanceTone = 'settled',
  memberInitials = [],
  extraMemberCount = 0,
  protocols = [],
  onPress,
  onPressQuickPay,
}: GroupCardProps) {
  const { theme } = useTheme();

  const iconPalette =
    balanceTone === 'negative'
      ? { bg: theme.colors.dangerBg, fg: theme.colors.danger }
      : balanceTone === 'settled'
        ? { bg: theme.colors.successBg, fg: theme.colors.success }
        : { bg: theme.colors.surfaceElevated, fg: theme.colors.accent };

  const amountColor =
    balanceTone === 'positive'
      ? theme.colors.success
      : balanceTone === 'negative'
        ? theme.colors.danger
        : theme.colors.success;

  return (
    <Card {...(onPress ? { onPress } : {})}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: theme.radii.sm,
              backgroundColor: iconPalette.bg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GroupGlyph
              glyph={glyph}
              size={18}
              color={iconPalette.fg}
              cutoutColor={theme.colors.surface}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: theme.typography.fontFamilyDisplay,
                fontSize: 15,
                fontWeight: '700',
                color: theme.colors.textPrimary,
              }}
            >
              {name}
            </Text>
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                color: theme.colors.textSecondary,
                marginTop: 2,
              }}
            >
              {metaText}
            </Text>
          </View>
        </View>

        {balanceTone === 'settled' ? (
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: theme.radii.sm,
              backgroundColor: theme.colors.successBg,
            }}
          >
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                fontWeight: '700',
                color: theme.colors.success,
              }}
            >
              {balanceLabel}
            </Text>
          </View>
        ) : (
          <View style={{ alignItems: 'flex-end' }}>
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyMono,
                fontSize: 14,
                fontWeight: '700',
                color: amountColor,
                fontVariant: ['tabular-nums'],
              }}
            >
              {balanceLabel}
            </Text>
            <Text
              style={{
                fontFamily: theme.typography.fontFamilySans,
                fontSize: 12,
                color: theme.colors.textSecondary,
                marginTop: 2,
              }}
            >
              {balanceSubLabel}
            </Text>
          </View>
        )}
      </View>

      {protocols.length > 0 || onPressQuickPay ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 14,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            gap: 8,
          }}
        >
          {onPressQuickPay ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                {protocols.map((p) => (
                  <ProtocolBadge key={p} protocol={p} />
                ))}
              </View>
              <Button label="Pay" variant="primary" onPress={onPressQuickPay} />
            </>
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {memberInitials.map((initials, idx) => (
                  <View
                    key={`${initials}-${idx}`}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: theme.radii.xs,
                      backgroundColor:
                        idx === 0 ? theme.colors.accent : theme.colors.surfaceElevated,
                      borderWidth: 2,
                      borderColor: theme.colors.surface,
                      marginLeft: idx === 0 ? 0 : -6,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 10,
                        fontWeight: '700',
                        color: idx === 0 ? theme.colors.accentContrast : theme.colors.accent,
                      }}
                    >
                      {initials}
                    </Text>
                  </View>
                ))}
                {extraMemberCount > 0 ? (
                  <View
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: theme.radii.xs,
                      backgroundColor: theme.colors.surfaceMuted,
                      borderWidth: 2,
                      borderColor: theme.colors.surface,
                      marginLeft: -6,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 10,
                        fontWeight: '600',
                        color: theme.colors.textSecondary,
                      }}
                    >
                      +{extraMemberCount}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', gap: 6 }}>
                {protocols.map((p) => (
                  <ProtocolBadge key={p} protocol={p} />
                ))}
              </View>
            </>
          )}
        </View>
      ) : null}
    </Card>
  );
}
