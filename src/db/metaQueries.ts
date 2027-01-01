import { getDb } from './database';
import { Category, Payee, Goal, GoalContribution } from '../models/types';

/**
 * Meta Entity CRUD (Categories, Payees, Goals).
 */

export const getCategories = async (userId: string) => {
  const db = getDb();
  return db.getAllAsync<Category>(
    `SELECT * FROM categories WHERE user_id = ? ORDER BY priority ASC, name ASC`,
    [userId],
  );
};

export const getPayees = async (userId: string) => {
  const db = getDb();
  return db.getAllAsync<Payee>(
    `SELECT * FROM payees WHERE user_id = ? ORDER BY priority ASC, name ASC`,
    [userId],
  );
};

export const insertCategory = async (category: Category, syncStatus: number = 1) => {
  const db = getDb();

  let priority = category.priority ?? 0;
  if (priority === 0) {
    const result = await db.getFirstAsync<{ maxP: number }>(
      'SELECT MAX(priority) as maxP FROM categories WHERE user_id = ?',
      [category.user_id],
    );
    priority = (result?.maxP || 0) + 1;
  }

  await db.runAsync(
    `INSERT OR REPLACE INTO categories (id, name, type, icon, app_icon, user_id, is_living_cost, priority, sync_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      category.id,
      category.name ?? '',
      category.type,
      category.icon ?? null,
      category.app_icon ?? null,
      category.user_id,
      category.is_living_cost ? 1 : 0,
      priority,
      syncStatus,
    ],
  );
};

export const insertPayee = async (payee: Payee, syncStatus: number = 1) => {
  const db = getDb();

  let priority = payee.priority ?? 0;
  if (priority === 0) {
    const result = await db.getFirstAsync<{ maxP: number }>(
      'SELECT MAX(priority) as maxP FROM payees WHERE user_id = ?',
      [payee.user_id],
    );
    priority = (result?.maxP || 0) + 1;
  }

  await db.runAsync(
    `INSERT OR REPLACE INTO payees (id, name, logo, user_id, priority, sync_status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [payee.id, payee.name ?? '', payee.logo ?? null, payee.user_id, priority, syncStatus],
  );
};

export const insertGoal = async (goal: Goal, syncStatus: number = 1) => {
  const db = getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO goals (id, name, logo, goal_amount, current_amount, target_date, user_id, sync_status, deleted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      goal.id,
      goal.name ?? '',
      goal.logo ?? null,
      goal.goal_amount,
      goal.current_amount,
      (goal as Goal & { target_date?: string | null }).target_date ?? null,
      goal.user_id,
      syncStatus,
    ],
  );
};

export const deleteGoalAsync = async (id: string, userId: string) => {
  const db = getDb();
  await db.runAsync('UPDATE goals SET deleted = 1, sync_status = 1 WHERE id = ? AND user_id = ?', [
    id,
    userId,
  ]);
};

export const getGoalContributions = async (
  goalId: string,
  userId: string,
): Promise<GoalContribution[]> => {
  const db = getDb();
  return await db.getAllAsync<GoalContribution>(
    `SELECT * FROM goal_contributions
     WHERE goal_id = ? AND user_id = ? AND deleted = 0
     ORDER BY date DESC, created_at DESC`,
    [goalId, userId],
  );
};

export const insertGoalContribution = async (
  contribution: GoalContribution,
  syncStatus: number = 1,
  updateGoalTotal: boolean = true,
) => {
  const db = getDb();
  const createdAt = contribution.created_at || new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO goal_contributions
       (id, goal_id, user_id, amount, note, date, created_at, sync_status, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        contribution.id,
        contribution.goal_id,
        contribution.user_id,
        contribution.amount,
        contribution.note ?? null,
        contribution.date,
        createdAt,
        syncStatus,
      ],
    );

    if (updateGoalTotal) {
      await db.runAsync(
        `UPDATE goals
         SET current_amount = current_amount + ?, sync_status = 1
         WHERE id = ? AND user_id = ?`,
        [contribution.amount, contribution.goal_id, contribution.user_id],
      );
    }
  });
};

export const deleteGoalContributionAsync = async (
  id: string,
  goalId: string,
  amount: number,
  userId: string,
) => {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE goal_contributions SET deleted = 1, sync_status = 1 WHERE id = ? AND user_id = ?',
      [id, userId],
    );
    await db.runAsync(
      `UPDATE goals
       SET current_amount = MAX(0, current_amount - ?), sync_status = 1
       WHERE id = ? AND user_id = ?`,
      [amount, goalId, userId],
    );
  });
};

export const toggleCategoryLivingCost = async (categoryId: string, isLivingCost: boolean) => {
  const db = getDb();
  await db.runAsync('UPDATE categories SET is_living_cost = ?, sync_status = 1 WHERE id = ?', [
    isLivingCost ? 1 : 0,
    categoryId,
  ]);
};

export const updateCategoryPriorities = async (
  updates: { id: string; priority: number }[],
  userId: string,
) => {
  const db = getDb();
  // Execute updates sequentially without explicit transaction
  // Each UPDATE is atomic, and we're just updating priority fields
  for (const update of updates) {
    await db.runAsync(
      `UPDATE categories SET priority = ?, sync_status = 1 WHERE id = ? AND user_id = ?`,
      [update.priority, update.id, userId],
    );
  }
};

export const updatePayeePriorities = async (
  updates: { id: string; priority: number }[],
  userId: string,
) => {
  const db = getDb();
  // Execute updates sequentially without explicit transaction
  // Each UPDATE is atomic, and we're just updating priority fields
  for (const update of updates) {
    await db.runAsync(
      `UPDATE payees SET priority = ?, sync_status = 1 WHERE id = ? AND user_id = ?`,
      [update.priority, update.id, userId],
    );
  }
};
