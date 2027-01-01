import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from 'expo-router';
import { endOfMonth, format, startOfMonth, subMonths } from 'date-fns';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { usePrivacy } from '@/store/PrivacyContext';
import { getDb } from '@/db/database';
import { formatCurrency } from '@/utils/formatters';
import { NativeLoadingIndicator } from '@/components/common';
import { NativeDatePicker } from '@/components/common/NativeDatePicker';
import { ProgressBar } from '@/components/ProgressBar';
import Icon from '@expo/vector-icons/MaterialIcons';
import { MaterialIconName } from '@/models/types';
import { common } from '@/styles/common';
import { logger } from '@/utils/logger';

type PresetKey = '3M' | '6M' | 'FY' | 'CUSTOM';

interface CategoryAggRow {
  category_name: string | null;
  category_app_icon: string | null;
  type: string;
  total: number;
}

const PRESETS: { key: PresetKey; label: string }[] = [
  { key: '3M', label: '3M' },
  { key: '6M', label: '6M' },
  { key: 'FY', label: 'FY' },
  { key: 'CUSTOM', label: 'Custom' },
];

const getIndianFYBounds = (today: Date): { start: Date; end: Date } => {
  const year = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
  return {
    start: new Date(year, 3, 1),
    end: new Date(year + 1, 2, 31),
  };
};

