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
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Only in our own sources: in a package, `index.mjs` importing `./index.js` would find itself.
  const isOwnSource = !context.originModulePath.includes(`${path.sep}node_modules${path.sep}`);
  if (isOwnSource && moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    const base = moduleName.slice(0, -3);
    try {
      // Let Metro try its ordered platform/source extensions (.android.ts, .native.ts, .ts, …).
      // Pinning `.ts` here would silently select web adapters on native platforms.
      if (defaultResolveRequest) {
        return defaultResolveRequest(context, base, platform);
      }
      return context.resolveRequest(context, base, platform);
    } catch {
      // Fall through to the original `.js` request for files that really use that extension.
    }
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
