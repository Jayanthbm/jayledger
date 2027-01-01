import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';

/**
 * Pushes unsynced local goals to Supabase.
 */
export const pushLocalGoals = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedGoals = await db.getAllAsync<{
    id: string;
    name: string;
    logo: string | null;
    goal_amount: number;
    current_amount: number;
    target_date?: string | null;
    user_id: string;
    sync_status: number;
    deleted: number;
  }>('SELECT * FROM goals WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsyncedGoals.length === 0) return true;

  syncLog('Goals', `Pushing ${unsyncedGoals.length} unsynced goals...`);
  let allSucceeded = true;

  for (const goal of unsyncedGoals) {
    if (goal.deleted === 1) {
      const { error } = await supabase.from(TABLES.GOALS).delete().eq('id', goal.id);
      if (!error) {
        await db.runAsync('DELETE FROM goals WHERE id = ?', [goal.id]);
      } else {
        allSucceeded = false;
        logger.error(`[Sync:Goals] Error deleting goal ${goal.id}:`, error);
      }
    } else {
      const goalToPush: Record<string, unknown> = {
        id: goal.id,
        name: goal.name,
        logo: goal.logo ?? null,
        goal_amount: goal.goal_amount,
        current_amount: goal.current_amount,
        user_id: goal.user_id,
      };
      if (goal.target_date !== undefined) {
        goalToPush.target_date = goal.target_date ?? null;
      }
      const { error } = await supabase
        .from(TABLES.GOALS)
        .upsert([goalToPush], { onConflict: 'id' });
      if (!error) {
        await db.runAsync('UPDATE goals SET sync_status = 0 WHERE id = ?', [goal.id]);
      } else {
        allSucceeded = false;
        logger.error(`[Sync:Goals] Error pushing goal ${goal.id}:`, error);
      }
    }
  }

  return allSucceeded;
};

/**
 * Syncs goals and contributions from Supabase to local DB safely.
 * Pushes contributions first so remote triggers update current_amount before pulling goals.
 */
export const syncGoals = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Goals', 'Starting Sync...');
  await pushLocalGoals(userId);
  await pushLocalGoalContributions(userId);

  const db = getDb();
  const { data: goals, error } = await supabase
    .from(TABLES.GOALS)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:Goals] Error pulling goals:', error);
    throw error;
  }

  if (goals) {
    await runInDbTransaction(db, async () => {
      const pendingRows = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM goals WHERE user_id = ? AND sync_status = 1',
        [userId],
      );
      const pendingIds = new Set(pendingRows.map((r) => r.id));

      await db.runAsync('DELETE FROM goals WHERE user_id = ? AND sync_status = 0', [userId]);
      for (const item of goals) {
        if (pendingIds.has(item.id)) continue;
        await db.runAsync(
          `INSERT OR REPLACE INTO goals (id, name, logo, goal_amount, current_amount, target_date, user_id, sync_status, deleted)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
          [
            item.id,
            item.name ?? '',
            item.logo ?? null,
            item.goal_amount || 0,
            item.current_amount || 0,
            item.target_date ?? null,
            item.user_id,
          ],
        );
      }
    });
    syncLog('Goals', `Saved ${goals.length} goals to local DB.`);
    await AsyncStorage.setItem(
      `${STORAGE_KEYS.LAST_SYNC_GOALS}${userId}`,
      new Date().toISOString(),
    );
  }

  await pullGoalContributions(userId);
};

/**
 * Pushes unsynced local goal contributions to Supabase.
 * Safe to run before the remote table exists (errors are logged and skipped).
 */
export const pushLocalGoalContributions = async (userId: string) => {
  if (!(await isOnline())) return;

  const db = getDb();
  const unsynced = await db.getAllAsync<{
    id: string;
    goal_id: string;
    user_id: string;
    amount: number;
    note: string | null;
    date: string;
    created_at: string | null;
    sync_status: number;
    deleted: number;
  }>('SELECT * FROM goal_contributions WHERE user_id = ? AND sync_status = 1', [userId]);

  if (unsynced.length === 0) return;

  syncLog('GoalContributions', `Pushing ${unsynced.length} unsynced contributions...`);

  for (const entry of unsynced) {
    if (entry.deleted === 1) {
      const { error } = await supabase
        .from(TABLES.GOAL_CONTRIBUTIONS)
        .update({ deleted: true, updated_at: new Date().toISOString() })
        .eq('id', entry.id)
        .eq('user_id', userId);
      if (error) {
        logger.error('[Sync:GoalContributions] Push delete error:', error);
        syncLog('GoalContributions', `Push delete skipped: ${error.message}`);
        return;
      }
      await db.runAsync('DELETE FROM goal_contributions WHERE id = ? AND user_id = ?', [
        entry.id,
        userId,
      ]);
    } else {
      const { error } = await supabase.from(TABLES.GOAL_CONTRIBUTIONS).upsert(
        [
          {
            id: entry.id,
            goal_id: entry.goal_id,
            user_id: entry.user_id,
            amount: entry.amount,
            note: entry.note ?? null,
            date: entry.date,
            created_at: entry.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            deleted: false,
          },
        ],
        { onConflict: 'id' },
      );
      if (error) {
        logger.error('[Sync:GoalContributions] Push upsert error:', error);
        syncLog('GoalContributions', `Push upsert skipped: ${error.message}`);
        return;
      }
      await db.runAsync(
        'UPDATE goal_contributions SET sync_status = 0 WHERE id = ? AND user_id = ?',
        [entry.id, userId],
      );
    }
  }
};

const pullGoalContributions = async (userId: string) => {
  const db = getDb();
  const { data: rows, error } = await supabase
    .from(TABLES.GOAL_CONTRIBUTIONS)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    logger.error('[Sync:GoalContributions] Pull error:', error);
    syncLog('GoalContributions', `Pull skipped: ${error.message}`);
    return;
  }
  if (!rows) return;

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM goal_contributions WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    await db.runAsync('DELETE FROM goal_contributions WHERE user_id = ? AND sync_status = 0', [
      userId,
    ]);
    for (const item of rows) {
      if (item.deleted || pendingIds.has(item.id)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO goal_contributions
         (id, goal_id, user_id, amount, note, date, created_at, sync_status, deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        [
          item.id,
          item.goal_id,
          item.user_id,
          Number(item.amount) || 0,
          item.note ?? null,
          item.date,
          item.created_at || new Date().toISOString(),
        ],
      );
    }
  });

  syncLog('GoalContributions', `Saved ${rows.length} contributions to local DB.`);
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.LAST_SYNC_GOAL_CONTRIBUTIONS}${userId}`,
    new Date().toISOString(),
  );
};

/**
 * Syncs goal contributions from Supabase to local SQLite.
 */
export const syncGoalContributions = async (userId: string) => {
  if (!userId || !(await isOnline())) return;
  await pushLocalGoalContributions(userId);
  await pullGoalContributions(userId);
};
