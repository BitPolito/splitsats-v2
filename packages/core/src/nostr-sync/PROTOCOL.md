# SplitSats synchronization · issue #11

**PM review requested before implementing any SplitSats-specific events.**
The transport, signer, persistence and Marmot group lifecycle below are implemented.
Sections labelled **Proposal** describe a wire format for review only. No custom
kinds, application codec, ledger delivery, receive profiles or peer transfers ship
in this checkpoint. The existing NostrSyncEngine interface is unchanged.

## Implemented boundary

Use Node 24 for the test suite (node:sqlite) and pnpm 12.28.0. The core pins
@internet-privacy/marmot-ts 0.10.0, applesauce-core 7.1.3, applesauce-common
7.1.2 and nostr-tools 2.26.1. Marmot is alpha and unaudited. Only synthetic
testnet accounts are in scope. The mode flag is an explicit opt-in, not a way
to infer whether a Nostr account controls real funds.

1. Open one `openExperimentalMarmot` session per installation/account. Supply
   `mode: 'testnet'`, a NIP-44 signer, a storage factory, independent nonempty
   lookup/write/inbox lists and an allowRelay predicate. The host should match
   exact approved canonical URLs. Permit plain ws only on an isolated loopback
   network. Avoid tokens in URLs. A discovered URL is never authorization.
2. Call `groups.publishRelayLists()` and inspect results per destination, then
   `groups.ensureKeyPackage()`. Creating a group takes explicit relay URLs.
   Discovery uses the newest verified kind 10002 write list. Unmarked r tags
   count for both directions. The newest kind 10050 list routes welcomes.
   Timestamp ties use ascending event ID. No default discovery provider exists.
   A failed query rejects. An empty successful query means no matching event.
3. `discover` evaluates current kind 30443 slots after kind 5 deletions. The
   administrator can select a device by event ID at invite time. A successful
   commit can still leave a pending Welcome. Check pending and retryWelcome.
   The invite path checks the inbox first. If the second lookup inside Marmot
   fails, the SDK can fall back to the group's configured, approved relays.
   An empty inbox list prevents delivery. A relay ACK never proves receipt.
4. Subscribe with watchInvites and read invitations. Preview, verify the expected
   inviter independently, then explicitly accept or decline. On accept the SDK
   adopts the Welcome and refreshes the consumed slot. When necessary the
   wrapper waits for the next timestamp second first, preventing the old event
   winning a same-second tie. It calls selfUpdate and ensures a fresh package.
   A durable marker lets restore finish interrupted updates. Retrying after a
   crash can rotate twice. Private key-package retention follows SDK policy.
5. The SDK owns live group subscriptions, paginated backfill, commits and
   convergence. setActive controls the current session. A cold start loads
   persisted groups and connects active ones. Removal commits rotate the epoch.
   Leave publishes a self-removal proposal. An administrator must commit it.
   destroyLocal purges this device's data. Protocol disband depends on support
   and permissions. Pause for background, resume for foreground and await
   dispose before changing account. Unsubscribe UI listeners on unmount.
6. The generic outbox saves the signed wire event and destination before sending.
   Timeout or lost ACK can cause replay of the same event ID. A definitive
   rejection is returned and removed. The Marmot adapter queues public relay
   lists here. MLS commits use the SDK publication journal and are retried on
   restore. Key packages use ensurePublished and failed Welcomes use retryWelcome.
   Never independently enqueue obsolete commits, Welcomes or consumed packages.
   Report storage errors to the host without forwarding payloads or credentials.

### Storage, privacy and runtime

The host owns the account key and both exclusive durable SQLite connections.
Use a separate MLS file and journal file per account, both encrypted including
WAL, backups and temporary data. The journal binds its owner to a persistent
32-byte CSPRNG installation ID in lowercase hex. The MLS file uses Marmot's
transactional SQLite adapter with per-account table prefixes and isolated
group rows. Database rollback and stable storage must be provided by the driver.
Ordinary SQLite stores readable secrets. The memory provider and temporary
unencrypted SQLite fixtures are for tests only. Never put MLS state, key packages
or seeds into the ordinary wallet StoragePort. Do not enable mobile production
until an encrypted host provider, key lifecycle and recovery have been reviewed.

