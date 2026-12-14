import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ListRenderItem
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MatchesSkeleton } from '../components/SkeletonLoaders';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  FilterPillsBar,
  MatchSummaryCard
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord } from '../types';

type StatusOption = 'all' | 'live' | 'upcoming' | 'postponed' | 'finished';

const DEFAULT_DAY_KEYS = ['الكل', 'اليوم', 'غدا', 'الخميس', 'الجمعة'];

const keyById = (m: MatchRecord) => m.id;
const MatchSeparator = () => <View style={{ height: 10 }} />;

export function MatchesScreen({
  onOpenMatch
}: {
  onOpenMatch: (match: MatchRecord) => void;
}) {
  const { gutter, contentWidth, isTablet } = useResponsive();
  const [day, setDay] = useState<string>('الكل');
  const [statusFilter, setStatusFilter] = useState<StatusOption>('all');
  const [clubIdFilter, setClubIdFilter] = useState<string>('all');

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['matches', day],
    queryFn: ({ signal }) => foot7Api.getMatchesByDay(day, signal),
    staleTime: 5_000,
    refetchInterval: (query) =>
      (query.state.data?.matches ?? []).some((m) => m.status === 'live') ? 15_000 : false
  });

  const dayItems = useMemo(() => {
    const keys =
      data?.availableDays && data.availableDays.length > 0
        ? data.availableDays
        : DEFAULT_DAY_KEYS;
    return keys.map((k) => ({
      key: k,
      label: k === 'غدا' ? 'غداً' : k
    }));
  }, [data?.availableDays]);

  const allDayMatches = data?.matches ?? [];
  const liveCount = useMemo(
    () => allDayMatches.filter((m) => m.status === 'live').length,
    [allDayMatches]
  );

  const hasPostponed = useMemo(
    () => allDayMatches.some((m) => m.status === 'postponed'),
    [allDayMatches]
  );

  const statusItems = useMemo(() => {
    const items: { key: StatusOption; label: string }[] = [
      { key: 'all', label: 'الكل' },
      { key: 'live', label: 'مباشر' },
      { key: 'upcoming', label: 'قادمة' }
    ];
    if (hasPostponed) {
      items.push({ key: 'postponed', label: 'مؤجلة' });
    }
    items.push({ key: 'finished', label: 'انتهت' });
    return items;
  }, [hasPostponed]);

  const activeStatusFilter: StatusOption =
    statusFilter === 'postponed' && !hasPostponed ? 'all' : statusFilter;

  const clubFilterItems = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of allDayMatches) {
      const hId = m.home_club_id ?? m.home_club?.id;
      const aId = m.away_club_id ?? m.away_club?.id;
      if (hId && m.home_club?.name_ar) {
        map.set(hId, m.home_club.name_ar);
      }
      if (aId && m.away_club?.name_ar) {
        map.set(aId, m.away_club.name_ar);
      }
    }
    return [
      { key: 'all', label: 'كل الأندية' },
      ...Array.from(map.entries()).map(([key, label]) => ({ key, label }))
    ];
  }, [allDayMatches]);

  const activeClubFilter =
    clubIdFilter === 'all' || clubFilterItems.some((c) => c.key === clubIdFilter)
      ? clubIdFilter
      : 'all';

  const visibleMatches = useMemo(() => {
    const filtered = allDayMatches.filter((m) => {
      const hId = m.home_club_id ?? m.home_club?.id;
      const aId = m.away_club_id ?? m.away_club?.id;
      const okStatus = activeStatusFilter === 'all' || m.status === activeStatusFilter;
      const okClub =
        activeClubFilter === 'all' || hId === activeClubFilter || aId === activeClubFilter;
      return okStatus && okClub;
    });
    const rank = (s: MatchRecord['status']) =>
      s === 'live' ? 0 : s === 'upcoming' ? 1 : s === 'postponed' ? 2 : 3;
    return [...filtered].sort((a, b) => rank(a.status) - rank(b.status));
  }, [allDayMatches, activeStatusFilter, activeClubFilter]);

  const renderMatch = useCallback<ListRenderItem<MatchRecord>>(
    ({ item }) => <MatchSummaryCard match={item} onPress={() => onOpenMatch(item)} />,
    [onOpenMatch]
  );

  return (
    <View style={[styles.screen, isTablet && { width: contentWidth, alignSelf: 'center' }]}>
      {liveCount > 0 ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setStatusFilter((s) => (s === 'live' ? 'all' : 'live'))}
          style={[styles.liveBanner, { marginHorizontal: gutter }]}
        >
          <View style={styles.liveDotWrap}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBannerText}>
              بث مباشر الآن • {liveCount} {liveCount === 1 ? 'مباراة جارية' : 'مباريات جارية'}
            </Text>
          </View>
          <Text style={styles.liveFilterHint}>
            {activeStatusFilter === 'live' ? 'عرض الكل' : 'تصفية المباشر'}
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.filterHeader}>
        <FilterPillsBar items={dayItems} selectedKey={day} onSelect={setDay} />
        <FilterPillsBar
          items={statusItems}
          selectedKey={activeStatusFilter}
          onSelect={setStatusFilter}
        />
        {clubFilterItems.length > 3 ? (
          <FilterPillsBar
            items={clubFilterItems}
            selectedKey={activeClubFilter}
            onSelect={setClubIdFilter}
          />
        ) : null}
      </View>

      {isLoading && !data ? (
        <MatchesSkeleton />
      ) : isError && !data ? (
        <ErrorRetryState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          data={visibleMatches}
          keyExtractor={keyById}
          contentContainerStyle={[styles.listPad, { paddingHorizontal: gutter }]}
          ItemSeparatorComponent={MatchSeparator}
          ListEmptyComponent={
            <EmptyState
              message={
                day === 'الكل'
                  ? 'لا توجد مباريات مطابقة حالياً'
                  : `لا توجد مباريات مطابقة في ${day}`
              }
            />
          }
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          refreshControl={buildRefreshControl(isRefetching, refetch)}
          renderItem={renderMatch}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  liveBanner: {
    marginTop: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 13,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.42)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  liveDotWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.red },
  liveBannerText: { fontSize: 11.5, fontWeight: '900', color: '#FFFFFF' },
  liveFilterHint: { fontSize: 10.5, fontWeight: '800', color: COLORS.lime },
  filterHeader: { paddingTop: 8, paddingBottom: 4, gap: 4 },
  listPad: { paddingTop: 6, paddingBottom: 24, flexGrow: 1 }
});
