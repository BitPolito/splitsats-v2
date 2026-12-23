import type {
  AppStateSnapshot,
  GroupDebtItem,
  SettlementRouteOption,
  WalletProtocolItem,
} from './types.js';

/** Clean production initial state when no Nostr relays or embedded wallets are hydrated yet. */
export function createEmptyAppSnapshot(): AppStateSnapshot {
  return {
    preferences: {
      displayName: 'Anonymous',
      initials: 'ME',
      npubShort: 'Not connected',
      displayUnit: 'sats',
      protocolMode: false,
      seedBackedUp: false,
      vtxoNeedsRefresh: false,
      vtxoRefreshDaysLeft: 0,
      customEndpoints: {
        arkAsp: 'Not configured',
        liquidElectrum: 'Not configured',
        blossomServer: 'Not configured',
        nwcStatus: 'Not linked',
      },
    },
    sync: {
      status: 'offline',
      queuedLocalEvents: 0,
      relays: [],
    },
    groups: [],
    expenses: [],
    debts: [],
    wallets: [
      {
        protocol: 'ark',
        title: 'Ark',
        subtitle: 'Instant BTC · Not synced',
        primaryAsset: 'BTC',
        primaryConfirmed: 0n,
        primaryPending: 0n,
        primarySpendable: 0n,
        receiveAddress: null,
        endpointUrl: 'Not configured',
        exitSummary: 'Unilateral Bitcoin L1 exit tree will be available once Ark wallet initializes.',
      },
      {
        protocol: 'spark',
        title: 'Spark',
        subtitle: 'Instant BTC · Not synced',
        primaryAsset: 'BTC',
        primaryConfirmed: 0n,
        primaryPending: 0n,
        primarySpendable: 0n,
        receiveAddress: null,
        endpointUrl: 'Not configured',
        exitSummary: 'Unilateral CSV timelock exit will be available once Spark wallet initializes.',
      },
      {
        protocol: 'lightning',
        title: 'Lightning',
        subtitle: 'Universal BTC · Not synced',
        primaryAsset: 'BTC',
        primaryConfirmed: 0n,
        primaryPending: 0n,
        primarySpendable: 0n,
        receiveAddress: null,
        endpointUrl: 'Not configured',
        exitSummary: 'BOLT11 / BOLT12 payments with cryptographic SHA-256 preimage proofs.',
      },
      {
        protocol: 'liquid',
        title: 'Liquid',
        subtitle: 'Confidential USDT & L-BTC',
        primaryAsset: 'L-USDT',
        primaryConfirmed: 0n,
        primaryPending: 0n,
        primarySpendable: 0n,
        secondaryAsset: 'L-BTC',
        secondaryConfirmed: 0n,
        receiveAddress: null,
        endpointUrl: 'Not configured',
        exitSummary: 'Self-custodial LWK Confidential PSET signer + Boltz atomic swaps.',
      },
      {
        protocol: 'rgb',
        title: 'RGB20',
        subtitle: 'Private P2P USDT',
        primaryAsset: 'RGB-USDT',
        primaryConfirmed: 0n,
        primaryPending: 0n,
        primarySpendable: 0n,
        receiveAddress: null,
        endpointUrl: 'Not configured',
        exitSummary: 'Client-side validated Bitcoin UTXO state via encrypted Nostr + Blossom.',
      },
    ],
    walletSelection: {
      availableProtocols: [],
      enabledProtocols: [],
      onboardingComplete: false,
    },
    receive: { picks: {}, priority: [] },
    incomingRgb: null,
    recoveryWords: null,
    recoveryPhrase: { status: 'loading', error: null },
  };
}

/** Evaluates candidate routes against current spendable wallet balances. */
export function buildRoutesForDebt(
  debt: GroupDebtItem,
  wallets: readonly WalletProtocolItem[]
): readonly SettlementRouteOption[] {
  const sparkBal = wallets.find((w) => w.protocol === 'spark')?.primarySpendable ?? 0n;
  const arkBal = wallets.find((w) => w.protocol === 'ark')?.primarySpendable ?? 0n;
  const liquidLbtc = wallets.find((w) => w.protocol === 'liquid')?.secondaryConfirmed ?? 0n;

  const sparkFee = 0n;
  const arkFee = 14n;
  const liquidFee = 32n;

  const sparkTotal = debt.amount + sparkFee;
  const arkTotal = debt.amount + arkFee;
  const liquidTotal = debt.amount + liquidFee;

  return [
    {
      id: 'route-spark-direct',
      title: 'Direct Instant',
      sourceProtocol: 'spark',
      targetProtocol: 'spark',
      asset: debt.asset,
      amount: debt.amount,
      estimatedFee: sparkFee,
      availableSpendable: sparkBal,
      isAffordable: sparkBal >= sparkTotal,
      shortfall: sparkBal >= sparkTotal ? 0n : sparkTotal - sparkBal,
      etaLabel: '~2 sec',
      technicalSummary: 'Spark FROST statechain leaf transfer (0-conf)',
      proofSummary: 'Spark signed transfer receipt · NIP-59 Gift Wrap',
    },
    {
      id: 'route-ark-ln-spark',
      title: 'Pay from Ark',
      sourceProtocol: 'ark',
      bridgeProtocol: 'lightning',
      targetProtocol: 'spark',
      asset: debt.asset,
      amount: debt.amount,
      estimatedFee: arkFee,
      availableSpendable: arkBal,
      isAffordable: arkBal >= arkTotal,
      shortfall: arkBal >= arkTotal ? 0n : arkTotal - arkBal,
      etaLabel: '~10 sec',
      technicalSummary: 'Ark VTXO → Boltz HTLC → BOLT11 → Spark',
      proofSummary: 'SHA-256 Lightning Preimage · NIP-59 Gift Wrap',
    },
    {
      id: 'route-liquid-swap',
      title: 'Pay from Liquid',
      sourceProtocol: 'liquid',
      bridgeProtocol: 'lightning',
      targetProtocol: 'spark',
      asset: 'L-BTC',
      amount: debt.amount,
      estimatedFee: liquidFee,
      availableSpendable: liquidLbtc,
      isAffordable: liquidLbtc >= liquidTotal,
      shortfall: liquidLbtc >= liquidTotal ? 0n : liquidTotal - liquidLbtc,
      etaLabel: '~25 sec',
      technicalSummary: 'Liquid Confidential PSET → Boltz Submarine Swap → BOLT11',
      proofSummary: 'SHA-256 Preimage + Elements blinding proof',
    },
  ];
}
