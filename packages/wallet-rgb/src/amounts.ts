/**
 * @splitsats/wallet-rgb — bigint <-> engine number conversion.
 *
 * rgb-lib's JS bridge carries amounts as numbers. Everything above this package uses bigint
 * (AGENTS.md rule 3.1), so every crossing goes through these two functions, which refuse
 * fractional, negative or unsafe values instead of silently rounding.
 */

export class RgbAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RgbAmountError';
  }
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

export function toEngineAmount(value: bigint, field = 'amount'): number {
  if (value < 0n) throw new RgbAmountError(`${field} must not be negative`);
  if (value > MAX_SAFE) throw new RgbAmountError(`${field} is too large for the RGB engine`);
  return Number(value);
}

export function fromEngineAmount(value: number | undefined | null, field = 'amount'): bigint {
  if (value === undefined || value === null) return 0n;
  if (!Number.isSafeInteger(value)) throw new RgbAmountError(`${field} from the RGB engine is not a safe integer`);
  return BigInt(value);
}

/** Prefers the exact decimal string some engine results carry over the lossy number. */
export function fromEngineAssignment(a: { amount?: number; amountBaseUnits?: string } | undefined): bigint {
  if (!a) return 0n;
  if (a.amountBaseUnits !== undefined && /^\d+$/.test(a.amountBaseUnits)) return BigInt(a.amountBaseUnits);
  return fromEngineAmount(a.amount);
}
