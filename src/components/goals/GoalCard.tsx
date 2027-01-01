import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Goal } from '../../models/types';
import { useTheme } from '../../store/ThemeContext';
import { common } from '../../styles/common';

import { ProgressBar } from '../ProgressBar';

import { formatCurrency } from '../../utils/formatters';
import { getGoalMilestone, getRequiredMonthlySaving } from '../../utils/goalHelpers';

import { cardStyles } from '../../styles/cardStyles';

interface GoalCardProps {
  item: Goal;
  onPress: (goal: Goal) => void;
  onEditPress?: (goal: Goal) => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({ item, onPress, onEditPress }) => {
  const { colors } = useTheme();

  const rawProgress = item.goal_amount ? (item.current_amount / item.goal_amount) * 100 : 0;
  const progress = Math.min(rawProgress, 100);
  const progressDisplay = Math.round(progress);
  const remaining = Math.max(item.goal_amount - item.current_amount, 0);
  const milestone = getGoalMilestone(progressDisplay);
  const monthlyPlan = getRequiredMonthlySaving(
    item.goal_amount,
    item.current_amount,
    item.target_date,
  );

  return (
    <TouchableOpacity
      style={[cardStyles.container, { backgroundColor: colors.card, borderColor: colors.border }]}
      activeOpacity={0.7}
      onPress={() => onPress(item)}
    >
      <View style={styles.topRow}>
        <View style={common.flexRowFlex1}>
          {item.logo && item.logo.startsWith('http') ? (
            <Image
              source={{ uri: item.logo }}
              style={styles.goalLogo}
              contentFit="cover"
              transition={200}
              cachePolicy="disk"
            />
          ) : (
            <View style={[styles.goalLogoFallback, { backgroundColor: colors.border }]}>
              <Text style={styles.emojiText}>🎯</Text>
            </View>
          )}
          <Text style={[styles.titleFlex, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        {onEditPress ? (
          <TouchableOpacity
            onPress={() => onEditPress(item)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.editButton}
          >
            <MaterialIcons name="edit" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={cardStyles.statsRow}>
        <Text style={[cardStyles.amountLabel, { color: colors.textSecondary }]}>Saved</Text>
        <Text style={[cardStyles.amountLabel, { color: colors.textSecondary }]}>Target</Text>
      </View>
      <View style={cardStyles.statsRow}>
        <Text style={[cardStyles.amountValue, { color: colors.success }]}>
          {formatCurrency(item.current_amount)}
        </Text>
        <Text style={[cardStyles.amountValue, { color: colors.text }]}>
          {formatCurrency(item.goal_amount)}
        </Text>
      </View>

      <ProgressBar
        progress={progress}
        color={progress >= 100 ? colors.success : colors.primary}
        backgroundColor={colors.border}
        height={10}
        style={styles.progressWrapperSpaced}
      />

      <View style={cardStyles.statsRow}>
        <View style={styles.percentRow}>
          <Text
            style={[
              styles.percentLabel,
              { color: progress >= 100 ? colors.success : colors.primary },
            ]}
          >
            {progressDisplay}% Complete
          </Text>
          {milestone && (
            <View
              style={[
                styles.milestoneBadge,
                { backgroundColor: (progress >= 100 ? colors.success : colors.primary) + '1F' },
              ]}
            >
              <Text
                style={[
                  styles.milestoneText,
                  { color: progress >= 100 ? colors.success : colors.primary },
                ]}
              >
                {milestone}
              </Text>
            </View>
          )}
        </View>
        <Text style={[styles.remainingLabel, { color: colors.textSecondary }]}>
          {formatCurrency(remaining)} left
        </Text>
      </View>

      {monthlyPlan && (
        <Text
          style={[
            styles.targetPlanLabel,
            { color: monthlyPlan.overdue ? colors.danger : colors.textSecondary },
          ]}
        >
          {monthlyPlan.overdue
            ? `Past target date (${item.target_date?.slice(0, 10)})`
            : `Save ${formatCurrency(monthlyPlan.perMonth)}/mo · ${monthlyPlan.monthsLeft} mo left`}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleFlex: {
    flex: 1,
    fontSize: 16,
    fontWeight: 'bold',
  },
  emojiText: { fontSize: 16 },
  editButton: { padding: 4, marginLeft: 8 },
  goalLogo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
  },
  goalLogoFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressWrapperSpaced: {
    marginTop: 12,
    marginBottom: 8,
  },
  percentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  percentLabel: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  milestoneBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  milestoneText: {
    fontSize: 10,
    fontWeight: '700',
  },
  remainingLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  targetPlanLabel: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