Relays can see public relay lists, key-package metadata and stable device slots,
network addresses, timing, sizes, group routing tags and the recipient p tag
of each kind 1059 Gift Wrap. Group messages use Marmot's kind 445. Membership
changes can be correlated through traffic. Disable SDK debug logging and
sensitive crash reporting. The core introduces no native dependencies. Verify
Hermes/Metro package exports, WebCrypto and secure randomness, TextEncoder,
URL.canParse, AbortSignal, WebSocket events and SQLite BLOB/transaction behavior
on real iOS and Android devices before enabling a host. Node tests do not cover
these runtimes.

## Proposal A · group application messages v1

The following numbers are private inner conventions, with no public kind
registration implied. All four use empty inner tags. No kind in this table
is published directly to a relay.

| Inner kind | Type | Author field | Body |
| --- | --- | --- | --- |
| 7821 | expense | authorPubkey | ExpenseEvent without signature |
| 7822 | settlement | fromPubkey | SettlementEvent without signature |
| 7823 | receive | recipientPubkey | UnifiedReceivePayload plus expiresAt |
| 7824 | peer | sender | Direct envelope in Proposal B |

For A, the unsigned Marmot rumor has the selected kind, pubkey equal to the
signer, created_at in Unix seconds and content equal to the canonical JSON
of `{payload,signature}`. Its id is the NIP-01 hash of the unsigned rumor.
The payload has exactly `{v:1,type,groupId,author,createdAt,body}`. Use the MLS
group ID in lowercase hex, never the rotating Nostr routing ID. createdAt and
all other application timestamps are safe nonnegative Unix milliseconds.
created_at is floor(createdAt / 1000). The author, group and event time must
match all repeated fields and the authenticated decrypted context.

- Expense body keys are id, groupId, authorPubkey, paidBy, description, asset,
  totalAmount, splits, createdAt and optional rateLock. A rate lock carries
  fiatCurrency, fiatAmountMinor, asset, assetAmount, rateTimestamp and optional
  oracleAttestations. Require exact split conservation and matching locked asset
  and amount. Preserve the domain event ID as an opaque nonempty string.
- Settlement uses id, groupId, fromPubkey, toPubkey, proof and createdAt.
  Proof keys are protocol, asset, amount, proofType, proofValue and timestamp.
  Protocol and proofType must match the frozen contract. A signature attests
  authorship only. Settlement verification remains the wallet's responsibility.
  **PM decision** Confirm which proof artifacts may be disclosed to every
  group member. Block secret-bearing proofs until explicitly reviewed.
- Receive body keys are recipientPubkey, endpoints and expiresAt. Each endpoint
  has protocol, asset, uri and optional expiresAt. Preserve declared priority by
  array order. An empty array withdraws the profile. Propose a 24-hour maximum
  lifetime with refresh after 12 hours or immediately on change. Select newest
  verified profile per group and author by createdAt, then lowest rumor ID.
  Drop expired endpoints and do not resurrect older profiles after expiry or
  withdrawal. Invalidate cached profiles on removal or fork retraction.
- Encode every bigint directly as a canonical base-10 JSON string. Accept
  `0` or a nonzero digit followed by digits. No sign, whitespace, fraction,
  exponent, padding or Number round trip. Totals and proof amounts are positive.
  A split can be zero. Use UTF-8 RFC 8785 canonical JSON, with object keys
  ordered recursively, attestation sets sorted and deduplicated and arrays
  with priority left in their declared order. Require canonical round-trip
  bytes and reject duplicate or unknown keys, invalid versions, malformed
  protocol values, invalid x-only pubkeys and inconsistent identities.
- Ask the injected signer to sign the NIP-01 draft with the same kind, author,
  created_at and empty tags, and content equal to canonical JSON of the payload
  alone. Its ID is SHA-256 of UTF-8 JSON of [0,pubkey,created_at,kind,[],content].
  Verify the BIP-340 signature against the reconstructed ID using nostr-tools.
  Only the resulting signature goes inside the encrypted rumor. The signature
  field on a domain record is excluded from signing and restored on decode.
  A member with decrypted access could disclose a verifiable signed record.
