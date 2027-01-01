import { useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { scheduleReminder } from '../services/notificationService';
import { runFullSync } from '../services/syncService';
import { useRouter } from 'expo-router';
import { resetAppData } from '../db/queries';
import { STORAGE_KEYS } from '../constants';
import { Session } from '@supabase/supabase-js';
import { logger } from '../utils/logger';
import { useToast } from '../store/ToastContext';

export const useAppSettings = (session: Session | null) => {
  const router = useRouter();
  const { showToast } = useToast();
  const [notificationPref, setNotificationPref] = useState('None');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | string | null>(null);

  const loadSettingsData = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const pref = await AsyncStorage.getItem('notification_pref');
      if (pref) setNotificationPref(pref);

      const last = await AsyncStorage.getItem(`@last_sync_master_${session.user.id}`);
      if (last) setLastSynced(last);
    } catch (e) {
      logger.warn('Error loading settings data', e);
    }
  }, [session]);

  const handleNotificationChange = useCallback(async (val: string, onComplete?: () => void) => {
    setNotificationPref(val);
    await AsyncStorage.setItem('notification_pref', val);
    await scheduleReminder(val);
    if (onComplete) onComplete();
  }, []);

  const handleManualSync = useCallback(async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    setIsSyncing(true);
    try {
      const result = await runFullSync(userId);
      const last = await AsyncStorage.getItem(`@last_sync_master_${userId}`);
      if (last) setLastSynced(last);
      if (result === 'synced') {
        showToast('Sync completed successfully', 'success');
      } else if (result === 'offline') {
        showToast('You are offline. Changes will sync when connected.', 'info');
      } else if (result === 'error') {
        showToast('Sync failed. Check connection and try again.', 'error');
      }
    } catch (e) {
      logger.warn('Manual sync error', e);
      showToast('Sync failed', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [session, showToast]);

  const handleResetData = useCallback(
    async (onComplete?: () => void) => {
      const userId = session?.user?.id;
      if (!userId) return;
      setIsResetting(true);
      try {
        await resetAppData(userId);
        await scheduleReminder('None');
        const keysToClear = [
          'notification_pref',
          `@last_sync_master_${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_BUDGETS}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_GOALS}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_GOAL_CONTRIBUTIONS}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_CATEGORIES}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_PAYEES}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_QUICK_TRANSACTIONS}${userId}`,
          `${STORAGE_KEYS.LAST_SYNC_TRANSACTION_GROUPS}${userId}`,
          `@initial_budget_sync_checked_${userId}`,
          `@initial_goals_sync_checked_${userId}`,
          `@initial_categories_sync_checked_${userId}`,
          `@initial_payees_sync_checked_${userId}`,
          'reports_view_mode',
        ];
        await AsyncStorage.multiRemove(keysToClear);
        if (onComplete) onComplete();
        router.replace('/(tabs)/dashboard');
      } catch (e) {
        logger.error('Reset error', e);
        showToast('Reset failed', 'error');
      } finally {
        setIsResetting(false);
      }
    },
    [session, router, showToast],
  );

  return {
    notificationPref,
    isSyncing,
    isResetting,
    lastSynced,
    loadSettingsData,
    handleNotificationChange,
    handleManualSync,
    handleResetData,
  };
};
