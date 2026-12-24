# SplitSats #11 · Proposed sync protocol

Davide Giordano · Draft for review · Testnet only

Before I implement the SplitSats event formats, I’d like to agree on what each member can see, who signs each record and how the ledger should handle a message that Marmot later retracts. The main open question is which payment proofs we can safely share with the whole group.

## Review requested

- [ ] Approve the private inner kinds, author rules and signature format below.
- [ ] Confirm the Welcome fallback policy for failed inbox lookups.
- [ ] Decide which settlement proof fields can be shared and how consumers should handle retractions.
- [ ] Confirm the profile lifetime and transfer limits.

## Proposed approach

I’d use Marmot-TS 0.10.0 for group encryption, invitations, key rotation and recovery. The TypeScript core would take a signer, account storage and user-selected relays as inputs. This keeps the integration independent of both Lightning implementations and leaves the UI and wallet contract unchanged.

For invitations, I’d use NIP-65 to find key packages and kind 10050 to find inbox relays. If Marmot’s second inbox lookup fails, I’d allow it to use only group relays the user has approved. An empty inbox list would stop delivery. Joining would require explicit acceptance, followed by a self-update and a fresh key package.

I’d keep MLS secrets in a separate encrypted database per account and let Marmot recover pending commits. Mobile production would stay disabled pending review of the storage provider and the unaudited SDK.

## Proposed event formats

These numbers would identify messages **inside** encrypted envelopes. The inner tags would be empty. Relays would see Marmot group events (445) or direct Gift Wraps (1059).

| Inner kind | Record | Who authenticates it |
| --- | --- | --- |
| 7821 | Expense | The author who recorded it, even if someone else paid |
| 7822 | Settlement | The payer identified by `fromPubkey` |
| 7823 | Receive profile | The member who owns the payment endpoints |
| 7824 | Direct binary transfer | The sender, through the NIP-59 seal |

For group records, I’d use `{v, type, groupId, author, createdAt, body}` with version 1, the stable MLS group ID and Unix milliseconds. The body would follow the existing domain types, excluding the signature. I’d encode every bigint as a decimal string, require splits to add up exactly and use canonical JSON (RFC 8785).

Decoders would reject unknown versions, malformed amounts, invalid public keys and mismatched group IDs. For incompatible changes, I’d increment the version and require explicit decoder support.

The injected signer would sign a NIP-01 draft containing the canonical payload, the inner kind, empty tags and the timestamp in seconds. I’d put `{payload, signature}` inside the encrypted rumor. On receipt, I’d verify the signature and match the author and group against the decrypted context before passing anything to the ledger.

## Decisions for review

1. **Payment proofs.** Every group member can read a decrypted settlement. I’d block proof values that may reveal secrets, including Lightning preimages, until we agree on an allowlist. Which proof types and fields can we share? The wallet would still verify payment.
2. **History corrections.** If Marmot retracts a previously accepted expense, the current event callback can’t remove it. Can I add a separate history-reload callback to the sync implementation so consumers can rebuild balances without changing the wallet contract?
3. **Receive profiles.** I’d refresh profiles after 12 hours or on change, expire them after 24 hours and treat an empty endpoint list as withdrawal. Does that fit the expected offline use?
4. **Direct transfers.** I’d send up to 16 KiB inline and use a user-selected Blossom server for larger payloads up to 8 MiB. Only ciphertext would go to Blossom. The encrypted message would carry the recipient, transfer ID, expiry, size, hashes, key and download reference. Relays can see the recipient tag, and Blossom can observe transfer size and timing. Are those limits and metadata tradeoffs acceptable?

## Next steps

If the proposed kinds and signing format look good, I’ll start with the codec and ledger sync, then add receive profiles and peer transfers. I’ll test offline recovery, duplicate and reordered events, retractions, membership changes and tampering with disposable identities on isolated relays.
