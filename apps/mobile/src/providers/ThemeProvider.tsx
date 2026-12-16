import React from 'react';
import { DEFAULT_THEME_ID, ThemeProvider as UiThemeProvider } from '@splitsats/ui';

export interface AppThemeProviderProps {
  children: React.ReactNode;
}

/** Mounts @splitsats/ui ThemeProvider defaulting to PoliTo Dot-Matrix Light. */
export function AppThemeProvider({ children }: AppThemeProviderProps) {
  return <UiThemeProvider initialThemeId={DEFAULT_THEME_ID}>{children}</UiThemeProvider>;
}
