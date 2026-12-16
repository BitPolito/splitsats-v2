import { useMemo } from 'react';
import { useSplitSatsStore } from '../context.js';

/** Live group metadata, simplified debts, and expense timeline for a single groupId. */
export function useGroupDebts(groupId?: string) {
  const { snapshot } = useSplitSatsStore();

  return useMemo(() => {
    const group = groupId ? (snapshot.groups.find((g) => g.id === groupId) ?? null) : null;
    const debts = group ? snapshot.debts.filter((d) => d.groupId === group.id) : [];
    const expenses = group ? snapshot.expenses.filter((e) => e.groupId === group.id) : [];
    return { group, debts, expenses };
  }, [snapshot.groups, snapshot.debts, snapshot.expenses, groupId]);
}
