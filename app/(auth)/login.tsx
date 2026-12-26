import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Dimensions,
  StatusBar,
  ScrollView,
} from 'react-native';
import { useRef } from 'react';
import { useAuth } from '@/store/AuthContext';
import { useTheme } from '@/store/ThemeContext';
import Icon from '@expo/vector-icons/MaterialIcons';
import appConfig from '../../app.json';
import { useToast } from '@/store/ToastContext';
import { NativeLoadingIndicator } from '@/components/common';
import { useIsTablet } from '@/utils/layout';

const { height } = Dimensions.get('window');

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { colors, isDark } = useTheme();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const isTablet = useIsTablet();

  const handleLogin = async () => {
    if (!email || !password) {
      showToast('Please enter both email and password.', 'error');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : 'An error occurred during login.';
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const appVersion = appConfig.expo.version;
  const screenBackgroundStyle = { backgroundColor: isDark ? '#121417' : colors.background };
  const inputBackgroundStyle = { backgroundColor: isDark ? '#1A1D21' : colors.card };

  return (
    <View style={[styles.container, screenBackgroundStyle]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, screenBackgroundStyle]}
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={[styles.innerContainer, isTablet && styles.innerContainerTablet]}>
              <View style={styles.headerArea}>
                <Text style={[styles.titleText, { color: colors.text }]}>Jmoney</Text>
                <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>
                  Manage your finances effortlessly
                </Text>
                <Text style={[styles.versionHeader, { color: colors.textSecondary }]}>
                  v{appVersion}
                </Text>
              </View>

              <View style={styles.formArea}>
                <View style={[styles.inputBox, inputBackgroundStyle]}>
                  <Icon name="mail-outline" size={22} color="#A0AEC0" style={styles.inputIcon} />
                  <TextInput
                    style={[styles.textInput, { color: colors.text }]}
                    placeholder="Email"
                    placeholderTextColor="#718096"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="username"
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                    submitBehavior="submit"
                    accessibilityLabel="Email"
                  />
                </View>

                <View style={[styles.inputBox, inputBackgroundStyle]}>
                  <Icon name="lock-outline" size={22} color="#A0AEC0" style={styles.inputIcon} />
                  <TextInput
                    ref={passwordRef}
                    style={[styles.textInput, { color: colors.text }]}
                    placeholder="Password"
                    placeholderTextColor="#718096"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                    accessibilityLabel="Password"
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                  >
                    <Icon
                      name={showPassword ? 'visibility' : 'visibility-off'}
                      size={22}
                      color="#A0AEC0"
                    />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[
                    styles.loginBtn,
                    { backgroundColor: colors.primary },
                    loading && styles.loginBtnDisabled,
                  ]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Log in"
                  accessibilityState={{ disabled: loading, busy: loading }}
                >
                  {loading ? (
                    <NativeLoadingIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.loginBtnText}>Login</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  innerContainer: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
  },
  innerContainerTablet: {
    // Keep the form at a readable width instead of stretching it across the iPad.
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  headerArea: {
    alignItems: 'center',
    marginBottom: 50,
  },
  titleText: {
    fontSize: 40,
    fontWeight: '700',
    marginBottom: 10,
    letterSpacing: -0.5,
  },
  subtitleText: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    fontWeight: '500',
    marginBottom: 4,
  },
  versionHeader: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.5,
    letterSpacing: 1,
  },
  formArea: {
    width: '100%',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: height * 0.09, // Dynamic height relative to screen
    minHeight: 64,
    borderRadius: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  inputIcon: {
    marginRight: 12,
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
  },
  eyeBtn: {
    padding: 10,
  },
  loginBtn: {
    height: 70,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  loginBtnDisabled: { opacity: 0.7 },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
});
