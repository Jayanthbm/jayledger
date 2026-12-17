import React from 'react';
import { TouchableOpacity, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTheme } from '@/store/ThemeContext';

interface FloatingActionButtonProps {
  onPress: () => void;
  iconName: keyof typeof MaterialIcons.glyphMap;
  backgroundColor?: string;
  iconColor?: string;
  iconSize?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  /**
   * Distance from the bottom safe edge when `style` does not set `bottom`.
   * 16dp keeps the button above the tab bar on every platform; screens with
   * their own floating actions (e.g. the quick-transaction bolt) pass a larger
   * offset so the two stack instead of overlapping.
   */
  bottomOffset?: number;
}

export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  onPress,
  iconName,
  backgroundColor,
  iconColor = '#FFFFFF',
  iconSize = 28,
  size = 56,
  style,
  disabled = false,
  bottomOffset = 16,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const effectiveBg = backgroundColor || colors.primary;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={[
        styles.fab,
        {
          backgroundColor: effectiveBg,
          width: size,
          height: size,
          borderRadius: size / 2,
          bottom: insets.bottom + bottomOffset,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
      disabled={disabled}
    >
      <MaterialIcons name={iconName} size={iconSize} color={iconColor} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    zIndex: 99,
  },
});
