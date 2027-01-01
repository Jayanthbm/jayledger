import {
  fuzzyMatches,
  getRecentAmountsForPayee,
  findRecentDuplicate,
  getSmartDefaultsForPayee,
} from '../../src/utils/transactionHelpers';

describe('transactionHelpers', () => {
  describe('fuzzyMatches', () => {
    it('matches exact substrings case-insensitively', () => {
      expect(fuzzyMatches('Swiggy Instamart', 'swiggy')).toBe(true);
    });

    it('matches 1-edit-distance typos', () => {
      expect(fuzzyMatches('Swiggy', 'swigy')).toBe(true);
      expect(fuzzyMatches('Starbucks', 'starbuks')).toBe(true);
    });

    it('rejects unrelated strings', () => {
      expect(fuzzyMatches('Electricity Bill', 'uber')).toBe(false);
    });
  });

  describe('getRecentAmountsForPayee', () => {
    it('returns unique most recent amounts limited to 3', () => {
      const txs = [
        { payee_id: 'p1', amount: 180, transaction_timestamp: '2026-12-01T10:00:00Z' },
        { payee_id: 'p1', amount: 150, transaction_timestamp: '2026-12-02T10:00:00Z' },
        { payee_id: 'p1', amount: 180, transaction_timestamp: '2026-12-03T10:00:00Z' },
        { payee_id: 'p1', amount: 220, transaction_timestamp: '2026-12-04T10:00:00Z' },
        { payee_id: 'p1', amount: 300, transaction_timestamp: '2026-12-05T10:00:00Z' },
        { payee_id: 'p2', amount: 999, transaction_timestamp: '2026-12-06T10:00:00Z' },
      ];
      expect(getRecentAmountsForPayee(txs, 'p1', 3)).toEqual([300, 220, 180]);
    });
  });

  describe('findRecentDuplicate', () => {
    const baseMs = Date.parse('2026-12-31T10:00:00Z');
    const existing = [
      {
        id: 't1',
        payee_id: 'p1',
        amount: 180,
        type: 'Expense',
        transaction_timestamp: '2026-12-31T09:57:00Z',
      },
    ];

    it('detects matching payee + amount + type within 5 minutes', () => {
      expect(
        findRecentDuplicate(
          existing,
          { payee_id: 'p1', amount: 180, type: 'Expense', timestampMs: baseMs },
          5,
        )?.id,
      ).toBe('t1');
    });

    it('ignores matches outside window or self-edits', () => {
      expect(
        findRecentDuplicate(
          existing,
          { id: 't1', payee_id: 'p1', amount: 180, type: 'Expense', timestampMs: baseMs },
          5,
        ),
      ).toBeNull();
      expect(
        findRecentDuplicate(
          existing,
          { payee_id: 'p1', amount: 180, type: 'Expense', timestampMs: baseMs + 10 * 60_000 },
          5,
        ),
      ).toBeNull();
    });
  });

  describe('getSmartDefaultsForPayee', () => {
    it('picks latest non-null category and group', () => {
      const txs = [
        {
          payee_id: 'p1',
          category_id: 'cat-old',
          group_id: 'grp-old',
          transaction_timestamp: '2026-12-01T10:00:00Z',
        },
        {
          payee_id: 'p1',
          category_id: 'cat-coffee',
          group_id: 'null',
          transaction_timestamp: '2026-12-10T10:00:00Z',
        },
      ];
      expect(getSmartDefaultsForPayee(txs, 'p1')).toEqual({
        categoryId: 'cat-coffee',
        groupId: null,
      });
    });
  });
});
