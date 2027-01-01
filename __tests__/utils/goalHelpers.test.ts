import contract from '../../docs/sync_contract_fixture.json';
import { getRequiredMonthlySaving, getGoalMilestone } from '../../src/utils/goalHelpers';

describe('v4.0.0 sync contract fixture', () => {
  it('defines all 8 synced tables with required v4 fields', () => {
    expect(contract.schema_version).toBe('4.0.0');
    expect(Object.keys(contract.tables).sort()).toEqual([
      'budgets',
      'categories',
      'goal_contributions',
      'goals',
      'payees',
      'quick_transactions',
      'transaction_groups',
      'transactions',
    ]);
    expect(typeof contract.tables.categories.is_living_cost).toBe('boolean');
    expect(contract.tables.goals.target_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('goalHelpers', () => {
  it('calculates required monthly saving for a future target date', () => {
    const result = getRequiredMonthlySaving(100_000, 40_000, '2027-06-30', new Date(2027, 0, 1));
    expect(result).not.toBeNull();
    expect(result?.overdue).toBe(false);
    expect(result?.monthsLeft).toBe(6);
    expect(result?.perMonth).toBe(10_000);
  });

  it('handles completed and overdue goals', () => {
    expect(getRequiredMonthlySaving(50_000, 50_000, '2027-06-30', new Date(2027, 0, 1))).toBeNull();
    expect(getRequiredMonthlySaving(50_000, 20_000, '2026-12-01', new Date(2027, 0, 1))).toEqual({
      monthsLeft: 0,
      perMonth: 30_000,
      overdue: true,
    });
  });

  it('returns milestone labels cleanly', () => {
    expect(getGoalMilestone(10)).toBeNull();
    expect(getGoalMilestone(25)).toBe('25% milestone');
    expect(getGoalMilestone(55)).toBe('50% milestone');
    expect(getGoalMilestone(80)).toBe('75% milestone');
    expect(getGoalMilestone(100)).toBe('100% 🎉');
  });
});
