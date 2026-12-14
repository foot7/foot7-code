import React, { useEffect, useRef, useState } from 'react';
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
  }

  async function handleSubmit() {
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
    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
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
          { paddingHorizontal: gutter },
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
      >
        <View style={styles.brandHeader}>
          <Image
            source={BUNDLED_ASSETS.logoFullDark}
            style={{ width: scale(200), height: scale(44) }}
            resizeMode="contain"
          />
          <Text style={styles.heroTitle}>
            {mode === 'signin' ? 'تسجيل الدخول' : 'حساب جديد'}
          </Text>
          <Text style={styles.heroSub}>
            سجّل بالبريد الإلكتروني لمتابعة الدوري والأندية واللاعبين
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.modeSwitch}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={submitting}
              style={[styles.modeBtn, mode === 'signin' && styles.modeBtnActive]}
              onPress={() => switchMode('signin')}
            >
              <Text style={[styles.modeText, mode === 'signin' && styles.modeTextActive]}>
                تسجيل الدخول
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={submitting}
              style={[styles.modeBtn, mode === 'signup' && styles.modeBtnActive]}
              onPress={() => switchMode('signup')}
            >
              <Text style={[styles.modeText, mode === 'signup' && styles.modeTextActive]}>
                حساب جديد
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'signup' ? (
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>الاسم الكامل</Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                placeholder="مثال: أحمد محمد"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.inputRtl, focusedField === 'name' && styles.inputFocused]}
              />
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>البريد الإلكتروني</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="fan@example.com"
              placeholderTextColor={COLORS.textMuted}
              style={[styles.inputLtr, focusedField === 'email' && styles.inputFocused]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>كلمة المرور</Text>
            <View style={[styles.passWrap, focusedField === 'password' && styles.inputFocused]}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                secureTextEntry={!showPass}
                autoCapitalize="none"
                placeholder="6 أحرف على الأقل"
                placeholderTextColor={COLORS.textMuted}
                style={styles.passInput}
              />
              <TouchableOpacity
                activeOpacity={0.75}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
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
            onPress={handleSubmit}
          >
            {submitting ? (
              <ActivityIndicator color="#000000" size="small" />
            ) : (
              <Text style={styles.submitText}>
                {mode === 'signin' ? 'دخول' : 'إنشاء الحساب'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, gap: 20 },
  brandHeader: { alignItems: 'center', gap: 6 },
  heroTitle: { fontSize: 21, fontWeight: '900', color: COLORS.textMain, marginTop: 4 },
  heroSub: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 300
  },
  card: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 20,
    padding: 18,
    gap: 14
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#040604',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 4
  },
  modeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  modeBtnActive: { backgroundColor: COLORS.lime },
  modeText: { fontSize: 12.5, fontWeight: '800', color: COLORS.textSecondary },
  modeTextActive: { color: '#000000', fontWeight: '900' },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  inputRtl: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#050705',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 13,
    color: COLORS.textMain,
    fontSize: 13.5,
    textAlign: 'right'
  },
  inputLtr: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#050705',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 13,
    color: COLORS.textMain,
    fontSize: 13.5,
    textAlign: 'left',
    writingDirection: 'ltr'
  },
  passWrap: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#050705',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  inputFocused: {
    borderColor: COLORS.lime
  },
  passInput: {
    flex: 1,
    color: COLORS.textMain,
    fontSize: 13.5,
    textAlign: 'left',
    writingDirection: 'ltr'
  },
  togglePass: { fontSize: 11.5, fontWeight: '800', color: COLORS.lime },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: 12,
    padding: 10
  },
  errorText: { fontSize: 12, fontWeight: '800', color: '#f87171', textAlign: 'center' },
  submitBtn: {
    marginTop: 2,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  submitText: { fontSize: 14.5, fontWeight: '900', color: '#000000' }
});
