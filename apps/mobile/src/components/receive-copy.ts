import type { ReceiveMethod, ReceiveMethodInfo } from '@splitsats/app-state';

/** Short name of a receive method, as the payer would call it. */
export const METHOD_LABEL: Record<ReceiveMethod, string> = {
  lightning: 'Lightning',
  onchain: 'Bitcoin',
  spark: 'Spark',
  ark: 'Ark',
  liquid: 'Liquid',
  rgb: 'RGB',
};

/** Longer name for settings lists, where "Bitcoin" alone is ambiguous. */
export const METHOD_LONG_LABEL: Record<ReceiveMethod, string> = {
  ...METHOD_LABEL,
  onchain: 'Bitcoin on-chain',
};

/** Card title and one-line hint for a single method's code. */
export const METHOD_CODE_COPY: Record<ReceiveMethod, { title: string; hint: string }> = {
  lightning: { title: 'Lightning invoice', hint: 'For any Lightning wallet. One payment only.' },
  onchain: { title: 'Bitcoin address', hint: 'For a regular Bitcoin send. Best for larger amounts.' },
  spark: { title: 'Spark address', hint: 'For someone paying from a Spark wallet.' },
  ark: { title: 'Ark address', hint: 'For someone paying from an Ark wallet.' },
  liquid: { title: 'Liquid address', hint: 'For someone sending on the Liquid network.' },
  rgb: { title: 'RGB invoice', hint: 'For someone sending RGB USDT. One payment only.' },
};

/** What the user should expect after the payer sends, for a wallet's way of receiving. */
export function arrivalNote(info: ReceiveMethodInfo): string {
  const via = info.route === 'swap' ? 'Through a swap, small fee. ' : '';
  switch (info.arrival) {
    case 'instant':
      return `${via}Arrives in seconds.`;
    case 'confirmations':
      return `${via}Spendable after it confirms.`;
    case 'claim':
      return `${via}Needs a claim step after it confirms.`;
    case 'next-round':
      return `${via}Joins this wallet in the next round after it confirms.`;
  }
}

/** Wallet display name, e.g. "Spark wallet". */
export function walletName(title: string | undefined, fallback: string): string {
  return `${title ?? fallback} wallet`;
}
