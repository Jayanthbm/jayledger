import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from 'expo-router';
import { format, parse } from 'date-fns';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { usePrivacy } from '@/store/PrivacyContext';
import { getDb } from '@/db/database';
import { formatCurrency } from '@/utils/formatters';
import { NativeLoadingIndicator } from '@/components/common';
import { common } from '@/styles/common';
import { logger } from '@/utils/logger';

type RangeKey = '6M' | '1Y' | 'ALL';

interface MonthlyRow {
  ym: string;
  net: number;
}

interface NetWorthPoint {
  ym: string;
  label: string;
  monthlyNet: number;
  balance: number;
}

const RANGES: RangeKey[] = ['6M', '1Y', 'ALL'];

export default function NetWorthTrendScreen() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const { maskValue } = usePrivacy();
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<RangeKey>('6M');
  const [allPoints, setAllPoints] = useState<NetWorthPoint[]>([]);
  const [selectedYm, setSelectedYm] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity activeOpacity={0.7} style={common.headerTitleContainer}>
          <Text style={[common.navHeaderTitle, { color: colors.text }]}>Net Worth Over Time</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, colors.text]);

  const userId = session?.user?.id;

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!userId) {
        if (!cancelled) setLoading(false);
        return;
      }
      try {
        const db = getDb();
        const rows = await db.getAllAsync<MonthlyRow>(
          `SELECT substr(date, 1, 7) AS ym,
                  COALESCE(SUM(CASE WHEN type = 'Income' THEN amount ELSE -amount END), 0) AS net
           FROM transactions
           WHERE user_id = ? AND deleted = 0 AND date IS NOT NULL AND length(date) >= 7
           GROUP BY ym
           ORDER BY ym ASC`,
          [userId],
        );

        let running = 0;
        const computed: NetWorthPoint[] = rows.map((row) => {
          running += Number(row.net) || 0;
          const parsed = parse(row.ym, 'yyyy-MM', new Date());
          return {
            ym: row.ym,
            label: Number.isNaN(parsed.getTime()) ? row.ym : format(parsed, 'MMM yy'),
            monthlyNet: Number(row.net) || 0,
            balance: running,
          };
        });
        if (!cancelled) {
          setAllPoints(computed);
          if (computed.length > 0) {
            setSelectedYm(computed[computed.length - 1].ym);
          }
        }
      } catch (error) {
        logger.error('Failed to load net worth trend:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const visiblePoints = useMemo(() => {
    if (range === '6M') return allPoints.slice(-6);
    if (range === '1Y') return allPoints.slice(-12);
    return allPoints;
  }, [allPoints, range]);

  const selectedPoint = useMemo(() => {
    if (visiblePoints.length === 0) return null;
    return (
      visiblePoints.find((p) => p.ym === selectedYm) ?? visiblePoints[visiblePoints.length - 1]
    );
  }, [visiblePoints, selectedYm]);

  const { maxAbs, latestBalance, rangeDelta } = useMemo(() => {
    if (visiblePoints.length === 0) {
      return { maxAbs: 1, latestBalance: 0, rangeDelta: 0 };
    }
    const maxVal = Math.max(...visiblePoints.map((p) => Math.abs(p.balance)), 1);
    const first = visiblePoints[0].balance;
    const last = visiblePoints[visiblePoints.length - 1].balance;
    return { maxAbs: maxVal, latestBalance: last, rangeDelta: last - first };
  }, [visiblePoints]);

  if (loading) {
    return (
      <View style={[common.flexCenter, { backgroundColor: colors.background }]}>
        <NativeLoadingIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[common.flex1, { backgroundColor: colors.background }]}>
      {/* Pinned Range Selector */}
      <View style={styles.pinnedHeader}>
        <View
          style={[
            styles.segmentedBar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {RANGES.map((r) => {
            const active = range === r;
            return (
              <TouchableOpacity
                key={r}
                onPress={() => setRange(r)}
                style={[styles.segmentItem, active && { backgroundColor: colors.primary }]}
              >
                <Text
                  style={[styles.segmentText, { color: active ? '#FFFFFF' : colors.textSecondary }]}
                >
                  {r === 'ALL' ? 'All' : r}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView style={common.flex1} contentContainerStyle={styles.content}>
        {/* Centered Hero Total (matches other report screens) */}
        <View style={styles.heroBanner}>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>CURRENT NET WORTH</Text>
          <Text
            style={[
              styles.headlineValue,
              { color: latestBalance >= 0 ? colors.success : colors.danger },
            ]}
          >
            {maskValue(formatCurrency(latestBalance))}
          </Text>
          <Text
            style={[styles.deltaText, { color: rangeDelta >= 0 ? colors.success : colors.danger }]}
          >
            {rangeDelta >= 0 ? '+' : ''}
            {maskValue(formatCurrency(rangeDelta))} over {range === 'ALL' ? 'all time' : range}
          </Text>
        </View>

        {/* Pure-View Bar Trend Chart (zero native deps) */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {selectedPoint && (
            <View style={styles.selectedHeader}>
              <Text style={[styles.selectedLabel, { color: colors.text }]}>
                {selectedPoint.label}
              </Text>
              <Text
                style={[
                  styles.selectedBalance,
                  { color: selectedPoint.balance >= 0 ? colors.success : colors.danger },
                ]}
              >
                {maskValue(formatCurrency(selectedPoint.balance))}
              </Text>
            </View>
          )}

          {visiblePoints.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No transactions yet to plot net worth history.
            </Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chartRow}>
                {visiblePoints.map((pt) => {
                  const ratio = Math.max(0.06, Math.abs(pt.balance) / maxAbs);
                  const height = Math.round(ratio * 130);
                  const isSelected = selectedPoint?.ym === pt.ym;
                  const barColor = pt.balance >= 0 ? colors.success : colors.danger;
                  return (
                    <TouchableOpacity
                      key={pt.ym}
                      style={styles.barCol}
                      onPress={() => setSelectedYm(pt.ym)}
                      activeOpacity={0.75}
                    >
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.bar,
                            {
                              height,
                              backgroundColor: barColor,
                              opacity: isSelected ? 1 : 0.45,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.barLabel,
                          { color: isSelected ? colors.text : colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {pt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
        </View>

        {/* Monthly Breakdown List */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Monthly Breakdown</Text>
          {[...visiblePoints].reverse().map((pt, idx) => (
            <View
              key={pt.ym}
              style={[
                styles.row,
                idx < visiblePoints.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View>
                <Text style={[styles.rowMonth, { color: colors.text }]}>{pt.label}</Text>
                <Text
                  style={[
                    styles.rowDelta,
                    { color: pt.monthlyNet >= 0 ? colors.success : colors.danger },
                  ]}
                >
                  {pt.monthlyNet >= 0 ? '+' : ''}
                  {maskValue(formatCurrency(pt.monthlyNet))} this month
                </Text>
              </View>
              <Text
                style={[
                  styles.rowBalance,
                  { color: pt.balance >= 0 ? colors.text : colors.danger },
                ]}
              >
                {maskValue(formatCurrency(pt.balance))}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pinnedHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  content: { padding: 16, paddingTop: 10, gap: 16, paddingBottom: 40 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textAlign: 'center' },
  heroBanner: { alignItems: 'center', paddingVertical: 8 },
  headlineValue: {
    fontSize: 34,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  deltaText: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 9,
  },
  segmentText: { fontSize: 14, fontWeight: '700' },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  selectedLabel: { fontSize: 14, fontWeight: '700' },
  selectedBalance: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingVertical: 4 },
  barCol: { alignItems: 'center', width: 44 },
  barTrack: { height: 136, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: 22, borderRadius: 6 },
  barLabel: { fontSize: 10, fontWeight: '700', marginTop: 6 },
  emptyText: { fontSize: 14, textAlign: 'center', paddingVertical: 24 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowMonth: { fontSize: 14, fontWeight: '700' },
  rowDelta: { fontSize: 12, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },
  rowBalance: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
