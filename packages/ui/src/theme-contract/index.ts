/**
 * ThemeContract (@splitsats/ui)
 *
 * Strict semantic design tokens that every drop-in theme must implement.
 * Notice: ZERO imports from @splitsats/core or any wallet SDK.
 */

export interface ThemeContract {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  colors: {
    background: string;
    surface: string;
    surfaceElevated: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    accentContrast: string;
    success: string;
    warning: string;
    danger: string;
    border: string;
    protocols: {
      ark: string;
      spark: string;
      lightning: string;
      liquid: string;
      rgb: string;
    };
  };
  radii: {
    sm: number;
    md: number;
    lg: number;
    full: number;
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
    fontFamilyMono: string;
  };
}
