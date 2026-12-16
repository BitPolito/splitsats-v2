import type { ThemeContract } from '../theme-contract/index.js';
import { politoDotMatrixLightTheme } from './polito-light/index.js';
import { bitpolitoTheme } from './bitpolito/index.js';
import { minimalLightTheme } from './minimal/index.js';
import { cypherpunkTheme } from './cypherpunk/index.js';

export const DEFAULT_THEME_ID = politoDotMatrixLightTheme.id;

export const THEME_LIST: readonly ThemeContract[] = [
  politoDotMatrixLightTheme,
  bitpolitoTheme,
  minimalLightTheme,
  cypherpunkTheme,
] as const;

export function getThemeById(id: string): ThemeContract {
  return THEME_LIST.find((t) => t.id === id) ?? politoDotMatrixLightTheme;
}

export {
  politoDotMatrixLightTheme,
  bitpolitoTheme,
  minimalLightTheme,
  cypherpunkTheme,
};
