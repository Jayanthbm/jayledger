import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useTheme } from '@/store/ThemeContext';
import { MaterialIconName } from '@/models/types';
import { NativeLoadingIndicator } from '@/components/common';
import type { EmptyStateProps } from './types';

/**
 * Shared empty / loading / error placeholder used by every list surface.
 * Keeps icon size, copy hierarchy and CTA styling identical across screens.
 */
export const EmptyState = ({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  loading = false,
  style,
  maxWidth = 320,
  children,
}: EmptyStateProps) => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      <View
        style={[styles.iconCircle, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        {loading ? (
          <NativeLoadingIndicator size="small" color={colors.primary} />
        ) : (
          <MaterialIcons name={icon as MaterialIconName} size={36} color={colors.textSecondary} />
        )}
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textSecondary, maxWidth }]}>{subtitle}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={onAction}
          activeOpacity={0.85}
          accessibilityRole="button"
          style={[styles.action, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  action: {
    marginTop: 20,
    height: 44,
    minWidth: 160,
    paddingHorizontal: 24,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
