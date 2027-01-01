import type { SQLiteDatabase } from 'expo-sqlite';

let txQueue: Promise<void> = Promise.resolve();

/**
 * Serializes `db.withTransactionAsync` calls on expo-sqlite's single connection so
 * concurrent syncs (e.g. dashboard full sync + tab sync) never throw
 * "cannot start a transaction within a transaction" or "cannot commit - no transaction is active".
 */
export async function runInDbTransaction(
  db: SQLiteDatabase,
  task: () => Promise<void>,
): Promise<void> {
  let release: () => void = () => {};
  const previous = txQueue;
  txQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;
  try {
    await db.withTransactionAsync(task);
  } finally {
    release();
  }
}
