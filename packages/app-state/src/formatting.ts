import type { AssetId } from '@splitsats/wallet-contract';

/** Pure bigint integer formatting (zero floating-point money math per AGENTS.md Rule 3.1). */
export function formatBigIntGrouped(value: bigint): string {
  const negative = value < 0n;
  const absStr = (negative ? -value : value).toString();
  const grouped = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return negative ? `-${grouped}` : grouped;
}

export function formatMinorCurrency(
  minorUnits: bigint,
  symbol: string,
  options?: { signed?: boolean; suffix?: string }
): string {
  const negative = minorUnits < 0n;
  const abs = negative ? -minorUnits : minorUnits;
  const whole = abs / 100n;
  const cents = (abs % 100n).toString().padStart(2, '0');
  const sign = negative ? '-' : options?.signed && minorUnits > 0n ? '+' : '';
  const body = `${formatBigIntGrouped(whole)}.${cents}`;
  return options?.suffix ? `${sign}${body} ${options.suffix}` : `${sign}${symbol}${body}`;
}

export function formatSats(sats: bigint, options?: { signed?: boolean; unit?: string }): string {
  const unit = options?.unit ?? 'sat';
  const sign = options?.signed && sats > 0n ? '+' : '';
  return `${sign}${formatBigIntGrouped(sats)} ${unit}`;
}

export function formatAssetAmount(
  asset: AssetId,
  amount: bigint,
  options?: { signed?: boolean }
): string {
  if (asset === 'BTC' || asset === 'L-BTC') {
    const unit = asset === 'L-BTC' ? 'L-BTC' : 'sat';
    return formatSats(amount, { signed: options?.signed ?? false, unit });
  }
  const suffix = asset === 'L-USDT' ? 'L-USDT' : 'USDT';
  return formatMinorCurrency(amount, '', { signed: options?.signed ?? false, suffix });
}

/** Deterministic integer conversion: 1 EUR (100 cents) ≈ 1,180 sats (mock reference rate). */
export function satsToEurMinor(sats: bigint): bigint {
  return (sats * 100n) / 1180n;
}
