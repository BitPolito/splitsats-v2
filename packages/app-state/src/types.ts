import type { AssetId, ProtocolId, ReceiveMethod } from '@splitsats/wallet-contract';

export type DisplayUnit = 'sats' | 'eur';
export type RelaySyncStatus = 'connected' | 'degraded' | 'offline';
export type GroupGlyphId = 'pizza' | 'trip' | 'coffee';

export interface RelayEndpointStatus {
  url: string;
  latencyMs: number | null;
  connected: boolean;
}

export interface SyncDiagnostics {
  status: RelaySyncStatus;
  queuedLocalEvents: number;
  relays: readonly RelayEndpointStatus[];
}

export interface GroupSummaryItem {
  id: string;
  name: string;
  glyph: GroupGlyphId;
  memberCount: number;
  expenseCount: number;
  memberInitials: readonly string[];
  extraMemberCount: number;
  protocols: readonly ProtocolId[];
  netAsset: AssetId;
  /** Signed smallest-unit net balance (>0 owed to user, <0 user owes, 0n settled). */
  netAmount: bigint;
  firstPayableDebtId?: string;
}

export interface GroupExpenseItem {
  id: string;
  groupId: string;
  description: string;
  paidByName: string;
  timestampLabel: string;
  asset: AssetId;
  totalAmount: bigint;
  /** Signed impact on current user (negative = user owes share, positive = owed to user). */
  myShareDelta: bigint;
  rateMode: 'locked' | 'floating';
  fiatMinorLocked?: bigint;
  signerName: string;
}

export interface GroupDebtItem {
  id: string;
  groupId: string;
  groupName: string;
  fromName: string;
  toName: string;
  direction: 'outgoing' | 'incoming';
  asset: AssetId;
  amount: bigint;
  rateMode: 'locked' | 'floating';
  fiatMinorEstimate: bigint;
}

export interface SettlementRouteOption {
  id: string;
  title: string;
  sourceProtocol: ProtocolId;
  bridgeProtocol?: ProtocolId;
  targetProtocol: ProtocolId;
  asset: AssetId;
  amount: bigint;
  estimatedFee: bigint;
  availableSpendable: bigint;
  isAffordable: boolean;
  shortfall: bigint;
  etaLabel: string;
  technicalSummary: string;
  proofSummary: string;
}

export type SettleExecutionStatus =
  | 'ready'
  | 'authenticating'
  | 'sending'
  | 'awaiting-swap'
  | 'awaiting-rgb-accept'
  | 'receipt-sync-pending'
  | 'settled'
  | 'failed';

export interface WalletProtocolItem {
  protocol: ProtocolId;
  title: string;
  subtitle: string;
  primaryAsset: AssetId;
  primaryConfirmed: bigint;
  primaryPending: bigint;
  primarySpendable: bigint;
  secondaryAsset?: AssetId;
  secondaryConfirmed?: bigint;
  receiveAddress: string | null;
  endpointUrl: string;
  exitSummary: string;
}

export interface IncomingRgbTransfer {
  id: string;
  senderName: string;
  asset: AssetId;
  /** USDT minor units (cents, 2 decimals). */
  amountMinor: bigint;
  accepted: boolean;
}

export interface UserPreferences {
  displayName: string;
  initials: string;
  npubShort: string;
  displayUnit: DisplayUnit;
  protocolMode: boolean;
  seedBackedUp: boolean;
  vtxoNeedsRefresh: boolean;
  vtxoRefreshDaysLeft: number;
  customEndpoints: {
    arkAsp: string;
    liquidElectrum: string;
    blossomServer: string;
    nwcStatus: string;
  };
}

export interface NewExpenseInput {
  groupId: string;
  description: string;
  asset: AssetId;
  totalAmount: bigint;
  rateMode: 'locked' | 'floating';
  fiatMinorLocked?: bigint;
}

export interface NewGroupInput {
  name: string;
  glyph: GroupGlyphId;
  defaultAsset: AssetId;
  protocols: readonly ProtocolId[];
  memberNames: readonly string[];
}

/** Which embedded wallets the app offers and which ones the user has switched on. */
export interface WalletSelectionState {
  /** Wallets whose package reports itself as implemented (`ready`), resolved by the app's composition root. */
  availableProtocols: readonly ProtocolId[];
  /** Wallets the user chose to show. Always a subset of `availableProtocols` when read through hooks. */
  enabledProtocols: readonly ProtocolId[];
  /** True once the user has finished the first-run wallet picker. */
  onboardingComplete: boolean;
}

/** Why a wallet's toggle cannot be switched off right now. */
export type WalletDisableBlockReason = 'not-enabled' | 'last-enabled' | 'holds-funds';

export type WalletToggleResult =
  { ok: true } | { ok: false; reason: WalletDisableBlockReason | 'not-available' };

/** Where incoming payments land and how the user prefers to be paid. */
export interface ReceivePreferences {
  /** The wallet each method lands in. Missing, turned-off or unable picks fall back to the default order. */
  picks: Partial<Record<ReceiveMethod, ProtocolId>>;
  /** Methods in the order the user prefers to be paid. Empty means the default display order. */
  priority: readonly ReceiveMethod[];
}

export interface AppStateSnapshot {
  preferences: UserPreferences;
  sync: SyncDiagnostics;
  groups: readonly GroupSummaryItem[];
  expenses: readonly GroupExpenseItem[];
  debts: readonly GroupDebtItem[];
  wallets: readonly WalletProtocolItem[];
  walletSelection: WalletSelectionState;
  receive: ReceivePreferences;
  incomingRgb: IncomingRgbTransfer | null;
  /** The app's single recovery phrase, once loaded from the vault or saved in onboarding. */
  recoveryWords: readonly string[] | null;
  recoveryPhrase: RecoveryPhraseState;
}

/**
 * `loading` while the vault is read at launch, `none` on a first run, `ready` once a phrase is
 * saved, `error` when the vault could not be read.
 */
export type RecoveryPhraseStatus = 'loading' | 'none' | 'ready' | 'error';

export interface RecoveryPhraseState {
  status: RecoveryPhraseStatus;
  error: string | null;
}
