import React from 'react';
import Svg, { Rect } from 'react-native-svg';

export type NavIconName = 'groups' | 'activity' | 'wallet' | 'settings';
export type GroupGlyphName = 'pizza' | 'trip' | 'coffee';

export interface NavIconProps {
  name: NavIconName;
  size?: number;
  color: string;
  cutoutColor: string;
}

/** Crisp 16x16 pixel-grid icons for the 4 root navigation tabs. */
export function NavIcon({ name, size = 18, color, cutoutColor }: NavIconProps) {
  switch (name) {
    case 'groups':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <Rect x="2" y="2" width="5" height="5" fill={color} />
          <Rect x="9" y="2" width="5" height="5" fill={color} />
          <Rect x="2" y="9" width="5" height="5" fill={color} />
          <Rect x="9" y="9" width="5" height="5" fill={color} />
        </Svg>
      );
    case 'activity':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <Rect x="7" y="1" width="4" height="2" fill={color} />
          <Rect x="5" y="3" width="4" height="2" fill={color} />
          <Rect x="3" y="5" width="9" height="2" fill={color} />
          <Rect x="7" y="7" width="4" height="2" fill={color} />
          <Rect x="5" y="9" width="4" height="2" fill={color} />
          <Rect x="3" y="11" width="4" height="2" fill={color} />
        </Svg>
      );
    case 'wallet':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <Rect x="2" y="3" width="12" height="10" fill={color} />
          <Rect x="10" y="7" width="3" height="2" fill={cutoutColor} />
        </Svg>
      );
    case 'settings':
      return (
        <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <Rect x="6" y="2" width="4" height="2" fill={color} />
          <Rect x="6" y="12" width="4" height="2" fill={color} />
          <Rect x="2" y="6" width="2" height="4" fill={color} />
          <Rect x="12" y="6" width="2" height="4" fill={color} />
          <Rect x="4" y="4" width="8" height="8" fill={color} />
          <Rect x="6" y="6" width="4" height="4" fill={cutoutColor} />
        </Svg>
      );
  }
}

export interface GroupGlyphProps {
  glyph: GroupGlyphName;
  size?: number;
  color: string;
  cutoutColor: string;
}

export function GroupGlyph({ glyph, size = 18, color, cutoutColor }: GroupGlyphProps) {
  switch (glyph) {
    case 'pizza':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="5" y="1" width="2" height="2" fill={color} />
          <Rect x="4" y="3" width="4" height="2" fill={color} />
          <Rect x="3" y="5" width="6" height="2" fill={color} />
          <Rect x="2" y="7" width="8" height="2" fill={color} />
          <Rect x="1" y="9" width="10" height="2" fill={color} />
        </Svg>
      );
    case 'trip':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="2" y="4" width="8" height="6" fill={color} />
          <Rect x="4" y="2" width="4" height="2" fill={color} />
          <Rect x="4" y="6" width="4" height="2" fill={cutoutColor} />
        </Svg>
      );
    case 'coffee':
      return (
        <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
          <Rect x="2" y="6" width="2" height="2" fill={color} />
          <Rect x="4" y="8" width="2" height="2" fill={color} />
          <Rect x="6" y="6" width="2" height="2" fill={color} />
          <Rect x="8" y="4" width="2" height="2" fill={color} />
        </Svg>
      );
  }
}

export interface PixelQrGraphicProps {
  size?: number;
  seed?: string;
  primaryColor: string;
  inkColor: string;
  surfaceColor: string;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Crisp pixel-styled QR graphic primitive with deterministic per-seed data modules. */
export function PixelQrGraphic({
  size = 176,
  seed = 'splitsats',
  primaryColor,
  inkColor,
  surfaceColor,
}: PixelQrGraphicProps) {
  const baseHash = hashSeed(seed);
  const cells: Array<{ x: number; y: number; accent: boolean }> = [];

  for (let y = 0; y < 15; y += 1) {
    for (let x = 0; x < 15; x += 1) {
      const inTopLeft = x <= 5 && y <= 5;
      const inTopRight = x >= 9 && y <= 5;
      const inBottomLeft = x <= 5 && y >= 9;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      const bit = (baseHash ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;
      if (bit % 10 < 5) {
        const isCenter = x >= 6 && x <= 8 && y >= 6 && y <= 8;
        cells.push({ x, y, accent: isCenter });
      }
    }
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 15 15" fill="none">
      {/* 3 Fixed Finder Corners */}
      <Rect x="0" y="0" width="5" height="5" fill={primaryColor} />
      <Rect x="1" y="1" width="3" height="3" fill={surfaceColor} />
      <Rect x="2" y="2" width="1" height="1" fill={primaryColor} />

      <Rect x="10" y="0" width="5" height="5" fill={primaryColor} />
      <Rect x="11" y="1" width="3" height="3" fill={surfaceColor} />
      <Rect x="12" y="2" width="1" height="1" fill={primaryColor} />

      <Rect x="0" y="10" width="5" height="5" fill={primaryColor} />
      <Rect x="1" y="11" width="3" height="3" fill={surfaceColor} />
      <Rect x="2" y="12" width="1" height="1" fill={primaryColor} />

      {/* Deterministic Data Modules */}
      {cells.map((cell) => (
        <Rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width="1"
          height="1"
          fill={cell.accent ? primaryColor : inkColor}
        />
      ))}
    </Svg>
  );
}
