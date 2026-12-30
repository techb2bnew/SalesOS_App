import { Eye, EyeOff } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AppText, Button, Field, Logo } from '../components/ui';
import { colors, fonts } from '../theme';

export function LoginScreen() {
  const { signIn, notice } = useAuth();
  // Refs, not state: "Go" can be pressed before a re-render, and then state
  // would still hold the text without its last letters.
  const email = useRef('');
  const password = useRef('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    if (busy) {
      return;
    }
    if (!email.current.trim() || !password.current) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email.current.trim(), password.current);
    } catch (e) {
      setError(errorMessage(e, 'Login failed. Please try again.'));
      setBusy(false);
    }
  };

  const message = error ?? notice;
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <Logo />
            <AppText variant="title">Sales OS</AppText>
            <AppText variant="muted">Log in with your web account</AppText>
          </View>

          <Field
            label="Email"
            testID="login-email"
            onChangeText={text => {
              email.current = text;
            }}
            placeholder="you@company.com"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <View style={styles.passwordField}>
            <AppText variant="label">Password</AppText>
            <View style={styles.passwordRow}>
              <TextInput
                ref={passwordRef}
                testID="login-password"
                accessibilityLabel="Password"
                style={styles.passwordInput}
                onChangeText={text => {
                  password.current = text;
                }}
                secureTextEntry={!visible}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                keyboardAppearance="dark"
                selectionColor={colors.primaryText}
                onSubmitEditing={submit}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible ? 'Hide password' : 'Show password'}
                onPress={() => setVisible(value => !value)}
                style={styles.eye}
              >
                {visible ? (
                  <EyeOff size={20} color={colors.textMuted} />
                ) : (
                  <Eye size={20} color={colors.textMuted} />
                )}
              </Pressable>
            </View>
          </View>

          {message ? (
            <AppText
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.error}
            >
              {message}
            </AppText>
          ) : null}

          <Button
            label="Log in"
            testID="login-submit"
            loading={busy}
            onPress={submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  brand: { alignItems: 'center', gap: 8, marginBottom: 20 },
  passwordField: { gap: 8 },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  eye: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { color: colors.red },
});
