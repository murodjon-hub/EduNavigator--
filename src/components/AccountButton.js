// "Kirish" button + sign-in / sign-up window for site users.
// Renders nothing until ADMIN_API_URL is set in src/config.js.
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const T = {
  uz: {
    signIn: 'Kirish',
    signUp: "Ro'yxatdan o'tish",
    signOut: 'Chiqish',
    hello: 'Salom',
    username: 'Login',
    usernameHint: "3–30 ta belgi: kichik lotin harflari, raqam, _ yoki .",
    password: 'Parol',
    passwordHint: 'Kamida 6 ta belgi',
    fullName: 'Ism-familiya',
    group: 'OTM / guruh',
    groupPh: "Masalan: TDPU, 405-guruh",
    noAccount: "Akkauntingiz yo'qmi? Ro'yxatdan o'ting",
    haveAccount: 'Akkauntingiz bormi? Kiring',
    optional: "Kirish shart emas — sayt hammaga ochiq.",
    privacy: "Ism va guruhingizni sayt administratori ko'radi.",
    close: 'Yopish',
    errors: {
      wrong_credentials: "Login yoki parol noto'g'ri.",
      blocked: 'Bu akkaunt bloklangan.',
      locked: "Juda ko'p urinish. 15 daqiqadan keyin qayta urining.",
      username_taken: 'Bu login band, boshqasini tanlang.',
      bad_username: "Login faqat kichik lotin harflari, raqam, _ va . dan iborat bo'lsin (3–30 ta).",
      weak_password: "Parol kamida 6 ta belgidan iborat bo'lsin.",
      missing_field: "Barcha maydonlarni to'ldiring.",
      too_many: "Bu qurilmadan juda ko'p ro'yxatdan o'tildi. Keyinroq urining.",
      network: "Internet aloqasini tekshiring.",
      error: 'Xatolik yuz berdi. Qayta urining.',
    },
  },
  ru: {
    signIn: 'Войти',
    signUp: 'Регистрация',
    signOut: 'Выйти',
    hello: 'Привет',
    username: 'Логин',
    usernameHint: '3–30 символов: строчные латинские буквы, цифры, _ или .',
    password: 'Пароль',
    passwordHint: 'Минимум 6 символов',
    fullName: 'Имя и фамилия',
    group: 'ВУЗ / группа',
    groupPh: 'Например: ТГПУ, группа 405',
    noAccount: 'Нет аккаунта? Зарегистрируйтесь',
    haveAccount: 'Уже есть аккаунт? Войдите',
    optional: 'Вход необязателен — сайт открыт для всех.',
    privacy: 'Ваше имя и группу видит администратор сайта.',
    close: 'Закрыть',
    errors: {
      wrong_credentials: 'Неверный логин или пароль.',
      blocked: 'Этот аккаунт заблокирован.',
      locked: 'Слишком много попыток. Повторите через 15 минут.',
      username_taken: 'Этот логин занят, выберите другой.',
      bad_username: 'Логин: только строчные латинские буквы, цифры, _ и . (3–30).',
      weak_password: 'Пароль должен быть не короче 6 символов.',
      missing_field: 'Заполните все поля.',
      too_many: 'Слишком много регистраций с этого устройства. Попробуйте позже.',
      network: 'Проверьте подключение к интернету.',
      error: 'Произошла ошибка. Попробуйте ещё раз.',
    },
  },
  en: {
    signIn: 'Sign in',
    signUp: 'Sign up',
    signOut: 'Sign out',
    hello: 'Hi',
    username: 'Username',
    usernameHint: '3–30 characters: lowercase letters, digits, _ or .',
    password: 'Password',
    passwordHint: 'At least 6 characters',
    fullName: 'Full name',
    group: 'University / group',
    groupPh: 'e.g. TSPU, group 405',
    noAccount: "No account? Sign up",
    haveAccount: 'Have an account? Sign in',
    optional: 'Signing in is optional — the site is open to everyone.',
    privacy: 'The site administrator can see your name and group.',
    close: 'Close',
    errors: {
      wrong_credentials: 'Wrong username or password.',
      blocked: 'This account is blocked.',
      locked: 'Too many attempts. Try again in 15 minutes.',
      username_taken: 'This username is taken, choose another.',
      bad_username: 'Username: lowercase letters, digits, _ and . only (3–30).',
      weak_password: 'Password must be at least 6 characters.',
      missing_field: 'Fill in all fields.',
      too_many: 'Too many sign-ups from this device. Try later.',
      network: 'Check your internet connection.',
      error: 'Something went wrong. Try again.',
    },
  },
};

