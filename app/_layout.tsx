import React, { useEffect, useState, useRef, useCallback } from 'react';
import { AppState, Platform, LogBox, View, Text, TouchableOpacity, StyleSheet } from 'react-native';

LogBox.ignoreLogs([
  '[Reanimated] dependencies should only be used in web implementation.',
  'dependencies should only be used in web implementation.',
]);
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useTheme, ThemeProvider } from '../src/store/ThemeContext';
import { useAuth, AuthProvider } from '../src/store/AuthContext';
import { ToastProvider } from '../src/store/ToastContext';
import { PrivacyProvider } from '../src/store/PrivacyContext';
import { initDB } from '../src/db/database';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BiometricLock } from '../src/components/BiometricLock';
import { QuickActionHandler } from '../src/components/QuickActionHandler';
import { ForegroundSyncHandler } from '../src/components/ForegroundSyncHandler';
import { NativeKeyboardToolbar } from '../src/components/common';
import { common } from '../src/styles/common';
import { logger } from '../src/utils/logger';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    const checkBiometrics = async () => {
      try {
        const useBiometrics = await AsyncStorage.getItem('use_biometrics');
        if (useBiometrics === 'true') {
          setIsLocked(true);
        }
      } catch (e) {
        logger.warn('[RootLayout] Failed reading biometric preference:', e);
      }
    };
    checkBiometrics();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const prevState = appState.current;
      appState.current = nextAppState;
      // Lock only after a real background trip. On iOS the Face ID prompt
      // moves the app inactive -> active, so locking there would loop.
      if (prevState === 'background' && nextAppState === 'active') {
        checkBiometrics();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const setupDB = useCallback(async () => {
    setDbError(null);
    try {
      logger.log('[App] Starting DB setup...');
      await initDB();
      logger.log('[App] DB setup complete. Setting dbReady = true');
      setDbReady(true);
    } catch (e) {
      logger.error('Database initialization failed:', e);
      setDbError(e instanceof Error ? e.message : 'Failed to initialize local database.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        logger.log('[App] Starting DB setup...');
        await initDB();
        if (!active) return;
        logger.log('[App] DB setup complete. Setting dbReady = true');
        setDbReady(true);
      } catch (e) {
        if (!active) return;
        logger.error('Database initialization failed:', e);
        setDbError(e instanceof Error ? e.message : 'Failed to initialize local database.');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const onLayoutRootView = useCallback(async () => {
    if (dbReady || dbError) {
      await SplashScreen.hideAsync().catch(() => {});
    }
  }, [dbReady, dbError]);

  // Safety fallback: Hide splash screen after 3 seconds regardless of DB state
  useEffect(() => {
    const timer = setTimeout(() => {
      logger.log('[App] Splash screen safety timeout triggered, forcing hide');
      SplashScreen.hideAsync().catch(() => {});
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  if (dbError) {
    return (
      <View style={layoutStyles.errorContainer} onLayout={onLayoutRootView}>
        <Text style={layoutStyles.errorTitle}>Database Error</Text>
        <Text style={layoutStyles.errorMessage}>{dbError}</Text>
        <TouchableOpacity style={layoutStyles.retryButton} onPress={setupDB}>
          <Text style={layoutStyles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!dbReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={common.flex1} onLayout={onLayoutRootView}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <PrivacyProvider>
              <ToastProvider>
                <View style={common.flex1}>
                  <RootLayoutNav />
                  {isLocked && (
                    <View style={StyleSheet.absoluteFill}>
                      <BiometricLock onUnlock={() => setIsLocked(false)} />
                    </View>
                  )}
                </View>
              </ToastProvider>
            </PrivacyProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const layoutStyles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#111827',
  },
  errorTitle: {
    color: '#F9FAFB',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  errorMessage: {
    color: '#9CA3AF',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
});

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const { colors } = useTheme();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      // Redirect to login if user is not authenticated and trying to access other screens
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      // Redirect to home if user is authenticated and trying to access auth screens
      router.replace('/(tabs)/dashboard');
    }
  }, [session, loading, segments, router]);

  return (
    <>
      <QuickActionHandler />
      <ForegroundSyncHandler />
      <Stack
        screenOptions={{
          headerShown: false,
          headerBackButtonDisplayMode: 'minimal',
          headerBackTitle: ' ',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          animation: Platform.OS === 'android' ? 'slide_from_right' : 'default',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen
          name="goals"
          options={{
            headerShown: true,
            title: 'Goals',
          }}
        />
        <Stack.Screen
          name="daily-limit-detail"
          options={{
            headerShown: true,
            title: "Today's Activity",
          }}
        />
        <Stack.Screen
          name="calendar-view"
          options={{
            headerShown: true,
            title: 'Transaction Calendar',
          }}
        />
        <Stack.Screen
          name="add-transaction"
          options={{
            headerShown: false,
            presentation: 'transparentModal',
            contentStyle: { backgroundColor: 'transparent' },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="add-quick-transaction"
          options={{
            headerShown: false,
            presentation: 'transparentModal',
            contentStyle: { backgroundColor: 'transparent' },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="categories"
          options={{
            headerShown: true,
            title: 'Categories',
          }}
        />
        <Stack.Screen
          name="payees"
          options={{
            headerShown: true,
            title: 'Payees',
          }}
        />
        <Stack.Screen
          name="groups"
          options={{
            headerShown: true,
            title: 'Groups',
          }}
        />
        <Stack.Screen
          name="quick-transactions"
          options={{
            headerShown: true,
            title: 'Quick Transactions',
          }}
        />

        {/* Reports screens */}
        <Stack.Screen
          name="reports/living-costs"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/subscription-bills"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/payee-summary"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/category-summary"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/group-summary"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/monthly-summary"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/yearly-summary"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/yearly-category"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/yearly-payee"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/payee-overview"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/category-overview"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/net-worth-trend"
          options={{
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="reports/custom-range"
          options={{
            headerShown: true,
          }}
        />
      </Stack>
      <NativeKeyboardToolbar />
    </>
  );
}
