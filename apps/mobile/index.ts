/**
 * Mobile App Entry Point (Expo Prebuild / Custom Dev Client)
 *
 * CRITICAL ORDERING:
 * 1. Native secure-randomness polyfill (react-native-get-random-values)
 * 2. Platform adapters are injected separately by CoreProvider
 * 3. Expo Router entry
 */

// Keep this first: later imports (keyring generation, the Spark SDK) read `crypto` while they load.
import './src/polyfills';
import 'expo-router/entry';

export const MOBILE_SHELL_VERSION = '0.0.1';
