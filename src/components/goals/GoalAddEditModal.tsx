import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { BottomSheet } from '../BottomSheet';
import { useTheme } from '../../store/ThemeContext';
import { Goal } from '../../models/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { common } from '../../styles/common';
import { validateGoal } from '../../utils/validators';
import { useToast } from '../../store/ToastContext';
import { NativeLoadingIndicator } from '@/components/common';
import { NativeDatePicker } from '@/components/common/NativeDatePicker';
import { format, parseISO } from 'date-fns';

interface GoalAddEditModalProps {
  visible: boolean;
  onClose: () => void;
  editingGoal: Goal | null;
  onSave: (goalData: Partial<Goal>) => Promise<void>;
  onDeleteRequest?: (id: string) => void;
}

export const GoalAddEditModal: React.FC<GoalAddEditModalProps> = ({
  visible,
  onClose,
  editingGoal,
  onSave,
  onDeleteRequest,
}) => {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('');
  const [goalAmount, setGoalAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        if (editingGoal) {
          setName(editingGoal.name);
          setLogo(editingGoal.logo || '');
          setGoalAmount(editingGoal.goal_amount.toString());
          setCurrentAmount(editingGoal.current_amount.toString());
          setTargetDate(editingGoal.target_date ? editingGoal.target_date.slice(0, 10) : null);
        } else {
          setName('');
          setLogo('');
          setGoalAmount('');
          setCurrentAmount('');
          setTargetDate(null);
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, editingGoal]);

  const handleSave = async () => {
    Keyboard.dismiss();

    const validation = validateGoal({
      name: name.trim(),
      targetAmount: goalAmount,
      currentAmount: currentAmount,
    });

    if (!validation.valid) {
      const firstErrorKey = Object.keys(validation.errors)[0];
      showToast(validation.errors[firstErrorKey], 'error');
      return;
    }

    setIsSaving(true);
    await onSave({
      name: name.trim(),
      logo: logo.trim(),
      goal_amount: parseFloat(goalAmount) || 0,
      current_amount: parseFloat(currentAmount) || 0,
      target_date: targetDate,
    });
    setIsSaving(false);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editingGoal ? 'Edit Goal' : 'Add New Goal'}
      headerRight={
        editingGoal && onDeleteRequest ? (
          <TouchableOpacity
            onPress={() => onDeleteRequest(editingGoal.id)}
            style={styles.deleteButton}
          >
            <MaterialIcons name="delete-outline" size={24} color={colors.danger} />
          </TouchableOpacity>
        ) : undefined
      }
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.formRow}>
          <View style={common.flex1}>
            <Text style={[common.inputLabelCompact, { color: colors.textSecondary }]}>
              Image URL (Logo)
            </Text>
            <TextInput
              style={[
                common.inputField50,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="https://..."
              placeholderTextColor={colors.textSecondary}
              value={logo}
              onChangeText={setLogo}
              autoCapitalize="none"
            />
          </View>
        </View>

        <View style={styles.formRow}>
          <View style={common.flex1}>
            <Text style={[common.inputLabelCompact, { color: colors.textSecondary }]}>
              Goal Name
            </Text>
            <TextInput
              style={[
                common.inputField50,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="e.g. Vacation"
              placeholderTextColor={colors.textSecondary}
              value={name}
              onChangeText={setName}
            />
          </View>
        </View>

        <View style={styles.formRow}>
          <View style={[editingGoal ? common.flex1 : common.flex0_5, !editingGoal && common.mr12]}>
            <Text style={[common.inputLabelCompact, { color: colors.textSecondary }]}>
              Target Goal Amount
            </Text>
            <TextInput
              style={[
                common.inputField50,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder="₹0"
              placeholderTextColor={colors.textSecondary}
              value={goalAmount}
              onChangeText={setGoalAmount}
              keyboardType="numeric"
            />
            {editingGoal ? (
              <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                Currently saved: ₹{editingGoal.current_amount.toLocaleString('en-IN')}. Use Add
                Amount on the goal card to record deposits.
              </Text>
            ) : null}
          </View>
          {!editingGoal ? (
            <View style={common.flex0_5}>
              <Text style={[common.inputLabelCompact, { color: colors.textSecondary }]}>
                Initial Saved
              </Text>
              <TextInput
                style={[
                  common.inputField50,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                placeholder="₹0"
                placeholderTextColor={colors.textSecondary}
                value={currentAmount}
                onChangeText={setCurrentAmount}
                keyboardType="numeric"
              />
            </View>
          ) : null}
        </View>

        <View style={styles.formRow}>
          <View style={common.flex1}>
            <Text style={[common.inputLabelCompact, { color: colors.textSecondary }]}>
              Target Date (Optional)
            </Text>
            <View style={styles.dateRow}>
              <View style={common.flex1}>
                <NativeDatePicker
                  date={targetDate ? parseISO(targetDate) : new Date()}
                  displayedComponents="date"
                  title="Target Date"
                  onDateChange={(selectedDate) => {
                    setTargetDate(format(selectedDate, 'yyyy-MM-dd'));
                  }}
                />
              </View>
              {targetDate ? (
                <TouchableOpacity
                  onPress={() => setTargetDate(null)}
                  style={[styles.clearDateBtn, { borderColor: colors.border }]}
                >
                  <MaterialIcons name="close" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[
            common.saveButton54R12Mt16,
            { backgroundColor: colors.primary },
            (!name.trim() || isSaving) && common.disabledButton,
          ]}
          onPress={handleSave}
          disabled={!name.trim() || isSaving}
        >
          {isSaving ? (
            <NativeLoadingIndicator color="#fff" />
          ) : (
            <Text style={common.saveButtonText}>
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </Text>
          )}
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
};
GoalAddEditModal.displayName = 'GoalAddEditModal';

const styles = StyleSheet.create({
  formRow: { flexDirection: 'row', marginBottom: 16 },
  deleteButton: { padding: 8 },
  helperText: { fontSize: 12, marginTop: 6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clearDateBtn: {
    width: 44,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
