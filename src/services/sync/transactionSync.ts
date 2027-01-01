import { supabase } from '../supabase';
import { getDb } from '../../db/database';
import { runInDbTransaction } from '../../db/txLock';
import { getUnsyncedTransactions, updateTransactionSyncStatus } from '../../db/queries';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isOnline, syncLog } from './baseSync';
import { STORAGE_KEYS, TABLES } from '../../constants';
import { logger } from '../../utils/logger';
import { Transaction } from '../../models/types';
import {
  getTransactionDate,
  toSupabaseTransactionTimestamp,
} from '../../utils/transactionTimestamp';

/**
 * Pushes unsynced local transactions to Supabase.
 * Returns true if all pushes succeeded, false if any error occurred.
 */
export const pushLocalTransactions = async (userId: string): Promise<boolean> => {
  if (!(await isOnline())) return false;

  const db = getDb();
  const unsyncedTx = await getUnsyncedTransactions(userId);

  if (unsyncedTx.length === 0) return true;

  syncLog('Transactions', `Pushing ${unsyncedTx.length} unsynced transactions...`);
  let allSucceeded = true;

  for (const tx of unsyncedTx) {
    if (tx.deleted === 1) {
      const { error } = await supabase.from(TABLES.TRANSACTIONS).delete().eq('id', tx.id);
      if (!error) {
        await db.runAsync('DELETE FROM transactions WHERE id = ?', [tx.id]);
      } else {
        allSucceeded = false;
        logger.error(`[Sync:Transactions] Error deleting transaction ${tx.id}:`, error);
      }
      continue;
    }

    const txToPush = {
      id: tx.id,
      user_id: tx.user_id,
      amount: tx.amount,
      transaction_timestamp: toSupabaseTransactionTimestamp(tx.transaction_timestamp),
      description: tx.description || '',
      category_id: tx.category_id,
      payee_id: tx.payee_id === 'null' ? null : (tx.payee_id ?? null),
      group_id: tx.group_id === 'null' ? null : (tx.group_id ?? null),
      type: tx.type || 'Expense',
      product_link: tx.product_link || null,
      latitude: tx.latitude ?? null,
      longitude: tx.longitude ?? null,
      created_at: tx.created_at || new Date().toISOString(),
      updated_at: tx.updated_at || new Date().toISOString(),
      ...(tx.tid && tx.tid !== 0 ? { tid: tx.tid } : {}),
    };

    const { data, error } = await supabase
      .from(TABLES.TRANSACTIONS)
      .upsert([txToPush], { onConflict: 'id' })
      .select('tid');

    if (error) {
      allSucceeded = false;
      logger.error(`[Sync:Transactions] Error pushing transaction ${tx.id}:`, error);
    } else {
      const newTid = data?.[0]?.tid;
      if (newTid) {
        await db.runAsync('UPDATE transactions SET tid = ?, sync_status = 0 WHERE id = ?', [
          newTid,
          tx.id,
        ]);
        logger.info(`[Sync:Transactions] Pushed ${tx.id}, new tid: ${newTid}`);
      } else {
        await updateTransactionSyncStatus(tx.id, 0);
        logger.info(`[Sync:Transactions] Pushed ${tx.id} (no tid change)`);
      }
    }
  }

  return allSucceeded;
};

type RemoteTransactionRow = Transaction & {
  categories: { name: string; icon: string; app_icon: string } | null;
  payees: { name: string; logo: string } | null;
  transaction_groups: { name: string } | null;
};

/**
 * Syncs transactions from Supabase to local DB safely (never deletes before fetch succeeds).
 */
export const syncTransactions = async (userId: string, isPartial = true) => {
  if (!userId || !(await isOnline())) return;

  syncLog('Transactions', `Starting ${isPartial ? 'Partial' : 'Force'} Sync...`);

  const pushOk = await pushLocalTransactions(userId);
  if (!pushOk && !isPartial) {
    throw new Error('Aborting full transaction sync because local changes failed to upload.');
  }

  const db = getDb();
  let lastTid = 0;

  if (isPartial) {
    const localMax = await db.getFirstAsync<{ max_tid: number }>(
      'SELECT MAX(tid) as max_tid FROM transactions WHERE user_id = ?',
      [userId],
    );
    lastTid = localMax?.max_tid || 0;
  }

  const CHUNK_SIZE = 1000;
  let offset = 0;
  let hasMore = true;
  const fetchedRows: RemoteTransactionRow[] = [];

  while (hasMore) {
    const { data: rawData, error } = await supabase
      .from(TABLES.TRANSACTIONS)
      .select(
        `
        *,
        categories:category_id (
          name,
          icon,
          app_icon
        ),
        payees:payee_id (
          name,
          logo
        ),
        transaction_groups:group_id (
          name
        )
      `,
      )
      .eq('user_id', userId)
      .gt('tid', lastTid)
      .order('tid', { ascending: true })
      .range(offset, offset + CHUNK_SIZE - 1);

    if (error) {
      logger.error('[Sync:Transactions] Error pulling transactions:', error);
      throw error;
    }

    const page: RemoteTransactionRow[] = (rawData || []).map((item: RemoteTransactionRow) => ({
      ...item,
      category_name: item.categories?.name,
      category_icon: item.categories?.icon,
      category_app_icon: item.categories?.app_icon,
      payee_name: item.payees?.name,
      payee_logo: item.payees?.logo,
      group_name: item.transaction_groups?.name,
    }));

    if (page.length === 0) {
      hasMore = false;
      break;
    }

    fetchedRows.push(...page);
    if (page.length < CHUNK_SIZE) {
      hasMore = false;
    } else {
      offset += CHUNK_SIZE;
    }
  }

  await runInDbTransaction(db, async () => {
    const pendingRows = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM transactions WHERE user_id = ? AND sync_status = 1',
      [userId],
    );
    const pendingIds = new Set(pendingRows.map((r) => r.id));

    if (!isPartial) {
      await db.runAsync('DELETE FROM transactions WHERE user_id = ? AND sync_status = 0', [userId]);
    }

    for (const item of fetchedRows) {
      if (pendingIds.has(item.id)) continue;

      await db.runAsync(
        `INSERT OR REPLACE INTO transactions (
          id, amount, description, transaction_timestamp, date,
          category_id, category_name, category_icon, category_app_icon,
          payee_id, payee_name, payee_logo,
          type, user_id, product_link, tid, latitude, longitude,
          sync_status, group_id, group_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          item.id,
          item.amount,
          item.description ?? '',
          item.transaction_timestamp,
          getTransactionDate(item.transaction_timestamp),
          item.category_id ?? null,
          item.category_name ?? null,
          item.category_icon ?? null,
          item.category_app_icon ?? null,
          item.payee_id ?? null,
          item.payee_name ?? null,
          item.payee_logo ?? null,
          item.type ?? 'Expense',
          userId,
          item.product_link ?? null,
          item.tid ?? 0,
          item.latitude ?? null,
          item.longitude ?? null,
          item.group_id ?? null,
          item.group_name ?? null,
        ],
      );
    }
  });

  syncLog('Transactions', `Saved ${fetchedRows.length} transactions to local DB.`);
  logger.info(`[Sync:Transactions] Successfully pulled and saved ${fetchedRows.length} items`);

  await AsyncStorage.setItem(
    `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
    new Date().toISOString(),
  );
  syncLog('Transactions', 'Sync completed.');
};
