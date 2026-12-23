/**
 * @splitsats/core/receive — BIP-321 unified Bitcoin URI.
 *
 * One QR any Bitcoin wallet can scan: the on-chain address in the body (optional) plus payment
 * instructions as query parameters. Wallets use what they understand and ignore the rest.
 * `lightning` (BOLT11) is standard BIP-321; `ark` and `spark` follow the convention of Ark and
 * Spark wallets.
 */

/** Below this amount the on-chain option is left out: the network fee would take too much of it. */
export const ONCHAIN_MIN_SATS = 10_000n;

const SATS_PER_BTC = 100_000_000n;

/** Whether an on-chain address belongs in a request for `amountSats` (no amount: yes). */
export function onchainSuitsAmount(amountSats: bigint | null | undefined): boolean {
  return amountSats === null || amountSats === undefined || amountSats >= ONCHAIN_MIN_SATS;
}

/** Exact decimal BTC string for a sats amount, without trailing zeros ("0.00025"). */
export function formatBtcAmount(sats: bigint): string {
  if (sats < 0n) throw new RangeError('amount must not be negative');
  const whole = sats / SATS_PER_BTC;
  const frac = (sats % SATS_PER_BTC).toString().padStart(8, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

export interface UnifiedUriParts {
  onchain?: string | null;
  lightning?: string | null;
  ark?: string | null;
  spark?: string | null;
  amountSats?: bigint | null;
  label?: string | null;
}

/**
 * Builds `bitcoin:<address>?amount=…&lightning=…&ark=…&spark=…`. Returns null when there is
 * nothing to pay to.
 */
export function buildUnifiedUri(parts: UnifiedUriParts): string | null {
  const params: string[] = [];
  const add = (key: string, value: string | null | undefined) => {
    if (value) params.push(`${key}=${encodeURIComponent(value)}`);
  };
  const hasInstruction = !!(parts.onchain || parts.lightning || parts.ark || parts.spark);
  if (!hasInstruction) return null;
  if (parts.amountSats !== null && parts.amountSats !== undefined && parts.amountSats > 0n) {
    params.push(`amount=${formatBtcAmount(parts.amountSats)}`);
  }
  add('label', parts.label);
  add('lightning', parts.lightning);
  add('ark', parts.ark);
  add('spark', parts.spark);
  const body = parts.onchain ?? '';
  return params.length > 0 ? `bitcoin:${body}?${params.join('&')}` : `bitcoin:${body}`;
}
