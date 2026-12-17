import React, { useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@/store/ThemeContext';

export type QuickRangeKey = 'all' | 'month' | '30d' | 'week';

export interface QuickRangeValue {
  startDate: string | null;
  endDate: string | null;
}

interface QuickRangeChipsProps {
  startDate: string | null;
  endDate: string | null;
  onChange: (value: QuickRangeValue) => void;
  /** Opens the full date picker for a custom range. */
  onCustomPress?: () => void;
  style?: object;
}

const pad = (n: number) => n.toString().padStart(2, '0');
const toYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const startOfMonthYmd = () => {
  const now = new Date();
  return toYmd(new Date(now.getFullYear(), now.getMonth(), 1));
};

const daysAgoYmd = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toYmd(d);
};

const ALL: QuickRangeValue = { startDate: null, endDate: null };
const THIS_MONTH: QuickRangeValue = { startDate: startOfMonthYmd(), endDate: null };
const LAST_30_DAYS: QuickRangeValue = { startDate: daysAgoYmd(29), endDate: null };
const THIS_WEEK: QuickRangeValue = { startDate: daysAgoYmd(6), endDate: null };

const PRESETS: { key: QuickRangeKey; label: string; value: QuickRangeValue }[] = [
  { key: 'all', label: 'All', value: ALL },
  { key: 'month', label: 'This month', value: THIS_MONTH },
  { key: '30d', label: 'Last 30 days', value: LAST_30_DAYS },
  { key: 'week', label: 'This week', value: THIS_WEEK },
];

/** Identifies which preset (if any) matches the current range. */
export const useQuickRangeKey = (
  startDate: string | null,
  endDate: string | null,
): QuickRangeKey | null =>
  useMemo(() => {
    const match = PRESETS.find(
      (preset) => preset.value.startDate === startDate && preset.value.endDate === endDate,
    );
    return match ? match.key : null;
  }, [startDate, endDate]);

/**
 * One-tap date range presets for list surfaces, with an escape hatch to the
 * full picker. Keeps the most common "this month / last 30 days" cases a
 * single tap instead of a modal.
 */
export const QuickRangeChips = ({
  startDate,
  endDate,
  onChange,
  onCustomPress,
  style,
}: QuickRangeChipsProps) => {
  const { colors } = useTheme();
  const activeKey = useQuickRangeKey(startDate, endDate);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={style}
      contentContainerStyle={styles.row}
    >
      {PRESETS.map((preset) => {
        const isActive = activeKey === preset.key;
        return (
          <TouchableOpacity
            key={preset.key}
            onPress={() => onChange(preset.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            activeOpacity={0.75}
            style={[
              styles.chip,
              {
                backgroundColor: isActive ? colors.primary + '18' : colors.card,
                borderColor: isActive ? colors.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[styles.chipText, { color: isActive ? colors.primary : colors.textSecondary }]}
            >
              {preset.label}
            </Text>
          </TouchableOpacity>
        );
      })}
      {onCustomPress ? (
        <TouchableOpacity
          onPress={onCustomPress}
          accessibilityRole="button"
          activeOpacity={0.75}
          style={[styles.chip, styles.customChip, { borderColor: colors.border }]}
        >
          <Text style={[styles.chipText, { color: colors.textSecondary }]}>Custom…</Text>
        </TouchableOpacity>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  customChip: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
  },
});
