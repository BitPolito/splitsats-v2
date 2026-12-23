import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import qrcode from 'qrcode-generator';
import { useTheme } from '../theme-contract/context.js';

export interface QrCodeProps {
  /** Text to encode (a payment URI or code). */
  value: string;
  /** Rendered width and height in points, quiet zone included. */
  size?: number;
  accessibilityLabel?: string;
}

/** Quiet zone around the code, in modules (QR spec minimum is 4; 2 works with the white frame). */
const QUIET_MODULES = 2;

/** Builds one SVG path for every dark module, so large codes stay a single native view. */
function qrPath(value: string): { path: string; count: number } {
  const qr = qrcode(0, 'M');
  qr.addData(value, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  let path = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) path += `M${c + QUIET_MODULES} ${r + QUIET_MODULES}h1v1h-1z`;
    }
  }
  return { path, count: count + QUIET_MODULES * 2 };
}

/** A real, scannable QR code: dark ink on a light ground in every theme. */
export function QrCode({ value, size = 224, accessibilityLabel = 'QR code' }: QrCodeProps) {
  const { theme } = useTheme();
  const { path, count } = useMemo(() => qrPath(value), [value]);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{
        width: size,
        height: size,
        backgroundColor: theme.colors.qrBackground,
        borderRadius: theme.radii.sm,
        overflow: 'hidden',
      }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
        <Path d={path} fill={theme.colors.qrInk} />
      </Svg>
    </View>
  );
}
