import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

import { formatCurrency } from '../utils/formatters';

export const buildSmartDailyReminderBody = (
  spentToday: number,
  itemCount: number,
  remainingDailyLimit: number,
): string => {
  const itemLabel = itemCount === 1 ? '1 item' : `${itemCount} items`;
  const limitText =
    remainingDailyLimit >= 0
      ? `${formatCurrency(remainingDailyLimit)} left in daily limit`
      : `${formatCurrency(Math.abs(remainingDailyLimit))} over daily limit`;
  return `Today: ${formatCurrency(spentToday)} spent (${itemLabel}) · ${limitText}`;
};

export const scheduleReminder = async (timeOfDay: string, customBody?: string) => {
  if (Platform.OS === 'web') return;

  try {
    // Always handle turning reminders off without requesting permission first
    if (timeOfDay === 'None') {
      await AsyncStorage.removeItem('notification_pref');
      await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
      return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return;

    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.setItem('notification_pref', timeOfDay);

    let hour = 9;
    let minute = 0;

    if (timeOfDay === 'Evening') {
      hour = 18;
    } else if (timeOfDay === 'Night') {
      hour = 21;
    } else if (timeOfDay.includes(':')) {
      const parts = timeOfDay.split(':');
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (Number.isFinite(h) && h >= 0 && h <= 23 && Number.isFinite(m) && m >= 0 && m <= 59) {
        hour = h;
        minute = m;
      } else {
        logger.warn(`[Notifications] Invalid time format "${timeOfDay}", defaulting to 09:00`);
      }
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Reminder 💰',
        body: customBody || "Don't forget to add your expenses for today!",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
  } catch (error) {
    logger.warn('Notifications are unavailable in this runtime environment:', error);
  }
};

/**
 * Fires an immediate local notification when a budget crosses 80% or 100% spent.
 * Silently no-ops if permissions aren't granted or running on web.
 */
export const notifyBudgetThreshold = async (
  budgetName: string,
  percentUsed: number,
  spent: number,
  limit: number,
): Promise<void> => {
  if (Platform.OS === 'web') return;
  const rounded = Math.round(percentUsed);
  if (rounded < 80) return;

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    const isExceeded = rounded >= 100;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: isExceeded ? `Budget Exceeded: ${budgetName}` : `Budget Alert: ${budgetName}`,
        body: isExceeded
          ? `Spent ${formatCurrency(spent)} of ${formatCurrency(limit)} (${rounded}%).`
          : `Reached ${rounded}% (${formatCurrency(spent)} of ${formatCurrency(limit)}).`,
      },
      trigger: null,
    });
  } catch (error) {
    logger.warn('[Notifications] Budget threshold alert failed:', error);
  }
};
