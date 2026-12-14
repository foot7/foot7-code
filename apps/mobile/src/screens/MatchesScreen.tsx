import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type ListRenderItem
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { MatchesSkeleton } from '../components/SkeletonLoaders';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  MatchSummaryCard
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord } from '../types';

const keyById = (m: MatchRecord) => m.id;
const MatchSeparator = () => <View style={{ height: 10 }} />;

export function MatchesScreen({
  onOpenMatch
}: {
  onOpenMatch: (match: MatchRecord) => void;
}) {
  const { gutter, contentWidth, isTablet } = useResponsive();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['matches', 'الكل'],
    queryFn: ({ signal }) => foot7Api.getMatchesByDay('الكل', signal),
    staleTime: 5_000,
    refetchInterval: (query) =>
      (query.state.data?.matches ?? []).some((m) => m.status === 'live') ? 15_000 : false
  });

  const allMatches = useMemo(() => data?.matches ?? [], [data?.matches]);
  const liveCount = useMemo(
    () => allMatches.filter((m) => m.status === 'live').length,
    [allMatches]
  );

  const visibleMatches = useMemo(() => {
    const rank = (s: MatchRecord['status']) =>
      s === 'live' ? 0 : s === 'upcoming' ? 1 : s === 'postponed' ? 2 : 3;
    return [...allMatches].sort((a, b) => rank(a.status) - rank(b.status));
  }, [allMatches]);

  const renderMatch = useCallback<ListRenderItem<MatchRecord>>(
    ({ item }) => <MatchSummaryCard match={item} onPress={() => onOpenMatch(item)} />,
    [onOpenMatch]
  );

  return (
    <View style={[styles.screen, isTablet && { width: contentWidth, alignSelf: 'center' }]}>
      {liveCount > 0 ? (
        <View style={[styles.liveBanner, { marginHorizontal: gutter }]}>
          <View style={styles.liveDotWrap}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBannerText}>
              بث مباشر الآن • {liveCount} {liveCount === 1 ? 'مباراة جارية' : 'مباريات جارية'}
            </Text>
          </View>
          <Text style={styles.liveBadge}>مباشر</Text>
        </View>
      ) : null}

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
          ListEmptyComponent={<EmptyState message="لا توجد مباريات حالياً" />}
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
    marginTop: 12,
    marginBottom: 4,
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
  liveBadge: { fontSize: 10.5, fontWeight: '800', color: '#f87171' },
  listPad: { paddingTop: 12, paddingBottom: 24, flexGrow: 1 }
});
