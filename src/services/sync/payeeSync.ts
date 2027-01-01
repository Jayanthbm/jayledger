import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';

/**
 * Pushes unsynced local payees to Supabase.
 */
export const pushLocalPayees = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedPayees = await db.getAllAsync<{
    id: string;
    name: string;
    logo: string | null;
    user_id: string;
    priority: number;
    sync_status: number;
  }>('SELECT * FROM payees WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsyncedPayees.length === 0) return true;

  syncLog('Payees', `Pushing ${unsyncedPayees.length} unsynced payees...`);
  let allSucceeded = true;

  for (const payee of unsyncedPayees) {
    const { sync_status: _sync, ...payeeToPush } = payee;
    const { error } = await supabase
      .from(TABLES.PAYEES)
      .upsert([payeeToPush], { onConflict: 'id' });
    if (!error) {
      await db.runAsync('UPDATE payees SET sync_status = 0 WHERE id = ?', [payee.id]);
    } else {
      allSucceeded = false;
      logger.error(`[Sync:Payees] Error pushing payee ${payee.id}:`, error);
    }
  }

  return allSucceeded;
};

/**
 * Syncs payees from Supabase to local DB while preserving unsynced local rows.
 */
export const syncPayees = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Payees', 'Starting Sync...');
  await pushLocalPayees(userId);

  const db = getDb();
  const { data: payees, error } = await supabase
    .from(TABLES.PAYEES)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:Payees] Error pulling payees:', error);
    throw error;
  }
  if (!payees) return;

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM payees WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    await db.runAsync('DELETE FROM payees WHERE user_id = ? AND sync_status = 0', [userId]);
    for (const item of payees) {
      if (pendingIds.has(item.id)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO payees (id, name, logo, user_id, priority, sync_status)
         VALUES (?, ?, ?, ?, ?, 0)`,
        [item.id, item.name ?? '', item.logo ?? null, item.user_id, item.priority ?? 0],
      );
    }
  });
  syncLog('Payees', `Saved ${payees.length} payees to local DB.`);
  await AsyncStorage.setItem(`${STORAGE_KEYS.LAST_SYNC_PAYEES}${userId}`, new Date().toISOString());
};
