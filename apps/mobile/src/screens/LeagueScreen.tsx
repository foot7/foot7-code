import React, { useState } from 'react';
import {
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LeagueSkeleton } from '../components/SkeletonLoaders';
import { CrestEmblemSvg } from '../components/SvgIcons';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  MatchSummaryCard,
  SectionTitle
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { resolvePlayerPortrait } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord, Player } from '../types';

const LeaderRankCard = React.memo(function LeaderRankCard({
  player,
  rank,
  value,
  unitLabel,
  cardWidth,
  onPress
}: {
  player: Player;
  rank: number;
  value: number;
  unitLabel: string;
  cardWidth: number;
  onPress: (id: string) => void;
}) {
  const isFirst = rank === 0;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[
        styles.portraitRankCard,
        { width: cardWidth },
        isFirst && styles.portraitRankCardFirst
      ]}
      onPress={() => onPress(player.id)}
    >
      <Text style={[styles.rankCircle, isFirst && styles.rankCircleFirst]}>
        {rank + 1}
      </Text>
      <Image
        source={resolvePlayerPortrait(player.portrait_key, player.portrait_url)}
        style={[styles.avatar52, isFirst && styles.avatarFirstRing]}
        fadeDuration={120}
      />
      <Text style={styles.authorName} numberOfLines={1}>
        {player.name_ar}
      </Text>
      {player.club_name ? (
        <Text style={styles.clubTiny} numberOfLines={1}>
          {player.club_name}
        </Text>
      ) : null}
      <Text style={styles.limeStat}>{value}</Text>
      <Text style={styles.mutedSmall}>{unitLabel}</Text>
    </TouchableOpacity>
  );
});

const ScorerSeparator = () => <View style={{ height: 8 }} />;

