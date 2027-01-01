import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';

const PRIVACY_STORAGE_KEY = '@privacy_mode_enabled';

interface PrivacyContextType {
  isPrivacyMode: boolean;
  togglePrivacyMode: () => void;
  setPrivacyMode: (enabled: boolean) => void;
  maskValue: (formatted: string) => string;
}

const PrivacyContext = createContext<PrivacyContextType>({
  isPrivacyMode: false,
  togglePrivacyMode: () => {},
  setPrivacyMode: () => {},
  maskValue: (v) => v,
});

export const PrivacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isPrivacyMode, setIsPrivacyMode] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PRIVACY_STORAGE_KEY)
      .then((val) => {
        if (val === 'true') setIsPrivacyMode(true);
      })
      .catch((e) => logger.warn('[Privacy] Failed to load preference:', e));
  }, []);

  const setPrivacyMode = useCallback((enabled: boolean) => {
    setIsPrivacyMode(enabled);
    AsyncStorage.setItem(PRIVACY_STORAGE_KEY, enabled ? 'true' : 'false').catch((e) =>
      logger.warn('[Privacy] Failed to save preference:', e),
    );
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setIsPrivacyMode((prev) => {
      const next = !prev;
      AsyncStorage.setItem(PRIVACY_STORAGE_KEY, next ? 'true' : 'false').catch((e) =>
        logger.warn('[Privacy] Failed to save preference:', e),
      );
      return next;
    });
  }, []);

  const maskValue = useCallback(
    (formatted: string) => {
      if (!isPrivacyMode) return formatted;
      return '₹••••';
    },
    [isPrivacyMode],
  );

  const value = useMemo(
    () => ({ isPrivacyMode, togglePrivacyMode, setPrivacyMode, maskValue }),
    [isPrivacyMode, togglePrivacyMode, setPrivacyMode, maskValue],
  );

  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
};

export const usePrivacy = () => useContext(PrivacyContext);
