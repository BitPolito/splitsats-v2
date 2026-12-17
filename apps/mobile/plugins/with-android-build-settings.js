/**
 * Expo config plugin: Android build settings @utexo/rgb-sdk-rn needs.
 *
 * - Its rgb-lib AAR must be compiled against API 36; Expo 53 defaults to 35. targetSdk is unchanged.
 * - That AAR is built with Kotlin 2.2. React Native 0.79's Kotlin 2.0 cannot read it; 2.1 can.
 * - It ships no armeabi-v7a or x86 library, so the RGB wallet would fail at runtime on those ABIs.
 */
const { withGradleProperties, withProjectBuildGradle } = require('expo/config-plugins');

const ABIS_KEY = 'reactNativeArchitectures';
const ROOT_PLUGIN = 'apply plugin: "expo-root-project"';
const KOTLIN_CLASSPATH = "classpath('org.jetbrains.kotlin:kotlin-gradle-plugin')";

function replaceOnce(source, search, replacement) {
  if (source.includes(replacement)) return source;
  if (!source.includes(search)) throw new Error(`android/build.gradle does not contain: ${search}`);
  return source.replace(search, replacement);
}

module.exports = function withAndroidBuildSettings(
  config,
  { compileSdkVersion, kotlinVersion, abis }
) {
  config = withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((item) => item.type !== 'property' || item.key !== ABIS_KEY);
    c.modResults.push({ type: 'property', key: ABIS_KEY, value: abis.join(',') });
    return c;
  });
  return withProjectBuildGradle(config, (c) => {
    c.modResults.contents = replaceOnce(
      c.modResults.contents,
      KOTLIN_CLASSPATH,
      `classpath('org.jetbrains.kotlin:kotlin-gradle-plugin:${kotlinVersion}')`
    );
    // expo-root-project keeps values that are already set, so these must come first.
    c.modResults.contents = replaceOnce(
      c.modResults.contents,
      ROOT_PLUGIN,
      `ext.compileSdkVersion = ${compileSdkVersion}\next.kotlinVersion = '${kotlinVersion}'\n\n${ROOT_PLUGIN}`
    );
    return c;
  });
};
