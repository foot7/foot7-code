import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { CrestEmblemSvg } from '../components/SvgIcons';
import { buildRefreshControl } from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord } from '../types';

type EventKind = 'goal' | 'yellow' | 'red' | 'sub' | 'note';

interface ParsedMatchEvent {
  id: string;
  kind: EventKind;
  icon: string;
  label: string;
  minute: string | null;
  sortMinute: number;
  order: number;
  body: string;
}

const EVENT_STYLE: Record<
  EventKind,
  { icon: string; label: string; color: string; bg: string; border: string }
> = {
  goal: {
    icon: '⚽',
    label: 'هدف',
    color: COLORS.lime,
    bg: COLORS.limeSoft,
    border: 'rgba(148, 203, 37, 0.32)'
  },
  yellow: {
    icon: '🟨',
    label: 'إنذار',
    color: '#FBBF24',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.35)'
  },
  red: {
    icon: '🟥',
    label: 'طرد',
    color: '#F87171',
    bg: 'rgba(239, 68, 68, 0.16)',
    border: 'rgba(239, 68, 68, 0.38)'
  },
  sub: {
    icon: '🔄',
    label: 'تبديل',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.34)'
  },
  note: {
    icon: '📝',
    label: 'حدث',
    color: COLORS.textSecondary,
    bg: 'rgba(255, 255, 255, 0.06)',
    border: COLORS.borderSubtle
  }
};

function detectEventKind(raw: string): EventKind {
  const s = raw.trim();
  if (s.startsWith('🟨') || /إنذار|انذار|صفراء/.test(s)) return 'yellow';
  if (s.startsWith('🟥') || /طرد|حمراء/.test(s)) return 'red';
  if (s.startsWith('🔄') || s.startsWith('🔁') || /تبديل/.test(s)) return 'sub';
  if (s.startsWith('📝')) return 'note';
  return 'goal';
}

