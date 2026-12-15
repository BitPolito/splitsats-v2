/**
 * @splitsats/core/router — Settlement Proof Verifier (Dev 3)
 *
 * What should sit here:
 * - Dispatches incoming SettlementEvent.proof payloads from Nostr to the matching WalletProtocol.verifyProof()
 * - Ensures a debt is only marked settled once cryptographic proof is verified:
 *   - Lightning: SHA-256(preimage) === paymentHash
 *   - Liquid: confirmed/mempool txid + confidential unblinding proof
 *   - Ark / Spark: VTXO or statechain transfer receipt
 *   - RGB: client-side validated consignment acceptance
 */

export {};
