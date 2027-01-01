import { getDb } from '../db/database';
import { Transaction } from '../models/types';
import {
  getCategories,
  getPayees,
  getMonthlyFilteredStats,
  getTransactionGroups,
} from '../db/queries';

import { mapTransactionsToFlashList, FlashListItem } from '../utils/dataMappers';
import { fuzzyMatches } from '../utils/transactionHelpers';

export interface TransactionFetchParams {
  userId: string;
  search?: string;
  selectedCats?: string[];
  selectedPayees?: string[];
  selectedGroups?: string[];
  startDate?: string | null;
  endDate?: string | null;
}

export const fetchTransactions = async ({
  userId,
  search = '',
  selectedCats = [],
  selectedPayees = [],
  selectedGroups = [],
  startDate = null,
  endDate = null,
}: TransactionFetchParams): Promise<{
  listData: FlashListItem[];
  stickyHeaderIndices: number[];
  totalFiltered: number;
}> => {
  const db = getDb();

  const clauses: string[] = ['user_id = ?', 'deleted = 0'];
  const args: (string | number)[] = [userId];

  const trimmedSearch = search.trim();
  const isNumericSearch = trimmedSearch.length > 0 && /^-?\d+(\.\d+)?$/.test(trimmedSearch);
  if (isNumericSearch) {
    clauses.push('amount = ?');
    args.push(parseFloat(trimmedSearch));
  }

  if (selectedCats.length > 0) {
    clauses.push(`category_id IN (${selectedCats.map(() => '?').join(',')})`);
    args.push(...selectedCats);
  }

  if (selectedPayees.length > 0) {
    clauses.push(`payee_id IN (${selectedPayees.map(() => '?').join(',')})`);
    args.push(...selectedPayees);
  }

  if (selectedGroups.length > 0) {
    clauses.push(`group_id IN (${selectedGroups.map(() => '?').join(',')})`);
    args.push(...selectedGroups);
  }

  if (startDate) {
    clauses.push('date >= ?');
    args.push(startDate);
  }
  if (endDate) {
    clauses.push('date <= ?');
    args.push(endDate);
  }

  const query = `SELECT * FROM transactions WHERE ${clauses.join(' AND ')} ORDER BY date DESC, transaction_timestamp DESC`;
  let rows = await db.getAllAsync<Transaction>(query, args);

  if (trimmedSearch && !isNumericSearch) {
    rows = rows.filter((tx) => {
      const haystack = [
        tx.description,
        tx.category_name,
        tx.payee_name,
        tx.group_name,
        String(tx.amount),
      ]
        .filter(Boolean)
        .join(' ');
      return fuzzyMatches(haystack, trimmedSearch);
    });
  }

  return mapTransactionsToFlashList(rows);
};

export const fetchTransactionFilterData = async (userId: string) => {
  const [cats, p, g] = await Promise.all([
    getCategories(userId),
    getPayees(userId),
    getTransactionGroups(userId),
  ]);
  return { categories: cats, payees: p, groups: g };
};

export const fetchStatsBreakdown = async (
  userId: string,
  selectedCats: string[],
  selectedPayees: string[],
  selectedGroups: string[],
  search: string,
) => {
  return await getMonthlyFilteredStats(
    userId,
    selectedCats,
    selectedPayees,
    selectedGroups,
    search,
  );
};

export const formatIconName = (name: string) => {
  if (!name) return 'category';
  let formatted = name.trim();
  if (formatted.startsWith('Md')) {
    formatted = formatted.substring(2);
    formatted = formatted.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }
  return formatted;
};
