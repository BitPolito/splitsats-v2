export default {
  name: 'SplitSats',
  slug: 'splitsats-v2',
  scheme: 'splitsats',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.bitpolito.splitsats',
  },
  web: {
    bundler: 'metro',
  },
  plugins: ['expo-router', ['./plugins/with-ios-build-settings', { target: '16.0' }]],
  experiments: {
    typedRoutes: false,
  },
};
