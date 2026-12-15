/**
 * @splitsats/ui/themes/cypherpunk — High-Contrast Cypherpunk Theme (Dev 6)
 *
 * What should sit here:
 * - Alternative terminal/monospace Bitcoin theme implementing ThemeContract
 * - Demonstrates zero-code-change reskinning of the entire mobile app
 */

import type { ThemeContract } from '../theme-contract/index.js';

export const cypherpunkTheme: ThemeContract = {
  id: 'cypherpunk',
  name: 'Cypherpunk Terminal',
  mode: 'dark',
  colors: {
    background: '#000000',
    surface: '#0A0A0A',
    surfaceElevated: '#141414',
    textPrimary: '#00FF66',
    textSecondary: '#73A988',
    accent: '#FF9900',
    accentContrast: '#000000',
    success: '#00FF66',
    warning: '#FFCC00',
    danger: '#FF3333',
    border: '#1F3A28',
    protocols: {
      ark: '#C084FC',
      spark: '#22D3EE',
      lightning: '#FDE047',
      liquid: '#2DD4BF',
      rgb: '#F472B6',
    },
  },
  radii: { sm: 0, md: 2, lg: 4, full: 9999 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  typography: {
    fontFamilySans: 'Menlo',
    fontFamilyMono: 'Menlo',
  },
};
