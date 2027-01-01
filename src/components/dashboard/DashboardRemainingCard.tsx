import type { ThemeColors } from '../../models/types';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { DashboardCard } from './DashboardCard';
import { ProgressBar } from '../ProgressBar';

import { formatCurrency } from '../../utils/formatters';
import { usePrivacy } from '../../store/PrivacyContext';

interface DashboardRemainingProps {
  monthIncome: number;
  monthExpense: number;
  /** Previous month's expense, shown as a delta so the number has context. */
  prevMonthExpense?: number;
  colors: ThemeColors;
  loading?: boolean;
}

export const DashboardRemainingCard = React.memo(
  ({
    monthIncome,
    monthExpense,
    prevMonthExpense,
    colors,
    loading = false,
  }: DashboardRemainingProps) => {
    const { maskValue } = usePrivacy();
    const remaining = monthIncome - monthExpense;
    const isOverspent = remaining < 0;
    const spentPercent = (monthExpense / (monthIncome || 1)) * 100;

    const paceLabel = useMemo(() => {
      const now = new Date();
      const dayOfMonth = now.getDate();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const monthProgress = (dayOfMonth / daysInMonth) * 100;
      const diff = spentPercent - monthProgress;
      const status = diff > 10 ? 'ahead of pace' : diff < -10 ? 'under pace' : 'on pace';
      return `Day ${dayOfMonth}/${daysInMonth} · ${status}`;
    }, [spentPercent]);

    const expenseDelta = useMemo(() => {
      if (prevMonthExpense === undefined || prevMonthExpense <= 0) return null;
      const diff = monthExpense - prevMonthExpense;
      const percent = Math.round((Math.abs(diff) / prevMonthExpense) * 100);
      if (percent === 0) return { direction: 'flat' as const, percent: 0 };
      return { direction: diff > 0 ? ('up' as const) : ('down' as const), percent };
    }, [monthExpense, prevMonthExpense]);

    const deltaColor = !expenseDelta
      ? colors.textSecondary
      : expenseDelta.direction === 'up'
        ? colors.danger
        : expenseDelta.direction === 'down'
          ? colors.success
          : colors.textSecondary;

    return (
      <DashboardCard
        colors={colors}
        title={isOverspent ? 'EXTRA SPENT' : 'REMAINING FOR PERIOD'}
        icon="account-balance-wallet"
        isMain={true}
        loading={loading}
      >
        <Text style={[styles.mainAmount, { color: isOverspent ? colors.danger : colors.text }]}>
          {maskValue(formatCurrency(Math.abs(remaining)))}
        </Text>
        <ProgressBar
          progress={spentPercent}
          color={colors.primary}
          backgroundColor="rgba(0,0,0,0.05)"
          height={8}
        />
        <View style={styles.labelsRow}>
          <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
            {spentPercent.toFixed(0)}% Spent · {paceLabel}
          </Text>
          {expenseDelta ? (
            <View style={styles.deltaRow}>
              <MaterialIcons
                name={
                  expenseDelta.direction === 'up'
                    ? 'trending-up'
                    : expenseDelta.direction === 'down'
                      ? 'trending-down'
                      : 'trending-flat'
                }
                size={14}
                color={deltaColor}
              />
              <Text style={[styles.progressLabel, styles.deltaLabel, { color: deltaColor }]}>
                {expenseDelta.percent}% vs last month
              </Text>
            </View>
          ) : null}
        </View>
      </DashboardCard>
    );
  },
);
DashboardRemainingCard.displayName = 'DashboardRemainingCard';

const styles = StyleSheet.create({
  mainAmount: {
    fontSize: 36,
    fontWeight: '800',
    marginBottom: 16,
    fontVariant: ['tabular-nums'],
  },
  labelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressLabel: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  deltaRow: { flexDirection: 'row', alignItems: 'center' },
  deltaLabel: { marginLeft: 2 },
});
