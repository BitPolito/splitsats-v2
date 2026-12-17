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
  plugins: ['expo-router', ['./plugins/with-ios-build-settings', { target: '15.1' }]],
  experiments: {
    typedRoutes: false,
  },
};
