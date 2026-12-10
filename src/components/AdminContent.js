// Content added from the admin panel (/admin/). Each block renders nothing
// until the admin has added something to its section.
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { colors } from '../theme/colors';
import { useAdminContent, fileUrl } from '../hooks/useAdminContent';
import { useLanguage } from '../context/LanguageContext';

// The labels around admin content follow the chosen language; the content
// itself is shown as the admin typed it.
const L = {
  uz: { openDoc: 'Hujjatni ochish →', newSamples: 'Yangi namunalar', download: 'Yuklab olish', file: 'fayl', open: 'Ochish →', news: "Yangiliklar va e'lonlar", more: 'Batafsil →' },
  ru: { openDoc: 'Открыть документ →', newSamples: 'Новые образцы', download: 'Скачать', file: 'файл', open: 'Открыть →', news: 'Новости и объявления', more: 'Подробнее →' },
  en: { openDoc: 'Open document →', newSamples: 'New samples', download: 'Download', file: 'file', open: 'Open →', news: 'News and announcements', more: 'Read more →' },
};

function useLabels() {
  const { lang } = useLanguage();
  return L[lang] || L.uz;
}

// "2026-12-07" -> "07.12.2026"
function fmtDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : d;
}

function open(url) {
  if (url) Linking.openURL(url).catch(() => {});
}

function groupBy(list, key) {
  const groups = [];
  for (const item of list) {
    const name = item[key] || '';
    let g = groups.find((x) => x.name === name);
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(item);
  }
  return groups;
}

// ─── Hujjatlar (Laws screen) ────────────────────────────────────────────────
function LawCard({ item }) {
  const [expanded, setExpanded] = useState(false);
  const l = useLabels();
  return (
    <TouchableOpacity style={styles.card} onPress={() => setExpanded(!expanded)} activeOpacity={0.7}>
      <View style={styles.row}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </View>
      {!!item.number && <Text style={styles.meta}>{item.number}</Text>}
      {expanded && (
        <View style={styles.details}>
          {!!item.description && <Text style={styles.body}>{item.description}</Text>}
          {(item.points || []).map((p, i) => (
            <View key={i} style={styles.point}>
              <View style={styles.dot} />
              <Text style={styles.body}>{p}</Text>
            </View>
          ))}
          {!!item.url && (
            <TouchableOpacity onPress={() => open(item.url)}>
              <Text style={styles.link}>{l.openDoc}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

export function AdminLaws() {
  const { laws } = useAdminContent();
  if (!laws.length) return null;
  return (
    <View>
      {groupBy(laws, 'category').map((g) => (
        <View key={g.name} style={styles.section}>
          <View style={[styles.sectionHeader, { borderLeftColor: '#C62828' }]}>
            <Text style={[styles.sectionTitle, { color: '#C62828' }]}>🆕 {g.name}</Text>
          </View>
          {g.items.map((item) => (
            <LawCard key={item.id} item={item} />
          ))}
        </View>
      ))}
    </View>
  );
}

// ─── Resurslar (Resources screen) ───────────────────────────────────────────
export function AdminResources() {
  const { resources } = useAdminContent();
  if (!resources.length) return null;
  return (
    <View>
      {groupBy(resources, 'category').map((g) => (
        <View key={g.name} style={styles.section}>
          <View style={[styles.sectionHeader, { borderLeftColor: colors.primary }]}>
            <Text style={[styles.sectionTitle, { color: colors.primary }]}>🔗 {g.name}</Text>
          </View>
          {g.items.map((site) => (
            <TouchableOpacity key={site.id} style={styles.card} onPress={() => open(site.url)} activeOpacity={0.7}>
              <View style={styles.row}>
                <Text style={styles.title}>{site.name}</Text>
                {!!site.tag && (
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{site.tag}</Text>
                  </View>
                )}
              </View>
              {!!site.desc && <Text style={styles.body}>{site.desc}</Text>}
              <Text style={styles.url}>{site.url}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </View>
  );
}

// ─── Namunalar (Samples screen) ─────────────────────────────────────────────
export function AdminSamples() {
  const { samples } = useAdminContent();
  const l = useLabels();
  if (!samples.length) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>🆕 {l.newSamples} ({samples.length})</Text>
      {samples.map((s) => {
        const link = s.fileId ? fileUrl(s.fileId) : s.url;
        return (
          <TouchableOpacity
            key={s.id}
            style={styles.card}
            onPress={() => open(link)}
            activeOpacity={link ? 0.7 : 1}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{s.type}</Text>
            </View>
            <Text style={styles.title}>{s.title}</Text>
            {!!s.description && <Text style={styles.body}>{s.description}</Text>}
            {!!link && (
              <Text style={styles.link}>{s.fileId ? `⬇️ ${l.download} (${s.fileName || l.file})` : l.open}</Text>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── Yangiliklar (Home screen) ──────────────────────────────────────────────
export function AdminNews() {
  const { news } = useAdminContent();
  const l = useLabels();
  if (!news.length) return null;
  return (
    <View style={[styles.section, styles.newsWrap]}>
      <Text style={styles.heading}>📢 {l.news}</Text>
      {news.slice(0, 5).map((n) => (
        <View key={n.id} style={[styles.card, styles.newsCard]}>
          <Text style={styles.meta}>{fmtDate(n.date)}</Text>
          <Text style={styles.title}>{n.title}</Text>
          {!!n.body && <Text style={styles.body}>{n.body}</Text>}
          {!!n.url && (
            <TouchableOpacity onPress={() => open(n.url)}>
              <Text style={styles.link}>{l.more}</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 20 },
  newsWrap: { paddingHorizontal: 16, marginTop: 8 },
  sectionHeader: { borderLeftWidth: 4, paddingLeft: 10, marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  heading: { fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 14,
    marginBottom: 10,
  },
  newsCard: { borderLeftWidth: 4, borderLeftColor: colors.warning },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 4 },
  chevron: { fontSize: 12, color: colors.textLight, marginTop: 3 },
  meta: { fontSize: 12, color: colors.textLight, fontWeight: '600', marginBottom: 4 },
  details: { marginTop: 8, gap: 6 },
  body: { flex: 1, fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 7 },
  link: { fontSize: 14, color: colors.primary, fontWeight: '700', marginTop: 8 },
  url: { fontSize: 12, color: colors.accent, marginTop: 4 },
  tag: { backgroundColor: colors.success + '20', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 11, color: colors.success, fontWeight: '700' },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 6,
  },
  badgeText: { fontSize: 11, color: colors.white, fontWeight: '700' },
});
