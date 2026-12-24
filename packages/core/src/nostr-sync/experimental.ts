/** Explicit testnet entry point. Do not re-export from the shared core barrel. */
export * from './index.js';
export { openExperimentalMarmot } from './marmot-client.js';
export { sqliteStorage } from './marmot-storage.js';
export { marmotNetwork } from './marmot-network.js';
