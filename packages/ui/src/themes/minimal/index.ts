import type { ThemeContract } from '../theme-contract/index.js';

export const minimalLightTheme: ThemeContract = {
  id: 'minimal-light',
  name: 'Minimal Light',
  mode: 'light',
  colors: {
    background: '#FFFFFF',
    surface: '#F8FAFC',
    surfaceElevated: '#F1F5F9',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    accent: '#0F172A',
    accentContrast: '#FFFFFF',
    success: '#16A34A',
    warning: '#CA8A04',
    danger: '#DC2626',
    border: '#E2E8F0',
    protocols: {
      ark: '#7C3AED',
      spark: '#0284C7',
      lightning: '#D97706',
      liquid: '#0D9488',
      rgb: '#DB2777',
    },
  },
  radii: { sm: 4, md: 10, lg: 16, full: 9999 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  typography: {
    fontFamilySans: 'System',
    fontFamilyMono: 'Menlo',
  },
};
