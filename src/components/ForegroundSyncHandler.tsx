import { useEffect, useRef } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../store/AuthContext';
import { isOnline, needsTransactionSync, syncTransactions } from '../services/syncService';
import { STORAGE_KEYS } from '../constants';
import { logger } from '../utils/logger';

const FOREGROUND_SYNC_COOLDOWN_MS = 60_000;

/**
 * Silently runs an incremental (partial) transaction pull when the app returns
 * to the foreground after a real background trip. Debounced by 60s so switching
 * apps never spams Supabase.
 */
export function ForegroundSyncHandler() {
  const { session } = useAuth();
  const appStateRef = useRef(AppState.currentState);
  const runningRef = useRef(false);
  const lastAttemptRef = useRef(0);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    const subscription = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      if (prevState !== 'background' || nextState !== 'active') return;
      if (runningRef.current) return;

      const now = Date.now();
      if (now - lastAttemptRef.current < FOREGROUND_SYNC_COOLDOWN_MS) return;

      runningRef.current = true;
      lastAttemptRef.current = now;

      (async () => {
        try {
          if (!(await isOnline())) return;
          const lastSyncKey = `${STORAGE_KEYS.LAST_SYNC_TRANSACTIONS}${userId}`;
          const lastSync = await AsyncStorage.getItem(lastSyncKey);
          const needsSync =
            (await needsTransactionSync(userId)) || !lastSync || !lastSync.includes('T');
          if (!needsSync) return;

          await syncTransactions(userId, true);
          DeviceEventEmitter.emit('module_refreshed', { module: 'Dashboard' });
          DeviceEventEmitter.emit('module_refreshed', { module: 'Transactions' });
        } catch (error) {
          logger.warn('[ForegroundSync] Silent pull failed:', error);
        } finally {
          runningRef.current = false;
        }
      })();
    });

    return () => subscription.remove();
  }, [session?.user?.id]);

  return null;
}