function AuthModal({ visible, onClose, s }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', password: '', fullName: '', group: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setError('');
  };

  const submit = async () => {
    if (busy) return;
    const username = form.username.trim().toLowerCase();
    if (!username || !form.password || (mode === 'register' && (!form.fullName.trim() || !form.group.trim()))) {
      setError(s.errors.missing_field);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') await login(username, form.password);
      else await register({ ...form, username });
      setForm({ username: '', password: '', fullName: '', group: '' });
      onClose();
    } catch (e) {
      setError(s.errors[e.code] || s.errors.error);
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, extra = {}) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={form[key]}
        onChangeText={set(key)}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor="#A0AEC0"
        onSubmitEditing={submit}
        {...extra}
      />
      {!!extra.hint && <Text style={styles.hint}>{extra.hint}</Text>}
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{mode === 'login' ? s.signIn : s.signUp}</Text>
              <TouchableOpacity onPress={onClose} accessibilityLabel={s.close}>
                <Text style={styles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.note}>{s.optional}</Text>

            {mode === 'register' && field('fullName', s.fullName, { autoCapitalize: 'words' })}
            {mode === 'register' && field('group', s.group, { placeholder: s.groupPh, autoCapitalize: 'sentences' })}
            {field('username', s.username, mode === 'register' ? { hint: s.usernameHint } : {})}
            {field('password', s.password, {
              secureTextEntry: true,
              ...(mode === 'register' ? { hint: s.passwordHint } : {}),
            })}

            {!!error && <Text style={styles.error}>{error}</Text>}

            <TouchableOpacity style={[styles.primary, busy && { opacity: 0.6 }]} onPress={submit} activeOpacity={0.8}>
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryText}>{mode === 'login' ? s.signIn : s.signUp}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={switchMode} style={styles.switch}>
              <Text style={styles.switchText}>{mode === 'login' ? s.noAccount : s.haveAccount}</Text>
            </TouchableOpacity>
            {mode === 'register' && <Text style={styles.hintCenter}>{s.privacy}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// variant "sidebar": desktop sidebar; "header": on the blue mobile header.
export default function AccountButton({ variant = 'sidebar' }) {
  const { enabled, user, logout } = useAuth();
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  if (!enabled) return null;
  const s = T[lang] || T.uz;
  const onHeader = variant === 'header';

  return (
    <View style={onHeader ? styles.headerWrap : styles.sidebarWrap}>
      {user ? (
        <View style={styles.userRow}>
          <Text style={[styles.userName, onHeader && styles.onBlue]} numberOfLines={1}>
            👤 {s.hello}, {user.fullName.split(' ')[0]}
          </Text>
          <TouchableOpacity onPress={logout}>
            <Text style={[styles.signOut, onHeader && styles.onBlueMuted]}>{s.signOut}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.signInBtn, onHeader && styles.signInBtnHeader]}
          onPress={() => setOpen(true)}
          activeOpacity={0.8}
        >
          <Text style={[styles.signInText, onHeader && styles.signInTextHeader]}>👤 {s.signIn}</Text>
        </TouchableOpacity>
      )}
      <AuthModal visible={open} onClose={() => setOpen(false)} s={s} />
    </View>
  );
}

const styles = StyleSheet.create({
  sidebarWrap: { paddingTop: 14, marginTop: 8, borderTopWidth: 1, borderTopColor: colors.cardBorder, marginBottom: 14 },
  headerWrap: { marginTop: 12 },
  userRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  userName: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
  onBlue: { color: '#fff' },
  signOut: { fontSize: 12, fontWeight: '700', color: colors.textLight },
  onBlueMuted: { color: 'rgba(255,255,255,0.8)' },
  signInBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  signInBtnHeader: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  signInText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  signInTextHeader: { fontSize: 13 },

  backdrop: { flex: 1, backgroundColor: 'rgba(13,27,42,0.45)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 400, maxHeight: '90%', backgroundColor: '#fff', borderRadius: 16, padding: 22 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  closeX: { fontSize: 18, color: colors.textLight, padding: 4 },
  note: { fontSize: 13, color: colors.textLight, marginBottom: 8 },
  field: { marginTop: 10 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#CFD8E6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  hint: { fontSize: 12, color: colors.textLight, marginTop: 4 },
  hintCenter: { fontSize: 12, color: colors.textLight, textAlign: 'center', marginTop: 6 },
  error: { marginTop: 12, color: colors.error, backgroundColor: '#FFEBEE', borderRadius: 8, padding: 10, fontSize: 13 },
  primary: { marginTop: 18, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  switch: { marginTop: 14, alignItems: 'center' },
  switchText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
