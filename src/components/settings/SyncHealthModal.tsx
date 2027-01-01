import React, { useEffect, useState, useCallback } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTheme } from '../../store/ThemeContext';
import { getSyncHealthSummary, SyncHealthSummary } from '../../db/syncHealthQueries';
import { clearRecentLogs, getRecentLogs, LogEntry } from '../../utils/logger';
import { NativeLoadingIndicator } from '../common';

interface SyncHealthModalProps {
  visible: boolean;
  userId?: string;
  onClose: () => void;
  onSyncNow?: () => void;
}

export const SyncHealthModal: React.FC<SyncHealthModalProps> = ({
  visible,
  userId,
  onClose,
  onSyncNow,
}) => {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<SyncHealthSummary | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [logs, setLogs] = useState<readonly LogEntry[]>([]);

  const loadHealth = useCallback(async () => {
    setLogs(getRecentLogs().slice(-50).reverse());
    if (!userId) return;
    setLoading(true);
    try {
      const data = await getSyncHealthSummary(userId);
      setSummary(data);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    (async () => {
      const recent = getRecentLogs().slice(-50).reverse();
      if (!userId) {
        if (active) setLogs(recent);
        return;
      }
      try {
        const data = await getSyncHealthSummary(userId);
        if (active) {
          setSummary(data);
          setLogs(recent);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [visible, userId]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <MaterialIcons name="cloud-done" size={22} color={colors.primary} />
              <Text style={[styles.title, { color: colors.text }]}>Sync Health</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialIcons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loader}>
              <NativeLoadingIndicator size="small" color={colors.primary} />
            </View>
          ) : summary ? (
            <>
              <View
                style={[
                  styles.banner,
                  {
                    backgroundColor:
                      summary.totalPending === 0 ? colors.success + '18' : colors.danger + '18',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bannerText,
                    { color: summary.totalPending === 0 ? colors.success : colors.danger },
                  ]}
                >
                  {summary.totalPending === 0
                    ? 'All local changes are synced'
                    : `${summary.totalPending} pending change${summary.totalPending === 1 ? '' : 's'} waiting to upload`}
                </Text>
              </View>

              <ScrollView style={styles.list}>
                {summary.tables.map((t) => (
                  <View key={t.table} style={[styles.row, { borderBottomColor: colors.border }]}>
                    <Text style={[styles.label, { color: colors.text }]}>{t.label}</Text>
                    <Text
                      style={[
                        styles.count,
                        { color: t.pendingCount > 0 ? colors.danger : colors.textSecondary },
                      ]}
                    >
                      {t.pendingCount === 0 ? 'Synced' : `${t.pendingCount} pending`}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}

          <TouchableOpacity
            style={[styles.logToggle, { borderTopColor: colors.border }]}
            onPress={() => {
              setLogs(getRecentLogs().slice(-50).reverse());
              setShowLogs((prev) => !prev);
            }}
          >
            <Text style={[styles.logToggleText, { color: colors.textSecondary }]}>
              {showLogs ? 'Hide Recent Logs' : `Recent Diagnostic Logs (${logs.length})`}
            </Text>
            <MaterialIcons
              name={showLogs ? 'expand-less' : 'expand-more'}
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {showLogs && (
            <View
              style={[
                styles.logsBox,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              {logs.length === 0 ? (
                <Text style={[styles.logEmpty, { color: colors.textSecondary }]}>
                  No logs captured yet.
                </Text>
              ) : (
                <ScrollView style={styles.logsScroll}>
                  {logs.map((entry, idx) => (
                    <Text
                      key={`${entry.timestamp}-${idx}`}
                      style={[
                        styles.logLine,
                        { color: entry.level === 'error' ? colors.danger : colors.textSecondary },
                      ]}
                      numberOfLines={2}
                    >
                      [{entry.timestamp.slice(11, 19)}] {entry.level.toUpperCase()}: {entry.message}
                    </Text>
                  ))}
                </ScrollView>
              )}
              {logs.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    clearRecentLogs();
                    setLogs([]);
                  }}
                  style={styles.clearLogsBtn}
                >
                  <Text style={[styles.clearLogsText, { color: colors.danger }]}>Clear Logs</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: colors.border }]}
              onPress={loadHealth}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>Refresh</Text>
            </TouchableOpacity>
            {onSyncNow && (
              <TouchableOpacity
                style={[styles.button, { backgroundColor: colors.primary }]}
                onPress={() => {
                  onClose();
                  onSyncNow();
                }}
              >
                <Text style={[styles.buttonText, styles.syncNowText]}>Sync Now</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  loader: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  banner: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  list: {
    maxHeight: 280,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  count: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  button: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  syncNowText: {
    color: '#fff',
  },
  logToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  logToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  logsBox: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
    maxHeight: 140,
  },
  logsScroll: {
    maxHeight: 100,
  },
  logLine: {
    fontSize: 10,
    marginBottom: 4,
    fontVariant: ['tabular-nums'],
  },
  logEmpty: {
    fontSize: 11,
    textAlign: 'center',
    paddingVertical: 8,
  },
  clearLogsBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
  },
  clearLogsText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