export default function CustomRangeReportScreen() {
  const { colors, isDark } = useTheme();
  const { session } = useAuth();
  const { maskValue } = usePrivacy();
  const navigation = useNavigation();

  const [preset, setPreset] = useState<PresetKey>('3M');
  const [selectedType, setSelectedType] = useState<'Expense' | 'Income'>('Expense');
  const [customStart, setCustomStart] = useState<Date>(() =>
    startOfMonth(subMonths(new Date(), 2)),
  );
  const [customEnd, setCustomEnd] = useState<Date>(() => endOfMonth(new Date()));
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<CategoryAggRow[]>([]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity activeOpacity={0.7} style={common.headerTitleContainer}>
          <Text style={[common.navHeaderTitle, { color: colors.text }]}>Custom Range Summary</Text>
        </TouchableOpacity>
      ),
    });
  }, [navigation, colors.text]);

  const { startDate, endDate } = useMemo(() => {
    const today = new Date();
    if (preset === '3M') {
      return { startDate: startOfMonth(subMonths(today, 2)), endDate: endOfMonth(today) };
    }
    if (preset === '6M') {
      return { startDate: startOfMonth(subMonths(today, 5)), endDate: endOfMonth(today) };
    }
    if (preset === 'FY') {
      const fy = getIndianFYBounds(today);
      return { startDate: fy.start, endDate: fy.end };
    }
    return {
      startDate: customStart <= customEnd ? customStart : customEnd,
      endDate: customStart <= customEnd ? customEnd : customStart,
    };
  }, [preset, customStart, customEnd]);

  const startStr = format(startDate, 'yyyy-MM-dd');
  const endStr = format(endDate, 'yyyy-MM-dd');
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
        const result = await db.getAllAsync<CategoryAggRow>(
          `SELECT COALESCE(category_name, 'Uncategorized') AS category_name,
                  MAX(category_app_icon) AS category_app_icon,
                  type,
                  COALESCE(SUM(amount), 0) AS total
           FROM transactions
           WHERE user_id = ? AND deleted = 0 AND date >= ? AND date <= ?
           GROUP BY category_name, type
           ORDER BY total DESC`,
          [userId, startStr, endStr],
        );
        if (!cancelled) setRows(result);
      } catch (error) {
        logger.error('Failed to load custom range report:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [userId, startStr, endStr]);

  const { income, expense, net, categoryRows, activeTotal } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const filtered: { name: string; icon: string | null; total: number }[] = [];

    for (const r of rows) {
      const amount = Number(r.total) || 0;
      if (r.type === 'Income') inc += amount;
      else exp += amount;
      if (r.type === selectedType) {
        filtered.push({
          name: r.category_name || 'Uncategorized',
          icon: r.category_app_icon,
          total: amount,
        });
      }
    }

    filtered.sort((a, b) => b.total - a.total);
    return {
      income: inc,
      expense: exp,
      net: inc - exp,
      categoryRows: filtered,
      activeTotal: selectedType === 'Income' ? inc : exp,
    };
  }, [rows, selectedType]);

  return (
    <View style={[common.flex1, { backgroundColor: colors.background }]}>
      {/* Pinned Preset Segmented Bar */}
      <View style={styles.pinnedHeader}>
        <View
          style={[
            styles.segmentedBar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {PRESETS.map((p) => {
            const active = preset === p.key;
            return (
              <TouchableOpacity
                key={p.key}
                onPress={() => setPreset(p.key)}
                style={[styles.segmentItem, active && { backgroundColor: colors.primary }]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active ? styles.activeText : { color: colors.textSecondary },
                  ]}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView style={common.flex1} contentContainerStyle={styles.content}>
        {/* Date Range Display / Custom Pickers */}
        {preset === 'CUSTOM' ? (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.pickerLabel, { color: colors.textSecondary }]}>START DATE</Text>
            <NativeDatePicker
              date={customStart}
              displayedComponents="date"
              title="Start Date"
              onDateChange={setCustomStart}
            />
            <Text
              style={[styles.pickerLabel, styles.pickerLabelTop, { color: colors.textSecondary }]}
            >
              END DATE
            </Text>
            <NativeDatePicker
              date={customEnd}
              displayedComponents="date"
              title="End Date"
              onDateChange={setCustomEnd}
            />
          </View>
        ) : (
          <Text style={[styles.rangeCaption, { color: colors.textSecondary }]}>
            {format(startDate, 'dd MMM yyyy')} – {format(endDate, 'dd MMM yyyy')}
          </Text>
        )}

        {loading ? (
          <NativeLoadingIndicator size="large" color={colors.primary} style={styles.loader} />
        ) : (
          <>
            {/* Summary Grid */}
            <View style={styles.summaryRow}>
              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>INCOME</Text>
                <Text style={[styles.summaryValue, { color: colors.success }]}>
                  {maskValue(formatCurrency(income))}
                </Text>
              </View>
              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>EXPENSE</Text>
                <Text style={[styles.summaryValue, { color: colors.danger }]}>
                  {maskValue(formatCurrency(expense))}
                </Text>
              </View>
            </View>

            <View
              style={[styles.netCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                {net >= 0 ? 'NET SAVED' : 'DEFICIT'}
              </Text>
              <Text style={[styles.netValue, { color: net >= 0 ? colors.success : colors.danger }]}>
                {net >= 0 ? '+' : ''}
                {maskValue(formatCurrency(net))}
              </Text>
            </View>

            {/* Expense / Income Toggle */}
            <View
              style={[
                styles.segmentedBar,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {(['Expense', 'Income'] as const).map((t) => {
                const active = selectedType === t;
                const bg = t === 'Expense' ? colors.danger : colors.success;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setSelectedType(t)}
                    style={[styles.segmentItem, active && { backgroundColor: bg }]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        active ? styles.activeText : { color: colors.textSecondary },
                      ]}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Category Breakdown */}
            <View
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {selectedType} by Category
              </Text>
              {categoryRows.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No {selectedType.toLowerCase()} transactions in this date range.
                </Text>
              ) : (
                categoryRows.map((item, idx) => {
                  const pct = activeTotal > 0 ? (item.total / activeTotal) * 100 : 0;
                  const barColor = selectedType === 'Income' ? colors.success : colors.danger;
                  const iconName = (item.icon || 'category') as MaterialIconName;
                  return (
                    <View
                      key={item.name}
                      style={[
                        styles.catRow,
                        idx < categoryRows.length - 1 && {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.border,
                          paddingBottom: 12,
                          marginBottom: 12,
                        },
                      ]}
                    >
                      <View style={[styles.catIconCircle, { backgroundColor: colors.background }]}>
                        <Icon name={iconName} size={20} color={colors.primary} />
                      </View>
                      <View style={common.flex1}>
                        <View style={styles.catHeader}>
                          <Text style={[styles.catName, { color: colors.text }]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={[styles.catAmount, { color: barColor }]}>
                            {maskValue(formatCurrency(item.total))}
                          </Text>
                        </View>
                        <View style={styles.barWrap}>
                          <ProgressBar
                            progress={pct}
                            color={barColor}
                            backgroundColor={isDark ? '#333' : '#eee'}
                            height={6}
                            style={common.flex1}
                          />
                          <Text style={[styles.catPct, { color: colors.textSecondary }]}>
                            {pct.toFixed(0)}%
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pinnedHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  content: { padding: 16, paddingTop: 10, gap: 14, paddingBottom: 40 },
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
  activeText: { color: '#FFFFFF' },
  rangeCaption: { fontSize: 12, fontWeight: '700', textAlign: 'center', letterSpacing: 0.4 },
  pickerLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginBottom: 6 },
  pickerLabelTop: { marginTop: 12 },
  loader: { marginTop: 40 },
  summaryRow: { flexDirection: 'row', gap: 12 },
  summaryBox: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14 },
  netCard: { borderRadius: 16, borderWidth: 1, padding: 14, alignItems: 'center' },
  summaryLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  summaryValue: { fontSize: 18, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  netValue: { fontSize: 24, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  card: { borderRadius: 18, borderWidth: 1, padding: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginBottom: 12 },
  emptyText: { fontSize: 14, textAlign: 'center', paddingVertical: 16 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  catIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  catName: { fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  catAmount: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catPct: {
    fontSize: 12,
    fontWeight: '700',
    width: 34,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
