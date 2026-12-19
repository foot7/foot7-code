import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ListRenderItem
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { PlayersSkeleton } from '../components/SkeletonLoaders';
import { VerifiedShieldSvg } from '../components/SvgIcons';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  SearchBox,
  SectionTitle
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { resolvePlayerPortrait } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { Player } from '../types';

const PlayerGridCard = React.memo(function PlayerGridCard({
  player,
  cardWidth,
  mediaHeight,
  onPress
}: {
  player: Player;
  cardWidth: number;
  mediaHeight: number;
  onPress: (id: string) => void;
}) {
  const isFreeAgent = Boolean(player.is_free_agent || !player.club_id);
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.proCard, { width: cardWidth }]}
      onPress={() => onPress(player.id)}
    >
      <View style={[styles.proMedia, { height: mediaHeight }]}>
        <View style={styles.mediaGlow} />
        <Image
          source={resolvePlayerPortrait(player.portrait_key, player.portrait_url)}
          style={styles.fullImg}
          resizeMode="cover"
          fadeDuration={120}
        />
        <View style={styles.mediaBottomFade} />
        {!isFreeAgent && player.shirt_number > 0 ? (
          <View style={styles.shirtBadge}>
            <Text style={styles.shirtBadgeText}>{player.shirt_number}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.proBody}>
        <View style={styles.proRow}>
          <Text style={styles.proName} numberOfLines={2}>
            {player.name_ar}
          </Text>
          <VerifiedShieldSvg size={18} />
        </View>

        <View style={styles.proRow}>
          <Text style={styles.mutedTiny} numberOfLines={1}>
            {isFreeAgent
              ? `${player.city} • ${player.pos_title}`
              : `${player.club_name || player.city} • ${player.pos_title}`}
          </Text>
          <Text style={styles.posCap}>{player.pos_code}</Text>
        </View>

        <View style={styles.proRow}>
          <Text style={styles.availablePill} numberOfLines={1}>
            {isFreeAgent
              ? player.market_value?.trim() || player.pos_title || 'لاعب'
              : player.club_name || 'لاعب'}
          </Text>
          <View style={styles.ratingRing}>
            <Text style={styles.ratingText}>{Number(player.match_rating ?? 6.0).toFixed(1)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.bottomGlowBar} />
    </TouchableOpacity>
  );
});

const keyById = (item: Player) => item.id;

export function PlayersScreen({ onOpenPlayer }: { onOpenPlayer: (id: string) => void }) {
  const { gutter, cardGap, twoColWidth, contentWidth, isTablet } = useResponsive();
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['players', 'all'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getPlayers(signal);
      void writeCachedQuery('players:all', res);
      return res;
    },
    staleTime: 60_000
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.players ?? []).filter((p) => {
      if (!q) return true;
      return (
        (p.name_ar ?? '').toLowerCase().includes(q) ||
        (p.city ?? '').toLowerCase().includes(q) ||
        (p.pos_title ?? '').toLowerCase().includes(q) ||
        (p.pos_code ?? '').toLowerCase().includes(q) ||
        (p.club_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [data?.players, search]);

  const mediaHeight = Math.round(twoColWidth * 1.02);

  const renderPlayer = useCallback<ListRenderItem<Player>>(
    ({ item }) => (
      <PlayerGridCard
        player={item}
        cardWidth={twoColWidth}
        mediaHeight={mediaHeight}
        onPress={onOpenPlayer}
      />
    ),
    [twoColWidth, mediaHeight, onOpenPlayer]
  );

  if (isLoading && !data) {
    return <PlayersSkeleton />;
  }

  return (
    <View style={[styles.screen, isTablet && { width: contentWidth, alignSelf: 'center' }]}>
      <SectionTitle
        title="الانتقالات"
        badgeText={filtered.length > 0 ? `${filtered.length} لاعب` : undefined}
      />
      <SearchBox
        value={search}
        onChangeText={setSearch}
        placeholder="ابحث في سوق الانتقالات بالاسم أو المركز..."
      />

      {isError && !data ? (
        <ErrorRetryState
          message={error instanceof Error ? error.message : undefined}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={keyById}
          numColumns={2}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: cardGap }}
          contentContainerStyle={{
            paddingHorizontal: gutter,
            paddingTop: 6,
            paddingBottom: 24,
            gap: cardGap,
            flexGrow: 1
          }}
          ListEmptyComponent={
            <EmptyState
              message={
                search.trim()
                  ? 'لا يوجد لاعبون مطابقون لبحثك'
                  : 'لا يوجد لاعبون مشتركين في سوق الانتقالات حالياً'
              }
            />
          }
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          refreshControl={buildRefreshControl(isRefetching, refetch)}
          renderItem={renderPlayer}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  proCard: {
    backgroundColor: '#070a08',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 20,
    overflow: 'hidden'
  },
  proMedia: {
    width: '100%',
    position: 'relative',
    backgroundColor: '#060c08'
  },
  mediaGlow: {
    position: 'absolute',
    top: '12%',
    alignSelf: 'center',
    width: '78%',
    height: '78%',
    borderRadius: 99,
    backgroundColor: 'rgba(148, 203, 37, 0.14)'
  },
  fullImg: { width: '100%', height: '100%' },
  mediaBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 30,
    backgroundColor: 'rgba(7, 10, 8, 0.56)'
  },
  shirtBadge: {
    position: 'absolute',
    top: 9,
    end: 9,
    minWidth: 26,
    height: 26,
    paddingHorizontal: 6,
    borderRadius: 13,
    backgroundColor: 'rgba(11, 14, 11, 0.78)',
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  shirtBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.lime
  },
  proBody: { padding: 11, paddingTop: 8, gap: 7 },
  proRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  proName: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain, flex: 1, lineHeight: 18 },
  mutedTiny: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted, flex: 1 },
  posCap: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
    backgroundColor: 'rgba(0,0,0,0.45)',
    color: COLORS.textMain,
    fontSize: 9.5,
    fontWeight: '900',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  availablePill: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.lime,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 4,
    overflow: 'hidden'
  },
  ratingRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.lime,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  ratingText: { fontSize: 11.5, fontWeight: '900', color: COLORS.textMain },
  bottomGlowBar: {
    height: 2.5,
    width: '62%',
    alignSelf: 'center',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: COLORS.lime
  }
});
