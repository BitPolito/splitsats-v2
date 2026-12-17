import React from 'react';
import { ThemeProvider as UiThemeProvider } from '@splitsats/ui';

export interface AppThemeProviderProps {
  children: React.ReactNode;
}

/**
 * Mounts @splitsats/ui ThemeProvider. Defaults to following the phone's light/dark mode
 * (PoliTo Light by day, BitPolito Dark by night) until a stored preference is wired in.
 */
export function AppThemeProvider({ children }: AppThemeProviderProps) {
  return <UiThemeProvider>{children}</UiThemeProvider>;
}
