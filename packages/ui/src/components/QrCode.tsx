import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { useTheme } from '../theme-contract/context.js';

export interface QrCodeProps {
  /** Payload to encode (address, invoice, URI). */
  value: string;
  size?: number;
  accessibilityLabel?: string;
}

/**
 * Scannable QR code. Always renders dark modules on a light plate (scanners struggle with
 * inverted codes), picking whichever of the theme's text/surface colors is darker as ink.
 */
export function QrCode({ value, size = 220, accessibilityLabel = 'QR code' }: QrCodeProps) {
  const { theme } = useTheme();
  const ink = theme.mode === 'light' ? theme.colors.textPrimary : theme.colors.background;
  const plate = theme.mode === 'light' ? theme.colors.surface : theme.colors.textPrimary;

  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    // Byte mode keeps mixed-case invoices intact; uppercase-only payloads still fit easily.
    qr.addData(value, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
      }
    }
    return { path: d, count: n };
  }, [value]);

  const total = count + 8; // 4-module quiet zone on each side
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size, borderRadius: theme.radii.sm, overflow: 'hidden' }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect x={0} y={0} width={total} height={total} fill={plate} />
        <Path d={path} fill={ink} />
      </Svg>
    </View>
  );
}
