import type { ThemeColors } from '../../models/types';
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { common } from '../../styles/common';
import { DashboardCard } from './DashboardCard';

import { formatCurrency } from '../../utils/formatters';
import { usePrivacy } from '../../store/PrivacyContext';

interface DashboardNetWorthProps {
  netWorth: number;
  colors: ThemeColors;
  loading?: boolean;
}

export const DashboardNetWorth = React.memo(
  ({ netWorth, colors, loading = false }: DashboardNetWorthProps) => {
    const { maskValue } = usePrivacy();
    return (
      <DashboardCard
        colors={colors}
        title="NET WORTH"
        icon="stars"
        loading={loading}
        style={common.mb40}
      >
        <Text style={[styles.rowValue, { color: netWorth >= 0 ? colors.success : colors.danger }]}>
          {maskValue(formatCurrency(netWorth))}
        </Text>
        <Text style={[styles.rowLabel, { color: colors.textSecondary }]}>ALL TIME BALANCE</Text>
      </DashboardCard>
    );
  },
);
DashboardNetWorth.displayName = 'DashboardNetWorth';

const styles = StyleSheet.create({
  rowValue: {
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  rowLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 4,
    textAlign: 'center',
    marginTop: 4,
  },
});
