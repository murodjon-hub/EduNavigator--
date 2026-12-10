// Sign-in / sign-up form for site users, shared by the sign-in page
// (AuthGate) — plus the small "Salom, Ism · Chiqish" badge shown in the app.
// Renders nothing until ADMIN_API_URL is set in src/config.js.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export const AUTH_TEXT = {
  uz: {
    gateTitle: 'Platformaga kirish',
    gateSubtitle: "Davom etish uchun tizimga kiring yoki ro'yxatdan o'ting. Bu bepul.",
    back: '← Bosh sahifaga qaytish',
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
    privacy: "Ism va guruhingizni sayt administratori ko'radi. Parolingizni hech kim, jumladan admin ham ko'ra olmaydi.",
    errors: {
      wrong_credentials: "Login yoki parol noto'g'ri.",
      blocked: 'Bu akkaunt bloklangan. Administratorga murojaat qiling.',
      locked: "Juda ko'p urinish. 15 daqiqadan keyin qayta urining.",
      username_taken: 'Bu login band, boshqasini tanlang.',
      bad_username: "Login faqat kichik lotin harflari, raqam, _ va . dan iborat bo'lsin (3–30 ta).",
      weak_password: "Parol kamida 6 ta belgidan iborat bo'lsin.",
      missing_field: "Barcha maydonlarni to'ldiring.",
      too_many: "Bu qurilmadan juda ko'p ro'yxatdan o'tildi. Keyinroq urining.",
      network: "Server bilan aloqa yo'q. Internetni tekshirib, qayta urining.",
      error: 'Xatolik yuz berdi. Qayta urining.',
    },
  },
  ru: {
    gateTitle: 'Вход на платформу',
    gateSubtitle: 'Чтобы продолжить, войдите или зарегистрируйтесь. Это бесплатно.',
    back: '← На главную',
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
    privacy: 'Ваше имя и группу видит администратор сайта. Пароль не видит никто, включая администратора.',
    errors: {
      wrong_credentials: 'Неверный логин или пароль.',
      blocked: 'Этот аккаунт заблокирован. Обратитесь к администратору.',
      locked: 'Слишком много попыток. Повторите через 15 минут.',
      username_taken: 'Этот логин занят, выберите другой.',
      bad_username: 'Логин: только строчные латинские буквы, цифры, _ и . (3–30).',
      weak_password: 'Пароль должен быть не короче 6 символов.',
      missing_field: 'Заполните все поля.',
      too_many: 'Слишком много регистраций с этого устройства. Попробуйте позже.',
      network: 'Нет связи с сервером. Проверьте интернет и попробуйте снова.',
      error: 'Произошла ошибка. Попробуйте ещё раз.',
    },
  },
  en: {
    gateTitle: 'Sign in to the platform',
    gateSubtitle: "Sign in or create an account to continue. It's free.",
    back: '← Back to the home page',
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
    noAccount: 'No account? Sign up',
    haveAccount: 'Have an account? Sign in',
    privacy: 'The site administrator can see your name and group. Nobody, the administrator included, can see your password.',
    errors: {
      wrong_credentials: 'Wrong username or password.',
      blocked: 'This account is blocked. Contact the administrator.',
      locked: 'Too many attempts. Try again in 15 minutes.',
      username_taken: 'This username is taken, choose another.',
      bad_username: 'Username: lowercase letters, digits, _ and . only (3–30).',
      weak_password: 'Password must be at least 6 characters.',
      missing_field: 'Fill in all fields.',
      too_many: 'Too many sign-ups from this device. Try later.',
      network: 'No connection to the server. Check your internet and try again.',
      error: 'Something went wrong. Try again.',
    },
  },
};

export function AuthForm() {
  const { login, register } = useAuth();
  const { lang } = useLanguage();
  const s = AUTH_TEXT[lang] || AUTH_TEXT.uz;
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
      // On success the gate opens the app; this form unmounts.
    } catch (e) {
      setError(s.errors[e.code] || s.errors.error);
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
    <View>
      <View style={styles.tabs}>
        {['login', 'register'].map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.tab, mode === m && styles.tabActive]}
            onPress={() => {
              setMode(m);
              setError('');
            }}
          >
            <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
              {m === 'login' ? s.signIn : s.signUp}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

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
    </View>
  );
}

// "👤 Salom, Ism · Chiqish". variant "sidebar": desktop sidebar; "header": blue mobile header.
export default function AccountButton({ variant = 'sidebar' }) {
  const { enabled, user, logout } = useAuth();
  const { lang } = useLanguage();
  if (!enabled || !user) return null;
  const s = AUTH_TEXT[lang] || AUTH_TEXT.uz;
  const onHeader = variant === 'header';

  return (
    <View style={onHeader ? styles.headerWrap : styles.sidebarWrap}>
      <View style={styles.userRow}>
        <Text style={[styles.userName, onHeader && styles.onBlue]} numberOfLines={1}>
          👤 {s.hello}, {user.fullName.split(' ')[0]}
        </Text>
        <TouchableOpacity onPress={logout}>
          <Text style={[styles.signOut, onHeader && styles.onBlueMuted]}>{s.signOut}</Text>
        </TouchableOpacity>
      </View>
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
  onBlueMuted: { color: 'rgba(255,255,255,0.85)', textDecorationLine: 'underline' },

  tabs: { flexDirection: 'row', backgroundColor: '#EEF2F8', borderRadius: 10, padding: 4, marginBottom: 6 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
  tabText: { fontSize: 14, fontWeight: '700', color: colors.textLight },
  tabTextActive: { color: colors.primary },
  field: { marginTop: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#CFD8E6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
    backgroundColor: '#fff',
  },
  hint: { fontSize: 12, color: colors.textLight, marginTop: 4 },
  hintCenter: { fontSize: 12, color: colors.textLight, textAlign: 'center', marginTop: 8, lineHeight: 17 },
  error: { marginTop: 12, color: colors.error, backgroundColor: '#FFEBEE', borderRadius: 8, padding: 10, fontSize: 13 },
  primary: { marginTop: 18, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  switch: { marginTop: 14, alignItems: 'center' },
  switchText: { color: colors.primary, fontWeight: '700', fontSize: 14 },
});
