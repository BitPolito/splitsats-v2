/**
 * Expo config plugin: iOS build settings the app needs on current Xcode.
 *
 * - Sets the minimum iOS version for the app and every pod (Expo 53 defaults to 15.1).
 * - Xcode 27 rejects pods that still declare a target below iOS 15 (e.g. RNSVGFilters at 12.4).
 * - fmt 11.0.2 (from React Native 0.79) does not compile as C++20 with Xcode 27's clang, so only
 *   that pod is built as C++17.
 * - The Spark SDK pulls in gRPC-Swift, whose C pods need module maps to be used from Swift when
 *   pods are static libraries. They are named one by one, so React Native's pods stay as they are.
 */
const { withDangerousMod, withPodfileProperties, withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# with-ios-build-settings';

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

module.exports = function withIosBuildSettings(config, { target }) {
  config = withPodfileProperties(config, (c) => {
    c.modResults['ios.deploymentTarget'] = target;
    return c;
  });
  config = withXcodeProject(config, (c) => {
    const configurations = c.modResults.pbxXCBuildConfigurationSection();
    for (const entry of Object.values(configurations)) {
      if (entry.buildSettings?.IPHONEOS_DEPLOYMENT_TARGET) {
        entry.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = target;
      }
    }
    return c;
  });
  return withDangerousMod(config, [
    'ios',
    (c) => {
      const podfile = path.join(c.modRequest.platformProjectRoot, 'Podfile');
      const source = fs.readFileSync(podfile, 'utf8');
      if (source.includes(MARKER)) return c;
      // Must come after react_native_post_install, which resets the C++ standard on every pod.
      const anchor = source.match(/react_native_post_install\([\s\S]*?\n    \)\n/)?.[0];
      if (!anchor) throw new Error('Podfile has no react_native_post_install call to extend');
      const block = `
    ${MARKER}
    installer.pods_project.targets.each do |pod_target|
      pod_target.build_configurations.each do |pod_config|
        current = pod_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current && Gem::Version.new(current) < Gem::Version.new('${target}')
          pod_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${target}'
        end
        pod_config.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17' if pod_target.name == 'fmt'
      end
    end
`;
      const appTarget = /^target '[^']+' do\n/m;
      if (!appTarget.test(source)) throw new Error('Podfile has no app target to extend');
      const modular = MODULAR_PODS.map((pod) => `  pod '${pod}', :modular_headers => true\n`).join('');
      fs.writeFileSync(
        podfile,
        source.replace(anchor, () => anchor + block).replace(appTarget, (line) => line + modular)
      );
      return c;
    },
  ]);
};
