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
// Only in our own sources: in a package, `index.mjs` importing `./index.js` would find itself.
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolveRequest ?? context.resolveRequest;
  const isOwnSource = !context.originModulePath.includes(`${path.sep}node_modules${path.sep}`);
  if (isOwnSource && moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    try {
      // No extension, so Metro still picks platform files (`.native.ts`, `.ios.tsx`, ...) first.
      return resolve(context, moduleName.slice(0, -3), platform);
    } catch {
      // fall through to the literal `.js` path
    }
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
