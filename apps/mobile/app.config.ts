export default {
  name: 'SplitSats',
  slug: 'splitsats-v2',
  scheme: 'splitsats',
  userInterfaceStyle: 'automatic',
  web: {
    bundler: 'metro',
  },
  plugins: ['expo-router', ['expo-secure-store', { configureAndroidBackup: true, faceIDPermission: false }]],
  experiments: {
    typedRoutes: false,
  },
};
