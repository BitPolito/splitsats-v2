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
  web: {
    bundler: 'metro',
  },
  plugins: [
    'expo-router',
    ['expo-secure-store', { configureAndroidBackup: true, faceIDPermission: false }],
    ['./plugins/with-ios-deployment-target', { target: '15.1' }],
  ],
  experiments: {
    typedRoutes: false,
  },
};
