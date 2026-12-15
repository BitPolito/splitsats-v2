/**
 * Mobile App Entry Point (Expo Prebuild / Custom Dev Client)
 *
 * CRITICAL ORDERING (once native dependencies are installed):
 * 1. Crypto & Buffer polyfills (react-native-get-random-values, react-native-quick-crypto, Buffer)
 * 2. Platform StoragePort (expo-sqlite) & SecureSeedPort (expo-secure-store)
 * 3. Expo Router entry
 */

export const MOBILE_SHELL_VERSION = '0.0.1';
