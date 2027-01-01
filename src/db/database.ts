import * as SQLite from 'expo-sqlite';
import { logger } from '../utils/logger';

const DB_NAME = 'jmoney.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export const getDb = () => {
  try {
    if (!dbInstance) {
      logger.log('[DB] Opening database sync...');
      dbInstance = SQLite.openDatabaseSync(DB_NAME);
      logger.log('[DB] Database opened successfully.');
    }
    return dbInstance;
  } catch (error) {
    logger.error('[DB] Failed to open database:', error);
    throw error;
  }
};

export const initDB = async () => {
  const db = getDb();
  logger.log('[DB] Starting initDB migrations...');

  try {
    logger.log('[DB] Setting journal_mode = WAL...');
    await db.execAsync('PRAGMA journal_mode = WAL;');

    logger.log('[DB] Creating tables...');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        amount REAL NOT NULL,
        description TEXT,
        transaction_timestamp TEXT NOT NULL,
        date TEXT NOT NULL,
        category_id TEXT,
        category_name TEXT,
        category_icon TEXT,
        category_app_icon TEXT,
        payee_id TEXT,
        payee_name TEXT,
        payee_logo TEXT,
        type TEXT,
        user_id TEXT NOT NULL,
        product_link TEXT,
        tid INTEGER DEFAULT 0,
        latitude REAL,
        longitude REAL,
        sync_status INTEGER DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        deleted INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        logo TEXT,
        goal_amount REAL NOT NULL,
        current_amount REAL NOT NULL,
        target_date TEXT,
        user_id TEXT NOT NULL,
        sync_status INTEGER DEFAULT 0,
        deleted INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS goal_contributions (
        id TEXT PRIMARY KEY NOT NULL,
        goal_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        amount REAL NOT NULL,
        note TEXT,
        date TEXT NOT NULL,
        created_at TEXT,
        sync_status INTEGER DEFAULT 1,
        deleted INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        logo TEXT,
        amount REAL NOT NULL,
        interval TEXT,
        start_date TEXT,
        categories TEXT,
        user_id TEXT NOT NULL,
        sync_status INTEGER DEFAULT 0,
        deleted INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        icon TEXT,
        app_icon TEXT,
        user_id TEXT NOT NULL,
        is_living_cost INTEGER DEFAULT 0,
        sync_status INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS payees (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        logo TEXT,
        user_id TEXT NOT NULL,
        sync_status INTEGER DEFAULT 0
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS quick_transactions (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL,
        category_id TEXT,
        payee_id TEXT,
        description TEXT,
        user_id TEXT NOT NULL
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transaction_groups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        user_id TEXT NOT NULL,
        priority INTEGER DEFAULT 0,
        sync_status INTEGER DEFAULT 0,
        deleted INTEGER DEFAULT 0
      );
    `);

    logger.log('[DB] Running migrations...');
    const coreTables = [
      'transactions',
      'goals',
      'budgets',
      'categories',
      'payees',
      'transaction_groups',
    ];
    for (const table of coreTables) {
      try {
        await db.execAsync(`ALTER TABLE ${table} ADD COLUMN sync_status INTEGER DEFAULT 0;`);
      } catch {
        // Column might already exist, ignoring error.
      }
    }

    const migrations = [
      'ALTER TABLE transactions ADD COLUMN category_app_icon TEXT;',
      'ALTER TABLE transactions ADD COLUMN product_link TEXT;',
      'ALTER TABLE transactions ADD COLUMN tid INTEGER DEFAULT 0;',
      'ALTER TABLE transactions ADD COLUMN created_at TEXT;',
      'ALTER TABLE transactions ADD COLUMN updated_at TEXT;',
      'ALTER TABLE transactions ADD COLUMN deleted INTEGER DEFAULT 0;',
      'ALTER TABLE categories ADD COLUMN icon TEXT;',
      'ALTER TABLE categories ADD COLUMN app_icon TEXT;',
      'ALTER TABLE categories ADD COLUMN user_id TEXT;',
      'ALTER TABLE payees ADD COLUMN logo TEXT;',
      'ALTER TABLE payees ADD COLUMN user_id TEXT;',
      'ALTER TABLE categories ADD COLUMN is_living_cost INTEGER DEFAULT 0;',
      'ALTER TABLE budgets ADD COLUMN deleted INTEGER DEFAULT 0;',
      'ALTER TABLE goals ADD COLUMN deleted INTEGER DEFAULT 0;',
      'ALTER TABLE goals ADD COLUMN target_date TEXT;',
      'ALTER TABLE transaction_groups ADD COLUMN deleted INTEGER DEFAULT 0;',
      'ALTER TABLE quick_transactions ADD COLUMN product_link TEXT;',
      'ALTER TABLE quick_transactions ADD COLUMN priority INTEGER DEFAULT 0;',
      'ALTER TABLE quick_transactions ADD COLUMN identifier TEXT;',
      'ALTER TABLE quick_transactions ADD COLUMN sync_status INTEGER DEFAULT 1;',
      'ALTER TABLE quick_transactions ADD COLUMN deleted INTEGER DEFAULT 0;',
      'ALTER TABLE categories ADD COLUMN priority INTEGER DEFAULT 0;',
      'ALTER TABLE payees ADD COLUMN priority INTEGER DEFAULT 0;',
      'ALTER TABLE transactions ADD COLUMN group_id TEXT;',
      'ALTER TABLE transactions ADD COLUMN group_name TEXT;',
    ];

    for (const m of migrations) {
      try {
        await db.execAsync(m);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.toLowerCase().includes('duplicate column name')) {
          logger.warn(`[DB] Migration warning for "${m}":`, err);
        }
      }
    }

    logger.log('[DB] Creating indexes...');
    try {
      await db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
        CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
        CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
        CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id);
        CREATE INDEX IF NOT EXISTS idx_sync_status ON transactions(sync_status);
        CREATE INDEX IF NOT EXISTS idx_transactions_catname ON transactions(category_name);
        CREATE INDEX IF NOT EXISTS idx_transactions_tid ON transactions(tid);
        CREATE INDEX IF NOT EXISTS idx_transactions_group ON transactions(group_id);
        CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, deleted, date);
        CREATE INDEX IF NOT EXISTS idx_tx_user_cat ON transactions(user_id, deleted, category_id);
        CREATE INDEX IF NOT EXISTS idx_tx_user_payee ON transactions(user_id, deleted, payee_id);
        CREATE INDEX IF NOT EXISTS idx_goal_contrib_goal_user ON goal_contributions(goal_id, user_id, deleted, date);
      `);
    } catch (e) {
      logger.warn('[DB] Index creation warning:', e);
    }

    logger.log('[DB] initDB completed successfully.');
  } catch (error) {
    logger.error('[DB] initDB critical error:', error);
    throw error;
  }
};
