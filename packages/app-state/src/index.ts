/**
 * @splitsats/app-state (Dev 1)
 *
 * Headless React state / ViewModel hooks bridging @splitsats/core to ANY UI or theme.
 * Zero styling, zero JSX, zero React Native UI components.
 *
 * Planned hooks:
 * - useGroups() / useGroupDetail(groupId)
 * - useWalletBalances() / useProtocolHealth()
 * - useSettleDebt(groupId, debt)
 * - useReceiveCapabilities()
 */

import type { GroupState, SimplifiedDebt } from '@splitsats/core';
import type { AssetBalance, PaymentQuote, ProtocolHealthStatus } from '@splitsats/wallet-contract';

export interface SplitSatsViewModel {
  groups: GroupState[];
  balances: AssetBalance[];
  health: ProtocolHealthStatus[];
  getDebtsForGroup(groupId: string): SimplifiedDebt[];
  requestSettlementQuotes(debt: SimplifiedDebt): Promise<PaymentQuote[]>;
}
