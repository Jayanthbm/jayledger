import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from '@expo/vector-icons/MaterialIcons';
import { ThemeColors, ReportItem } from '../../models/types';
import { formatCurrency } from '../../utils/formatters';

interface ReportSummaryProps {
  isSummary: boolean;
  summaryMetrics: {
    income: number;
    expense: number;
    saved?: number;
    spentPercent?: number;
    prevIncome?: number;
    prevExpense?: number;
    prevSaved?: number;
    incomeDiff?: number;
    expenseDiff?: number;
    savedDiff?: number;
  } | null;
  totalAmount: number;
  totalDiff?: number;
  prevTotal?: number;
  showTrends?: boolean;
  type: string;
  data: ReportItem[];
  searchQuery: string;
  sortedDataLength: number;
  colors: ThemeColors;
}

export const ReportSummary: React.FC<ReportSummaryProps> = ({
  isSummary,
  summaryMetrics,
  totalAmount,
  totalDiff = 0,
  prevTotal = 0,
  showTrends = true,
  type,
  data,
  searchQuery,
  sortedDataLength,
  colors,
}) => {
  const renderTrend = (diff: number, isIncome: boolean, prevVal?: number) => {
    const isNeutral = Math.round(diff) === 0;

    // For Monthly/Yearly summaries, we don't show "Same" trends to keep the grid clean
    if (isSummary && isNeutral) return null;

    // Determine color
    const color = isNeutral
      ? colors.textSecondary
      : diff >= 0
        ? isIncome
          ? colors.success
          : colors.danger
        : isIncome
          ? colors.danger
          : colors.success;

    const icon = isNeutral ? null : diff >= 0 ? 'trending-up' : 'trending-down';

    return (
      <View style={styles.trendRow}>
        {icon && <Icon name={icon} size={14} color={color} />}
        <Text style={[styles.trendText, { color }]}>
          {!isNeutral && (prevVal || 0) > 0 ? `${Math.abs(diff).toFixed(0)}%` : ''}
          {!isSummary && (prevVal || 0) > 0 && ` (${formatCurrency(prevVal || 0)})`}
        </Text>
      </View>
    );
  };

  if (isSummary && summaryMetrics) {
    const isSaved = (summaryMetrics.saved || 0) >= 0;
    return (
      <View style={styles.summaryCompactWrap}>
        <View style={styles.summaryCompactRow}>
          <View
            style={[
              styles.summaryCompactBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.labelRow}>
              <Text style={[styles.summaryLabelCompact, { color: colors.textSecondary }]}>
                INCOME
              </Text>
              {renderTrend(summaryMetrics.incomeDiff || 0, true, summaryMetrics.prevIncome)}
            </View>
            <Text style={[styles.summaryValue, { color: colors.success }]}>
              {formatCurrency(summaryMetrics.income)}
            </Text>
          </View>
          <View
            style={[
              styles.summaryCompactBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.labelRow}>
              <Text style={[styles.summaryLabelCompact, { color: colors.textSecondary }]}>
                EXPENSE
              </Text>
              {renderTrend(summaryMetrics.expenseDiff || 0, false, summaryMetrics.prevExpense)}
            </View>
            <Text style={[styles.summaryValue, { color: colors.danger }]}>
              {formatCurrency(summaryMetrics.expense)}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.summaryNetCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.summaryLabelCompact, { color: colors.textSecondary }]}>
            {isSaved ? 'NET SAVED' : 'DEFICIT'}
          </Text>
          <Text
            style={[styles.summaryNetValue, { color: isSaved ? colors.success : colors.danger }]}
          >
            {isSaved ? '+' : ''}
            {formatCurrency(summaryMetrics.saved || 0)}
          </Text>
          <Text style={[styles.summarySpentSub, { color: colors.textSecondary }]}>
            {String(summaryMetrics.spentPercent?.toFixed(1) || '0.0')}% of income spent
          </Text>
        </View>
      </View>
    );
  }

  if (!searchQuery.trim() || sortedDataLength > 0) {
    return (
      <View style={styles.summaryBanner}>
        <View style={styles.totalRow}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>TOTAL</Text>
          {showTrends && renderTrend(totalDiff, (data[0]?.type || type) === 'Income', prevTotal)}
        </View>
        <Text
          style={[
            styles.summaryAmount,
            { color: (data[0]?.type || type) === 'Income' ? colors.success : colors.danger },
          ]}
        >
          {formatCurrency(totalAmount)}
        </Text>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  summaryBanner: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
    opacity: 0.7,
  },
  summaryAmount: { fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums'] },
  summaryCompactWrap: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 12,
  },
  summaryCompactRow: {
    flexDirection: 'row',
    gap: 12,
  },
  summaryCompactBox: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  summaryNetCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  summaryLabelCompact: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryNetValue: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  summarySpentSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  trendText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
});
