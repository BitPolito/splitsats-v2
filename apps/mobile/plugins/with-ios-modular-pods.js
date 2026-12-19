/**
 * Expo config plugin: module maps for gRPC-Swift's C pods (pulled in by the Spark SDK).
 *
 * Swift can only import those C pods when they define modules, and pods are built as static
 * libraries. They are named one by one, so React Native's pods stay as they are.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# with-ios-modular-pods';

const MODULAR_PODS = [
  'CGRPCZlib',
  'CNIOAtomics',
  'CNIOBoringSSL',
  'CNIOBoringSSLShims',
  'CNIODarwin',
  'CNIOHTTPParser',
  'CNIOLinux',
  'CNIOWindows',
];

module.exports = function withIosModularPods(config) {
  return withDangerousMod(config, [
    'ios',
    (c) => {
      const podfile = path.join(c.modRequest.platformProjectRoot, 'Podfile');
      const source = fs.readFileSync(podfile, 'utf8');
      if (source.includes(MARKER)) return c;
      const appTarget = /^target '[^']+' do\n/m;
      if (!appTarget.test(source)) throw new Error('Podfile has no app target to extend');
      const pods = MODULAR_PODS.map((pod) => `  pod '${pod}', :modular_headers => true\n`).join('');
      fs.writeFileSync(podfile, source.replace(appTarget, (line) => `${line}  ${MARKER}\n${pods}`));
      return c;
    },
  ]);
};