export function LeagueScreen({
  onOpenClub,
  onOpenPlayer,
  onOpenMatches,
  onOpenMatch,
  onOpenPlayers
}: {
  onOpenClub: (id: string) => void;
  onOpenPlayer: (id: string) => void;
  onOpenMatches: () => void;
  onOpenMatch?: (match: MatchRecord) => void;
  onOpenPlayers: () => void;
}) {
  const { gutter, cardGap, twoColWidth, contentWidth, isTablet, isCompact } = useResponsive();
  const [leadersModal, setLeadersModal] = useState<'scorers' | 'assists' | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['league', 'group1'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getLeagueOverview('group1', signal);
      void writeCachedQuery('league:group1', res);
      return res;
    },
    staleTime: 30_000
  });

  if (isLoading && !data) {
    return <LeagueSkeleton />;
  }

  if (isError && !data) {
    return (
      <ErrorRetryState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  const refreshControl = buildRefreshControl(isRefetching, refetch);

  if (leadersModal) {
    const isAssists = leadersModal === 'assists';
    const listData = isAssists ? data?.topAssists ?? [] : data?.topScorers ?? [];
    return (
      <FlatList
        style={styles.screen}
        data={listData}
        keyExtractor={(p) => p.id}
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
        ListHeaderComponent={
          <SectionTitle
            title={isAssists ? 'صناعة اللعب' : 'هدافين الدوري'}
            actionLabel="العودة للجدول"
            onAction={() => setLeadersModal(null)}
          />
        }
        ItemSeparatorComponent={ScorerSeparator}
        ListEmptyComponent={
          <EmptyState
            message={
              isAssists ? 'لا توجد تمريرات حاسمة مسجلة حالياً' : 'لا يوجد هدافون مسجلون حالياً'
            }
          />
        }
        renderItem={({ item: p, index: idx }) => (
          <View style={{ paddingHorizontal: gutter }}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.rowCard}
              onPress={() => onOpenPlayer(p.id)}
            >
              <View style={styles.inlineRow}>
                <Text style={[styles.rankCircle, idx === 0 && styles.rankCircleFirst]}>
                  {idx + 1}
                </Text>
                <Image
                  source={resolvePlayerPortrait(p.portrait_key, p.portrait_url)}
                  style={styles.thumb44}
                  fadeDuration={120}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.authorName} numberOfLines={1}>{p.name_ar}</Text>
                  <Text style={styles.mutedSmall} numberOfLines={1}>
                    {p.club_name} • {p.position_ar}
                  </Text>
                </View>
              </View>
              <Text style={styles.limeStat}>
                {isAssists ? `${p.assists} تمريرة` : `${p.goals} هدف`}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      />
    );
  }

  const standings = data?.standings ?? [];
  const recentMatches = data?.recentMatches ?? [];

  const statTiles = [
    { val: data?.stats?.total_goals ?? 0, label: 'إجمالي الأهداف', accent: COLORS.lime },
    { val: data?.stats?.avg_goals ?? 0, label: 'متوسط الأهداف', accent: COLORS.textMain },
    { val: data?.stats?.clean_sheets ?? 0, label: 'شباك نظيفة', accent: COLORS.lime },
    {
      val: (data?.stats?.yellow_cards ?? 0) + (data?.stats?.red_cards ?? 0),
      label: 'إجمالي البطاقات',
      accent: '#FBBF24'
    }
  ];

  const rankCardWidth = isCompact ? 108 : 118;

  return (
    <ScrollView
      style={styles.screen}
      refreshControl={refreshControl}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
    >
      <SectionTitle
        title="جدول ترتيب الدوري"
        badgeText={
          standings.length > 0
            ? `${standings.length} ${
                standings.length === 1
                  ? 'فريق'
                  : standings.length === 2
                  ? 'فريقان'
                  : standings.length <= 10
                  ? 'فرق'
                  : 'فريقاً'
              }`
            : undefined
        }
      />

      <View style={[styles.tableCard, { marginHorizontal: gutter }]}>
        <View style={styles.tableHeader}>
          <Text style={[styles.th, { width: 30 }]}>#</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'right', paddingHorizontal: 4 }]}>الفريق</Text>
          <Text style={[styles.th, { width: 22 }]}>ل</Text>
          <Text style={[styles.th, { width: 22 }]}>ف</Text>
          <Text style={[styles.th, { width: 22 }]}>ت</Text>
          <Text style={[styles.th, { width: 22 }]}>خ</Text>
          <Text style={[styles.th, { width: 32 }]}>+/-</Text>
          <Text style={[styles.th, styles.thPts, { width: 34 }]}>ن</Text>
        </View>

        {standings.length === 0 ? (
          <View style={styles.emptyTableBox}>
            <Text style={styles.mutedSmall}>لا توجد أندية مسجلة في الدوري بعد</Text>
          </View>
        ) : (
          standings.map((c, idx) => {
            const drawn = c.drawn ?? Math.max(0, c.points - c.won * 3);
            const lost = c.lost ?? Math.max(0, c.played - c.won - drawn);
            const isFirst = idx === 0;
            const zoneColor =
              isFirst || c.rank_zone === 'qualify'
                ? COLORS.lime
                : c.rank_zone === 'playoff'
                ? '#FBBF24'
                : 'transparent';
            const gdNum = Number.parseInt(String(c.goal_diff ?? '0').replace('+', ''), 10) || 0;
            const gdColor =
              gdNum > 0 ? COLORS.lime : gdNum < 0 ? '#f87171' : COLORS.textSecondary;

            return (
              <TouchableOpacity
                key={c.id}
                activeOpacity={0.8}
                style={[styles.tableRow, isFirst && styles.leaderTableRow]}
                onPress={() => onOpenClub(c.id)}
              >
                <View style={styles.rankCol}>
                  <View style={[styles.zoneBar, { backgroundColor: zoneColor }]} />
                  <Text
                    style={[
                      styles.rankNumPlain,
                      isFirst && { color: COLORS.lime, fontWeight: '900' }
                    ]}
                  >
                    {c.rank_order}
                  </Text>
                </View>

                <View style={styles.clubCell}>
                  {c.crest_url ? (
                    <Image source={{ uri: c.crest_url }} style={styles.tableCrestImg} />
                  ) : (
                    <CrestEmblemSvg size={20} />
                  )}
                  <Text style={styles.clubCellName} numberOfLines={1}>
                    {c.name_ar}
                  </Text>
                </View>

                <Text style={[styles.td, styles.tabularNum, { width: 22 }]}>{c.played}</Text>
                <Text style={[styles.td, styles.tabularNum, { width: 22 }]}>{c.won}</Text>
                <Text style={[styles.td, styles.tabularNum, { width: 22, color: COLORS.textSecondary }]}>
                  {drawn}
                </Text>
                <Text style={[styles.td, styles.tabularNum, { width: 22, color: COLORS.textSecondary }]}>
                  {lost}
                </Text>
                <Text style={[styles.td, styles.tabularNum, { width: 32, color: gdColor }]}>
                  {c.goal_diff}
                </Text>
                <Text
                  style={[
                    styles.pointsVal,
                    styles.tabularNum,
                    isFirst && { color: COLORS.lime }
                  ]}
                >
                  {c.points}
                </Text>
              </TouchableOpacity>
            );
          })
        )}

        {standings.length > 0 ? (
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: COLORS.lime }]} />
              <Text style={styles.legendText}>تأهل</Text>
            </View>
            {standings.some((c) => c.rank_zone === 'playoff') ? (
              <View style={styles.legendItem}>
                <View style={[styles.legendBar, { backgroundColor: '#FBBF24' }]} />
                <Text style={styles.legendText}>ملحق</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <SectionTitle title="مباريات الدوري" actionLabel="عرض الكل" onAction={onOpenMatches} />
      {recentMatches.length === 0 ? (
        <View style={[styles.emptyCard, { marginHorizontal: gutter }]}>
          <Text style={styles.mutedSmall}>لا توجد مباريات مسجلة بعد</Text>
        </View>
      ) : (
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={recentMatches}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: cardGap }}
          renderItem={({ item }) => (
            <MatchSummaryCard
              match={item}
              width={isCompact ? 210 : 230}
              onPress={() => (onOpenMatch ? onOpenMatch(item) : onOpenMatches())}
            />
          )}
        />
      )}

      <SectionTitle title="إحصائيات الدوري" />
      <View style={[styles.statsGrid, { paddingHorizontal: gutter, gap: cardGap }]}>
        {statTiles.map((s) => (
          <View key={s.label} style={[styles.statTile, { width: twoColWidth }]}>
            <Text style={[styles.statVal, { color: s.accent }]}>{s.val}</Text>
            <Text style={styles.mutedSmall}>{s.label}</Text>
          </View>
        ))}
      </View>

      <SectionTitle
        title="هدافين الدوري"
        actionLabel="عرض الكل"
        onAction={() => setLeadersModal('scorers')}
      />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={(data?.topScorers ?? []).slice(0, 6)}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: cardGap }}
        ListEmptyComponent={
          <View style={[styles.emptyCard, { width: contentWidth - gutter * 2 }]}>
            <Text style={styles.mutedSmall}>لا يوجد هدافون مسجلون حالياً</Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <LeaderRankCard
            player={item}
            rank={index}
            value={item.goals}
            unitLabel="هدف"
            cardWidth={rankCardWidth}
            onPress={onOpenPlayer}
          />
        )}
      />

      <SectionTitle
        title="صناعة اللعب"
        actionLabel="عرض الكل"
        onAction={() => setLeadersModal('assists')}
      />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={(data?.topAssists ?? []).slice(0, 6)}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: gutter, gap: cardGap }}
        ListEmptyComponent={
          <View style={[styles.emptyCard, { width: contentWidth - gutter * 2 }]}>
            <Text style={styles.mutedSmall}>لا توجد تمريرات حاسمة مسجلة حالياً</Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <LeaderRankCard
            player={item}
            rank={index}
            value={item.assists}
            unitLabel="تمريرة حاسمة"
            cardWidth={rankCardWidth}
            onPress={onOpenPlayer}
          />
        )}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingTop: 4, paddingBottom: 28 },

  authorName: { fontSize: 12.5, fontWeight: '900', color: COLORS.textMain },
  clubTiny: { fontSize: 9.5, fontWeight: '700', color: COLORS.textMuted },
  mutedSmall: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  emptyTableBox: { padding: 18, alignItems: 'center' },
  emptyCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center'
  },

  tableCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    overflow: 'hidden'
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgSurface2,
    paddingVertical: 10,
    paddingHorizontal: 8
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)'
  },
  leaderTableRow: { backgroundColor: 'rgba(148, 203, 37, 0.05)' },
  rankCol: {
    width: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  zoneBar: {
    width: 3,
    height: 18,
    borderRadius: 2
  },
  rankNumPlain: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums']
  },
  clubCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  tableCrestImg: { width: 21, height: 21, borderRadius: 6, backgroundColor: '#000000' },
  clubCellName: { fontSize: 12, fontWeight: '700', color: COLORS.textMain, textAlign: 'right', flex: 1 },
  tabularNum: { fontVariant: ['tabular-nums'] },
  pointsVal: {
    width: 34,
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '900',
    color: COLORS.textMain
  },
  legendRow: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendBar: { width: 10, height: 3, borderRadius: 2 },
  legendText: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },
  th: { fontSize: 10.5, fontWeight: '800', color: COLORS.textMuted, textAlign: 'center' },
  thPts: { color: COLORS.textMain, fontWeight: '900' },
  td: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMain, textAlign: 'center' },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  statTile: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 13,
    alignItems: 'center',
    gap: 3
  },
  statVal: { fontSize: 21, fontWeight: '900', color: COLORS.textMain },
  portraitRankCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    gap: 3
  },
  portraitRankCardFirst: {
    borderColor: 'rgba(148, 203, 37, 0.45)',
    backgroundColor: '#0e130e'
  },
  rankCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.1)',
    color: COLORS.textMain,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 11,
    fontWeight: '900',
    overflow: 'hidden'
  },
  rankCircleFirst: { backgroundColor: COLORS.lime, color: '#000000' },
  avatar52: { width: 52, height: 52, borderRadius: 26, marginTop: 2 },
  avatarFirstRing: { borderWidth: 2, borderColor: COLORS.lime },
  thumb44: { width: 44, height: 44, borderRadius: 10 },
  limeStat: { fontSize: 15, fontWeight: '900', color: COLORS.lime, marginTop: 2 },
  rowCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }
});
