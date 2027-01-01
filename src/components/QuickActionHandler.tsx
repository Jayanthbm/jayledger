import { useEffect, useCallback, useRef } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../store/AuthContext';
import { logger } from '../utils/logger';

interface ActionItem {
  id: string;
  title: string;
}

export function QuickActionHandler() {
  const { session } = useAuth();
  const processingRef = useRef(false);
  const modalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledInitialRef = useRef(false);

  useEffect(() => {
    return () => {
      if (modalTimerRef.current) clearTimeout(modalTimerRef.current);
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    };
  }, []);

  // Handle quick action navigation
  const handleQuickAction = useCallback(
    (action: ActionItem) => {
      logger.info('[QuickActions] Handling quick action:', action.id);

      if (processingRef.current) {
        return;
      }

      if (!session) {
        logger.info('[QuickActions] User not authenticated, ignoring action');
        return;
      }

      processingRef.current = true;

      try {
        if (action.id === 'add_transaction') {
          router.push('/add-transaction');
          logger.info('[QuickActions] Navigated to AddTransaction via Expo Router');
        } else if (action.id === 'quick_transaction') {
          router.replace('/(tabs)/transactions');
          if (modalTimerRef.current) clearTimeout(modalTimerRef.current);
          modalTimerRef.current = setTimeout(() => {
            DeviceEventEmitter.emit('show_quick_transaction_modal');
            logger.info('[QuickActions] Triggered quick transaction modal');
          }, 200);
        } else {
          logger.warn('[QuickActions] Unknown action ID:', action.id);
        }
      } catch (error) {
        logger.error('[QuickActions] Navigation failed:', error);
      }

      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
      lockTimerRef.current = setTimeout(() => {
        processingRef.current = false;
      }, 1000);
    },
    [session],
  );

  // Configure platform-appropriate shortcut icons:
  // - Android uses generated mipmap asset icons
  // - iOS uses native system icons (Info.plist already defines them; avoid overwriting with Android-only assets)
  useEffect(() => {
    try {
      const { setItems } = require('expo-quick-actions');
      if (setItems) {
        const items =
          Platform.OS === 'ios'
            ? [
                {
                  id: 'add_transaction',
                  title: 'New Transaction',
                  icon: 'add',
                },
                {
                  id: 'quick_transaction',
                  title: 'Quick Transaction',
                  icon: 'compose',
                },
              ]
            : [
                {
                  id: 'add_transaction',
                  title: 'New Transaction',
                  icon: 'asset:add_transaction_icon',
                },
                {
                  id: 'quick_transaction',
                  title: 'Quick Transaction',
                  icon: 'asset:quick_transaction_icon',
                },
              ];

        setItems(items).catch((error: unknown) => {
          logger.warn('[QuickActions] Failed to set items:', error);
        });
      }
    } catch {
      // Module unavailable in unsupported environments
    }
  }, []);

  // Handle cold-launch initial action once authenticated
  useEffect(() => {
    if (!session || handledInitialRef.current) return;
    try {
      const QuickActions = require('expo-quick-actions');
      const initial: ActionItem | null | undefined = QuickActions?.initial;
      if (initial?.id) {
        handledInitialRef.current = true;
        handleQuickAction(initial);
      }
    } catch {
      // Fall through
    }
  }, [session, handleQuickAction]);

  // Listen for native callbacks when available
  useEffect(() => {
    try {
      const { addListener } = require('expo-quick-actions');
      if (addListener) {
        const sub = addListener((action: ActionItem) => {
          handleQuickAction(action);
        });
        return () => sub?.remove?.();
      }
    } catch {
      // Fall through
    }
  }, [handleQuickAction]);

  return null;
}