function toWesternDigits(value: string): string {
  return value.replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

function parseMatchEvent(raw: string, order: number): ParsedMatchEvent {
  const text = raw.trim();
  const normalized = toWesternDigits(text);
  const kind = detectEventKind(text);
  const meta = EVENT_STYLE[kind];

  const minMatch =
    normalized.match(/(\d{1,3})(?:\+(\d{1,2}))?\s*'/) ||
    normalized.match(/(?:الدقيقة|د\.?)\s*(\d{1,3})(?:\+(\d{1,2}))?/);
  const baseMin = minMatch ? Number.parseInt(minMatch[1], 10) : 999;
  const addedMin = minMatch?.[2] ? Number.parseInt(minMatch[2], 10) : 0;
  const minute = minMatch
    ? `${minMatch[1]}${minMatch[2] ? `+${minMatch[2]}` : ''}'`
    : null;
  const sortMinute = minMatch ? baseMin + addedMin / 100 : 999;

  const structuredRe =
    /^[⚽🟨🟥🔄🔁📝]\s*(?:[0-9\u0660-\u0669]{1,3}(?:\+[0-9\u0660-\u0669]{1,2})?\s*'?\s*)?•\s*(?:(?:هدف|إنذار|انذار|طرد|تبديل|حدث)\s*(?:[—-]\s*)?)?/;
  let body = structuredRe.test(text) ? text.replace(structuredRe, '').trim() : text;
  if (/^\([^()]+\)$/.test(body)) {
    body = body.slice(1, -1).trim();
  }

  return {
    id: `${text}-${order}`,
    kind,
    icon: meta.icon,
    label: meta.label,
    minute,
    sortMinute,
    order,
    body
  };
}

export function MatchDetailScreen({ initialMatch }: { initialMatch: MatchRecord }) {
  const { gutter, scale, fontScale, contentWidth, isTablet } = useResponsive();

  const { data, isError, refetch, isRefetching } = useQuery({
    queryKey: ['matches', 'الكل'],
    queryFn: ({ signal }) => foot7Api.getMatchesByDay('الكل', signal),
    staleTime: 5_000,
    refetchInterval: (query) => {
      const latest = query.state.data?.matches.find((m) => m.id === initialMatch.id) ?? initialMatch;
      return latest.status === 'live' ? 15_000 : false;
    }
  });

  const match =
    data?.matches.find((m) => m.id === initialMatch.id) ?? initialMatch;

  const isLive = match.status === 'live';
  const isUpcoming = match.status === 'upcoming';
  const isPostponed = match.status === 'postponed';
  const crestSz = scale(52);
  const halfDur = match.half_duration ?? 25;

  const events = (match.scorers ?? [])
    .map((raw, idx) => parseMatchEvent(raw, idx))
    .sort((a, b) => (a.sortMinute !== b.sortMinute ? a.sortMinute - b.sortMinute : a.order - b.order));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.wrap,
        { paddingHorizontal: gutter },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isRefetching, refetch)}
    >
      {isError ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => void refetch()}
          style={styles.refreshWarnBanner}
        >
          <Text style={styles.refreshWarnText}>تعذر تحديث نتيجة المباراة — اضغط لإعادة المحاولة</Text>
        </TouchableOpacity>
      ) : null}

      {/* 7v7 Broadcast Scoreboard Card */}
      <View style={[styles.heroCard, isLive && styles.liveBorder]}>
        <View style={styles.topMeta}>
          <Text style={styles.metaText}>
            {match.match_day}
            {match.match_date ? ` • ${match.match_date}` : ''}
          </Text>
          {isLive ? (
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>مباشر</Text>
            </View>
          ) : match.status === 'finished' ? (
            <Text style={styles.finishedText}>انتهت</Text>
          ) : isPostponed ? (
            <Text style={styles.postponedText}>مؤجلة</Text>
          ) : (
            <Text style={styles.upcomingText}>قادمة</Text>
          )}
        </View>

        <View style={styles.teamsRow}>
          <View style={styles.teamCol}>
            {match.home_club?.crest_url ? (
              <Image
                source={{ uri: match.home_club.crest_url }}
                style={{ width: crestSz, height: crestSz, borderRadius: crestSz / 3 }}
              />
            ) : (
              <CrestEmblemSvg size={crestSz} />
            )}
            <Text style={[styles.teamName, { fontSize: fontScale(13) }]} numberOfLines={2}>
              {match.home_club?.name_ar ?? 'النادي'}
            </Text>
          </View>

          <View style={styles.centerScore}>
            {isUpcoming ? (
              <Text style={[styles.scoreText, { fontSize: fontScale(22) }]}>VS</Text>
            ) : isPostponed ? (
              <Text style={[styles.scoreText, { fontSize: fontScale(16), color: '#FBBF24' }]}>
                مؤجلة
              </Text>
            ) : (
              <View style={styles.scorePair}>
                <Text style={[styles.scoreText, { fontSize: fontScale(30) }]}>
                  {match.home_score}
                </Text>
                <Text style={[styles.scoreText, { fontSize: fontScale(24), color: COLORS.lime }]}>
                  :
                </Text>
                <Text style={[styles.scoreText, { fontSize: fontScale(30) }]}>
                  {match.away_score}
                </Text>
              </View>
            )}
            <Text style={styles.minuteBadge}>
              {match.current_minute ?? match.kickoff_time}
            </Text>
          </View>

          <View style={styles.teamCol}>
            {match.away_club?.crest_url ? (
              <Image
                source={{ uri: match.away_club.crest_url }}
                style={{ width: crestSz, height: crestSz, borderRadius: crestSz / 3 }}
              />
            ) : (
              <CrestEmblemSvg size={crestSz} />
            )}
            <Text style={[styles.teamName, { fontSize: fontScale(13) }]} numberOfLines={2}>
              {match.away_club?.name_ar ?? 'النادي'}
            </Text>
          </View>
        </View>

        <View style={styles.stadiumBar}>
          <Text style={styles.metaText}>{match.stadium_name}</Text>
          <Text style={styles.metaText}>
            {match.referee_name ? `الحكم: ${match.referee_name} • ` : ''}
            {`سباعي (${halfDur}×2 د)`}
          </Text>
        </View>
      </View>

      {/* MVP Award Card */}
      {match.mvp_player_name ? (
        <View style={styles.mvpCard}>
          <View style={styles.mvpBadge}>
            <Text style={styles.mvpIcon}>🏆</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.mvpLabel}>نجم المباراة (MVP)</Text>
            <Text style={styles.mvpName}>{match.mvp_player_name}</Text>
          </View>
        </View>
      ) : null}

      {/* Administrative Note Banner */}
      {match.match_notes ? (
        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>ملاحظة تنظيمية</Text>
          <Text style={styles.noteBody}>{match.match_notes}</Text>
        </View>
      ) : null}

      {/* Match Events Timeline */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>أحداث المباراة</Text>
        {events.length === 0 ? (
          <Text style={styles.emptyText}>
            {isPostponed
              ? 'تم تأجيل هذه المباراة مؤقتاً'
              : isUpcoming
              ? 'لم تبدأ المباراة بعد'
              : 'لا توجد أحداث مسجلة حتى الآن'}
          </Text>
        ) : (
          events.map((ev) => {
            const theme = EVENT_STYLE[ev.kind];
            return (
              <View key={ev.id} style={styles.eventRow}>
                <View style={styles.minuteBox}>
                  <Text style={styles.minuteNum}>{ev.minute ?? '•'}</Text>
                </View>

                <View
                  style={[
                    styles.eventBadge,
                    { backgroundColor: theme.bg, borderColor: theme.border }
                  ]}
                >
                  <Text style={styles.eventIcon}>{ev.icon}</Text>
                  <Text style={[styles.eventLabel, { color: theme.color }]}>{ev.label}</Text>
                </View>

                {ev.body ? <Text style={styles.eventBody}>{ev.body}</Text> : null}
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { paddingVertical: 14, gap: 12 },
  heroCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 20,
    padding: 16,
    gap: 14
  },
  liveBorder: { borderColor: 'rgba(239, 68, 68, 0.5)', backgroundColor: '#0e090a' },
  topMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textSecondary },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.red,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  finishedText: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  postponedText: {
    backgroundColor: 'rgba(251, 191, 36, 0.16)',
    color: '#FBBF24',
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  upcomingText: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  teamsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  teamCol: { flex: 1, alignItems: 'center', gap: 8 },
  teamName: { fontWeight: '900', color: COLORS.textMain, textAlign: 'center' },
  centerScore: { alignItems: 'center', gap: 6, minWidth: 88 },
  scorePair: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  scoreText: { fontWeight: '900', color: COLORS.textMain },
  minuteBadge: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.lime,
    backgroundColor: COLORS.limeSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  stadiumBar: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap'
  },
  mvpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
    borderRadius: 16,
    padding: 13
  },
  mvpBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  mvpIcon: { fontSize: 19 },
  mvpLabel: { fontSize: 10.5, fontWeight: '800', color: '#FBBF24' },
  mvpName: { fontSize: 14, fontWeight: '900', color: COLORS.textMain },
  noteCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 14,
    padding: 12,
    gap: 3
  },
  noteTitle: { fontSize: 11, fontWeight: '900', color: COLORS.lime },
  noteBody: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 19,
    textAlign: 'right',
    writingDirection: 'rtl'
  },
  refreshWarnBanner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.4)',
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center'
  },
  refreshWarnText: { fontSize: 11.5, fontWeight: '800', color: '#FBBF24' },
  sectionCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 15,
    gap: 9
  },
  sectionTitle: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  emptyText: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.bgApp,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9
  },
  minuteBox: {
    minWidth: 38,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  minuteNum: { fontSize: 12, fontWeight: '900', color: COLORS.lime },
  eventBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
    borderWidth: 1
  },
  eventIcon: { fontSize: 12 },
  eventLabel: { fontSize: 11, fontWeight: '900' },
  eventBody: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textMain,
    textAlign: 'right',
    writingDirection: 'rtl'
  }
});
