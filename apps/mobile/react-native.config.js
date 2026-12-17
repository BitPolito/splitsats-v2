/**
 * Native autolinking overrides.
 *
 * EXPO_PUBLIC_RGB_SIMULATED=1 leaves the native RGB SDK out of the iOS build, for machines that
 * cannot download its iOS framework. metro.config.js swaps in the simulated engine to match.
 */
const simulatedRgb = process.env.EXPO_PUBLIC_RGB_SIMULATED === '1';

module.exports = {
  dependencies: simulatedRgb ? { '@utexo/rgb-sdk-rn': { platforms: { ios: null } } } : {},
};
