/**
 * Expo config plugin: keep the app and every pod at the supported minimum iOS version.
 *
 * Expo 53 defaults to iOS 15.1, but some pods still declare older targets that current Xcode
 * rejects. Set the app project directly and raise only those older pod targets after RN's
 * post-install hooks have run. fmt 11.0.2 also needs C++17 with current Xcode's clang; all other
 * pods keep React Native's selected C++ standard.
 */
const { withDangerousMod, withPodfileProperties, withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# with-ios-deployment-target';

module.exports = function withIosDeploymentTarget(config, { target = '15.1' } = {}) {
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
      fs.writeFileSync(podfile, source.replace(anchor, () => anchor + block));
      return c;
    },
  ]);
};
