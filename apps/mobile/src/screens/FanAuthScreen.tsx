import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { foot7Api } from '../lib/api';
import { writeFanSession } from '../lib/fanSession';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { FanSession } from '../types';

type AuthMode = 'signin' | 'signup';
type FocusField = 'name' | 'email' | 'password' | null;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function FanAuthScreen({
  onAuthenticated
}: {
  onAuthenticated: (session: FanSession) => void;
}) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusField>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const isMountedRef = useRef(true);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  function switchMode(next: AuthMode) {
    if (submitting) return;
    setMode(next);
    setErrorMsg('');
    setFocusedField(null);
  }

  async function handleSubmit() {
    if (submitting) return;
    setErrorMsg('');
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();

    if (mode === 'signup' && cleanName.length < 2) {
      setErrorMsg('يرجى كتابة الاسم الكامل (حرفين على الأقل)');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    const minPassLen = mode === 'signup' ? 8 : 6;
    if (password.length < minPassLen) {
      setErrorMsg(
        mode === 'signup'
          ? 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'
          : 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await foot7Api.authenticateFan({
        mode,
        email: cleanEmail,
        password,
        ...(mode === 'signup' ? { fullName: cleanName } : {})
      });
      const session: FanSession = {
        fan: result.fan,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken
      };
      await writeFanSession(session);
      if (isMountedRef.current) {
        onAuthenticated(session);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الدخول');
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.screen}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.wrap,
          { paddingHorizontal: Math.max(gutter, 22) },
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
      >
        <View style={styles.container}>
          <View style={styles.brandHeader}>
            <Image
              source={BUNDLED_ASSETS.logoFullDark}
              style={{ width: scale(146), height: scale(32) }}
              resizeMode="contain"
            />
            <Text style={styles.heroTitle}>
              {mode === 'signin' ? 'تسجيل الدخول' : 'إنشاء حساب'}
            </Text>
          </View>

          <View style={styles.form}>
            {mode === 'signup' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>الاسم الكامل</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                  returnKeyType="next"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  placeholder="الاسم الكامل"
                  placeholderTextColor={COLORS.textMuted}
                  style={[styles.inputRtl, focusedField === 'name' && styles.inputFocused]}
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>البريد الإلكتروني</Text>
              <TextInput
                ref={emailRef}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="name@example.com"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.inputLtr, focusedField === 'email' && styles.inputFocused]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>كلمة المرور</Text>
              <View style={[styles.passWrap, focusedField === 'password' && styles.inputFocused]}>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPass}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  placeholder="••••••"
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.passInput}
                />
                <TouchableOpacity
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => setShowPass((v) => !v)}
                >
                  <Text style={styles.togglePass}>{showPass ? 'إخفاء' : 'إظهار'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.86}
              style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
              disabled={submitting}
              onPress={() => void handleSubmit()}
            >
              {submitting ? (
                <ActivityIndicator color="#000000" size="small" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'signin' ? 'دخول' : 'إنشاء حساب'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchHint}>
              {mode === 'signin' ? 'ليس لديك حساب؟' : 'لديك حساب بالفعل؟'}
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              disabled={submitting}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
            >
              <Text style={styles.switchAction}>
                {mode === 'signin' ? 'إنشاء حساب' : 'تسجيل الدخول'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { flexGrow: 1, justifyContent: 'center', paddingVertical: 28 },
  container: { width: '100%', maxWidth: 380, alignSelf: 'center', gap: 26 },
  brandHeader: { alignItems: 'center', gap: 12 },
  heroTitle: { fontSize: 22, fontWeight: '900', color: COLORS.textMain },
  form: { gap: 15 },
  fieldGroup: { gap: 7 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  inputRtl: {
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 14,
    color: COLORS.textMain,
    fontSize: 14,
    textAlign: 'right'
  },
  inputLtr: {
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 14,
    color: COLORS.textMain,
    fontSize: 14,
    textAlign: 'left',
    writingDirection: 'ltr'
  },
  passWrap: {
    height: 50,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  inputFocused: {
    borderColor: COLORS.lime
  },
  passInput: {
    flex: 1,
    color: COLORS.textMain,
    fontSize: 14,
    textAlign: 'left',
    writingDirection: 'ltr'
  },
  togglePass: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    padding: 11
  },
  errorText: { fontSize: 12, fontWeight: '700', color: '#f87171', textAlign: 'center' },
  submitBtn: {
    marginTop: 6,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  submitText: { fontSize: 15, fontWeight: '900', color: '#000000' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6
  },
  switchHint: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  switchAction: { fontSize: 13, fontWeight: '800', color: COLORS.lime }
});
