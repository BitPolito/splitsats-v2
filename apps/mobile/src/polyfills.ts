/**
 * @splitsats/mobile — Runtime polyfills
 *
 * Hermes does not provide crypto.getRandomValues. Load the native OS-backed implementation before
 * Expo Router or any wallet/keyring module can request secure random bytes.
 */
import 'react-native-get-random-values';
