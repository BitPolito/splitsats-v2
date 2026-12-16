/**
 * @splitsats/wallet-rgb (Dev 5)
 *
 * Planned SDK: @utexo/rgb-sdk-rn (wrapping rgb-lib)
 * Responsibilities:
 * - Client-side validated RGB20 assets (e.g. RGB-USDT) on Bitcoin UTXOs
 * - Decentralized consignment delivery via PeerTransportPort (Nostr Gift Wraps + Blossom blobs)
 *   instead of relying solely on a centralized RGB proxy server
 */

import type { ProtocolId, WalletProtocol } from '@splitsats/wallet-contract';

/**
 * Availability manifest read by apps/mobile to decide whether this wallet is offered during
 * onboarding and in Settings. Owned by this package's maintainer: flip `ready` to `true` only once
 * `createRgbWallet()` is fully implemented and passes the wallet-contract conformance suite.
 */
export const rgbWalletManifest: { readonly id: ProtocolId; readonly ready: boolean } = {
  id: 'rgb',
  ready: false,
};

export function createRgbWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-rgb');
}
