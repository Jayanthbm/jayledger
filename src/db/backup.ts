import { Platform } from 'react-native';
import { logger } from '../utils/logger';

const DB_FILENAME = 'jmoney.db';
const BACKUP_FILENAME = 'last-good.db';

/**
 * Writes a rolling local snapshot (`last-good.db`) of the SQLite database file
 * before a full sync or reset. Silently no-ops on web or if FileSystem is unavailable.
 */
export async function createPreSyncBackup(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    // Use dynamic require so Jest / non-native runtimes don't break on import.
     
    const FileSystem =
      require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
    const docDir = FileSystem.documentDirectory;
    if (!docDir) return null;

    const dbUri = `${docDir}SQLite/${DB_FILENAME}`;
    const backupUri = `${docDir}SQLite/${BACKUP_FILENAME}`;
    const info = await FileSystem.getInfoAsync(dbUri);
    if (!info.exists) return null;

    await FileSystem.copyAsync({ from: dbUri, to: backupUri });
    return backupUri;
  } catch (error) {
    logger.warn('[Backup] Failed to create pre-sync DB snapshot:', error);
    return null;
  }
}
