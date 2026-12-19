/**
 * @splitsats/wallet-spark — bigint <-> SDK number conversion.
 *
 * The Spark SDK takes and returns sats mostly as JS numbers. Everything above the SDK adapter uses
 * bigint (AGENTS.md rule 3.1), so every crossing goes through these functions, which refuse
 * fractional, negative or unsafe values instead of silently rounding.
 */

export class SparkAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SparkAmountError';
  }
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

export function toSdkSats(value: bigint, field = 'amount'): number {
  if (value < 0n) throw new SparkAmountError(`${field} must not be negative`);
  if (value > MAX_SAFE) throw new SparkAmountError(`${field} is too large`);
  return Number(value);
}

export function fromSdkSats(value: number | bigint | undefined | null, field = 'amount'): bigint {
  if (value === undefined || value === null) return 0n;
  if (typeof value === 'bigint') {
    if (value < 0n) throw new SparkAmountError(`${field} from the Spark SDK is negative`);
    return value;
  }
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new SparkAmountError(`${field} from the Spark SDK is not a whole amount`);
  }
  return BigInt(value);
}

/** Millisats -> sats, rounded up (what the payer needs to cover the amount). */
export function msatsToSatsCeil(msats: bigint): bigint {
  return (msats + 999n) / 1000n;
}

/** The SSP reports fees as `{ originalValue, originalUnit }`; fees round up to whole sats. */
export function fromSdkCurrencyAmount(
  amount: { originalValue: number; originalUnit: string } | undefined | null
): bigint {
  if (!amount) return 0n;
  if (amount.originalUnit === 'SATOSHI') return fromSdkSats(amount.originalValue, 'fee');
  if (amount.originalUnit === 'MILLISATOSHI') {
    return msatsToSatsCeil(fromSdkSats(amount.originalValue, 'fee'));
  }
  throw new SparkAmountError(`Unexpected currency unit ${amount.originalUnit}`);
}
