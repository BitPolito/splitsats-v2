import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Pattern, Rect, Stop } from 'react-native-svg';
import { BitPolitoBIcon, BitPolitoPictogram } from '../icons/BitPolitoLogos.js';
import { Button } from '../primitives/Button.js';
import { shadowToStyle, useTheme } from '../theme-contract/context.js';

export interface HeroAssetChip {
  label: string;
  tone?: 'neutral' | 'danger';
}

export interface BalanceHeaderProps {
  eyebrow?: string;
  primaryValue?: string;
  primaryUnit?: string;
  subtitle?: string;
  toggleLabel?: string;
  onPressToggle?: () => void;
  assetChips?: readonly HeroAssetChip[];
  watermark?: 'pictogram' | 'b-icon';
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

/**
 * Modular hero balance card supporting:
 * - Themed SVG gradient (`heroStart` -> `heroEnd`) + optional `heroBorder`
 * - Switchable background texture (`dots` | `scanlines` | `grid` | `none`)
 * - Optional HUD corner reticles (`surfaceStyle.cornerBrackets`)
 * - Official BitPolito SVG watermark
 */
export function BalanceHeader({
  eyebrow = 'Balance',
  primaryValue = '0',
  primaryUnit = 'sats',
  subtitle,
  toggleLabel,
  onPressToggle,
  assetChips = [],
  watermark = 'pictogram',
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: BalanceHeaderProps) {
  const { theme } = useTheme();
  const hasBorder = theme.colors.heroBorder !== 'transparent';
  const isStealth = theme.surfaceStyle.stealthHero;
  const pattern = theme.surfaceStyle.heroPattern;

  return (
    <View
      style={[
        {
          borderRadius: theme.radii.lg,
          overflow: 'hidden',
          padding: theme.spacing.lg,
          backgroundColor: theme.colors.heroStart,
          borderWidth: hasBorder ? 1 : 0,
          borderColor: theme.colors.heroBorder,
        },
        shadowToStyle(theme.shadows.hero),
      ]}
    >
      {/* Themed SVG Gradient + Switchable Pattern Overlay (dots | scanlines | grid) */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <LinearGradient id="heroGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={theme.colors.heroStart} />
            <Stop offset="100%" stopColor={theme.colors.heroEnd} />
          </LinearGradient>
          {pattern === 'dots' ? (
            <Pattern id="heroTex" width="8" height="8" patternUnits="userSpaceOnUse">
              <Circle cx="2" cy="2" r="1" fill={theme.surfaceStyle.heroPatternColor} />
            </Pattern>
          ) : null}
          {pattern === 'scanlines' ? (
            <Pattern id="heroTex" width="4" height="4" patternUnits="userSpaceOnUse">
              <Rect width="4" height="1" fill={theme.surfaceStyle.heroPatternColor} />
            </Pattern>
          ) : null}
          {pattern === 'grid' ? (
            <Pattern id="heroTex" width="14" height="14" patternUnits="userSpaceOnUse">
              <Line
                x1="0"
                y1="0"
                x2="14"
                y2="0"
                stroke={theme.surfaceStyle.heroPatternColor}
                strokeWidth="1"
              />
              <Line
                x1="0"
                y1="0"
                x2="0"
                y2="14"
                stroke={theme.surfaceStyle.heroPatternColor}
                strokeWidth="1"
              />
            </Pattern>
          ) : null}
        </Defs>
        <Rect width="100%" height="100%" fill="url(#heroGrad)" />
        {pattern !== 'none' ? <Rect width="100%" height="100%" fill="url(#heroTex)" /> : null}
      </Svg>

      {/* Optional Tactical HUD Corner Reticles (┌ ┐ └ ┘) */}
      {theme.surfaceStyle.cornerBrackets ? (
        <>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: 10,
              height: 10,
              borderTopWidth: 2,
              borderLeftWidth: 2,
              borderColor: theme.colors.accent,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: 10,
              height: 10,
              borderTopWidth: 2,
              borderRightWidth: 2,
              borderColor: theme.colors.accent,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: 10,
              height: 10,
              borderBottomWidth: 2,
              borderLeftWidth: 2,
              borderColor: theme.colors.accent,
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              width: 10,
              height: 10,
              borderBottomWidth: 2,
              borderRightWidth: 2,
              borderColor: theme.colors.accent,
            }}
          />
        </>
      ) : null}

      {/* Official BitPolito SVG Watermark */}
      <View pointerEvents="none" style={{ position: 'absolute', right: -12, bottom: -14 }}>
        {watermark === 'pictogram' ? (
          <BitPolitoPictogram
            size={136}
            color={isStealth ? theme.colors.accent : theme.colors.heroText}
            opacity={theme.surfaceStyle.heroWatermarkOpacity}
          />
        ) : (
          <BitPolitoBIcon
            size={104}
            color={isStealth ? theme.colors.accent : theme.colors.heroText}
            opacity={theme.surfaceStyle.heroWatermarkOpacity}
          />
        )}
      </View>

      {/* Foreground Content */}
      <View style={{ gap: 14 }}>
        <View
          style={{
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
              color: theme.colors.heroTextMuted,
            }}
          >
            {eyebrow}
          </Text>
          {toggleLabel && onPressToggle ? (
            <Pressable
              onPress={onPressToggle}
              hitSlop={8}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: theme.radii.sm,
                backgroundColor: theme.colors.heroOverlaySurface,
                borderWidth: isStealth ? 1 : 0,
                borderColor: theme.colors.heroOverlayBorder,
              }}
            >
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilyMono,
                  fontSize: 12,
                  fontWeight: '600',
                  color: isStealth ? theme.colors.accent : theme.colors.heroText,
                }}
              >
                {toggleLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable onPress={onPressToggle} disabled={!onPressToggle}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyDisplay,
                fontSize: 30,
                fontWeight: '800',
                color: theme.colors.heroText,
                fontVariant: ['tabular-nums'],
              }}
            >
              {primaryValue}
            </Text>
            {primaryUnit ? (
              <Text
                style={{
                  fontFamily: theme.typography.fontFamilySans,
                  fontSize: 15,
                  fontWeight: '600',
                  color: isStealth ? theme.colors.accent : theme.colors.heroTextMuted,
                }}
              >
                {primaryUnit}
              </Text>
            ) : null}
          </View>

          {subtitle ? (
            <Text
              style={{
                fontFamily: theme.typography.fontFamilyMono,
                fontSize: 12,
                color: theme.colors.heroTextMuted,
                marginTop: 6,
              }}
            >
              {subtitle}
            </Text>
          ) : null}

          {assetChips.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {assetChips.map((chip) => {
                const isDanger = chip.tone === 'danger';
                return (
                  <View
                    key={chip.label}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: theme.radii.xs,
                      backgroundColor: isDanger
                        ? isStealth
                          ? theme.colors.dangerBg
                          : theme.colors.danger
                        : theme.colors.heroOverlaySurface,
                      borderWidth: isStealth ? 1 : 0,
                      borderColor: isDanger ? theme.colors.danger : theme.colors.accent,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: theme.typography.fontFamilyMono,
                        fontSize: 12,
                        fontWeight: '600',
                        color: isDanger
                          ? isStealth
                            ? theme.colors.danger
                            : theme.colors.heroText
                          : isStealth
                            ? theme.colors.accent
                            : theme.colors.heroText,
                      }}
                    >
                      {chip.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
        </Pressable>

        {primaryActionLabel || secondaryActionLabel ? (
          <View style={{ flexDirection: 'row', gap: 10, paddingTop: 2 }}>
            {primaryActionLabel ? (
              <Button
                label={primaryActionLabel}
                variant="heroLight"
                {...(onPrimaryAction ? { onPress: onPrimaryAction } : {})}
                style={{ flex: 1 }}
              />
            ) : null}
            {secondaryActionLabel ? (
              <Button
                label={secondaryActionLabel}
                variant="heroGhost"
                {...(onSecondaryAction ? { onPress: onSecondaryAction } : {})}
                style={{ flex: 1 }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
