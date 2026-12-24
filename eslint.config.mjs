/**
 * Root ESLint & Architectural Boundary Configuration
 *
 * Shared TypeScript and React hooks rules for every workspace, plus the layer boundaries from
 * AGENTS.md section 1:
 *   1. packages/wallet-contract -> ZERO external/internal imports
 *   2. packages/core & packages/wallet-* -> no react, react-native, expo-*, or @splitsats/ui
 *   3. packages/ui -> no @splitsats/core, @splitsats/app-state, or @splitsats/wallet-*
 *   4. packages/app-state -> no JSX primitives, styling libraries, or @splitsats/ui
 *   5. apps/mobile/src/app -> no core, wallet packages, or protocol SDKs
 *   6. packages/ui/src/components & apps/mobile/src/app -> no hardcoded hex colors
 */
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const REACT = String.raw`^(react|react-dom)(/|$)`;
const NATIVE = String.raw`^(react-native($|[-/])|@react-native|expo($|[-/])|@expo/)`;
const PROTOCOL_SDK = String.raw`^(@buildonspark/|@utexo/|@arkade-os/|lwk-)`;

/** Matches a workspace package by name, or by a relative path that reaches into its folder. */
const workspace = (names) => String.raw`^(@splitsats/|(\.\./)+(packages/)?)(${names})(/|$)`;

/** Forbids static imports, re-exports, `import()` and `require()` of the given module patterns. */
function boundary(message, patterns) {
  const source = `/${patterns.join('|').replaceAll('/', String.raw`\/`)}/`;
  return {
    'no-restricted-imports': ['error', { patterns: patterns.map((regex) => ({ regex, message })) }],
    'no-restricted-syntax': [
      'error',
      { selector: `ImportExpression[source.value=${source}]`, message },
      { selector: `CallExpression[callee.name='require'][arguments.0.value=${source}]`, message },
    ],
  };
}

const HEX = String.raw`/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/`;
const hexColor = {
  selector: `Literal[value=${HEX}]`,
  message: 'Do not hardcode colors. Add a semantic token to ThemeContract and read it with useTheme().',
};

function withHexColors(rules) {
  return { ...rules, 'no-restricted-syntax': [...rules['no-restricted-syntax'], hexColor] };
}

const uiBoundary = boundary('packages/ui takes plain props and must not import state, core, or wallets.', [
  workspace('core|app-state|wallet-[a-z]+'),
]);

export default defineConfig(
  globalIgnores(['**/node_modules/', '**/dist/', '**/.expo/', '**/.turbo/', '**/coverage/', 'apps/mobile/ios/', 'apps/mobile/android/']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['packages/wallet-contract/src/**/*.{ts,tsx}'],
    rules: boundary('packages/wallet-contract must have zero dependencies.', [String.raw`^[^.]`, String.raw`^(\.\./)+(packages/)?(core|ui|app-state|wallet-[a-z]+)/`]),
  },
  {
    files: ['packages/core/src/**/*.{ts,tsx}', 'packages/wallet-*/src/**/*.{ts,tsx}'],
    ignores: ['packages/wallet-contract/**'],
    rules: boundary('Core and wallet packages must stay free of React, React Native, Expo, and UI code.', [REACT, NATIVE, workspace('ui')]),
  },
  {
    files: ['packages/app-state/src/**/*.{ts,tsx}'],
    rules: boundary('packages/app-state is headless and must not import UI or native code.', [NATIVE, workspace('ui')]),
  },
  { files: ['packages/ui/src/**/*.{ts,tsx}'], rules: uiBoundary },
  { files: ['packages/ui/src/components/**/*.{ts,tsx}'], rules: withHexColors(uiBoundary) },
  {
    files: ['apps/mobile/src/app/**/*.{ts,tsx}'],
    rules: withHexColors(
      boundary('Screens are thin glue: use @splitsats/app-state hooks and @splitsats/ui components.', [
        workspace('core|wallet-[a-z]+'),
        PROTOCOL_SDK,
      ]),
    ),
  },
);
