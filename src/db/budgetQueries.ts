import { getDb } from './database';
import { Budget } from '../models/types';
import { generateUUID } from '../utils/commonUtils';
import { logger } from '../utils/logger';

/**
 * Budget CRUD and Spending Logic.
 */

export const getBudgets = async (userId: string) => {
  const db = getDb();
  return db.getAllAsync<Budget>(
    'SELECT * FROM budgets WHERE user_id = ? AND deleted = 0 ORDER BY name',
    [userId],
  );
};

export const addBudget = async (budget: Omit<Budget, 'id'>) => {
  const db = getDb();
  const id = generateUUID();
  logger.info(`[DB:Budget] adding: ${budget.name}`);
  await db.runAsync(
    `INSERT INTO budgets (id, user_id, name, amount, categories, interval, logo, start_date, deleted, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`,
    [
      id,
      budget.user_id,
      budget.name,
      budget.amount,
      budget.categories,
      budget.interval,
      budget.logo ?? null,
      budget.start_date,
    ],
  );
  return id;
};

export const updateBudget = async (id: string, budget: Partial<Budget>) => {
  const db = getDb();
  logger.info(`[DB:Budget] updating: ${id}`);
  const sets: string[] = ['sync_status = 1'];
  const params: (string | number | null)[] = [];
  if (budget.name !== undefined) {
    sets.push('name = ?');
    params.push(budget.name);
  }
  if (budget.amount !== undefined) {
    sets.push('amount = ?');
    params.push(budget.amount);
  }
  if (budget.categories !== undefined) {
    sets.push('categories = ?');
    params.push(budget.categories);
  }
  if (budget.interval !== undefined) {
    sets.push('interval = ?');
    params.push(budget.interval);
  }
  if (budget.logo !== undefined) {
    sets.push('logo = ?');
    params.push(budget.logo ?? null);
  }
  if (budget.start_date !== undefined) {
    sets.push('start_date = ?');
    params.push(budget.start_date);
  }
  params.push(id);
  await db.runAsync(`UPDATE budgets SET ${sets.join(', ')} WHERE id = ?`, params);
};

export const deleteBudget = async (id: string) => {
  const db = getDb();
  await db.runAsync('UPDATE budgets SET deleted = 1, sync_status = 1 WHERE id = ?', [id]);
};

export const getBudgetSpending = async (
  userId: string,
  categoryIds: string[],
  startDate: string,
  endDate: string,
) => {
  if (categoryIds.length === 0) return 0;
  const db = getDb();
  const placeholders = categoryIds.map(() => '?').join(',');
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT SUM(amount) as total FROM transactions
     WHERE user_id = ? AND deleted = 0 AND type = 'Expense'
     AND date >= ? AND date <= ?
     AND category_id IN (${placeholders})`,
    [userId, startDate, endDate, ...categoryIds],
  );
  return row?.total || 0;
};
