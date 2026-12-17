import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';

export type EmptyStateAction = {
  label: string;
  onPress: () => void;
};

export interface EmptyStateProps {
  /** MaterialIcons glyph shown above the copy. */
  icon: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Renders a spinner instead of the icon — use while the first page loads. */
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Constrains the copy on tablets so lines stay readable. */
  maxWidth?: number;
  children?: React.ReactNode;
}
