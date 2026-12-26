import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';

/**
 * Pushes unsynced local goals to Supabase.
 */
export const pushLocalGoals = async (userId: string) => {
  if (!(await isOnline())) return;

  const db = getDb();
  const unsyncedGoals = await db.getAllAsync<{
    id: string;
    name: string;
    logo: string;
    goal_amount: number;
    current_amount: number;
    user_id: string;
    sync_status: number;
    deleted: number;
  }>(`SELECT * FROM goals WHERE user_id = '${userId}' AND sync_status = 1`);

  if (unsyncedGoals.length === 0) return;

  syncLog('Goals', `Pushing ${unsyncedGoals.length} unsynced goals...`);

  for (const goal of unsyncedGoals) {
    let success = false;
    if (goal.deleted === 1) {
      const { error } = await supabase.from(TABLES.GOALS).delete().eq('id', goal.id);
      if (!error) success = true;
    } else {
      const { sync_status: _sync, deleted: _del, ...goalToPush } = goal;
      const { error } = await supabase
        .from(TABLES.GOALS)
        .upsert([goalToPush], { onConflict: 'id' });
      if (!error) success = true;
    }

    if (success) {
      if (goal.deleted === 1) {
        await db.execAsync(`DELETE FROM goals WHERE id = '${goal.id}'`);
      } else {
        await db.execAsync(`UPDATE goals SET sync_status = 0 WHERE id = '${goal.id}'`);
      }
    }
  }
};

/**
 * Syncs goals from Supabase to local DB.
 */
export const syncGoals = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Goals', 'Starting Sync...');
  await pushLocalGoals(userId);

  const db = getDb();
  const { data: goals, error } = await supabase
    .from(TABLES.GOALS)
    .select('*')
    .eq('user_id', userId);

  if (!error && goals) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`DELETE FROM goals WHERE user_id = '${userId}'`);
      for (const item of goals) {
        const name = (item.name || '').replace(/'/g, "''");
        const logo = (item.logo || '').replace(/'/g, "''");
        await db.execAsync(
          `INSERT OR REPLACE INTO goals (id, name, logo, goal_amount, current_amount, user_id, sync_status, deleted)
           VALUES ('${item.id}', '${name}', '${logo}', ${item.goal_amount || 0}, ${item.current_amount || 0}, '${item.user_id}', 0, 0)`,
        );
      }
    });
    syncLog('Goals', `Saved ${goals.length} goals to local DB.`);
    await AsyncStorage.setItem(
      `${STORAGE_KEYS.LAST_SYNC_GOALS}${userId}`,
      new Date().toISOString(),
    );
  }

  await syncGoalContributions(userId);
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
  }>(`SELECT * FROM goal_contributions WHERE user_id = ? AND sync_status = 1`, [userId]);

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
        syncLog('GoalContributions', `Push delete skipped: ${error.message}`);
        return;
      }
      await db.runAsync(`DELETE FROM goal_contributions WHERE id = ? AND user_id = ?`, [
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
        syncLog('GoalContributions', `Push upsert skipped: ${error.message}`);
        return;
      }
      await db.runAsync(
        `UPDATE goal_contributions SET sync_status = 0 WHERE id = ? AND user_id = ?`,
        [entry.id, userId],
      );
    }
  }
};

/**
 * Syncs goal contributions from Supabase to local SQLite.
 * Safe to run before the remote table exists (errors are logged and skipped).
 */
export const syncGoalContributions = async (userId: string) => {
  if (!userId || !(await isOnline())) return;

  await pushLocalGoalContributions(userId);

  const db = getDb();
  const { data: rows, error } = await supabase
    .from(TABLES.GOAL_CONTRIBUTIONS)
    .select('*')
    .eq('user_id', userId);

  if (error) {
    syncLog('GoalContributions', `Pull skipped: ${error.message}`);
    return;
  }
  if (!rows) return;

  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM goal_contributions WHERE user_id = ? AND sync_status = 0`, [
      userId,
    ]);
    for (const item of rows) {
      if (item.deleted) continue;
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
