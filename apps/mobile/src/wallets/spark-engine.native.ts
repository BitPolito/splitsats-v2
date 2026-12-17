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
import { createSdkSparkEngine, type SparkEngine, type SparkEngineContext } from '@splitsats/wallet-spark';

export const SPARK_ENGINE_SIMULATED = false;

type Leaf = Awaited<ReturnType<SparkWallet['getLeaves']>>[number];

/** Reaches the operator client the exit chain is read from; the SDK keeps it protected. */
class ExitAwareSparkWallet extends SparkWallet {
  async exitChainFor(leaf: Leaf): Promise<Leaf[]> {
    const client = await this.connectionManager.createSparkClient(this.config.getCoordinatorAddress());
    return buildUnilateralExitChain(leaf, new Map([[leaf.id, leaf]]), client, this.config.getNetwork());
  }
}

/** Pinned: the SDK's own default differs per network, and changing it later would hide funds. */
const ACCOUNT_NUMBER = { mainnet: 1, regtest: 0 } as const;

export function createPlatformSparkEngine({ network, seed, endpoints }: SparkEngineContext): SparkEngine {
  const sdkNetwork = network === 'mainnet' ? 'MAINNET' : 'REGTEST';
  // The caller wipes its copy once the wallet is open.
  const ownSeed = Uint8Array.from(seed);
  let wallet: ExitAwareSparkWallet | null = null;
  return createSdkSparkEngine<Leaf>({
    open: async () => {
      const opened = await ExitAwareSparkWallet.initialize({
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
    exitChain: async (leaf) => (wallet ? wallet.exitChainFor(leaf) : []),
    fastExitSpeed: ExitSpeed.FAST,
    errors: { validation: SparkValidationError, transferIdInUse: SparkTransferIdInUseError },
  });
}

/** Real networks have no test-funds button. */
export async function requestSimulatedTestFunds(_sparkAddress: string): Promise<void> {
  throw new Error('Test funds are only available in the simulated wallet');
}
