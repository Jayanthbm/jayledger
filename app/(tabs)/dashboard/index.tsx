import React, { useCallback, useRef, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  DeviceEventEmitter,
  Platform,
} from 'react-native';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { usePrivacy } from '@/store/PrivacyContext';
import { format } from 'date-fns';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation } from 'expo-router';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useDashboardSync } from '@/hooks/useDashboardSync';
import { DashboardRemainingCard } from '@/components/dashboard/DashboardRemainingCard';
import { DashboardDailyLimit } from '@/components/dashboard/DashboardDailyLimit';
import { DashboardPayDay } from '@/components/dashboard/DashboardPayDay';
import { DashboardSummaryCard } from '@/components/dashboard/DashboardSummaryCard';
import { DashboardTopCategories } from '@/components/dashboard/DashboardTopCategories';
import { DashboardNetWorth } from '@/components/dashboard/DashboardNetWorth';
import { DashboardMonthInReview } from '@/components/dashboard/DashboardMonthInReview';
import { DashboardSyncModal } from '@/components/dashboard/DashboardSyncModal';
import { common } from '@/styles/common';
import { NativeLoadingIndicator } from '@/components/common';
import { CONTENT_MAX_WIDTH, useIsWide } from '@/utils/layout';

export default function DashboardScreen() {
  const { colors, isDark } = useTheme();
  const { session } = useAuth();
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const navigation = useNavigation();
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const isWide = useIsWide();

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const { metrics, loading, loadData, refresh, dailyLimitCalc, payDayInfo } = useDashboardData(
    session?.user?.id,
  );
  const {
    showSyncModal,
    syncStatus,
    isSyncing,
    syncError,
    lastSyncTime,
    handleInitialSync,
    handleManualSync,
  } = useDashboardSync(session?.user?.id, loadData);

  const [refreshing, setRefreshing] = useState(false);

  const handlePullToRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('module_refreshed', (data: { module: string }) => {
      if (data.module === 'Dashboard') loadData();
    });
    return () => sub.remove();
  }, [loadData]);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={scrollToTop}
          style={common.headerTitleContainer}
        >
          <Text style={[common.navHeaderTitle, { color: colors.text }]}>Dashboard</Text>
          {lastSyncTime ? (
            <Text style={[common.navHeaderSubtitle, { color: colors.textSecondary }]}>
              Synced: {lastSyncTime}
            </Text>
          ) : null}
        </TouchableOpacity>
      ),
      // iOS: use a native bar button item so the system draws the Liquid Glass
      // circle. Android: keep the custom icon view.
      ...(Platform.OS === 'ios'
        ? {
            unstable_headerRightItems: () => [
              {
                type: 'button' as const,
                label: isPrivacyMode ? 'Show Amounts' : 'Hide Amounts',
                icon: {
                  type: 'sfSymbol' as const,
                  name: (isPrivacyMode ? 'eye.slash' : 'eye') as 'eye',
                },
                tintColor: colors.text,
                accessibilityLabel: isPrivacyMode ? 'Show amounts' : 'Hide amounts',
                onPress: togglePrivacyMode,
              },
              {
                type: 'button' as const,
                label: 'Sync',
                icon: { type: 'sfSymbol' as const, name: 'arrow.clockwise' as const },
                variant: 'prominent' as const,
                tintColor: colors.primary,
                disabled: isSyncing,
                accessibilityLabel: 'Sync',
                onPress: handleManualSync,
              },
            ],
          }
        : {
            headerRight: () => (
              <View style={common.flexRowCenterGap4}>
                <TouchableOpacity
                  onPress={togglePrivacyMode}
                  style={common.headerRightBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityLabel={isPrivacyMode ? 'Show amounts' : 'Hide amounts'}
                >
                  <MaterialIcons
                    name={isPrivacyMode ? 'visibility-off' : 'visibility'}
                    size={22}
                    color={colors.text}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleManualSync}
                  disabled={isSyncing}
                  style={common.headerRightBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {isSyncing ? (
                    <NativeLoadingIndicator size="small" color={colors.primary} />
                  ) : (
                    <MaterialIcons name="refresh" size={24} color={colors.text} />
                  )}
                </TouchableOpacity>
              </View>
            ),
          }),
    });
  }, [
    navigation,
    isSyncing,
    isPrivacyMode,
    togglePrivacyMode,
    colors.text,
    colors.textSecondary,
    colors.primary,
    lastSyncTime,
    handleManualSync,
    scrollToTop,
  ]);

  const dailyLimitCard = (
    <DashboardDailyLimit dailyLimitCalc={dailyLimitCalc} colors={colors} loading={loading} />
  );
  const remainingCard = (
    <DashboardRemainingCard
      monthIncome={metrics.month.income}
      monthExpense={metrics.month.expense}
      prevMonthExpense={metrics.prevMonthComp.expense}
      colors={colors}
      loading={loading}
    />
  );
  const payDayCard = (
    <DashboardPayDay payDayInfo={payDayInfo} isDark={isDark} colors={colors} loading={loading} />
  );
  const topCategoriesCard = (
    <DashboardTopCategories
      topCategories={metrics.topCategories}
      totalExpense={metrics.month.expense}
      colors={colors}
      loading={loading}
    />
  );

  return (
    <ScrollView
      ref={scrollRef}
      style={[common.screenPadding16, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        isWide && styles.contentWide,
        Platform.OS === 'ios' ? styles.bottomIos : styles.bottomAndroid,
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handlePullToRefresh}
          tintColor={colors.textSecondary}
          colors={[colors.primary]}
        />
      }
    >
      {isWide ? (
        <View style={styles.grid}>
          <View style={styles.column}>
            {dailyLimitCard}
            {remainingCard}
            {payDayCard}
          </View>
          <View style={styles.column}>
            {topCategoriesCard}
            <DashboardSummaryCard
              title="THIS MONTH"
              subtitle={format(new Date(), 'MMMM')}
              income={metrics.month.income}
              expense={metrics.month.expense}
              prevIncome={metrics.prevMonthComp.income}
              prevExpense={metrics.prevMonthComp.expense}
              loading={loading}
              onPress={() =>
                router.push({
                  pathname: '/reports/monthly-summary',
                  params: { reportType: 'monthlySummary', title: 'Monthly Summary' },
                })
              }
              colors={colors}
            />
            <DashboardSummaryCard
              title="THIS YEAR"
              subtitle={format(new Date(), 'yyyy')}
              income={metrics.year.income}
              expense={metrics.year.expense}
              prevIncome={metrics.prevYearComp.income}
              prevExpense={metrics.prevYearComp.expense}
              loading={loading}
              onPress={() =>
                router.push({
                  pathname: '/reports/yearly-summary',
                  params: { reportType: 'yearlySummary', title: 'Yearly Summary' },
                })
              }
              colors={colors}
            />
            <DashboardNetWorth netWorth={metrics.netWorth} colors={colors} loading={loading} />
            <DashboardMonthInReview
              monthLabel={format(new Date(), 'MMMM yyyy')}
              income={metrics.month.income}
              expense={metrics.month.expense}
              prevExpense={metrics.prevMonthComp.expense}
              topCategories={metrics.topCategories}
              colors={colors}
              loading={loading}
            />
          </View>
        </View>
      ) : (
        <>
          {dailyLimitCard}
          {remainingCard}
          {payDayCard}
          {topCategoriesCard}
          <DashboardMonthInReview
            monthLabel={format(new Date(), 'MMMM yyyy')}
            income={metrics.month.income}
            expense={metrics.month.expense}
            prevExpense={metrics.prevMonthComp.expense}
            topCategories={metrics.topCategories}
            colors={colors}
            loading={loading}
          />
          <DashboardSummaryCard
            title="THIS MONTH"
            subtitle={format(new Date(), 'MMMM')}
            income={metrics.month.income}
            expense={metrics.month.expense}
            prevIncome={metrics.prevMonthComp.income}
            prevExpense={metrics.prevMonthComp.expense}
            loading={loading}
            onPress={() =>
              router.push({
                pathname: '/reports/monthly-summary',
                params: { reportType: 'monthlySummary', title: 'Monthly Summary' },
              })
            }
            colors={colors}
          />
          <DashboardSummaryCard
            title="THIS YEAR"
            subtitle={format(new Date(), 'yyyy')}
            income={metrics.year.income}
            expense={metrics.year.expense}
            prevIncome={metrics.prevYearComp.income}
            prevExpense={metrics.prevYearComp.expense}
            loading={loading}
            onPress={() =>
              router.push({
                pathname: '/reports/yearly-summary',
                params: { reportType: 'yearlySummary', title: 'Yearly Summary' },
              })
            }
            colors={colors}
          />
          <DashboardNetWorth netWorth={metrics.netWorth} colors={colors} loading={loading} />
        </>
      )}

      <DashboardSyncModal
        visible={showSyncModal}
        onClose={() => {}}
        syncError={syncError}
        syncStatus={syncStatus}
        onRetry={handleInitialSync}
        colors={colors}
      />
    </ScrollView>
  );
}

const styles = {
  content: { width: '100%' },
  bottomIos: { paddingBottom: 120 },
  bottomAndroid: { paddingBottom: 60 },
  // Cap the two-column grid so cards keep a readable measure on a 12.9" iPad.
  contentWide: { maxWidth: CONTENT_MAX_WIDTH * 2 + 12, alignSelf: 'center' as const },
  grid: { flexDirection: 'row' as const, gap: 12, alignItems: 'flex-start' as const },
  column: { flex: 1 },
};
