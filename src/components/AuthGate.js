// Asks for sign-in before the app (/app/) opens. The landing page at /
// stays open. While ADMIN_API_URL is empty the app opens as before.
//
// This decides who uses the platform and lets the admin see them; the app's
// own texts are not secret (they ship with the page), so it is not a lock on
// confidential data.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { colors } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { AuthForm, AUTH_TEXT } from './AccountButton';

function goHome() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.href = '/';
}

export default function AuthGate({ children }) {
  const { enabled, ready, user } = useAuth();
  const { lang, setLang, t } = useLanguage();

  if (!enabled || user) return children;

  if (!ready) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const s = AUTH_TEXT[lang] || AUTH_TEXT.uz;
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <View style={styles.brandRow}>
          <View style={styles.logo}>
            <Text style={styles.logoE}>E</Text>
            <Text style={styles.logoN}>N</Text>
          </View>
          <Text style={styles.brand}>EduNavigator</Text>
        </View>

        <View style={styles.langRow}>
          {['uz', 'ru', 'en'].map((l) => (
            <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
              <Text style={[styles.langText, lang === l && styles.langTextActive]}>{t.lang[l]}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.title}>{s.gateTitle}</Text>
        <Text style={styles.subtitle}>{s.gateSubtitle}</Text>

        <AuthForm />
      </View>

      {Platform.OS === 'web' && (
        <TouchableOpacity onPress={goHome} style={styles.back}>
          <Text style={styles.backText}>{s.back}</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  page: { flex: 1, backgroundColor: colors.primary },
  pageContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16, paddingVertical: 32 },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoE: { color: '#FFD700', fontWeight: '900', fontSize: 17 },
  logoN: { color: '#fff', fontWeight: '900', fontSize: 17 },
  brand: { fontSize: 20, fontWeight: '800', color: colors.text },
  langRow: { flexDirection: 'row', gap: 6, marginTop: 16 },
  langBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: colors.cardBorder },
  langBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  langTextActive: { color: '#fff' },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 18 },
  subtitle: { fontSize: 14, color: colors.textLight, marginTop: 4, marginBottom: 14, lineHeight: 20 },
  back: { marginTop: 18, padding: 8 },
  backText: { color: 'rgba(255,255,255,0.9)', fontWeight: '700', fontSize: 14 },
});
