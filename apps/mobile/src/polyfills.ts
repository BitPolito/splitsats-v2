/**
 * @splitsats/mobile — Crypto & Runtime Polyfills (Dev 3)
 *
 * What should sit here:
 * - MUST be imported at the very top of apps/mobile/index.ts before any SDK loads:
 *   1. react-native-get-random-values
 *   2. react-native-quick-crypto (native C++ speed for Nostr/Ark/Spark crypto)
 *   3. @azure/core-asynciterator-polyfill
 *   4. global.Buffer = Buffer
 */

// Hermes has no crypto.getRandomValues; BIP-39 phrase generation needs it.
import 'react-native-get-random-values';
// @utexo/rgb-sdk-core reads a global Buffer for PSBTs and message signatures.
import { Buffer } from 'buffer';

(globalThis as { Buffer?: typeof Buffer }).Buffer ??= Buffer;
