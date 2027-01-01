import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';

/**
 * Pushes unsynced local transaction groups (including soft deletes) to Supabase.
 */
export const pushLocalGroups = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedGroups = await db.getAllAsync<{
    id: string;
    name: string;
    description: string | null;
    user_id: string;
    priority: number;
    sync_status: number;
    deleted?: number;
  }>('SELECT * FROM transaction_groups WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsyncedGroups.length === 0) return true;

  syncLog('Groups', `Pushing ${unsyncedGroups.length} unsynced groups...`);
  let allSucceeded = true;

  for (const group of unsyncedGroups) {
    if (group.deleted === 1) {
      const { error } = await supabase.from(TABLES.TRANSACTION_GROUPS).delete().eq('id', group.id);
      if (!error) {
        await db.runAsync('DELETE FROM transaction_groups WHERE id = ?', [group.id]);
      } else {
        allSucceeded = false;
        logger.error(`[Sync:Groups] Error deleting group ${group.id}:`, error);
      }
      continue;
    }

    const { sync_status: _sync, deleted: _del, ...groupToPush } = group;
    const { error } = await supabase
      .from(TABLES.TRANSACTION_GROUPS)
      .upsert([groupToPush], { onConflict: 'id' });
    if (!error) {
      await db.runAsync('UPDATE transaction_groups SET sync_status = 0 WHERE id = ?', [group.id]);
    } else {
      allSucceeded = false;
      logger.error(`[Sync:Groups] Error pushing group ${group.id}:`, error);
    }
  }

  return allSucceeded;
};

/**
 * Syncs transaction groups from Supabase to local DB while preserving unsynced local rows.
 */
export const syncGroups = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Groups', 'Starting Sync...');
  await pushLocalGroups(userId);

  const db = getDb();
  const { data: groups, error } = await supabase
    .from(TABLES.TRANSACTION_GROUPS)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:Groups] Error pulling groups:', error);
    throw error;
  }
  if (!groups) return;

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM transaction_groups WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    await db.runAsync('DELETE FROM transaction_groups WHERE user_id = ? AND sync_status = 0', [
      userId,
    ]);
    for (const item of groups) {
      if (pendingIds.has(item.id)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO transaction_groups (id, name, description, user_id, priority, sync_status, deleted)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
        [item.id, item.name ?? '', item.description ?? null, item.user_id, item.priority ?? 0],
      );
    }
  });
  syncLog('Groups', `Saved ${groups.length} groups to local DB.`);
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.LAST_SYNC_TRANSACTION_GROUPS}${userId}`,
    new Date().toISOString(),
  );
};
