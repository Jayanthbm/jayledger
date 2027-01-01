import { Transaction } from '../models/types';

/**
 * Lightweight, typo-tolerant fuzzy substring matcher (zero dependencies).
 * Matches exact substrings first, then subsequence/1-edit-distance tokens
 * (e.g. "swigy" matches "Swiggy").
 */
export function fuzzyMatches(haystack: string, needle: string): boolean {
  const query = needle.trim().toLowerCase();
  if (!query) return true;

  const text = haystack.toLowerCase();
  if (text.includes(query)) return true;

  // Ordered subsequence check for short typos / abbreviations
  if (query.length >= 3) {
    let qi = 0;
    for (let ti = 0; ti < text.length && qi < query.length; ti++) {
      if (text[ti] === query[qi]) qi++;
    }
    if (qi === query.length) return true;
  }

  // 1-edit-distance check against individual words in the haystack
  if (query.length >= 4) {
    const words = text.split(/[^a-z0-9]+/).filter(Boolean);
    for (const word of words) {
      if (Math.abs(word.length - query.length) <= 1 && isWithinOneEdit(word, query)) {
        return true;
      }
    }
  }

  return false;
}

function isWithinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        i++;
        j++;
      }
    }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

/**
 * Returns up to `limit` unique recent amounts for a given payee, most recent first.
 */
export function getRecentAmountsForPayee(
  transactions: Pick<Transaction, 'payee_id' | 'amount' | 'transaction_timestamp'>[],
  payeeId: string,
  limit = 3,
): number[] {
  const seen = new Set<number>();
  const result: number[] = [];

  const sorted = transactions
    .filter((tx) => tx.payee_id === payeeId && tx.amount > 0)
    .sort((a, b) => b.transaction_timestamp.localeCompare(a.transaction_timestamp));

  for (const tx of sorted) {
    if (!seen.has(tx.amount)) {
      seen.add(tx.amount);
      result.push(tx.amount);
      if (result.length >= limit) break;
    }
  }

  return result;
}

/**
 * Checks whether an identical amount + payee transaction was already saved within
 * `windowMinutes` (helps prevent accidental double-logs between Watch and Phone).
 */
export function findRecentDuplicate(
  existing: Pick<Transaction, 'id' | 'payee_id' | 'amount' | 'type' | 'transaction_timestamp'>[],
  candidate: {
    id?: string;
    payee_id: string | null;
    amount: number;
    type: string;
    timestampMs?: number;
  },
  windowMinutes = 5,
): Pick<Transaction, 'id' | 'payee_id' | 'amount' | 'type' | 'transaction_timestamp'> | null {
  if (!candidate.payee_id || candidate.amount <= 0) return null;
  const nowMs = candidate.timestampMs ?? Date.now();
  const windowMs = windowMinutes * 60_000;

  for (const tx of existing) {
    if (candidate.id && tx.id === candidate.id) continue;
    if (tx.payee_id !== candidate.payee_id) continue;
    if (tx.type !== candidate.type) continue;
    if (Math.abs(tx.amount - candidate.amount) > 0.009) continue;

    const txMs = Date.parse(tx.transaction_timestamp);
    if (Number.isFinite(txMs) && Math.abs(nowMs - txMs) <= windowMs) {
      return tx;
    }
  }
  return null;
}

export interface SmartSuggestions {
  categoryIds: string[];
  defaultGroupId: string | null;
  amounts: number[];
  descriptions: string[];
}

/**
 * Frequency × Recency weighted suggestions for a payee within a transaction type:
 * - Last 30 days: 3× · 31–90 days: 2× · older: 1×
 * - `defaultGroupId` is only set if the top group accounts for ≥ 50% of matching txns.
 * Matches `jmoney-mac/Jmoney/Support/TransactionHelpers.swift`.
 */
export function getSmartSuggestions(
  transactions: Pick<
    Transaction,
    | 'payee_id'
    | 'type'
    | 'category_id'
    | 'group_id'
    | 'amount'
    | 'description'
    | 'transaction_timestamp'
  >[],
  payeeId: string,
  type: string,
  referenceDate: Date = new Date(),
): SmartSuggestions {
  const matching = transactions
    .filter((tx) => tx.payee_id === payeeId && tx.type === type)
    .sort((a, b) => b.transaction_timestamp.localeCompare(a.transaction_timestamp));

  if (matching.length === 0) {
    return { categoryIds: [], defaultGroupId: null, amounts: [], descriptions: [] };
  }

  const refMs = referenceDate.getTime();
  const weight = (tx: { transaction_timestamp: string }) => {
    const ms = Date.parse(tx.transaction_timestamp);
    if (!Number.isFinite(ms)) return 1;
    const days = (refMs - ms) / 86_400_000;
    if (days <= 30) return 3;
    if (days <= 90) return 2;
    return 1;
  };

  const catScores = new Map<string, number>();
  const grpScores = new Map<string, number>();
  const grpCounts = new Map<string, number>();
  const amtScores = new Map<number, number>();
  const descScores = new Map<string, { label: string; score: number }>();

  for (const tx of matching) {
    const w = weight(tx);
    if (tx.category_id && tx.category_id !== 'null') {
      catScores.set(tx.category_id, (catScores.get(tx.category_id) ?? 0) + w);
    }
    if (tx.group_id && tx.group_id !== 'null') {
      grpScores.set(tx.group_id, (grpScores.get(tx.group_id) ?? 0) + w);
      grpCounts.set(tx.group_id, (grpCounts.get(tx.group_id) ?? 0) + 1);
    }
    if (tx.amount > 0) {
      amtScores.set(tx.amount, (amtScores.get(tx.amount) ?? 0) + w);
    }
    const rawDesc = tx.description?.trim();
    if (rawDesc) {
      const key = rawDesc.toLowerCase();
      const existing = descScores.get(key);
      if (existing) {
        existing.score += w;
      } else {
        descScores.set(key, { label: rawDesc, score: w }); // matching is newest-first
      }
    }
  }

  const categoryIds = [...catScores.entries()]
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
    .slice(0, 3)
    .map(([id]) => id);

  let defaultGroupId: string | null = null;
  const bestGroup = [...grpScores.entries()].sort((a, b) => b[1] - a[1])[0];
  if (bestGroup) {
    const count = grpCounts.get(bestGroup[0]) ?? 0;
    if (count / matching.length >= 0.5) {
      defaultGroupId = bestGroup[0];
    }
  }

  const amounts = [...amtScores.entries()]
    .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0] - b[0]))
    .slice(0, 3)
    .map(([amt]) => amt);

  const descriptions = [...descScores.values()]
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.label.localeCompare(b.label)))
    .slice(0, 3)
    .map((entry) => entry.label);

  return { categoryIds, defaultGroupId, amounts, descriptions };
}

/**
 * Returns the most-recently-used category_id and group_id for a payee
 * (powers zero-AI smart defaults in Add Transaction).
 */
export function getSmartDefaultsForPayee(
  transactions: Pick<
    Transaction,
    'payee_id' | 'category_id' | 'group_id' | 'transaction_timestamp'
  >[],
  payeeId: string,
): { categoryId: string | null; groupId: string | null } {
  const latest = transactions
    .filter((tx) => tx.payee_id === payeeId)
    .sort((a, b) => b.transaction_timestamp.localeCompare(a.transaction_timestamp))[0];

  if (!latest) return { categoryId: null, groupId: null };
  return {
    categoryId: latest.category_id && latest.category_id !== 'null' ? latest.category_id : null,
    groupId: latest.group_id && latest.group_id !== 'null' ? latest.group_id : null,
  };
}
