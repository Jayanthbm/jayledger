import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useTheme } from '@/store/ThemeContext';
import { useAuth } from '@/store/AuthContext';
import { useToast } from '@/store/ToastContext';
import {
  BudgetAlertThreshold,
  getBudgetAlertThreshold,
  setBudgetAlertThreshold,
} from '@/services/budgetService';
import { requestNotificationPermission } from '@/services/notificationService';
import Icon from '@expo/vector-icons/MaterialIcons';
import { useRouter, useNavigation } from 'expo-router';
import { getRelativeTime } from '@/utils/dateUtils';
import { BottomSheet } from '@/components/BottomSheet';
import { ConfirmationSheet } from '@/components/common/ConfirmationSheet';
import { SettingRow } from '@/components/common/SettingRow';
import { NativeSwitch } from '@/components/common/NativeSwitch';
import { ThemeModeSelector } from '@/components/settings/ThemeModeSelector';
import { SyncHealthModal } from '@/components/settings/SyncHealthModal';

import { useBiometrics } from '@/hooks/useBiometrics';
import { useAppSettings } from '@/hooks/useAppSettings';
import DateTimePicker from '@react-native-community/datetimepicker';
import { loadHapticsSetting, setHapticsEnabled, triggerSelection } from '@/utils/haptics';

