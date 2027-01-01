import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@/store/ThemeContext';
import Icon from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation } from 'expo-router';
import { common } from '@/styles/common';
import { logger } from '@/utils/logger';
import { CONTENT_MAX_WIDTH } from '@/utils/layout';

// Card width is computed from the live window so a rotated iPad re-flows the grid
// instead of keeping the phone-sized columns captured at import time.
const GRID_GAP = 16;
const GRID_PADDING = 32;
const gridColumnsFor = (width: number) => (width >= 900 ? 3 : 2);

const reportsList = [
  {
    title: 'Transactions By Group',
    description: 'History by group',
    icon: 'folder',
    view: 'groups',
    color: '#8b5cf6',
  },
  {
    title: 'Monthly Living Costs',
    description: 'Essential monthly expenses',
    icon: 'home',
    view: 'monthlyLivingCosts',
    color: '#6366f1',
  },
  {
    title: 'Subscription and Bills',
    description: 'Recurring payments',
    icon: 'subscriptions',
    view: 'subscriptionAndBills',
    color: '#ec4899',
  },
  {
    title: 'Transactions By Payee',
    description: 'History by payee',
    icon: 'person',
    view: 'summaryByPayee',
    color: '#f59e0b',
  },
  {
    title: 'Transactions By Category',
    description: 'History by category',
    icon: 'category',
    view: 'summaryByCategory',
    color: '#10b981',
  },
  {
    title: 'Monthly Summary',
    description: 'Monthly performance',
    icon: 'calendar-today',
    view: 'monthlySummary',
    color: '#3b82f6',
  },
  {
    title: 'Yearly Summary',
    description: 'Yearly performance',
    icon: 'event-note',
    view: 'yearlySummary',
    color: '#ef4444',
  },
  {
    title: 'Transactions By Year',
    description: 'Yearly history by category',
    icon: 'bar-chart',
    view: 'transactionsByYear',
    color: '#8b5cf6',
  },
  {
    title: 'Yearly Payees',
    description: 'Yearly history by payee',
    icon: 'people',
    view: 'yearlyPayees',
    color: '#3b82f6',
  },
  {
    title: 'Payees',
    description: 'Overall payee analysis',
    icon: 'people',
    view: 'payees',
    color: '#06b6d4',
  },
  {
    title: 'Categories',
    description: 'Overall category analysis',
    icon: 'category',
    view: 'categories',
    color: '#f43f5e',
  },
  {
    title: 'Net Worth Over Time',
    description: 'Historical month-end balance',
    icon: 'trending-up',
    view: 'netWorthTrend',
    color: '#14b8a6',
  },
  {
    title: 'Custom Range Summary',
    description: 'Last 3M, 6M, FY or custom dates',
    icon: 'date-range',
    view: 'customRange',
    color: '#f97316',
  },
];

export default function ReportsScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const router = useRouter();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { width } = useWindowDimensions();
  const columns = gridColumnsFor(width);
  const cardWidth =
    (Math.min(width, CONTENT_MAX_WIDTH * 2) - GRID_PADDING - GRID_GAP * (columns - 1)) / columns;

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const loadViewMode = useCallback(async () => {
    try {
      const savedMode = await AsyncStorage.getItem('reports_view_mode');
      if (savedMode === 'grid' || savedMode === 'list') {
        setViewMode(savedMode);
      }
    } catch (e) {
      logger.error('Error loading view mode', e);
    }
  }, []);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={scrollToTop}
          style={common.headerTitleContainer}
        >
          <Text style={[common.navHeaderTitle, { color: colors.text }]}>Reports</Text>
        </TouchableOpacity>
      ),
      headerTitleAlign: 'left',
    });
  }, [navigation, colors.text, scrollToTop]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadViewMode();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadViewMode]);

  const toggleViewMode = async () => {
    const newMode = viewMode === 'grid' ? 'list' : 'grid';
    setViewMode(newMode);
    try {
      await AsyncStorage.setItem('reports_view_mode', newMode);
    } catch (e) {
      logger.error('Error saving view mode', e);
    }
  };

  return (
    <View style={[common.flex1, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.headerText, { color: colors.textSecondary }]}>
          Choose a report to view
        </Text>
        <TouchableOpacity
          style={[styles.toggleBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={toggleViewMode}
          activeOpacity={0.7}
        >
          <Icon
            name={viewMode === 'grid' ? 'view-list' : 'view-module'}
            size={20}
            color={colors.primary}
          />
          <Text style={[styles.toggleText, { color: colors.primary }]}>
            {viewMode === 'grid' ? 'List View' : 'Grid View'}
          </Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        ref={scrollRef}
        style={common.flex1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* Keep the report grid to a readable measure on a wide iPad. */}
        <View style={styles.contentInner}>
          <View style={viewMode === 'grid' ? styles.grid : styles.list}>
            {reportsList.map((item, idx) => (
              <TouchableOpacity
                key={idx}
                style={[
                  viewMode === 'grid' ? [styles.card, { width: cardWidth }] : styles.listItem,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                activeOpacity={0.7}
                onPress={() => {
                  const view = item.view;
                  let screen: string;

                  switch (view) {
                    case 'monthlyLivingCosts':
                      screen = 'reports/living-costs';
                      break;
                    case 'subscriptionAndBills':
                      screen = 'reports/subscription-bills';
                      break;
                    case 'summaryByPayee':
                      screen = 'reports/payee-summary';
                      break;
                    case 'groups':
                      screen = 'reports/group-summary';
                      break;
                    case 'summaryByCategory':
                      screen = 'reports/category-summary';
                      break;
                    case 'monthlySummary':
                      screen = 'reports/monthly-summary';
                      break;
                    case 'yearlySummary':
                      screen = 'reports/yearly-summary';
                      break;
                    case 'transactionsByYear':
                      screen = 'reports/yearly-category';
                      break;
                    case 'yearlyPayees':
                      screen = 'reports/yearly-payee';
                      break;
                    case 'payees':
                      screen = 'reports/payee-overview';
                      break;
                    case 'categories':
                      screen = 'reports/category-overview';
                      break;
                    case 'netWorthTrend':
                      screen = 'reports/net-worth-trend';
                      break;
                    case 'customRange':
                      screen = 'reports/custom-range';
                      break;
                    default:
                      screen = 'reports/category-overview';
                  }

                  router.push({
                    pathname: `/${screen}`,
                    params: {
                      reportType: item.view,
                      title: item.title,
                    },
                  });
                }}
              >
                <View
                  style={[
                    viewMode === 'grid' ? styles.iconBox : styles.listIconBox,
                    { backgroundColor: item.color + '20' },
                  ]}
                >
                  <Icon
                    name={item.icon as keyof typeof Icon.glyphMap}
                    size={viewMode === 'grid' ? 28 : 22}
                    color={item.color}
                  />
                </View>
                <View style={viewMode === 'grid' ? null : styles.listContent}>
                  <Text
                    style={[
                      viewMode === 'grid' ? styles.cardTitle : styles.listTitle,
                      { color: colors.text },
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      viewMode === 'grid' ? styles.cardDesc : styles.listDesc,
                      { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {item.description}
                  </Text>
                </View>
                {viewMode === 'list' && (
                  <Icon name="chevron-right" size={20} color={colors.textSecondary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 120 : 60,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  list: {
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  contentInner: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH * 2,
    alignSelf: 'center',
  },
  card: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  listIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
    lineHeight: 20,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardDesc: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  listDesc: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
});
