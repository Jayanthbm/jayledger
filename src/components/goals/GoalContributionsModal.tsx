import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Keyboard,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomSheet } from '../BottomSheet';
import { ProgressBar } from '../ProgressBar';
import { useTheme } from '../../store/ThemeContext';
import { useToast } from '../../store/ToastContext';
import { Goal, GoalContribution } from '../../models/types';
import {
  getGoalContributions,
  insertGoalContribution,
  deleteGoalContributionAsync,
} from '../../db/queries';
import { formatCurrency } from '../../utils/formatters';
import { generateUUID } from '../../utils/commonUtils';
import { common } from '../../styles/common';
import { logger } from '../../utils/logger';
import { NativeLoadingIndicator } from '@/components/common';

interface GoalContributionsModalProps {
  visible: boolean;
  onClose: () => void;
  goal: Goal | null;
  userId: string;
  onEditGoal: (goal: Goal) => void;
  onChanged: () => Promise<void>;
}

const getTodayISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const GoalContributionsModal: React.FC<GoalContributionsModalProps> = ({
  visible,
  onClose,
  goal,
  userId,
  onEditGoal,
  onChanged,
}) => {
  const { colors } = useTheme();
  const { showToast } = useToast();

  const [contributions, setContributions] = useState<GoalContribution[]>([]);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const goalId = goal?.id;

  const loadContributions = useCallback(async () => {
    if (!goalId || !userId) return;
    setLoading(true);
    try {
      const rows = await getGoalContributions(goalId, userId);
      setContributions(rows);
    } catch (e) {
      logger.error('Failed to load goal contributions:', e);
    } finally {
      setLoading(false);
    }
  }, [goalId, userId]);

  useEffect(() => {
    if (visible && goalId) {
      const timer = setTimeout(() => {
        setAmount('');
        setNote('');
        loadContributions();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, goalId, loadContributions]);

  const handleAddAmount = async () => {
    if (!goal) return;
    Keyboard.dismiss();

    const numericAmount = parseFloat(amount.trim());
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      showToast('Enter a valid amount greater than 0', 'error');
      return;
    }

    setSaving(true);
    try {
      const entry: GoalContribution = {
        id: generateUUID(),
        goal_id: goal.id,
        user_id: userId,
        amount: numericAmount,
        note: note.trim() || null,
        date: getTodayISO(),
        created_at: new Date().toISOString(),
        sync_status: 1,
        deleted: 0,
      };
      await insertGoalContribution(entry, 1, true);
      setAmount('');
      setNote('');
      await loadContributions();
      await onChanged();
      showToast(`Added ${formatCurrency(numericAmount)} to ${goal.name}`, 'success');
    } catch (e) {
      logger.error('Failed to add goal contribution:', e);
      showToast('Failed to add amount', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteContribution = async (entry: GoalContribution) => {
    if (!goal) return;
    try {
      await deleteGoalContributionAsync(entry.id, goal.id, entry.amount, userId);
      await loadContributions();
      await onChanged();
      showToast('Contribution removed', 'success');
    } catch (e) {
      logger.error('Failed to delete goal contribution:', e);
      showToast('Failed to remove contribution', 'error');
    }
  };

  const currentAmount = goal?.current_amount ?? 0;
  const targetAmount = goal?.goal_amount ?? 0;
  const progress = targetAmount > 0 ? Math.min((currentAmount / targetAmount) * 100, 100) : 0;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={goal ? goal.name : 'Goal Savings'}
      headerRight={
        goal ? (
          <TouchableOpacity
            onPress={() => onEditGoal(goal)}
            style={styles.headerEditBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MaterialIcons name="edit" size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : undefined
      }
    >
      <View style={styles.summaryCard}>
        <View style={common.flexRowSpaceBetween}>
          <View>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Saved</Text>
            <Text style={[styles.summaryValue, { color: colors.success }]}>
              {formatCurrency(currentAmount)}
            </Text>
          </View>
          <View style={styles.alignEnd}>
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Target</Text>
            <Text style={[styles.summaryValue, { color: colors.text }]}>
              {formatCurrency(targetAmount)}
            </Text>
          </View>
        </View>
        <ProgressBar
          progress={progress}
          color={progress >= 100 ? colors.success : colors.primary}
          backgroundColor={colors.border}
          height={8}
          style={styles.progressBar}
        />
      </View>

      <View
        style={[styles.addBox, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Add Saved Amount</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={[
              common.inputField50,
              styles.amountInput,
              { backgroundColor: colors.card, color: colors.text, borderColor: colors.border },
            ]}
            placeholder="Amount"
            placeholderTextColor={colors.textSecondary}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <TextInput
            style={[
              common.inputField50,
              styles.noteInput,
              { backgroundColor: colors.card, color: colors.text, borderColor: colors.border },
            ]}
            placeholder="Note (optional)"
            placeholderTextColor={colors.textSecondary}
            value={note}
            onChangeText={setNote}
          />
        </View>
        <TouchableOpacity
          style={[
            styles.addButton,
            { backgroundColor: colors.primary },
            (!amount.trim() || saving) && common.disabledButton,
          ]}
          onPress={handleAddAmount}
          disabled={!amount.trim() || saving}
        >
          {saving ? (
            <NativeLoadingIndicator size="small" color="#fff" />
          ) : (
            <Text style={common.saveButtonText}>+ Add Amount</Text>
          )}
        </TouchableOpacity>
      </View>

      <Text style={[styles.historyHeader, { color: colors.textSecondary }]}>
        Savings History ({contributions.length})
      </Text>

      {loading ? (
        <View style={styles.centered}>
          <NativeLoadingIndicator size="small" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={contributions}
          keyExtractor={(item) => item.id}
          style={styles.list}
          renderItem={({ item }) => (
            <View
              style={[
                styles.historyRow,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={common.flex1}>
                <Text style={[styles.historyNote, { color: colors.text }]} numberOfLines={1}>
                  {item.note || 'Saved deposit'}
                </Text>
                <Text style={[styles.historyDate, { color: colors.textSecondary }]}>
                  {item.date}
                </Text>
              </View>
              <Text style={[styles.historyAmount, { color: colors.success }]}>
                +{formatCurrency(item.amount)}
              </Text>
              <TouchableOpacity
                onPress={() => handleDeleteContribution(item)}
                style={styles.deleteBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No deposits logged yet. Add an amount above to track every saving.
              </Text>
            </View>
          }
        />
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  headerEditBtn: { padding: 6 },
  summaryCard: { marginBottom: 14 },
  summaryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 2 },
  summaryValue: { fontSize: 18, fontWeight: '700' },
  alignEnd: { alignItems: 'flex-end' },
  progressBar: { marginTop: 10 },
  addBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  inputRow: { flexDirection: 'row', gap: 8 },
  amountInput: { flex: 0.42 },
  noteInput: { flex: 0.58 },
  addButton: {
    marginTop: 10,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  list: { maxHeight: 240 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  historyNote: { fontSize: 14, fontWeight: '600' },
  historyDate: { fontSize: 12, marginTop: 2 },
  historyAmount: { fontSize: 15, fontWeight: '700', marginRight: 10 },
  deleteBtn: { padding: 4 },
  centered: { paddingVertical: 24, alignItems: 'center' },
  emptyBox: { paddingVertical: 20, alignItems: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center' },
});
