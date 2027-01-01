import { getDb } from './database';

export interface TablePendingCount {
  table: string;
  label: string;
  pendingCount: number;
}

export interface SyncHealthSummary {
  totalPending: number;
  tables: TablePendingCount[];
}

const SYNC_TABLES: { table: string; label: string }[] = [
  { table: 'transactions', label: 'Transactions' },
  { table: 'categories', label: 'Categories' },
  { table: 'payees', label: 'Payees' },
  { table: 'transaction_groups', label: 'Groups' },
  { table: 'quick_transactions', label: 'Quick Transactions' },
  { table: 'budgets', label: 'Budgets' },
  { table: 'goals', label: 'Goals' },
  { table: 'goal_contributions', label: 'Goal Contributions' },
];

/**
 * Returns per-table counts of rows with sync_status = 1 waiting to upload.
 * Powers the Sync Health / Pending Changes viewer in Settings.
 */
export const getSyncHealthSummary = async (userId: string): Promise<SyncHealthSummary> => {
  const db = getDb();
  const tables: TablePendingCount[] = [];
  let totalPending = 0;

  for (const entry of SYNC_TABLES) {
    const row = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM ${entry.table} WHERE user_id = ? AND sync_status = 1`,
      [userId],
    );
    const pendingCount = row?.count ?? 0;
    totalPending += pendingCount;
    tables.push({ table: entry.table, label: entry.label, pendingCount });
  }

  return { totalPending, tables };
};

export interface PendingChangeItem {
  id: string;
  table: string;
  label: string;
  deleted: boolean;
}

/**
 * Lists pending unsynced row IDs across tables so users can inspect before resetting/forcing sync.
 */
export const getPendingChangesList = async (userId: string): Promise<PendingChangeItem[]> => {
  const db = getDb();
  const items: PendingChangeItem[] = [];

  for (const entry of SYNC_TABLES) {
    const hasDeletedCol = !['categories', 'payees'].includes(entry.table);
    const sql = hasDeletedCol
      ? `SELECT id, COALESCE(deleted, 0) as deleted FROM ${entry.table} WHERE user_id = ? AND sync_status = 1 LIMIT 50`
      : `SELECT id, 0 as deleted FROM ${entry.table} WHERE user_id = ? AND sync_status = 1 LIMIT 50`;
    const rows = await db.getAllAsync<{ id: string; deleted: number }>(sql, [userId]);
    for (const row of rows) {
      items.push({
        id: row.id,
        table: entry.table,
        label: entry.label,
        deleted: row.deleted === 1,
      });
    }
  }

  return items;
};
