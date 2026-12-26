import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const Colors = {
  light: {
    background: '#F2F2F7', // iOS systemGroupedBackground
    text: '#000000', // iOS label
    textSecondary: '#8E8E93', // iOS secondaryLabel
    primary: '#007AFF', // iOS systemBlue
    card: '#FFFFFF', // iOS secondarySystemGroupedBackground
    border: '#E5E5EA', // iOS separator
    danger: '#FF3B30', // iOS systemRed
    success: '#34C759', // iOS systemGreen
  },
  dark: {
    background: '#000000', // iOS systemBackground (pure OLED black)
    text: '#FFFFFF', // iOS label
    textSecondary: '#8E8E93', // iOS secondaryLabel
    primary: '#0A84FF', // iOS systemBlue (dark mode)
    card: '#1C1C1E', // iOS secondarySystemBackground
    border: '#2C2C2E', // iOS separator
    danger: '#FF453A', // iOS systemRed (dark mode)
    success: '#30D158', // iOS systemGreen (dark mode)
  },
};

export const THEME_MODES = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

const THEME_STORAGE_KEY = 'app_theme';

export const isThemeMode = (value: unknown): value is ThemeMode =>
  typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);

/** Maps the pre-existing `dark` / `light` storage values (and anything else) onto a mode. */
export const parseThemeMode = (value: string | null): ThemeMode =>
  isThemeMode(value) ? value : 'system';

interface ThemeContextProps {
  isDark: boolean;
  colors: typeof Colors.light;
  /** What the user chose: an explicit theme or "follow the system". */
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextProps>({
  isDark: false,
  colors: Colors.light,
  themeMode: 'system',
  setThemeMode: () => {},
  toggleTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        setThemeModeState(parseThemeMode(stored));
      } catch {
        setThemeModeState('system');
      }
    };
    loadTheme();
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  // Re-render on system changes directly so "system" follows the OS live, even on
  // platforms where Appearance event delivery lags behind the hook.
  const [appearanceScheme, setAppearanceScheme] = useState(Appearance.getColorScheme());
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => setAppearanceScheme(colorScheme));
    return () => sub.remove();
  }, []);

  const resolvedDark = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    return (appearanceScheme ?? systemScheme) === 'dark';
  }, [themeMode, appearanceScheme, systemScheme]);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const currentlyDark = prev === 'dark' || (prev === 'system' && resolvedDark);
      const next: ThemeMode = currentlyDark ? 'light' : 'dark';
      AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, [resolvedDark]);

  const value = useMemo(
    () => ({
      isDark: resolvedDark,
      colors: resolvedDark ? Colors.dark : Colors.light,
      themeMode,
      setThemeMode,
      toggleTheme,
    }),
    [resolvedDark, themeMode, setThemeMode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
