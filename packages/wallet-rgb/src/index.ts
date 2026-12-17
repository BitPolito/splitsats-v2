/**
 * @splitsats/wallet-rgb (Dev 5)
 *
 * SDK: @utexo/rgb-sdk-rn (wrapping rgb-lib), injected by apps/mobile as an `RgbEngine`.
 * Responsibilities:
 * - Client-side validated RGB20 assets (e.g. RGB-USDT) on Bitcoin UTXOs, plus the BTC that funds them
 * - Decentralized consignment delivery via PeerTransportPort (Nostr Gift Wraps + Blossom blobs)
 *   instead of relying solely on a centralized RGB proxy server
 */

import type { ProtocolId } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. `ready` is true: RgbWallet implements the full WalletProtocol and
 * passes this package's conformance tests (src/__tests__).
 */
export const rgbWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'rgb',
  ready: true,
};

export * from './amounts.js';
export * from './consignment-transport.js';
export * from './destination.js';
export * from './engine.js';
export * from './rgb-wallet.js';
export * from './simulated-engine.js';
export * from './utxo-manager.js';
