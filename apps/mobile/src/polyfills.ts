/**
 * @splitsats/mobile — Runtime polyfills
 *
 * Hermes does not provide crypto.getRandomValues. Load the native OS-backed implementation before
 * Expo Router or any wallet/keyring module can request secure random bytes.
 */

// Hermes has no crypto.getRandomValues; BIP-39 phrase generation and the Spark SDK need it.
import 'react-native-get-random-values';
// The Spark SDK reads a global Buffer.
import { Buffer } from 'buffer';

(globalThis as { Buffer?: typeof Buffer }).Buffer ??= Buffer;
