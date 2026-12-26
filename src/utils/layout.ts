import { useWindowDimensions } from 'react-native';

/**
 * Layout helpers for adapting the phone-first screens to larger canvases.
 * Anything wider than 600dp is treated as a tablet (iPad, large Android slates).
 */
export const TABLET_MIN_WIDTH = 600;
/** Two dashboard columns need roughly two readable card widths, not a full desktop. */
export const TWO_COLUMN_MIN_WIDTH = 700;
export const CONTENT_MAX_WIDTH = 680;

export const useIsTablet = (): boolean => {
  const { width } = useWindowDimensions();
  return width >= TABLET_MIN_WIDTH;
};

/** True when there is room to place two card columns side by side. */
export const useIsWide = (): boolean => {
  const { width } = useWindowDimensions();
  return width >= TWO_COLUMN_MIN_WIDTH;
};
