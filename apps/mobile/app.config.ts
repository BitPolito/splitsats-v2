export default {
  name: 'SplitSats',
  slug: 'splitsats-v2',
  scheme: 'splitsats',
  ios: {
    bundleIdentifier: 'com.bitpolito.splitsats',
  },
  android: {
    package: 'com.bitpolito.splitsats',
  },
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
    ['./plugins/with-ios-deployment-target', { target: '15.1' }],
    './plugins/with-ios-modular-pods',
  ],
  experiments: {
    typedRoutes: false,
  },
};
