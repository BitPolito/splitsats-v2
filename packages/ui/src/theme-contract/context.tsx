import React, { createContext, useContext, useMemo, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { ThemeContract, ThemeShadow } from './index.js';
import { DEFAULT_THEME_ID, getThemeById, THEME_LIST } from '../themes/index.js';

export interface ThemeContextValue {
  theme: ThemeContract;
  themes: readonly ThemeContract[];
  setThemeId: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  initialThemeId?: string;
  /** Optional custom or community themes merged into the built-in registry. */
  extraThemes?: readonly ThemeContract[];
  onThemeChange?: (themeId: string) => void;
  children: React.ReactNode;
}

export function ThemeProvider({
  initialThemeId = DEFAULT_THEME_ID,
  extraThemes = [],
  onThemeChange,
  children,
}: ThemeProviderProps) {
  const allThemes = useMemo(
    () => [...THEME_LIST, ...extraThemes],
    [extraThemes]
  );

  const [themeId, setThemeIdState] = useState<string>(initialThemeId);

  const theme = useMemo(() => {
    const match = allThemes.find((t) => t.id === themeId);
    return match ?? getThemeById(DEFAULT_THEME_ID);
  }, [allThemes, themeId]);

  const setThemeId = (nextId: string) => {
    setThemeIdState(nextId);
    onThemeChange?.(nextId);
  };

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, themes: allThemes, setThemeId }),
    [theme, allThemes]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme() must be called inside <ThemeProvider>');
  }
  return ctx;
}

/** Converts a cross-platform ThemeShadow token into a React Native ViewStyle. */
export function shadowToStyle(shadow: ThemeShadow): StyleProp<ViewStyle> {
  return {
    shadowColor: shadow.color,
    shadowOffset: { width: shadow.offsetX, height: shadow.offsetY },
    shadowOpacity: shadow.opacity,
    shadowRadius: shadow.radius,
    elevation: shadow.elevation,
  };
}
