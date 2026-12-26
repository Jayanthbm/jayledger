import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '../store/ThemeContext';
import Icon from '@expo/vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { common } from '../styles/common';
import { logger } from '../utils/logger';
import { triggerSuccess, triggerError } from '../utils/haptics';
import { NativeLoadingIndicator } from '@/components/common';

interface BiometricLockProps {
  onUnlock: () => void;
}

export const BiometricLock: React.FC<BiometricLockProps> = ({ onUnlock }) => {
  const { colors } = useTheme();
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const authenticatingRef = useRef(false);
  const promptedRef = useRef(false);
  const onUnlockRef = useRef(onUnlock);

  useEffect(() => {
    onUnlockRef.current = onUnlock;
  }, [onUnlock]);

  const authenticate = React.useCallback(async () => {
    if (authenticatingRef.current) return;
    authenticatingRef.current = true;
    setIsAuthenticating(true);
    setError(null);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Jmoney',
        fallbackLabel: 'Use Passcode',
        disableDeviceFallback: false,
      });

      if (result.success) {
        triggerSuccess();
        onUnlockRef.current();
      } else {
        triggerError();
        setError('Authentication failed');
      }
    } catch (e) {
      triggerError();
      setError('An error occurred during authentication');
      logger.error(e);
    } finally {
      authenticatingRef.current = false;
      setIsAuthenticating(false);
    }
  }, []);

  // Prompt once when the lock screen opens. A failed or cancelled prompt
  // waits for the Unlock App button, so it cannot loop.
  useEffect(() => {
    if (promptedRef.current) return;
    promptedRef.current = true;
    const timer = setTimeout(() => {
      authenticate();
    }, 0);
    return () => clearTimeout(timer);
  }, [authenticate]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient colors={[colors.primary + '20', 'transparent']} style={styles.gradient} />

      <View style={styles.content}>
        <View
          style={[
            styles.logoContainer,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Icon name="fingerprint" size={64} color={colors.primary} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>Jmoney Locked</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Please authenticate to access your financial data
        </Text>

        {error && (
          <View style={[styles.errorBox, { backgroundColor: colors.danger + '10' }]}>
            <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, { backgroundColor: colors.primary }]}
          onPress={authenticate}
          disabled={isAuthenticating}
        >
          {isAuthenticating ? (
            <NativeLoadingIndicator color="#fff" />
          ) : (
            <>
              <Icon name="lock-open" size={20} color="#fff" style={common.mr8} />
              <Text style={styles.buttonText}>Unlock App</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '50%',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  button: {
    flexDirection: 'row',
    height: 56,
    borderRadius: 28,
    paddingHorizontal: 32,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  errorBox: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 24,
    width: '100%',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
