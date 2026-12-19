/**
 * Shared typography building blocks for every theme (@splitsats/ui).
 *
 * - Font stacks always end in a generic family, so a missing face (e.g. Menlo off Apple
 *   platforms) never falls back to the browser's default serif.
 * - DEFAULT_TYPE_SCALE is the single source of sizes and weights; screens pick a variant
 *   through <Text variant="…"> instead of hand-writing fontSize / fontWeight.
 * - Rule: the `code` variant (mono) is only for machine strings — addresses, invoices, txids,
 *   seed words, endpoints. Amounts use `amount` / `amountHero` (tabular digits, not mono).
 */

import { Platform } from 'react-native';

export type TypeVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'bodyStrong'
  | 'body'
  | 'bodySmall'
  | 'caption'
  | 'captionStrong'
  | 'label'
  | 'amountHero'
  | 'amount'
  | 'code';

export type TypeFamilyRole = 'sans' | 'display' | 'mono';

export interface TypeStyle {
  family: TypeFamilyRole;
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '600' | '700' | '800';
  letterSpacing?: number;
  textTransform?: 'uppercase' | 'none';
  /** Align digits in columns (amounts) without switching to a monospace face. */
  tabularNums?: boolean;
}

export type TypeScale = Record<TypeVariant, TypeStyle>;

export const FONT_STACKS = {
  sans: Platform.select({
    web: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    default: 'System',
  }),
  mono: Platform.select({
    web: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
} as const;

export const DEFAULT_TYPE_SCALE: TypeScale = {
  display: { family: 'display', fontSize: 28, lineHeight: 34, fontWeight: '800' },
  title: { family: 'display', fontSize: 20, lineHeight: 26, fontWeight: '700' },
  heading: { family: 'display', fontSize: 16, lineHeight: 22, fontWeight: '700' },
  bodyStrong: { family: 'sans', fontSize: 14, lineHeight: 20, fontWeight: '700' },
  body: { family: 'sans', fontSize: 14, lineHeight: 20, fontWeight: '400' },
  bodySmall: { family: 'sans', fontSize: 13, lineHeight: 19, fontWeight: '400' },
  caption: { family: 'sans', fontSize: 12, lineHeight: 17, fontWeight: '400' },
  captionStrong: { family: 'sans', fontSize: 12, lineHeight: 17, fontWeight: '700' },
  label: {
    family: 'sans',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  amountHero: {
    family: 'display',
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    tabularNums: true,
  },
  amount: { family: 'sans', fontSize: 14, lineHeight: 20, fontWeight: '700', tabularNums: true },
  code: { family: 'mono', fontSize: 12, lineHeight: 17, fontWeight: '400' },
};