export default function SettingsScreen() {
  const { colors, themeMode, setThemeMode } = useTheme();
  const { session, signOut } = useAuth();
  const { showToast } = useToast();
  const user = session?.user;
  const navigation = useNavigation();
  const router = useRouter();

  const {
    useBiometrics: biometricsEnabled,
    loadBiometricsPref,
    handleBiometricToggle,
  } = useBiometrics();
  const {
    notificationPref,
    isSyncing,
    isResetting,
    lastSynced,
    loadSettingsData,
    handleNotificationChange,
    handleManualSync,
    handleResetData,
  } = useAppSettings(session);

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [budgetAlertModalVisible, setBudgetAlertModalVisible] = useState(false);
  const [budgetAlertThreshold, setBudgetAlertThresholdState] = useState<BudgetAlertThreshold>(0);
  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [syncHealthVisible, setSyncHealthVisible] = useState(false);
  const [hapticsEnabled, setHapticsEnabledState] = useState(true);

  useEffect(() => {
    const initHaptics = async () => {
      const enabled = await loadHapticsSetting();
      setHapticsEnabledState(enabled);
    };
    initHaptics();
    getBudgetAlertThreshold().then(setBudgetAlertThresholdState);
  }, []);

  const handleBudgetAlertChange = async (threshold: BudgetAlertThreshold) => {
    triggerSelection();
    if (threshold > 0) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        await setBudgetAlertThreshold(0);
        setBudgetAlertThresholdState(0);
        setBudgetAlertModalVisible(false);
        showToast('Allow notifications in system settings to enable Budget Alerts.', 'error');
        return;
      }
    }
    await setBudgetAlertThreshold(threshold);
    setBudgetAlertThresholdState(threshold);
    setBudgetAlertModalVisible(false);
    showToast(
      threshold === 0
        ? 'Budget Alerts turned off'
        : threshold === 100
          ? 'Budget Alerts set at 100% exceeded'
          : `Budget Alerts set at ${threshold}% (and 100% exceeded)`,
      'success',
    );
  };

  const handleHapticsToggle = async (val: boolean) => {
    setHapticsEnabledState(val);
    await setHapticsEnabled(val);
    if (val) {
      triggerSelection();
    }
  };

  useEffect(() => {
    loadSettingsData();
    loadBiometricsPref();
  }, [loadSettingsData, loadBiometricsPref]);

  useEffect(() => {
    navigation.setOptions({
      title: 'Settings',
      headerTitleAlign: 'left',
    });
  }, [navigation]);

  const formatTime = (timeStr: string) => {
    if (!timeStr.includes(':')) return timeStr;
    const [h, m] = timeStr.split(':').map(Number);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const onTimeSelect = (_event: unknown, selectedDate?: Date) => {
    setShowTimePicker(false);
    if (selectedDate) {
      triggerSelection();
      const h = selectedDate.getHours().toString().padStart(2, '0');
      const m = selectedDate.getMinutes().toString().padStart(2, '0');
      handleNotificationChange(`${h}:${m}`);
      setReminderModalVisible(false);
    }
  };

  const isCustom = notificationPref.includes(':');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Section: Appearance */}
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Appearance</Text>
          <View
            style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <ThemeModeSelector
              value={themeMode}
              onChange={(mode) => {
                if (mode === themeMode) return;
                triggerSelection();
                setThemeMode(mode);
              }}
            />
          </View>

          {/* Section: Preferences */}
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Preferences</Text>
          <View
            style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <SettingRow
              icon="notifications-active"
              title="Daily Reminders"
              value={
                notificationPref === 'None'
                  ? 'Off'
                  : notificationPref === 'Morning'
                    ? 'Morning (9:00 AM)'
                    : notificationPref === 'Evening'
                      ? 'Evening (6:00 PM)'
                      : notificationPref === 'Night'
                        ? 'Night (9:00 PM)'
                        : `Custom (${formatTime(notificationPref)})`
              }
              onPress={() => setReminderModalVisible(true)}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="warning-amber"
              title="Budget Alerts"
              value={
                budgetAlertThreshold === 0
                  ? 'Off'
                  : budgetAlertThreshold === 100
                    ? 'At 100% (exceeded)'
                    : `At ${budgetAlertThreshold}% & 100%`
              }
              onPress={() => setBudgetAlertModalVisible(true)}
            />
            <View style={styles.divider} />
            <View style={styles.settingRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.primary + '15' }]}>
                <Icon name="fingerprint" size={22} color={colors.primary} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingTitle, { color: colors.text }]}>Use Biometrics</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>
                  Protect app with Fingerprint/FaceID
                </Text>
              </View>
              <NativeSwitch
                value={biometricsEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ false: colors.border, true: colors.primary + '80' }}
                thumbColor={biometricsEnabled ? colors.primary : '#f4f3f4'}
              />
            </View>
            <View style={styles.divider} />
            <View style={styles.settingRow}>
              <View style={[styles.iconBox, { backgroundColor: colors.primary + '15' }]}>
                <Icon name="vibration" size={22} color={colors.primary} />
              </View>
              <View style={styles.settingInfo}>
                <Text style={[styles.settingTitle, { color: colors.text }]}>Haptic Feedback</Text>
                <Text style={[styles.settingValue, { color: colors.textSecondary }]}>
                  Tactile feedback for button clicks and actions
                </Text>
              </View>
              <NativeSwitch
                value={hapticsEnabled}
                onValueChange={handleHapticsToggle}
                trackColor={{ false: colors.border, true: colors.primary + '80' }}
                thumbColor={hapticsEnabled ? colors.primary : '#f4f3f4'}
              />
            </View>
          </View>

          {/* Section: Manage Data */}
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Manage Data</Text>
          <View
            style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <SettingRow
              icon="flag"
              title="Goals"
              value="Manage Savings Goals"
              onPress={() => router.push('/goals')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="category"
              title="Categories"
              value="Manage Categories"
              onPress={() => router.push('/categories')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="storefront"
              title="Payees"
              value="Manage Payees"
              onPress={() => router.push('/payees')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="folder"
              title="Transaction Groups"
              value="Manage Groups"
              onPress={() => router.push('/groups')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="bolt"
              title="Quick Transactions"
              value="Manage Templates"
              onPress={() => router.push('/quick-transactions')}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="delete-forever"
              title="Reset Data"
              value="Wipe all local records"
              color="#ef4444"
              onPress={() => setResetModalVisible(true)}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="sync"
              title="Cloud Sync"
              value={
                isSyncing
                  ? 'Syncing...'
                  : lastSynced
                    ? `Last synced ${getRelativeTime(lastSynced)}`
                    : 'Never synced'
              }
              onPress={handleManualSync}
              isLoading={isSyncing}
              showArrow={true}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="health-and-safety"
              title="Sync Health"
              value="View pending local changes"
              onPress={() => setSyncHealthVisible(true)}
              showArrow={true}
            />
          </View>

          {/* Section: Account */}
          <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Account</Text>
          <View
            style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <SettingRow
              icon="person"
              title="User Email"
              value={user?.email || 'Guest'}
              showArrow={false}
            />
            <View style={styles.divider} />
            <SettingRow
              icon="logout"
              title="Sign Out"
              color="#ef4444"
              onPress={() => setLogoutModalVisible(true)}
              showArrow={true}
            />
          </View>
        </View>
      </ScrollView>

      {/* Sync Health Modal */}
      <SyncHealthModal
        visible={syncHealthVisible}
        userId={user?.id}
        onClose={() => setSyncHealthVisible(false)}
        onSyncNow={handleManualSync}
      />

      {/* Reminder Selection Bottom Sheet */}
      <BottomSheet
        visible={reminderModalVisible}
        onClose={() => setReminderModalVisible(false)}
        title="Choose Reminder"
      >
        <View style={styles.reminderSheetContent}>
          {[
            { label: 'None', time: null, icon: 'notifications-off' },
            { label: 'Morning', time: '9:00 AM', icon: 'access-time' },
            { label: 'Evening', time: '6:00 PM', icon: 'access-time' },
            { label: 'Night', time: '9:00 PM', icon: 'access-time' },
            {
              label: 'Custom',
              time: isCustom ? formatTime(notificationPref) : 'Select Time',
              icon: 'edit',
            },
          ].map((item) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.radioRow, { borderBottomColor: colors.border }]}
              onPress={() => {
                if (item.label === 'Custom') {
                  setShowTimePicker(true);
                } else {
                  handleNotificationChange(item.label, () => setReminderModalVisible(false));
                }
              }}
            >
              <View style={styles.radioContent}>
                <Icon
                  name={item.icon as keyof typeof Icon.glyphMap}
                  size={20}
                  color={
                    notificationPref === item.label || (item.label === 'Custom' && isCustom)
                      ? colors.primary
                      : colors.textSecondary
                  }
                  style={styles.radioIcon}
                />
                <View>
                  <Text
                    style={[
                      styles.label,
                      {
                        color:
                          notificationPref === item.label || (item.label === 'Custom' && isCustom)
                            ? colors.text
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                  {item.time && (
                    <Text style={[styles.reminderTime, { color: colors.textSecondary }]}>
                      {item.time}
                    </Text>
                  )}
                </View>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  {
                    borderColor:
                      notificationPref === item.label || (item.label === 'Custom' && isCustom)
                        ? colors.primary
                        : colors.textSecondary + '40',
                  },
                ]}
              >
                {(notificationPref === item.label || (item.label === 'Custom' && isCustom)) && (
                  <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={budgetAlertModalVisible}
        onClose={() => setBudgetAlertModalVisible(false)}
        title="Budget Alerts"
      >
        <View style={styles.reminderSheetContent}>
          {(
            [
              {
                value: 0,
                label: 'Off',
                desc: 'Do not send budget threshold alerts',
                icon: 'notifications-off',
              },
              {
                value: 70,
                label: '70%',
                desc: 'Alert at 70% spent and again at 100%',
                icon: 'warning-amber',
              },
              {
                value: 80,
                label: '80%',
                desc: 'Alert at 80% spent and again at 100%',
                icon: 'warning-amber',
              },
              {
                value: 90,
                label: '90%',
                desc: 'Alert at 90% spent and again at 100%',
                icon: 'warning-amber',
              },
              {
                value: 100,
                label: '100% only',
                desc: 'Alert only when a budget is exceeded',
                icon: 'error-outline',
              },
            ] as const
          ).map((item) => {
            const selected = budgetAlertThreshold === item.value;
            return (
              <TouchableOpacity
                key={item.value}
                style={[styles.radioRow, { borderBottomColor: colors.border }]}
                onPress={() => handleBudgetAlertChange(item.value)}
              >
                <View style={styles.radioContent}>
                  <Icon
                    name={item.icon as keyof typeof Icon.glyphMap}
                    size={20}
                    color={selected ? colors.primary : colors.textSecondary}
                    style={styles.radioIcon}
                  />
                  <View>
                    <Text
                      style={[
                        styles.label,
                        { color: selected ? colors.text : colors.textSecondary },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text style={[styles.reminderTime, { color: colors.textSecondary }]}>
                      {item.desc}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: selected ? colors.primary : colors.textSecondary + '40' },
                  ]}
                >
                  {selected && (
                    <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>

      {showTimePicker && (
        <DateTimePicker
          value={new Date()}
          mode="time"
          is24Hour={false}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onValueChange={(event, date) => onTimeSelect(event, date)}
          onDismiss={() => setShowTimePicker(false)}
        />
      )}

      {/* Logout Confirmation Bottom Sheet */}
      <BottomSheet
        visible={logoutModalVisible}
        onClose={() => setLogoutModalVisible(false)}
        title="Sign Out"
      >
        <ConfirmationSheet
          message="Are you sure you want to securely log out? Local data remains safe."
          confirmLabel="Yes, Sign Out"
          onConfirm={signOut}
          isDanger={true}
        />
      </BottomSheet>

      {/* Reset Confirmation Bottom Sheet */}
      <BottomSheet
        visible={resetModalVisible}
        onClose={() => setResetModalVisible(false)}
        title="Reset Data"
      >
        <ConfirmationSheet
          message="This will permanently delete all your Transactions, Budgets, Goals, and Categories. This action cannot be undone. Account info remains safe."
          confirmLabel="Yes, Reset Everything"
          onConfirm={() => handleResetData(() => setResetModalVisible(false))}
          isLoading={isResetting}
          isDanger={true}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: { padding: 16, paddingBottom: Platform.OS === 'ios' ? 120 : 60 },

  sectionHeader: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 24,
    marginBottom: 12,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  settingInfo: {
    flex: 1,
    marginRight: 12,
    flexShrink: 1,
  },
  settingTitle: { fontSize: 16, fontWeight: '600' },
  settingValue: { fontSize: 13, marginTop: 2 },
  divider: { height: 1, marginLeft: 72 },

  radioRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 16, fontWeight: '500' },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioInner: { width: 12, height: 12, borderRadius: 6 },
  reminderSheetContent: {
    marginTop: 10,
  },
  radioContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioIcon: {
    marginRight: 12,
  },
  reminderTime: {
    fontSize: 12,
    marginTop: 2,
  },
});
