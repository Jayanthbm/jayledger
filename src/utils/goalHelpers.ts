/**
 * Computes how much needs to be saved per month to reach a goal by `targetDate` (YYYY-MM-DD).
 * Returns null if no target date is set, the goal is already reached, or the date is invalid.
 */
export function getRequiredMonthlySaving(
  goalAmount: number,
  currentAmount: number,
  targetDate: string | null | undefined,
  today: Date = new Date(),
): { monthsLeft: number; perMonth: number; overdue: boolean } | null {
  if (!targetDate) return null;
  const remaining = goalAmount - currentAmount;
  if (remaining <= 0) return null;

  const parts = targetDate
    .slice(0, 10)
    .split('-')
    .map((p) => parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;

  const [y, m, d] = parts;
  const target = new Date(y, m - 1, d);
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86_400_000);

  if (diffDays <= 0) {
    return { monthsLeft: 0, perMonth: remaining, overdue: true };
  }

  const monthsLeft = Math.max(1, Math.ceil(diffDays / 30.4375));
  return {
    monthsLeft,
    perMonth: Math.ceil(remaining / monthsLeft),
    overdue: false,
  };
}

/**
 * Returns a milestone label for a goal progress percentage (0..100+).
 */
export function getGoalMilestone(progressPercent: number): string | null {
  const pct = Math.round(progressPercent);
  if (pct >= 100) return '100% 🎉';
  if (pct >= 75) return '75% milestone';
  if (pct >= 50) return '50% milestone';
  if (pct >= 25) return '25% milestone';
  return null;
}
