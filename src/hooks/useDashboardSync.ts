import { useState, useCallback, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  runFullSync,
  isOnline,
  needsTransactionSync,
  syncTransactions,
} from '../services/syncService';
import { STORAGE_KEYS } from '../constants';
import { getRelativeTime } from '../utils/dateUtils';
import { logger } from '../utils/logger';
import { useToast } from '../store/ToastContext';
import { triggerImpact } from '../utils/haptics';

export const useDashboardSync = (userId: string | undefined, onRefresh: () => void) => {
  const { showToast } = useToast();
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string>('Pushing local changes...');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');

  const handleInitialSync = useCallback(async () => {
    if (!userId || isSyncing) return;

    setIsSyncing(true);
    setSyncError(null);

    try {
      const online = await isOnline();
      if (!online) {
        setSyncError('Please connect to the internet to sync your data.');
        setIsSyncing(false);
        return;
      }

      const result = await runFullSync(userId, (msg) => {
        if (msg === 'Offline') {
          setSyncError('Internet connection lost.');
        } else if (msg === 'Error') {
          setSyncError('An error occurred during sync. Please try again.');
        } else {
          setSyncStatus(msg);
        }
      });

      if (result === 'synced') {
        setSyncError(null);
        setShowSyncModal(false);
        const updatedTxSync = await AsyncStorage.getItem(
          `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
        );
        if (updatedTxSync) {
          setLastSyncTime(getRelativeTime(updatedTxSync));
        }
        onRefresh();
      } else if (result === 'offline') {
        setSyncError('Internet connection lost.');
      } else if (result === 'error') {
        setSyncError('An error occurred during sync. Please try again.');
      }
    } catch (error) {
      logger.error('Dashboard Initial Sync Error:', error);
      setSyncError('Sync failed. Please check your connection.');
    } finally {
      setIsSyncing(false);
    }
  }, [userId, onRefresh, isSyncing]);

  const checkSyncStatus = useCallback(async () => {
    if (!userId) return;
    const lastTxSync = await AsyncStorage.getItem(
      `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
    );
    if (lastTxSync) {
      setLastSyncTime(getRelativeTime(lastTxSync));
    }

    const lastMasterSync = await AsyncStorage.getItem(`${STORAGE_KEYS.LAST_SYNC_MASTER}${userId}`);
    const needsSync = !lastMasterSync || !lastMasterSync.includes('T');

    if (needsSync) {
      if (!isSyncing) {
        setShowSyncModal(true);
        await handleInitialSync();
      }
    } else {
      const needsPartial = await needsTransactionSync(userId);
      if (needsPartial) {
        setIsSyncing(true);
        try {
          await syncTransactions(userId, true);
          const updatedTxSync = await AsyncStorage.getItem(
            `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
          );
          if (updatedTxSync) {
            setLastSyncTime(getRelativeTime(updatedTxSync));
          }
        } catch (error) {
          logger.error('Dashboard Partial Sync Error:', error);
        } finally {
          setIsSyncing(false);
        }
        onRefresh();
      }
    }
  }, [userId, onRefresh, handleInitialSync, isSyncing]);

  const handleManualSync = useCallback(async () => {
    if (!userId || isSyncing) return;
    triggerImpact('medium');
    setIsSyncing(true);
    try {
      await syncTransactions(userId, true);
      const lastTxSync = await AsyncStorage.getItem(
        `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
      );
      if (lastTxSync) {
        setLastSyncTime(getRelativeTime(lastTxSync));
      }
      onRefresh();
      showToast('Dashboard synced successfully', 'success');
    } catch (e) {
      logger.error('Manual sync error:', e);
      showToast('Sync failed', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [userId, isSyncing, onRefresh, showToast]);

  const checkedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (userId && checkedUserIdRef.current !== userId) {
      // Mark as checked only when the timer fires, so a re-render during the
      // delay cannot cancel the one sync check.
      const timer = setTimeout(() => {
        checkedUserIdRef.current = userId;
        checkSyncStatus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [userId, checkSyncStatus]);

  return {
    showSyncModal,
    setShowSyncModal,
    syncStatus,
    isSyncing,
    syncError,
    lastSyncTime,
    handleInitialSync,
    handleManualSync,
    checkSyncStatus,
  };
};
