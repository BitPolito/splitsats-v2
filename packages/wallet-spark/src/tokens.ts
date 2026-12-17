/**
 * @splitsats/wallet-spark — Spark native tokens (balances only).
 *
 * Maps Spark token identifiers to contract asset IDs. Tickers are issuer-chosen and can be
 * spoofed, so a token is reported as a well-known asset (e.g. 'SPARK-USDB') only when its
 * identifier is listed in `knownTokens`. Sending tokens is not supported yet: Spark token
 * transfers have no caller-chosen ID, so a lost answer could not be retried safely.
 */

import type { AssetId } from '@splitsats/wallet-contract';
import type { SparkEngineToken } from './engine.js';

export interface SparkKnownToken {
  id: AssetId;
  tokenIdentifier: string;
  ticker: string;
  decimals: number;
}

export interface SparkTokenView {
  asset: AssetId;
  tokenIdentifier: string;
  ticker: string;
  name: string;
  decimals: number;
  /** True when the identifier matches a `knownTokens` entry. */
  verified: boolean;
  owned: bigint;
  available: bigint;
}

export function toTokenView(token: SparkEngineToken, known: readonly SparkKnownToken[]): SparkTokenView {
  const match = known.find((k) => k.tokenIdentifier === token.tokenIdentifier);
  return {
    asset: match?.id ?? token.tokenIdentifier,
    tokenIdentifier: token.tokenIdentifier,
    ticker: match?.ticker ?? token.ticker,
    name: token.name,
    decimals: token.decimals,
    verified: match !== undefined,
    owned: token.owned,
    available: token.available,
  };
}
