import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme, type StyleProp, type ViewStyle } from 'react-native';
import type { ThemeContract, ThemeShadow } from './index.js';
import {
  DEFAULT_DARK_THEME_ID,
  DEFAULT_THEME_ID,
  getThemeById,
  THEME_LIST,
} from '../themes/index.js';

/** `system` follows the phone's light/dark setting; `light` / `dark` pin one side. */
export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppearancePreference {
  mode: ThemeMode;
  /** Theme used whenever the resolved scheme is light. */
  lightThemeId: string;
  /** Theme used whenever the resolved scheme is dark. */
  darkThemeId: string;
}

export const DEFAULT_APPEARANCE: AppearancePreference = {
  mode: 'system',
  lightThemeId: DEFAULT_THEME_ID,
  darkThemeId: DEFAULT_DARK_THEME_ID,
};

export interface ThemeContextValue {
  theme: ThemeContract;
  themes: readonly ThemeContract[];
  appearance: AppearancePreference;
  /** The light/dark scheme currently in effect after applying `appearance.mode`. */
  resolvedScheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  /**
   * Picks a theme for its own scheme (a light theme becomes the light pick, a dark theme the dark
   * pick). When the mode is pinned to the other scheme, the mode moves so the pick shows at once.
   */
  selectTheme: (id: string) => void;
  /** @deprecated Use `selectTheme`. Kept for existing call sites. */
  setThemeId: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  /** @deprecated Seeds the light or dark pick (by the theme's mode) and pins that mode. */
  initialThemeId?: string;
  /** Initial appearance preference (e.g. hydrated from storage). Defaults to follow-the-phone. */
  initialAppearance?: AppearancePreference;
  /** Optional custom or community themes merged into the built-in registry. */
  extraThemes?: readonly ThemeContract[];
  /** Fires whenever the preference changes, so the app can persist it. */
  onAppearanceChange?: (appearance: AppearancePreference) => void;
  onThemeChange?: (themeId: string) => void;
  children: React.ReactNode;
}

function seedFromThemeId(id: string | undefined): AppearancePreference {
  if (!id) return DEFAULT_APPEARANCE;
  const t = getThemeById(id);
  return t.mode === 'dark'
    ? { ...DEFAULT_APPEARANCE, mode: 'dark', darkThemeId: t.id }
    : { ...DEFAULT_APPEARANCE, mode: 'light', lightThemeId: t.id };
}

export function ThemeProvider({
  initialThemeId,
  initialAppearance,
  extraThemes = [],
  onAppearanceChange,
  onThemeChange,
  children,
}: ThemeProviderProps) {
  const allThemes = useMemo(() => [...THEME_LIST, ...extraThemes], [extraThemes]);
  const systemScheme = useColorScheme();

  const [appearance, setAppearance] = useState<AppearancePreference>(
    () => initialAppearance ?? seedFromThemeId(initialThemeId)
  );

  const resolvedScheme: 'light' | 'dark' =
    appearance.mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : appearance.mode;

  const theme = useMemo(() => {
    const id = resolvedScheme === 'dark' ? appearance.darkThemeId : appearance.lightThemeId;
    return allThemes.find((t) => t.id === id) ?? getThemeById(DEFAULT_THEME_ID);
  }, [allThemes, appearance, resolvedScheme]);

  const update = useCallback(
    (next: (prev: AppearancePreference) => AppearancePreference) => {
      setAppearance((prev) => {
        const value = next(prev);
        if (value !== prev) onAppearanceChange?.(value);
        return value;
      });
    },
    [onAppearanceChange]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => update((prev) => (prev.mode === mode ? prev : { ...prev, mode })),
    [update]
  );

  const selectTheme = useCallback(
    (id: string) => {
      const picked = allThemes.find((t) => t.id === id);
      if (!picked) return;
      update((prev) => {
        const withPick =
          picked.mode === 'dark' ? { ...prev, darkThemeId: id } : { ...prev, lightThemeId: id };
        // A pinned mode on the other side would hide the pick; follow it instead.
        return prev.mode !== 'system' && prev.mode !== picked.mode
          ? { ...withPick, mode: picked.mode }
          : withPick;
      });
      onThemeChange?.(id);
    },
    [allThemes, update, onThemeChange]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themes: allThemes,
      appearance,
      resolvedScheme,
      setThemeMode,
      selectTheme,
      setThemeId: selectTheme,
    }),
    [theme, allThemes, appearance, resolvedScheme, setThemeMode, selectTheme]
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
