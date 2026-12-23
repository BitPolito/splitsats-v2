import type { ThemeContract } from '../../theme-contract/index.js';
import { DEFAULT_TYPE_SCALE, FONT_STACKS } from '../../theme-contract/typography.js';

/**
 * PoliTo Dot-Matrix Luxury (Default Light Theme)
 *
 * Official BitPolito cobalt blue (#001CE0) + crisp alabaster white canvas,
 * subtle dot-matrix hero texture, WCAG AA patched protocol chips, and
 * modern flagship fintech hierarchy.
 */
export const politoDotMatrixLightTheme: ThemeContract = {
  id: 'polito-dotmatrix-light',
  name: 'PoliTo Dot-Matrix Light',
  shortName: 'PoliTo Light',
  tagline: 'Cobalt, dot-matrix',
  description: 'Modern BitPolito cobalt & alabaster light theme with subtle dot-matrix accents',
  mode: 'light',
  colors: {
    background: '#F7F8FC',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F4FB',
    surfaceElevated: '#EEF1FF',
    textPrimary: '#0F172A',
    textSecondary: '#526076', // WCAG AA ~5.9:1 on #F7F8FC
    accent: '#001CE0', // Official BitPolito cobalt
    accentText: '#001CE0',
    accentSecondary: '#1F3DFF',
    accentContrast: '#FFFFFF',
    qrInk: '#0F172A',
    qrBackground: '#FFFFFF',
    brandMarkBg: '#001CE0',
    brandMarkFg: '#FFFFFF',
    brandMarkBorder: 'transparent',
    heroStart: '#001CE0',
    heroEnd: '#1F3DFF',
    heroBorder: 'transparent',
    heroText: '#FFFFFF',
    heroTextMuted: 'rgba(255, 255, 255, 0.88)',
    heroOverlaySurface: 'rgba(255, 255, 255, 0.16)',
    heroOverlayBorder: 'rgba(255, 255, 255, 0.28)',
    heroPrimaryBtnBg: '#FFFFFF',
    heroPrimaryBtnFg: '#001CE0',
    heroSecondaryBtnBg: 'rgba(255, 255, 255, 0.16)',
    heroSecondaryBtnFg: '#FFFFFF',
    heroSecondaryBtnBorder: 'rgba(255, 255, 255, 0.28)',
    success: '#0E8A57',
    successBg: '#EAF8F1',
    warning: '#B45309',
    warningBg: '#FFF7E6',
    danger: '#C81E3A',
    dangerBg: '#FDF0F2',
    border: '#E6E9F4',
    dockSurface: 'rgba(255, 255, 255, 0.94)',
    dockBorder: 'rgba(0, 28, 224, 0.12)',
    modalBackdrop: 'rgba(15, 23, 42, 0.45)',
    protocols: {
      ark: { fg: '#6D28D9', bg: '#F4F0FF', border: '#DDD6FE' },
      spark: { fg: '#0369A1', bg: '#EDF8FF', border: '#BAE6FD' }, // WCAG AA ~5.5:1
      lightning: { fg: '#B45309', bg: '#FFF8E6', border: '#FDE68A' },
      liquid: { fg: '#0F766E', bg: '#EBFAF7', border: '#99F6E4' }, // WCAG AA ~5.2:1
      rgb: { fg: '#BE185D', bg: '#FDF0FF', border: '#FBCFE8' }, // WCAG AA ~5.6:1
    },
  },
  radii: { xs: 6, sm: 12, md: 14, lg: 20, xl: 24, full: 9999 },
  borders: { cardWidth: 1, activeWidth: 2 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 20, xl: 28 },
  typography: {
    fontFamilySans: FONT_STACKS.sans,
    fontFamilyDisplay: FONT_STACKS.sans,
    fontFamilyMono: FONT_STACKS.mono,
    scale: DEFAULT_TYPE_SCALE,
  },
  shadows: {
    card: { color: '#0F172A', offsetX: 0, offsetY: 4, opacity: 0.05, radius: 14, elevation: 2 },
    hero: { color: '#001CE0', offsetX: 0, offsetY: 12, opacity: 0.28, radius: 24, elevation: 8 },
    dock: { color: '#0F172A', offsetX: 0, offsetY: 10, opacity: 0.14, radius: 22, elevation: 10 },
    primaryButton: { color: '#001CE0', offsetX: 0, offsetY: 6, opacity: 0.30, radius: 14, elevation: 4 },
  },
  surfaceStyle: {
    stealthHero: false,
    heroPattern: 'dots',
    heroPatternColor: 'rgba(255, 255, 255, 0.14)',
    cornerBrackets: false,
    squareStatusLeds: true,
    activeDockBorder: false,
    heroWatermarkOpacity: 0.11,
  },
};
