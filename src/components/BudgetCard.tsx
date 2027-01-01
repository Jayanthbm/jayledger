import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../store/ThemeContext';

export interface BudgetCardProps {
  name: string;
  amount: number;
  spent: number;
  startDateText: string; // e.g., "Apr 1"
  endDateText: string; // e.g., "Apr 30"
  isCurrentMonth: boolean;
  daysRemaining?: number;
  todayProgress?: number; // percentage of month elapsed
  daysInMonth?: number;
  onPress?: () => void;
  onLongPress?: () => void;
}

import { ProgressBar } from './ProgressBar';
import { formatCurrency } from '../utils/formatters';
import { cardStyles } from '../styles/cardStyles';

export const BudgetCard = ({
  name,
  amount,
  spent,
  startDateText,
  endDateText,
  isCurrentMonth,
  daysRemaining,
  todayProgress,
  daysInMonth = 30,
  onPress,
  onLongPress,
}: BudgetCardProps) => {
  const { colors } = useTheme();

  const percentage = amount > 0 ? Math.round((spent / amount) * 100) : 0;
  const visualPercentage = Math.min(percentage, 100);
  const isOverspent = spent > amount;
  const remaining = amount - spent;

  let adviceText = '';
  if (isCurrentMonth) {
    if (isOverspent) {
      adviceText = `Overspent ${formatCurrency(spent - amount)}`;
    } else {
      const perDay =
        daysRemaining && daysRemaining > 0 ? Math.floor(remaining / daysRemaining) : remaining;
      adviceText = `You can spend ${formatCurrency(perDay)}/day for ${daysRemaining || 0} more days`;
    }
  } else {
    if (isOverspent) {
      adviceText = `Overspent ${formatCurrency(spent - amount)}`;
    } else {
      adviceText = `Saved ${formatCurrency(remaining)}`;
    }
  }

  return (
    <TouchableOpacity
      style={[
        cardStyles.container,
        cardStyles.main,
        { backgroundColor: colors.card, borderColor: colors.border },
        styles.cardMargin,
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
        <Text style={[styles.spentText, { color: colors.textSecondary }]}>
          {formatCurrency(spent)} of {formatCurrency(amount)}
        </Text>
      </View>

      <View style={styles.progressContainer}>
        <ProgressBar
          progress={visualPercentage}
          color={isOverspent ? '#EF4444' : colors.primary}
          backgroundColor={colors.border}
          height={10}
        >
          {/* Day Markers (Divisions) */}
          {isCurrentMonth && (
            <View style={StyleSheet.absoluteFill}>
              {Array.from({ length: daysInMonth }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dayMarker,
                    {
                      left: `${(i / daysInMonth) * 100}%`,
                      backgroundColor: colors.background + '40',
                    },
                  ]}
                />
              ))}
            </View>
          )}

          {/* Today Indicator Line */}
          {isCurrentMonth && todayProgress !== undefined && (
            <View
              style={[
                styles.todayIndicator,
                { left: `${todayProgress}%`, backgroundColor: colors.text },
              ]}
            />
          )}
        </ProgressBar>
        <View style={styles.dateRow}>
          <Text style={[styles.dateText, { color: colors.textSecondary }]}>{startDateText}</Text>
          <View
            style={[
              styles.percentageBadge,
              { backgroundColor: (isOverspent ? '#EF4444' : colors.primary) + '20' },
            ]}
          >
            <Text
              style={[
                styles.percentageText,
                isOverspent ? styles.textOverspent : { color: colors.primary },
              ]}
            >
              {percentage}%
            </Text>
          </View>
          <Text style={[styles.dateText, { color: colors.textSecondary }]}>{endDateText}</Text>
        </View>
      </View>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <Text style={[styles.adviceText, isOverspent ? styles.textOverspent : styles.textSafe]}>
          {adviceText}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardMargin: {
    marginHorizontal: 16,
    marginVertical: 10,
  },
  header: {
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
  },
  spentText: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  progressContainer: {
    marginBottom: 20,
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  percentageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  percentageText: {
    fontSize: 12,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 15,
  },
  adviceText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dayMarker: {
    position: 'absolute',
    width: 1,
    height: '100%',
  },
  todayIndicator: {
    position: 'absolute',
    width: 2,
    height: '100%',
    zIndex: 10,
  },
  textOverspent: {
    color: '#EF4444',
  },
  textSafe: {
    color: '#10B981',
  },
});
