import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';

/**
 * Pushes unsynced local budgets to Supabase.
 */
export const pushLocalBudgets = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedBudgets = await db.getAllAsync<{
    id: string;
    name: string;
    logo: string | null;
    amount: number;
    interval: string;
    start_date: string;
    categories: string;
    user_id: string;
    sync_status: number;
    deleted: number;
  }>('SELECT * FROM budgets WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsyncedBudgets.length === 0) return true;

  syncLog('Budgets', `Pushing ${unsyncedBudgets.length} unsynced budgets...`);
  let allSucceeded = true;

  for (const budget of unsyncedBudgets) {
    if (budget.deleted === 1) {
      const { error } = await supabase.from(TABLES.BUDGETS).delete().eq('id', budget.id);
      if (!error) {
        await db.runAsync('DELETE FROM budgets WHERE id = ?', [budget.id]);
      } else {
        allSucceeded = false;
        logger.error(`[Sync:Budgets] Error deleting budget ${budget.id}:`, error);
      }
      continue;
    }

    const { sync_status: _sync, deleted: _del, categories, ...rest } = budget;
    // Standardize interval for Supabase constraint (Month vs Monthly)
    const interval = budget.interval === 'Monthly' ? 'Month' : budget.interval;

    let categoriesArray: string[] = [];
    try {
      categoriesArray = JSON.parse(categories || '[]');
    } catch (e) {
      allSucceeded = false;
      logger.error(`[Sync:Budgets] Invalid categories JSON for budget ${budget.id}:`, e);
      continue;
    }
    if (categoriesArray.length === 0) {
      allSucceeded = false;
      logger.error(`[Sync:Budgets] Skipping budget ${budget.id} due to empty categories array`);
      continue;
    }

    const budgetToPush = {
      ...rest,
      interval,
      categories: categoriesArray,
    };
    const { error } = await supabase
      .from(TABLES.BUDGETS)
      .upsert([budgetToPush], { onConflict: 'id' });
    if (!error) {
      await db.runAsync('UPDATE budgets SET sync_status = 0 WHERE id = ?', [budget.id]);
      logger.info(`[Sync:Budgets] Successfully pushed budget: ${budget.name}`);
    } else {
      allSucceeded = false;
      logger.error(`[Sync:Budgets] Failed to push budget ${budget.id}:`, error);
    }
  }

  return allSucceeded;
};

/**
 * Syncs budgets from Supabase to local DB while preserving unsynced local rows.
 */
export const syncBudgets = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Budgets', 'Starting Sync...');
  await pushLocalBudgets(userId);

  const db = getDb();
  const { data: budgets, error } = await supabase
    .from(TABLES.BUDGETS)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:Budgets] Pull failed:', error);
    throw error;
  }
  if (!budgets) return;

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM budgets WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    await db.runAsync('DELETE FROM budgets WHERE user_id = ? AND sync_status = 0', [userId]);
    for (const item of budgets) {
      if (pendingIds.has(item.id)) continue;
      const categories = item.categories ? JSON.stringify(item.categories) : '[]';
      await db.runAsync(
        `INSERT OR REPLACE INTO budgets (id, name, logo, amount, interval, start_date, categories, user_id, sync_status, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        [
          item.id,
          item.name ?? '',
          item.logo ?? null,
          item.amount || 0,
          item.interval,
          item.start_date,
          categories,
          item.user_id,
        ],
      );
    }
  });
  syncLog('Budgets', `Saved ${budgets.length} budgets to local DB.`);
  logger.info(`[Sync:Budgets] Pulled ${budgets.length} budgets from Supabase`);
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.LAST_SYNC_BUDGETS}${userId}`,
    new Date().toISOString(),
  );
};
