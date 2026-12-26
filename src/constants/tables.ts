/**
 * Database table names.
 */
export const TABLES = {
  TRANSACTIONS: 'transactions',
  CATEGORIES: 'categories',
  PAYEES: 'payees',
  BUDGETS: 'budgets',
  GOALS: 'goals',
  GOAL_CONTRIBUTIONS: 'goal_contributions',
  QUICK_TRANSACTIONS: 'quick_transactions',
  PROFILES: 'profiles',
  ATTACHMENTS: 'attachments',
  SYNC_LOG: 'sync_log',
  TRANSACTION_GROUPS: 'transaction_groups',
} as const;

/**
 * Sync status values.
 */
export const SYNC_STATUS = {
  PENDING: 'pending',
  SYNCED: 'synced',
  FAILED: 'failed',
} as const;
