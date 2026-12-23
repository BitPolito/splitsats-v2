/**
 * ThemeContract (@splitsats/ui)
 *
 * Strict semantic design tokens that every drop-in theme must implement.
 * Notice: ZERO imports from @splitsats/core, @splitsats/app-state, or any wallet SDK.
 * Components consume ONLY these semantic tokens so new themes drop in without editing components.
 */

import type { TypeScale } from './typography.js';

export * from './typography.js';

export type UiProtocolId = 'ark' | 'spark' | 'lightning' | 'liquid' | 'rgb';
export type HeroPatternStyle = 'dots' | 'scanlines' | 'grid' | 'none';

export interface ThemeProtocolColors {
  fg: string;
  bg: string;
  border: string;
}

export interface ThemeShadow {
  color: string;
  offsetX: number;
  offsetY: number;
  opacity: number;
  radius: number;
  elevation: number;
}

export interface ThemeContract {
  id: string;
  name: string;
  /** Compact name for pickers and summary rows (e.g. "PoliTo Light"). */
  shortName: string;
  /** Two-to-four word flavour line shown under the theme preview. */
  tagline: string;
  description: string;
  mode: 'light' | 'dark';
  colors: {
    background: string;
    surface: string;
    surfaceMuted: string;
    surfaceElevated: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    /** Accent for text and icons on surfaces; must reach 4.5:1 on surface, surfaceElevated and background. */
    accentText: string;
    accentSecondary: string;
    accentContrast: string;
    /** QR code modules. Scanners need dark ink on a light ground in every theme. */
    qrInk: string;
    /** QR code ground and quiet zone; always light. */
    qrBackground: string;
    brandMarkBg: string;
    brandMarkFg: string;
    brandMarkBorder: string;
    heroStart: string;
    heroEnd: string;
    heroBorder: string;
    heroText: string;
    heroTextMuted: string;
    heroOverlaySurface: string;
    heroOverlayBorder: string;
    heroPrimaryBtnBg: string;
    heroPrimaryBtnFg: string;
    heroSecondaryBtnBg: string;
    heroSecondaryBtnFg: string;
    heroSecondaryBtnBorder: string;
    success: string;
    successBg: string;
    warning: string;
    warningBg: string;
    danger: string;
    dangerBg: string;
    border: string;
    dockSurface: string;
    dockBorder: string;
    modalBackdrop: string;
    protocols: Record<UiProtocolId, ThemeProtocolColors>;
  };
  radii: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    full: number;
  };
  borders: {
    cardWidth: number;
    activeWidth: number;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  typography: {
    fontFamilySans: string;
    fontFamilyDisplay: string;
    fontFamilyMono: string;
    /** Size / weight / line-height per text variant; consumed by the <Text> primitive. */
    scale: TypeScale;
  };
  shadows: {
    card: ThemeShadow;
    hero: ThemeShadow;
    dock: ThemeShadow;
    primaryButton: ThemeShadow;
  };
  surfaceStyle: {
    stealthHero: boolean;
    heroPattern: HeroPatternStyle;
    heroPatternColor: string;
    cornerBrackets: boolean;
    squareStatusLeds: boolean;
    activeDockBorder: boolean;
    heroWatermarkOpacity: number;
  };
}
