import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { ActivityIndicator } from 'react-native';
import { ADMIN_API_URL } from '../config';
import { SURVEY_QUESTIONS } from '../data/surveyQuestions';
import { colors, spacing, borderRadius, typography } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';

function BarChart({ data, color }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <View style={styles.chartContainer}>
      {data.map((item, index) => (
        <View key={index} style={styles.barRow}>
          <Text style={styles.barLabel} numberOfLines={2}>{item.label}</Text>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${(item.count / max) * 100}%`,
                  backgroundColor: color || colors.primary,
                },
              ]}
            />
            <Text style={styles.barCount}>{item.count}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const CHART_COLORS = ['#1565C0', '#6A1B9A', '#00695C', '#0277BD', '#AD1457', '#EF6C00', '#2E7D32', '#4527A0'];
const DIFFICULTY_QUESTION_ID = 7; // "Ilmiy ish yozish jarayoni qanchalik qiyin?" (1–5)

// Shortens "1 — Oson" to "Oson" for chart labels.
const optionLabel = (o) => o.replace(/^\d\s*—\s*/, '');

export default function ResultsScreen({ navigation }) {
  const { isDesktop } = useResponsive();
  const [stats, setStats] = useState(null); // { total, counts: { [questionId]: { [optionIndex]: n } } }
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!ADMIN_API_URL) {
      setStats({ total: 0, counts: {} });
      return undefined;
    }
    fetch(`${ADMIN_API_URL}/survey/stats`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => alive && setStats(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const total = stats ? stats.total : 0;
  const countsFor = (q) =>
    q.options.map((o, i) => ({ label: optionLabel(o), count: (stats && stats.counts[q.id] && stats.counts[q.id][i]) || 0 }));

  const difficultyQ = SURVEY_QUESTIONS.find((q) => q.id === DIFFICULTY_QUESTION_ID);
  const difficulty = difficultyQ ? countsFor(difficultyQ) : [];
  const diffVotes = difficulty.reduce((a, d) => a + d.count, 0);
  const avgDifficulty = diffVotes
    ? (difficulty.reduce((a, d, i) => a + d.count * (i + 1), 0) / diffVotes).toFixed(1)
    : '—';
  const hardShare = diffVotes ? Math.round(((difficulty[3].count + difficulty[4].count) / diffVotes) * 100) : 0;

  const charts = SURVEY_QUESTIONS.filter((q) => q.id !== DIFFICULTY_QUESTION_ID).map((q, i) => ({
    question: q.question,
    color: CHART_COLORS[i % CHART_COLORS.length],
    data: countsFor(q).sort((a, b) => b.count - a.count),
  }));

  // The most chosen answer of a few key questions, as a share of all responses.
  const insights = total
    ? [1, 2, 3, 6]
        .map((id) => SURVEY_QUESTIONS.find((q) => q.id === id))
        .filter(Boolean)
        .map((q) => {
          const top = countsFor(q).sort((a, b) => b.count - a.count)[0];
          if (!top || !top.count) return null;
          return `📌 «${q.question}» — eng ko'p javob: ${top.label} (${Math.round((top.count / total) * 100)}%)`;
        })
        .filter(Boolean)
    : [];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>← Orqaga</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>📊 Natijalar</Text>
        <Text style={styles.headerSubtitle}>So'rovnoma statistikasi — haqiqiy javoblar asosida</Text>
      </View>

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
      >
        {!stats && !failed && (
          <View style={styles.stateBox}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}

        {failed && (
          <View style={styles.stateBox}>
            <Text style={styles.stateText}>Natijalarni yuklab bo'lmadi. Internetni tekshirib, sahifani yangilang.</Text>
          </View>
        )}

        {stats && (
          <>
            {/* Summary Cards */}
            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, { borderTopColor: colors.primary }]}>
                <Text style={styles.summaryValue}>{total}</Text>
                <Text style={styles.summaryLabel}>Jami ishtirokchilar</Text>
              </View>
              <View style={[styles.summaryCard, { borderTopColor: '#6A1B9A' }]}>
                <Text style={[styles.summaryValue, { color: '#6A1B9A' }]}>{avgDifficulty}/5</Text>
                <Text style={styles.summaryLabel}>O'rtacha qiyinlik</Text>
              </View>
              <View style={[styles.summaryCard, { borderTopColor: '#00695C' }]}>
                <Text style={[styles.summaryValue, { color: '#00695C' }]}>{diffVotes ? `${hardShare}%` : '—'}</Text>
                <Text style={styles.summaryLabel}>Qiyin deb biladi</Text>
              </View>
            </View>

            {total === 0 ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateIcon}>📝</Text>
                <Text style={styles.stateText}>
                  Hali hech kim so'rovnomada qatnashmagan. Birinchi bo'lib javob bering — natijalar shu yerda paydo bo'ladi.
                </Text>
              </View>
            ) : (
              <>
                {/* Difficulty Rating */}
                <Text style={styles.sectionTitle}>⭐ Qiyinlik darajasi</Text>
                <View style={styles.ratingCard}>
                  {difficulty.map((item, i) => {
                    const max = Math.max(...difficulty.map((d) => d.count), 1);
                    const pct = (item.count / max) * 100;
                    const score = i + 1;
                    return (
                      <View key={score} style={styles.ratingRow}>
                        <Text style={styles.ratingLabel}>{item.label === String(score) ? score : `${score} — ${item.label}`}</Text>
                        <View style={styles.ratingTrack}>
                          <View
                            style={[
                              styles.ratingFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: score <= 2 ? '#43A047' : score === 3 ? '#FB8C00' : '#E53935',
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.ratingCount}>{item.count}</Text>
                      </View>
                    );
                  })}
                  {!!diffVotes && (
                    <Text style={styles.ratingNote}>
                      * Ishtirokchilarning {hardShare}% ilmiy ish yozishni qiyin yoki juda qiyin deb baholaydi
                    </Text>
                  )}
                </View>

                {/* Charts */}
                {charts.map((chart, index) => (
                  <View key={index}>
                    <Text style={styles.sectionTitle}>{chart.question}</Text>
                    <View style={styles.chartCard}>
                      <BarChart data={chart.data} color={chart.color} />
                    </View>
                  </View>
                ))}

                {/* Key Insights */}
                {insights.length > 0 && (
                  <>
                    <Text style={styles.sectionTitle}>🔍 Asosiy xulosalar</Text>
                    <View style={styles.insightsCard}>
                      {insights.map((insight, i) => (
                        <Text key={i} style={styles.insightText}>{insight}</Text>
                      ))}
                    </View>
                  </>
                )}
              </>
            )}
          </>
        )}

        <TouchableOpacity
          style={styles.surveyButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.surveyButtonText}>📝 So'rovnomada ishtirok etish</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  stateBox: { backgroundColor: colors.white, borderRadius: borderRadius.md, padding: spacing.lg, alignItems: 'center', marginVertical: spacing.md },
  stateIcon: { fontSize: 36, marginBottom: spacing.sm },
  stateText: { fontSize: typography.fontSizeSM, color: colors.textSecondary, textAlign: 'center', lineHeight: 20 },
  safeArea: {
    flex: 1,
    backgroundColor: colors.primary,
  },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  backButton: {
    marginBottom: spacing.xs,
  },
  backText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: typography.fontSizeSM,
  },
  headerTitle: {
    color: colors.white,
    fontSize: typography.fontSizeXL,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: typography.fontSizeSM,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    borderTopWidth: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  summaryValue: {
    fontSize: typography.fontSizeXL,
    fontWeight: '800',
    color: colors.primary,
  },
  summaryLabel: {
    fontSize: 10,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: typography.fontSizeMD,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  ratingCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  ratingLabel: {
    width: 120,
    fontSize: typography.fontSizeXS,
    color: colors.textSecondary,
  },
  ratingTrack: {
    flex: 1,
    height: 10,
    backgroundColor: colors.background,
    borderRadius: 5,
    marginHorizontal: spacing.xs,
  },
  ratingFill: {
    height: '100%',
    borderRadius: 5,
  },
  ratingCount: {
    width: 30,
    fontSize: typography.fontSizeXS,
    color: colors.textSecondary,
    textAlign: 'right',
  },
  ratingNote: {
    fontSize: typography.fontSizeXS,
    color: colors.textLight,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  chartContainer: {
    gap: spacing.sm,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barLabel: {
    width: 120,
    fontSize: typography.fontSizeXS,
    color: colors.textSecondary,
    lineHeight: 16,
  },
  barTrack: {
    flex: 1,
    height: 20,
    backgroundColor: colors.background,
    borderRadius: 4,
    marginLeft: spacing.xs,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
  },
  barFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  barCount: {
    fontSize: typography.fontSizeXS,
    color: colors.text,
    fontWeight: '600',
    zIndex: 1,
    marginLeft: spacing.xs,
  },
  insightsCard: {
    backgroundColor: '#E8F5E9',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#A5D6A7',
    gap: spacing.sm,
  },
  insightText: {
    fontSize: typography.fontSizeSM,
    color: '#1B5E20',
    lineHeight: 22,
  },
  surveyButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  surveyButtonText: {
    color: colors.white,
    fontSize: typography.fontSizeMD,
    fontWeight: '700',
  },
  scrollContentDesktop: {
    maxWidth: 900,
    alignSelf: 'center',
    width: '100%',
  },
});
