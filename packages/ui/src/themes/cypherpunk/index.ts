import type { ThemeContract } from '../../theme-contract/index.js';
import { DEFAULT_TYPE_SCALE, FONT_STACKS } from '../../theme-contract/typography.js';

/**
 * Cypherpunk Terminal — Stealth Phosphor
 *
 * Deep obsidian-green carbon (#050706), high-legibility bone-white text (#E8F1EC),
 * Phosphor Green (#00E676) signal frames & CTAs, CRT scanlines, tactical HUD corner
 * reticles, smoked wireframe protocol badges, and Bitcoin Amber (#F7931A) alerts.
 */
export const cypherpunkTheme: ThemeContract = {
  id: 'cypherpunk',
  name: 'Cypherpunk Terminal',
  description: 'Stealth phosphor PGP hardware terminal with CRT scanlines & HUD corner reticles',
  mode: 'dark',
  colors: {
    background: '#050706',
    surface: '#0B100D',
    surfaceMuted: '#101813',
    surfaceElevated: '#0D2116',
    textPrimary: '#E8F1EC',
    textSecondary: '#738C7E',
    accent: '#00E676',
    accentSecondary: '#00C853',
    accentContrast: '#04120A',
    brandMarkBg: '#0B100D',
    brandMarkFg: '#00E676',
    brandMarkBorder: '#00E676',
    heroStart: '#09120D',
    heroEnd: '#0E1C14',
    heroBorder: '#00E676',
    heroText: '#E8F1EC',
    heroTextMuted: '#738C7E',
    heroOverlaySurface: 'rgba(0, 230, 118, 0.10)',
    heroOverlayBorder: '#00E676',
    heroPrimaryBtnBg: '#00E676',
    heroPrimaryBtnFg: '#04120A',
    heroSecondaryBtnBg: 'transparent',
    heroSecondaryBtnFg: '#00E676',
    heroSecondaryBtnBorder: '#00E676',
    success: '#00E676',
    successBg: 'rgba(0, 230, 118, 0.10)',
    warning: '#F7931A',
    warningBg: 'rgba(247, 147, 26, 0.11)',
    danger: '#FF4D5E',
    dangerBg: 'rgba(255, 77, 94, 0.11)',
    border: '#1B2921',
    dockSurface: 'rgba(9, 13, 11, 0.96)',
    dockBorder: '#1B2921',
    modalBackdrop: 'rgba(0, 0, 0, 0.80)',
    protocols: {
      ark: { fg: '#C4B5FD', bg: '#141020', border: '#4C3680' },
      spark: { fg: '#67E8F9', bg: '#0A1A20', border: '#1E5B6B' },
      lightning: { fg: '#FDE047', bg: '#1D1A08', border: '#6B5C12' },
      liquid: { fg: '#5EEAD4', bg: '#091D1A', border: '#1B5E54' },
      rgb: { fg: '#F9A8D4', bg: '#1F0E19', border: '#6E2750' },
    },
  },
  radii: { xs: 0, sm: 0, md: 2, lg: 2, xl: 4, full: 2 },
  borders: { cardWidth: 1, activeWidth: 2 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 20, xl: 28 },
  typography: {
    fontFamilySans: FONT_STACKS.mono,
    fontFamilyDisplay: FONT_STACKS.mono,
    fontFamilyMono: FONT_STACKS.mono,
    scale: DEFAULT_TYPE_SCALE,
  },
  shadows: {
    card: { color: '#000000', offsetX: 0, offsetY: 2, opacity: 0.25, radius: 6, elevation: 1 },
    hero: { color: '#00E676', offsetX: 0, offsetY: 0, opacity: 0.22, radius: 18, elevation: 4 },
    dock: { color: '#000000', offsetX: 0, offsetY: 8, opacity: 0.55, radius: 14, elevation: 10 },
    primaryButton: { color: '#00E676', offsetX: 0, offsetY: 2, opacity: 0.24, radius: 10, elevation: 2 },
  },
  surfaceStyle: {
    stealthHero: true,
    heroPattern: 'scanlines',
    heroPatternColor: 'rgba(255, 255, 255, 0.05)',
    cornerBrackets: true,
    squareStatusLeds: true,
    activeDockBorder: true,
    heroWatermarkOpacity: 0.06,
  },
};
