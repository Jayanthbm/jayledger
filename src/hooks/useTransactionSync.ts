import { useState, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import { syncTransactions, needsTransactionSync } from '../services/syncService';
import { STORAGE_KEYS } from '../constants';
import { getRelativeTime } from '../utils/dateUtils';
import { logger } from '../utils/logger';
import { useToast } from '../store/ToastContext';

export const useTransactionSync = (session: Session | null, onSyncComplete: () => void) => {
  const { showToast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const isAutoSyncingRef = useRef(false);
  const isSyncingRef = useRef(false);

  const performSync = useCallback(
    async (manual: boolean) => {
      const userId = session?.user?.id;
      if (!userId || isSyncingRef.current || (isAutoSyncingRef.current && !manual)) return;

      if (manual) {
        isSyncingRef.current = true;
        setIsSyncing(true);
      } else {
        isAutoSyncingRef.current = true;
      }

      try {
        // manual = true -> full/force sync (isPartial = false)
        // manual = false -> incremental partial sync (isPartial = true)
        await syncTransactions(userId, !manual);
        const lastTxSync = await AsyncStorage.getItem(
          `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`,
        );
        if (lastTxSync) setLastSyncTime(getRelativeTime(lastTxSync));

        if (manual) {
          onSyncComplete(); // Only reload the list aggressively on manual sync
          showToast('Transactions synced successfully', 'success');
        }
      } catch (e) {
        logger.error(`${manual ? 'Manual' : 'Auto'} sync error:`, e);
        if (manual) showToast('Sync failed', 'error');
      } finally {
        if (manual) {
          isSyncingRef.current = false;
          setIsSyncing(false);
        } else {
          isAutoSyncingRef.current = false;
        }
      }
    },
    [session, onSyncComplete, showToast],
  );

  const handleManualSync = useCallback(() => performSync(true), [performSync]);

  // Auto Sync Check on Focus
  useFocusEffect(
    useCallback(() => {
      const userId = session?.user?.id;
      const autoSync = async () => {
        if (userId) {
          const storageKey = `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`;
          let lastTxSync = await AsyncStorage.getItem(storageKey);
          const needsSync =
            (await needsTransactionSync(userId)) || !lastTxSync || !lastTxSync.includes('T');
          if (needsSync) {
            await performSync(false);
          }

          lastTxSync = await AsyncStorage.getItem(storageKey);
          if (lastTxSync) {
            setLastSyncTime(getRelativeTime(lastTxSync));
          }
        }
      };

      const timer = setTimeout(autoSync, 500);
      return () => clearTimeout(timer);
    }, [session, performSync]),
  );

  return {
    isSyncing,
    lastSyncTime,
    handleManualSync,
  };
};
