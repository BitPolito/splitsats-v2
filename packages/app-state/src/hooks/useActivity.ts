import { useSplitSatsStore } from '../context.js';

/** Cross-group debts, incoming RGB20 consignments, and pending action badge state. */
export function useActivity() {
  const { snapshot, acceptIncomingRgb } = useSplitSatsStore();
  const hasUnreadActivity = Boolean(snapshot.incomingRgb && !snapshot.incomingRgb.accepted);

  return {
    incomingRgb: snapshot.incomingRgb,
    openDebts: snapshot.debts,
    hasUnreadActivity,
    acceptIncomingRgb,
  };
}
