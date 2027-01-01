import { Platform } from 'react-native';
import { logger } from '../utils/logger';

const DB_FILENAME = 'jmoney.db';
const BACKUP_FILENAME = 'last-good.db';

/**
 * Writes a rolling local snapshot (`last-good.db`) of the SQLite database file
 * before a full sync or reset using the modern `expo-file-system` File/Paths API.
 * Silently no-ops on web or if FileSystem is unavailable.
 */
export async function createPreSyncBackup(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    // Dynamic require keeps Jest / non-native runtimes clean without mocking expo-file-system.
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const source = new File(Paths.document, 'SQLite', DB_FILENAME);
    if (!source.exists) return null;

    const destination = new File(Paths.document, 'SQLite', BACKUP_FILENAME);
    if (destination.exists) {
      destination.delete();
    }
    source.copy(destination);
    return destination.uri;
  } catch (error) {
    logger.warn('[Backup] Failed to create pre-sync DB snapshot:', error);
    return null;
  }
}
