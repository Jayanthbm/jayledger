import { endOfMonth, format, startOfMonth } from 'date-fns';
import { getBudgets, getBudgetSpending, getTransactionsByDateRange } from '../db/queries';
import { Budget, Transaction } from '../models/types';
import { syncBudgets } from './syncService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';
import { notifyBudgetThreshold } from './notificationService';

export interface EnrichedBudget extends Budget {
  spent: number;
}

export const fetchBudgetsWithSpending = async (
  userId: string,
  startDateStr: string,
  endDateStr: string,
  sortBy: 'name' | 'amount' | 'spent' | 'remaining',
  sortAsc: boolean,
): Promise<EnrichedBudget[]> => {
  const budgets = await getBudgets(userId);
  const enriched: EnrichedBudget[] = await Promise.all(
    budgets.map(async (b) => {
      let categoryIds: string[] = [];
      try {
        categoryIds = JSON.parse(b.categories);
      } catch (_e) {
        logger.error('Error parsing budget categories:', _e);
      }
      const spent = await getBudgetSpending(userId, categoryIds, startDateStr, endDateStr);
      return { ...b, spent };
    }),
  );

  return [...enriched].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
    else if (sortBy === 'amount') cmp = a.amount - b.amount;
    else if (sortBy === 'spent') cmp = a.spent - b.spent;
    else if (sortBy === 'remaining') cmp = a.amount - a.spent - (b.amount - b.spent);

    return sortAsc ? cmp : -cmp;
  });
};

export const fetchBudgetDrillDown = async (
  userId: string,
  categoriesJson: string,
  startDateStr: string,
  endDateStr: string,
): Promise<Transaction[]> => {
  let categoryIds: string[] = [];
  try {
    categoryIds = JSON.parse(categoriesJson);
  } catch {
    return [];
  }

  const all = await getTransactionsByDateRange(userId, startDateStr, endDateStr);
  return all.filter((t) => t.category_id && categoryIds.includes(t.category_id));
};

export const handleBudgetSync = async (userId: string) => {
  logger.info(`[BudgetService] Triggering sync for user: ${userId}`);
  await syncBudgets(userId);
  await AsyncStorage.setItem(`@initial_budget_sync_checked_${userId}`, 'true');
  logger.info(`[BudgetService] Sync completed for user: ${userId}`);
};

const BUDGET_ALERT_KEY_PREFIX = '@budget_alert_sent_';
export const BUDGET_ALERT_THRESHOLD_KEY = '@budget_alert_threshold';
export type BudgetAlertThreshold = 0 | 70 | 80 | 90 | 100;

export const getBudgetAlertThreshold = async (): Promise<BudgetAlertThreshold> => {
  const raw = await AsyncStorage.getItem(BUDGET_ALERT_THRESHOLD_KEY);
  const parsed = raw ? Number(raw) : 0;
  if (parsed === 70 || parsed === 80 || parsed === 90 || parsed === 100) return parsed;
  return 0;
};

export const setBudgetAlertThreshold = async (threshold: BudgetAlertThreshold): Promise<void> => {
  await AsyncStorage.setItem(BUDGET_ALERT_THRESHOLD_KEY, String(threshold));
};

/**
 * Checks active budgets for the given month and fires at most one local notification
 * per budget/period/threshold (configured threshold and 100%+).
 */
export const checkBudgetThresholds = async (
  userId: string,
  referenceDate: Date = new Date(),
): Promise<void> => {
  const configuredThreshold = await getBudgetAlertThreshold();
  if (configuredThreshold === 0) return;

  const startDateStr = format(startOfMonth(referenceDate), 'yyyy-MM-dd');
  const endDateStr = format(endOfMonth(referenceDate), 'yyyy-MM-dd');
  const budgets = await fetchBudgetsWithSpending(userId, startDateStr, endDateStr, 'name', true);

  for (const b of budgets) {
    if (b.amount <= 0) continue;
    const percentUsed = (b.spent / b.amount) * 100;
    const threshold =
      percentUsed >= 100 ? 100 : percentUsed >= configuredThreshold ? configuredThreshold : null;
    if (threshold === null) continue;

    const dedupeKey = `${BUDGET_ALERT_KEY_PREFIX}${b.id}:${startDateStr}:${threshold}`;
    const alreadySent = await AsyncStorage.getItem(dedupeKey);
    if (alreadySent) continue;

    await notifyBudgetThreshold(b.name, percentUsed, b.spent, b.amount, configuredThreshold);
    await AsyncStorage.setItem(dedupeKey, '1');
  }
};
