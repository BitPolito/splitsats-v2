export default {
  name: 'SplitSats',
  slug: 'splitsats-v2',
  scheme: 'splitsats',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.bitpolito.splitsats',
  },
  android: {
    package: 'com.bitpolito.splitsats',
  },
  web: {
    bundler: 'metro',
  },
  plugins: [
    'expo-router',
    ['expo-secure-store', { configureAndroidBackup: true, faceIDPermission: false }],
    ['./plugins/with-ios-build-settings', { target: '16.0' }],
    [
      './plugins/with-android-build-settings',
      { compileSdkVersion: 36, kotlinVersion: '2.1.20', abis: ['arm64-v8a', 'x86_64'] },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
};
