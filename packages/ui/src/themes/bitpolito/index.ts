import type { ThemeContract } from '../theme-contract/index.js';

export const bitpolitoTheme: ThemeContract = {
  id: 'bitpolito',
  name: 'BitPolito Dark',
  mode: 'dark',
  colors: {
    background: '#0B0E14',
    surface: '#141923',
    surfaceElevated: '#1E2534',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    accent: '#F7931A',
    accentContrast: '#0B0E14',
    success: '#22C55E',
    warning: '#EAB308',
    danger: '#EF4444',
    border: '#273144',
    protocols: {
      ark: '#8B5CF6',
      spark: '#38BDF8',
      lightning: '#FACC15',
      liquid: '#14B8A6',
      rgb: '#EC4899',
    },
  },
  radii: { sm: 6, md: 12, lg: 20, full: 9999 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  typography: {
    fontFamilySans: 'System',
    fontFamilyMono: 'Menlo',
  },
};
