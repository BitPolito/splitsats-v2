/**
 * Spark engine on iOS/Android: @buildonspark/spark-sdk with its native signer.
 *
 * Operators are the SDK's defaults for the network. The Bitcoin explorer API and the Spark service
 * provider can be overridden by the user.
 */

import {
  buildUnilateralExitChain,
  decodeSparkAddress,
  generateTransferId,
  SparkTransferIdInUseError,
  SparkValidationError,
  SparkWallet,
} from '@buildonspark/spark-sdk';
import { ExitSpeed } from '@buildonspark/spark-sdk/types';
import { Buffer } from 'buffer';
import { SPARK_ACCOUNT } from '@splitsats/core';
import { createSdkSparkEngine, type SparkEngine, type SparkEngineContext } from '@splitsats/wallet-spark';

export const SPARK_ENGINE_SIMULATED = false;

type Leaf = Awaited<ReturnType<SparkWallet['getLeaves']>>[number];

/** Reads what the SDK's public methods leave out, through the operator client it keeps protected. */
class SplitSatsSparkWallet extends SparkWallet {
  async listUnclaimedDeposits() {
    const client = await this.connectionManager.createSparkClient(this.config.getCoordinatorAddress());
    const { utxos } = await client.get_utxos_for_identity({
      identityPublicKey: await this.config.signer.getIdentityPublicKey(),
      network: this.config.getNetworkProto(),
      excludeClaimed: true,
      includePending: true,
      page: { pageSize: 50, cursor: '', direction: 0 },
    });
    return utxos.flatMap(({ utxo, isConfirmed, amountSats }) =>
      utxo ? [{ txid: Buffer.from(utxo.txid).toString('hex'), vout: utxo.vout, isConfirmed, amountSats }] : []
    );
  }

  async exitChainFor(leaf: Leaf): Promise<Leaf[]> {
    const client = await this.connectionManager.createSparkClient(this.config.getCoordinatorAddress());
    return buildUnilateralExitChain(leaf, new Map([[leaf.id, leaf]]), client, this.config.getNetwork());
  }
}

/**
 * Pinned in @splitsats/core's derivation table: the SDK's own default differs per network, and
 * changing it later would hide funds.
 */
const ACCOUNT_NUMBER = { mainnet: SPARK_ACCOUNT.mainnet, regtest: SPARK_ACCOUNT.test } as const;

export function createPlatformSparkEngine({ network, seed, endpoints }: SparkEngineContext): SparkEngine {
  const sdkNetwork = network === 'mainnet' ? 'MAINNET' : 'REGTEST';
  // The caller wipes its copy once the wallet is open.
  const ownSeed = Uint8Array.from(seed);
  let wallet: SplitSatsSparkWallet | null = null;
  return createSdkSparkEngine<Leaf>({
    open: async () => {
      const opened = await SplitSatsSparkWallet.initialize({
        mnemonicOrSeed: ownSeed,
        accountNumber: ACCOUNT_NUMBER[network],
        options: {
          network: sdkNetwork,
          ...(endpoints.electrsUrl ? { electrsUrl: endpoints.electrsUrl } : {}),
          ...(endpoints.sspUrl && endpoints.sspIdentityPublicKey
            ? {
                sspClientOptions: {
                  baseUrl: endpoints.sspUrl,
                  identityPublicKey: endpoints.sspIdentityPublicKey,
                },
              }
            : {}),
        },
      });
      ownSeed.fill(0);
      wallet = opened.wallet;
      return opened.wallet;
    },
    newTransferId: () => generateTransferId().toString(),
    decodeAddress: (address) => decodeSparkAddress(address, sdkNetwork),
    listDeposits: async () => (wallet ? wallet.listUnclaimedDeposits() : []),
    exitChain: async (leaf) => (wallet ? wallet.exitChainFor(leaf) : []),
    fastExitSpeed: ExitSpeed.FAST,
    errors: { validation: SparkValidationError, transferIdInUse: SparkTransferIdInUseError },
  });
}

/** Real networks have no test-funds button. */
export async function requestSimulatedTestFunds(_sparkAddress: string): Promise<void> {
  throw new Error('Test funds are only available in the simulated wallet');
}
