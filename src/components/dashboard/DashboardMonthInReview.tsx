import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ThemeColors, ReportItem } from '@/models/types';
import { usePrivacy } from '@/store/PrivacyContext';
import { formatCurrency } from '@/utils/formatters';
import { cardStyles } from '@/styles/cardStyles';

interface DashboardMonthInReviewProps {
  monthLabel: string;
  income: number;
  expense: number;
  prevExpense: number;
  topCategories: ReportItem[];
  colors: ThemeColors;
  loading?: boolean;
}

export const DashboardMonthInReview: React.FC<DashboardMonthInReviewProps> = ({
  monthLabel,
  income,
  expense,
  prevExpense,
  topCategories,
  colors,
  loading,
}) => {
  const { maskValue } = usePrivacy();
  if (loading || (income === 0 && expense === 0)) return null;

  const netSaved = income - expense;
  const deltaExpense = prevExpense > 0 ? ((expense - prevExpense) / prevExpense) * 100 : null;
  const topThree = topCategories.slice(0, 3);

  return (
    <View
      style={[cardStyles.container, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>MONTH IN REVIEW</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{monthLabel}</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Net Saved</Text>
          <Text style={[styles.value, { color: netSaved >= 0 ? colors.success : colors.danger }]}>
            {maskValue(formatCurrency(netSaved))}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>vs Last Month</Text>
          <Text
            style={[
              styles.value,
              {
                color:
                  deltaExpense === null
                    ? colors.textSecondary
                    : deltaExpense <= 0
                      ? colors.success
                      : colors.danger,
              },
            ]}
          >
            {deltaExpense === null
              ? '—'
              : `${deltaExpense > 0 ? '+' : ''}${Math.round(deltaExpense)}%`}
          </Text>
        </View>
      </View>

      {topThree.length > 0 && (
        <View style={[styles.topList, { borderTopColor: colors.border }]}>
          {topThree.map((cat) => (
            <View key={cat.category_name || cat.name || 'other'} style={styles.topRow}>
              <Text style={[styles.catName, { color: colors.textSecondary }]} numberOfLines={1}>
                {cat.category_name || cat.name || 'Other'}
              </Text>
              <Text style={[styles.catAmt, { color: colors.text }]}>
                {maskValue(formatCurrency(cat.totalAmount || cat.amount || 0))}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  stat: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  value: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  topList: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catName: {
    fontSize: 12,
    flex: 1,
    marginRight: 8,
  },
  catAmt: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
