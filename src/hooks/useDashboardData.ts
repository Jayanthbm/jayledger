import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { DeviceEventEmitter } from 'react-native';
import {
  fetchDashboardMetrics,
  calculateDailyLimit,
  calculatePayDayInfo,
  DashboardMetrics,
} from '../services/dashboardService';
import { logger } from '../utils/logger';
import { useAsyncOperation } from './useAsyncOperation';

export const useDashboardData = (userId: string | undefined) => {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    month: { income: 0, expense: 0 },
    prevMonthComp: { income: 0, expense: 0 },
    year: { income: 0, expense: 0 },
    prevYearComp: { income: 0, expense: 0 },
    netWorth: 0,
    spentToday: 0,
    topCategories: [],
  });

  const metricsRef = useRef(metrics);
  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  const fetchMetrics = useCallback(async () => {
    if (!userId) return metricsRef.current;
    return await fetchDashboardMetrics(userId);
  }, [userId]);

  const { execute: loadData, loading } = useAsyncOperation(fetchMetrics, {
    // Pull-to-refresh awaits this; a failed fetch should settle the spinner, not
    // surface as an unhandled rejection.
    rethrow: false,
    onSuccess: (data) => {
      setMetrics(data);
    },
    onError: (err) => {
      logger.error('Dashboard Data Hook Error:', err);
    },
  });

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('module_refreshed', (data) => {
      if (data.module === 'Dashboard') {
        loadData();
      }
    });
    return () => sub.remove();
  }, [loadData]);

  // Initial load - depend on userId and stable loadData to satisfy lint while avoiding loop
  useEffect(() => {
    if (userId) {
      const timer = setTimeout(() => {
        loadData();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [userId, loadData]); // Standard dependencies restored

  const dailyLimitCalc = useMemo(() => calculateDailyLimit(metrics), [metrics]);
  const payDayInfo = useMemo(() => calculatePayDayInfo(), []);

  /** Reloads metrics; resolves whether or not the fetch succeeded. */
  const refresh = useCallback(async () => {
    await loadData();
  }, [loadData]);

  return {
    metrics,
    loading,
    loadData,
    refresh,
    dailyLimitCalc,
    payDayInfo,
  };
};
