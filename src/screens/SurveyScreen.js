import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import { colors, spacing, borderRadius, typography } from '../theme/colors';
import { useLanguage } from '../context/LanguageContext';
import { useResponsive } from '../hooks/useResponsive';

import { SURVEY_QUESTIONS } from '../data/surveyQuestions';

// Alert.alert does nothing in a web browser, so on the web use window.alert.
function showAlert(title, message) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message, [{ text: 'OK' }]);
}

export default function SurveyScreen({ navigation }) {
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { t } = useLanguage();
  const { isDesktop } = useResponsive();
  const st = t.survey;
  const { enabled, token, call } = useAuth();

  const handleSingleSelect = (questionId, option) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleMultipleSelect = (questionId, option) => {
    setAnswers((prev) => {
      const current = prev[questionId] || [];
      if (current.includes(option)) {
        return { ...prev, [questionId]: current.filter((o) => o !== option) };
      }
      return { ...prev, [questionId]: [...current, option] };
    });
  };

  const isAnswered = (questionId) => {
    const answer = answers[questionId];
    if (!answer) return false;
    if (Array.isArray(answer)) return answer.length > 0;
    return true;
  };

  const answeredCount = SURVEY_QUESTIONS.filter((q) => isAnswered(q.id)).length;
  const progress = answeredCount / SURVEY_QUESTIONS.length;

  const handleSubmit = async () => {
    if (answeredCount < SURVEY_QUESTIONS.length) {
      showAlert(
        'Barcha savollar javoblanmadi',
        `Iltimos, barcha ${SURVEY_QUESTIONS.length} ta savolga javob bering. (${answeredCount}/${SURVEY_QUESTIONS.length})`
      );
      return;
    }

    setSubmitting(true);
    try {
      if (enabled) {
        // Answers go to the server, where the admin panel and the results
        // page read them. Options are also sent by position, for the stats.
        const idx = {};
        const labelled = {}; // "1. Savol matni" -> javob, readable in the admin panel
        for (const q of SURVEY_QUESTIONS) {
          const a = answers[q.id];
          idx[q.id] = Array.isArray(a) ? a.map((o) => q.options.indexOf(o)) : q.options.indexOf(a);
          labelled[`${q.id}. ${q.question}`] = a;
        }
        await call('/survey', { method: 'POST', token, body: { answers: labelled, idx } });
      }
      // A local copy too, so this device still remembers it took part.
      const existing = await AsyncStorage.getItem('survey_responses').catch(() => null);
      const responses = existing ? JSON.parse(existing) : [];
      responses.push({ answers, timestamp: new Date().toISOString() });
      await AsyncStorage.setItem('survey_responses', JSON.stringify(responses)).catch(() => {});
      setSubmitted(true);
    } catch (e) {
      const msg =
        e && e.code === 'too_many'
          ? 'Bugun so\'rovnomani bir necha marta to\'ldirdingiz. Ertaga qayta urinib ko\'ring.'
          : 'So\'rovnoma yuborilmadi. Internetni tekshirib, qayta urinib ko\'ring.';
      showAlert('Xatolik', msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.successContainer}>
          <Text style={styles.successIcon}>🎉</Text>
          <Text style={styles.successTitle}>{st.completed_title}</Text>
          <Text style={styles.successText}>{st.completed_text}</Text>
          <TouchableOpacity
            style={styles.resultsButton}
            onPress={() => navigation.navigate('Results')}
          >
            <Text style={styles.resultsButtonText}>{st.view_results}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.retakeButton}
            onPress={() => {
              setSubmitted(false);
              setAnswers({});
            }}
          >
            <Text style={styles.retakeButtonText}>{st.restart}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{st.header_title}</Text>
        <Text style={styles.headerSubtitle}>{st.header_subtitle}</Text>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.progressText}>{answeredCount}/{SURVEY_QUESTIONS.length}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
      >
        {SURVEY_QUESTIONS.map((question, qIndex) => (
          <View key={question.id} style={styles.questionCard}>
            <View style={styles.questionHeader}>
              <View style={[
                styles.questionBadge,
                isAnswered(question.id) && styles.questionBadgeAnswered
              ]}>
                <Text style={styles.questionNumber}>
                  {isAnswered(question.id) ? '✓' : qIndex + 1}
                </Text>
              </View>
              <Text style={styles.questionText}>{question.question}</Text>
            </View>

            {question.type === 'multiple' && (
              <Text style={styles.multipleHint}>✅ {st.select_multiple}</Text>
            )}

            <View style={styles.optionsContainer}>
              {question.options.map((option, oIndex) => {
                const isSelected = question.type === 'multiple'
                  ? (answers[question.id] || []).includes(option)
                  : answers[question.id] === option;

                return (
                  <TouchableOpacity
                    key={oIndex}
                    style={[styles.option, isSelected && styles.optionSelected]}
                    onPress={() => {
                      if (question.type === 'multiple') {
                        handleMultipleSelect(question.id, option);
                      } else {
                        handleSingleSelect(question.id, option);
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    {question.type === 'multiple' ? (
                      <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                        {isSelected && <Text style={styles.checkmark}>✓</Text>}
                      </View>
                    ) : (
                      <View style={[styles.optionDot, isSelected && styles.optionDotSelected]}>
                        {isSelected && <View style={styles.optionDotInner} />}
                      </View>
                    )}
                    <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            answeredCount < SURVEY_QUESTIONS.length && styles.submitButtonDisabled,
          ]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitButtonText}>
              {answeredCount < SURVEY_QUESTIONS.length
                ? `${st.progress(answeredCount, SURVEY_QUESTIONS.length)}`
                : st.submit}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.viewResultsLink}
          onPress={() => navigation.navigate('Results')}
        >
          <Text style={styles.viewResultsLinkText}>{st.view_results} →</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.primary,
  },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerTitle: {
    color: colors.white,
    fontSize: typography.fontSizeXL,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: typography.fontSizeSM,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 3,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accentLight,
    borderRadius: 3,
  },
  progressText: {
    color: colors.white,
    fontSize: typography.fontSizeSM,
    fontWeight: '700',
    minWidth: 35,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  questionCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  questionBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    marginTop: 2,
    flexShrink: 0,
  },
  questionBadgeAnswered: {
    backgroundColor: colors.success,
  },
  questionNumber: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  questionText: {
    fontSize: typography.fontSizeMD,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
    lineHeight: 22,
  },
  multipleHint: {
    fontSize: typography.fontSizeXS,
    color: colors.primary,
    marginBottom: spacing.sm,
    marginLeft: 40,
    fontStyle: 'italic',
  },
  optionsContainer: {
    gap: spacing.xs,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1.5,
    borderColor: colors.cardBorder,
    backgroundColor: colors.background,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: '#EEF3FF',
  },
  optionDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  optionDotSelected: {
    borderColor: colors.primary,
  },
  optionDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.textLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    backgroundColor: colors.white,
  },
  checkboxSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  optionText: {
    fontSize: typography.fontSizeSM,
    color: colors.textSecondary,
    flex: 1,
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
    elevation: 4,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  submitButtonDisabled: {
    backgroundColor: colors.textLight,
    elevation: 0,
    shadowOpacity: 0,
  },
  submitButtonText: {
    color: colors.white,
    fontSize: typography.fontSizeMD,
    fontWeight: '700',
  },
  viewResultsLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  viewResultsLinkText: {
    color: colors.primary,
    fontSize: typography.fontSizeSM,
    fontWeight: '600',
  },
  successContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  successIcon: {
    fontSize: 80,
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: typography.fontSizeTitle,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: spacing.md,
  },
  successText: {
    fontSize: typography.fontSizeMD,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  resultsButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  resultsButtonText: {
    color: colors.white,
    fontSize: typography.fontSizeMD,
    fontWeight: '700',
  },
  retakeButton: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    width: '100%',
    alignItems: 'center',
  },
  retakeButtonText: {
    color: colors.primary,
    fontSize: typography.fontSizeMD,
    fontWeight: '600',
  },
  scrollContentDesktop: {
    maxWidth: 720,
    alignSelf: 'center',
    width: '100%',
  },
});
