const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Allow Metro to watch and resolve workspace packages inside the pnpm monorepo.
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];
config.resolver.unstable_enableSymlinks = true;
config.resolver.unstable_enablePackageExports = true;

// Resolve TypeScript ESM-style `.js` imports (e.g. `./Card.js` -> `./Card.tsx` / `./Card.ts`).
const defaultResolveRequest = config.resolver.resolveRequest;
// Opt-in: run the labelled in-memory RGB simulator on iOS when the native SDK is not linked
// (see react-native.config.js). No keys or real funds are involved.
const simulatedRgb = process.env.EXPO_PUBLIC_RGB_SIMULATED === '1';

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (simulatedRgb && platform === 'ios' && moduleName === './rgb-engine.js') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(projectRoot, 'src/wallets/rgb-engine.ts'),
    };
  }
  if (moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    const base = moduleName.slice(0, -3);
    for (const ext of ['.tsx', '.ts', '.jsx', '.js']) {
      try {
        if (defaultResolveRequest) {
          return defaultResolveRequest(context, base + ext, platform);
        }
        return context.resolveRequest(context, base + ext, platform);
      } catch {
        // try next extension
      }
    }
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
