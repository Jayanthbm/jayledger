import NetInfo from '@react-native-community/netinfo';
import { logger } from '../../utils/logger';

/**
 * Checks if the device is currently online.
 */
export const isOnline = async (): Promise<boolean> => {
  const state = await NetInfo.fetch();
  // On iOS `isInternetReachable` can be `null` while unknown. Only an explicit
  // `false` means offline; otherwise let the request itself fail if needed.
  return !!state.isConnected && state.isInternetReachable !== false;
};

/**
 * Common sync metadata types.
 */
export interface SyncResult {
  success: boolean;
  count?: number;
  error?: unknown;
  timestamp: number;
}

/**
 * Shared sync logging utility.
 */
export const syncLog = (entity: string, message: string) => {
  logger.log(`[Sync:${entity}] [${new Date().toISOString()}] ${message}`);
};
