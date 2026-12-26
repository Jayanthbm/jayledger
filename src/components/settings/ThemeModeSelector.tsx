import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTheme } from '@/store/ThemeContext';

export type ThemeModeOption = 'system' | 'light' | 'dark';

interface ThemeModeSelectorProps {
  value: ThemeModeOption;
  onChange: (value: ThemeModeOption) => void;
}

const OPTIONS: {
  key: ThemeModeOption;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
}[] = [
  { key: 'system', label: 'System', icon: 'brightness-auto' },
  { key: 'light', label: 'Light', icon: 'light-mode' },
  { key: 'dark', label: 'Dark', icon: 'dark-mode' },
];

/**
 * Three-way appearance picker. Unlike the old Light/Dark pills it can express
 * "follow the OS", and it sets (rather than toggles) the mode, so tapping the
 * already-active option is a no-op.
 */
export const ThemeModeSelector = ({ value, onChange }: ThemeModeSelectorProps) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: Platform.OS === 'ios' ? colors.background : colors.card },
      ]}
      accessibilityRole="radiogroup"
    >
      {OPTIONS.map((option) => {
        const isSelected = value === option.key;
        return (
          <TouchableOpacity
            key={option.key}
            onPress={() => onChange(option.key)}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${option.label} appearance`}
            style={[
              styles.option,
              isSelected && [styles.optionSelected, { backgroundColor: colors.card }],
            ]}
          >
            <MaterialIcons
              name={option.icon}
              size={18}
              color={isSelected ? colors.primary : colors.textSecondary}
            />
            <Text
              style={[styles.label, { color: isSelected ? colors.text : colors.textSecondary }]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 4,
    margin: 12,
    borderRadius: 12,
    gap: 4,
  },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 9,
  },
  optionSelected: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
});
