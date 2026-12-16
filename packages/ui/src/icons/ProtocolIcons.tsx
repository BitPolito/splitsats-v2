import React from 'react';
import Svg, { Rect } from 'react-native-svg';
import type { UiProtocolId } from '../theme-contract/index.js';

export interface ProtocolIconProps {
  protocol: UiProtocolId;
  size?: number;
  color: string;
}

/** Crisp 12x12 pixel-grid glyphs for all 5 Bitcoin payment protocols. */
export function ProtocolIcon({ protocol, size = 14, color }: ProtocolIconProps) {
  switch (protocol) {
    case 'ark':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="5" y="1" width="2" height="2" fill={color} />
          <Rect x="3" y="3" width="2" height="2" fill={color} />
          <Rect x="7" y="3" width="2" height="2" fill={color} />
          <Rect x="2" y="5" width="8" height="2" fill={color} />
          <Rect x="2" y="7" width="2" height="4" fill={color} />
          <Rect x="8" y="7" width="2" height="4" fill={color} />
        </Svg>
      );
    case 'spark':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="5" y="1" width="2" height="3" fill={color} />
          <Rect x="5" y="8" width="2" height="3" fill={color} />
          <Rect x="1" y="5" width="3" height="2" fill={color} />
          <Rect x="8" y="5" width="3" height="2" fill={color} />
          <Rect x="4" y="4" width="4" height="4" fill={color} />
        </Svg>
      );
    case 'lightning':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="6" y="1" width="3" height="2" fill={color} />
          <Rect x="4" y="3" width="3" height="2" fill={color} />
          <Rect x="2" y="5" width="8" height="2" fill={color} />
          <Rect x="5" y="7" width="3" height="2" fill={color} />
          <Rect x="3" y="9" width="3" height="2" fill={color} />
        </Svg>
      );
    case 'liquid':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="5" y="1" width="2" height="2" fill={color} />
          <Rect x="4" y="3" width="4" height="2" fill={color} />
          <Rect x="3" y="5" width="6" height="4" fill={color} />
          <Rect x="4" y="9" width="4" height="2" fill={color} />
        </Svg>
      );
    case 'rgb':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="2" y="2" width="3" height="3" fill={color} />
          <Rect x="7" y="2" width="3" height="3" fill={color} />
          <Rect x="4" y="5" width="4" height="2" fill={color} />
          <Rect x="2" y="7" width="3" height="3" fill={color} />
          <Rect x="7" y="7" width="3" height="3" fill={color} />
        </Svg>
      );
  }
}
