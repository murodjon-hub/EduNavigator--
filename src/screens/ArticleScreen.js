import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Linking,
} from 'react-native';
import { colors, spacing, borderRadius, typography } from '../theme/colors';
import { useResponsive } from '../hooks/useResponsive';

// Renders a long-form content page from data (see src/data/projectWork.js).
//
// article = { icon, title, subtitle, sections: [{ title, blocks }], links? }
// Block types:
//   { type: 'p',     text }
//   { type: 'h',     text }                       small sub-heading
//   { type: 'list',  items: [string] }            bullets
//   { type: 'steps', items: [[title, detail?]] }  numbered steps
//   { type: 'table', head: [string], rows: [[string]] }
//   { type: 'note',  text }                       highlighted caveat
//
// Tables are drawn as one card per row (first cell as the card title, the
// rest labelled with their column heading) so 3–4 column tables stay
// readable on a phone.

function Block({ block }) {
  switch (block.type) {
    case 'p':
      return <Text style={styles.p}>{block.text}</Text>;
    case 'h':
      return <Text style={styles.h}>{block.text}</Text>;
    case 'list':
      return (
        <View style={styles.blockGap}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listItem}>
              <View style={styles.dot} />
              <Text style={styles.listText}>{item}</Text>
            </View>
          ))}
        </View>
      );
    case 'steps':
      return (
        <View style={styles.blockGap}>
          {block.items.map(([title, detail], i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.listText}>
                <Text style={styles.bold}>{title}</Text>
                {detail ? ` — ${detail}` : ''}
              </Text>
            </View>
          ))}
        </View>
      );
    case 'table':
      return (
        <View style={styles.blockGap}>
          {block.rows.map((row, i) => (
            <View key={i} style={styles.rowCard}>
              <Text style={styles.rowTitle}>{row[0]}</Text>
              {row.slice(1).map((cell, j) => (
                <Text key={j} style={styles.rowCell}>
                  <Text style={styles.rowLabel}>{block.head[j + 1]}: </Text>
                  {cell}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    case 'note':
      return (
        <View style={styles.note}>
          <Text style={styles.noteText}>ℹ️ {block.text}</Text>
        </View>
      );
    default:
      return null;
  }
}

function Section({ section, initiallyOpen }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.section}>
      <TouchableOpacity style={styles.sectionHeader} onPress={() => setOpen(!open)} activeOpacity={0.7}>
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <Text style={styles.expandIcon}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>
      {open && (
        <View style={styles.sectionBody}>
          {section.blocks.map((block, i) => <Block key={i} block={block} />)}
        </View>
      )}
    </View>
  );
}

export default function ArticleScreen({ navigation, article }) {
  const { isDesktop } = useResponsive();
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>← Orqaga</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{article.icon} {article.title}</Text>
        <Text style={styles.headerSubtitle}>{article.subtitle}</Text>
      </View>

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, isDesktop && styles.scrollContentDesktop]}
      >
        {article.sections.map((section, i) => (
          <Section key={i} section={section} initiallyOpen={i === 0} />
        ))}

        {article.links && (
          <View style={styles.section}>
            <View style={styles.sectionBody}>
              <Text style={styles.h}>🔗 Foydali havolalar</Text>
              {article.links.map((link, i) => (
                <TouchableOpacity key={i} style={styles.linkItem} onPress={() => Linking.openURL(link.url)}>
                  <Text style={styles.linkText}>{link.label}</Text>
                  <Text style={styles.linkText}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.primary },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  backButton: { marginBottom: spacing.xs },
  backText: { color: 'rgba(255,255,255,0.8)', fontSize: typography.fontSizeSM },
  headerTitle: { color: colors.white, fontSize: typography.fontSizeXL, fontWeight: '800' },
  headerSubtitle: { color: 'rgba(255,255,255,0.75)', fontSize: typography.fontSizeSM },
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.md, paddingBottom: spacing.xxl },
  scrollContentDesktop: { maxWidth: 900, alignSelf: 'center', width: '100%' },

  section: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  sectionTitle: {
    flex: 1,
    fontSize: typography.fontSizeMD,
    fontWeight: '700',
    color: colors.text,
    marginRight: spacing.sm,
  },
  expandIcon: { fontSize: 10, color: colors.textLight },
  sectionBody: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: spacing.sm,
  },

  blockGap: { marginBottom: spacing.sm },
  p: { fontSize: typography.fontSizeSM, color: colors.textSecondary, lineHeight: 22, marginBottom: spacing.sm },
  h: { fontSize: typography.fontSizeSM, fontWeight: '700', color: colors.primary, marginTop: spacing.xs, marginBottom: spacing.xs },
  bold: { fontWeight: '700', color: colors.text },

  listItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 7, marginRight: spacing.sm },
  listText: { flex: 1, fontSize: typography.fontSizeSM, color: colors.textSecondary, lineHeight: 20 },

  step: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: spacing.xs },
  stepNum: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    marginRight: spacing.sm,
  },
  stepNumText: { color: colors.white, fontSize: 11, fontWeight: '700' },

  rowCard: {
    backgroundColor: '#F3F8FF',
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  rowTitle: { fontSize: typography.fontSizeSM, fontWeight: '700', color: colors.text, marginBottom: 2 },
  rowCell: { fontSize: typography.fontSizeSM, color: colors.textSecondary, lineHeight: 20 },
  rowLabel: { fontWeight: '600', color: colors.primary },

  note: {
    backgroundColor: '#FFF8E1',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: '#FFE082',
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  noteText: { fontSize: typography.fontSizeXS, color: '#6D4C00', lineHeight: 18 },

  linkItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  linkText: { fontSize: typography.fontSizeSM, color: colors.primary, fontWeight: '500' },
});