- Deduplicate authenticated rumors by ID. Reject a conflicting reuse of the
  same domain ID by a different author. For a stable history order use
  (createdAt, domain ID, rumor ID) ascending. Rebuild the ordered view on late
  earlier arrivals. Deliver processed messages only after validation, leave
  deferred messages to Marmot, suppress skipped duplicates, surface unreadable
  and rejected counts without content, and clear removed groups. Invalidation
  or revalidation requires a history reload and an explicit consumer callback.
  **PM decision** Approve an additive snapshot/retraction subscription on the
  implementation. A single append callback cannot retract existing ledger rows.

## Proposal B · direct binary transport v1

For a single recipient use a NIP-59 kind 1059 Gift Wrap containing a signed
kind 13 seal and an unsigned inner kind 7824 rumor. The seal signer and rumor
pubkey must match sender. Require a matching local recipient. The outer p tag
exposes one recipient, never a group list. No amounts, blob URLs, digests,
protocol identifiers or sender keys are intentionally added to public tags.

Inner content is canonical JSON with exactly v=1, sender, recipient, kind
(the caller's nonempty transport string), id (32 random bytes, lowercase hex),
createdAt, expiresAt (at most seven days later), size (byte count), sha256
(plaintext digest in lowercase hex) and one of these two fields.

- **inline** is unpadded base64url of up to 16 KiB of original bytes.
- **blob** holds server, ciphertextSha256, key and nonce. Limit original bytes
  to 8 MiB. Use a fresh 32-byte key and 12-byte nonce, both unpadded base64url,
  with a reviewed AES-256-GCM implementation and 128-bit authentication tag.
  AAD is UTF-8 canonical JSON of the common inner fields. Upload ciphertext
  followed by its tag to a user-approved Blossom server. The public object
  name hashes ciphertext only. Use the approved server origin and ciphertext
  hash to form the download URL. No redirects, proxies or implicit fallback.
  Reject oversized streams before buffering, verify the ciphertext hash,
  authenticate before releasing bytes and verify original size and digest.

Reject expired, tampered or misaddressed transfers. Persist replay protection
per (sender, recipient, id) through expiry, acknowledge local processing only
after callback success, and backfill the inbox with timestamp slack on restart.
The server can see ciphertext size and hash, upload/download times and IPs.
Blossom authentication may identify the uploader. The encrypted inner pointer
limits public correlation but cannot eliminate traffic analysis. No public
plaintext hash or persistent identity in upload metadata without further review.

## Opt-in interoperability checklist

- [ ] Start an isolated local NIP-01 relay supporting replaceable events and
      gift wraps. Restrict both clients to its loopback URL. Disable publishing
      to all external relays and never use real payment data or credentials.
- [ ] Start this adapter and an independent Marmot v2 client with disposable
      identities. Publish both relay lists and unused key packages.
- [ ] Invite in both directions. Check preview, rejection, explicit acceptance,
      updated epoch and a fresh slot. Check pending Welcomes separately from ACKs.
- [ ] Pause one device, rotate keys on the other, resume, then restart with the
      same database. Compare member sets and epochs after convergence.
- [ ] Remove a member. Confirm it cannot consume a subsequent test message.
      Check local purge separately from admin disband. Close sockets, watchers
      and storage handles, then discard both test databases.
- [ ] After approval only, check signed expense and settlement round trips,
      profile expiry, concurrent commits and retractions, replay suppression,
      and tampered direct and Blossom payloads against a local blob server.

References: [Marmot setup](https://marmot-protocol.github.io/marmot-ts/getting-started),
[network](https://marmot-protocol.github.io/marmot-ts/client/network.html),
[storage](https://marmot-protocol.github.io/marmot-ts/client/storage.html),
[invites](https://marmot-protocol.github.io/marmot-ts/client/invites.html),
[messages](https://marmot-protocol.github.io/marmot-ts/client/messages.html),
[NIP-01](https://github.com/nostr-protocol/nips/blob/master/01.md),
[NIP-59](https://github.com/nostr-protocol/nips/blob/master/59.md).
