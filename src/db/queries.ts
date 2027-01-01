import { getDb } from './database';

export * from './transactionQueries';
export * from './budgetQueries';
export * from './reportQueries';
export * from './quickTransactionQueries';
export { updateQuickTransactionPriorities } from './quickTransactionQueries';
export * from './metaQueries';
export { updateCategoryPriorities, updatePayeePriorities } from './metaQueries';
export * from './groupQueries';
export * from './syncHealthQueries';

/**
 * Global application maintenance queries.
 */

export const resetAppData = async (userId: string) => {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM budgets WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM goal_contributions WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM goals WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM categories WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM payees WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM transaction_groups WHERE user_id = ?', [userId]);
    await db.runAsync('DELETE FROM quick_transactions WHERE user_id = ?', [userId]);
  });
};
