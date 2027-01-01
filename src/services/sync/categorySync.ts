import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';

/**
 * Pushes unsynced local categories to Supabase.
 */
export const pushLocalCategories = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedCategories = await db.getAllAsync<{
    id: string;
    name: string;
    type: string;
    icon: string | null;
    app_icon: string | null;
    user_id: string;
    priority: number;
    sync_status: number;
    is_living_cost: number;
  }>('SELECT * FROM categories WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsyncedCategories.length === 0) return true;

  syncLog('Categories', `Pushing ${unsyncedCategories.length} unsynced categories...`);
  let allSucceeded = true;

  for (const cat of unsyncedCategories) {
    const catToPush = {
      id: cat.id,
      name: cat.name,
      type: cat.type,
      icon: cat.icon ?? null,
      app_icon: cat.app_icon ?? null,
      user_id: cat.user_id,
      priority: cat.priority ?? 0,
      is_living_cost: Boolean(cat.is_living_cost),
    };
    const { error } = await supabase
      .from(TABLES.CATEGORIES)
      .upsert([catToPush], { onConflict: 'id' });
    if (!error) {
      await db.runAsync('UPDATE categories SET sync_status = 0 WHERE id = ?', [cat.id]);
    } else {
      allSucceeded = false;
      logger.error(`[Sync:Categories] Error pushing category ${cat.id}:`, error);
    }
  }

  return allSucceeded;
};

/**
 * Syncs categories from Supabase to local DB while preserving unsynced local rows and is_living_cost.
 */
export const syncCategories = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Categories', 'Starting Sync...');
  await pushLocalCategories(userId);

  const db = getDb();
  const { data: categories, error } = await supabase
    .from(TABLES.CATEGORIES)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:Categories] Error pulling categories:', error);
    throw error;
  }
  if (!categories) return;

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM categories WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    await db.runAsync('DELETE FROM categories WHERE user_id = ? AND sync_status = 0', [userId]);
    for (const item of categories) {
      if (pendingIds.has(item.id)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO categories (id, name, type, icon, app_icon, user_id, priority, is_living_cost, sync_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          item.id,
          item.name ?? '',
          item.type,
          item.icon ?? null,
          item.app_icon ?? null,
          item.user_id,
          item.priority ?? 0,
          item.is_living_cost ? 1 : 0,
        ],
      );
    }
  });
  syncLog('Categories', `Saved ${categories.length} categories to local DB.`);
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.LAST_SYNC_CATEGORIES}${userId}`,
    new Date().toISOString(),
  );
};
