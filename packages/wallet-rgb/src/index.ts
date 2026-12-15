/**
 * @splitsats/wallet-rgb (Dev 5)
 *
 * Planned SDK: @utexo/rgb-sdk-rn (wrapping rgb-lib)
 * Responsibilities:
 * - Client-side validated RGB20 assets (e.g. RGB-USDT) on Bitcoin UTXOs
 * - Decentralized consignment delivery via PeerTransportPort (Nostr Gift Wraps + Blossom blobs)
 *   instead of relying solely on a centralized RGB proxy server
 */

import type { WalletProtocol } from '@splitsats/wallet-contract';

export function createRgbWallet(): WalletProtocol {
  throw new Error('Not implemented: @splitsats/wallet-rgb');
}
