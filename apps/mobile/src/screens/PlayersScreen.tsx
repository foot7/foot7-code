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
  SearchBox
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
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.proCard, { width: cardWidth }]}
      onPress={() => onPress(player.id)}
    >
      <View style={[styles.proMedia, { height: mediaHeight }]}>
        <Image
          source={resolvePlayerPortrait(player.portrait_key, player.portrait_url)}
          style={styles.fullImg}
          resizeMode="cover"
          fadeDuration={120}
        />
        <Text style={styles.shirtTag}>
          {player.is_free_agent || !player.club_id ? 'متاح للتعاقد' : player.shirt_number}
        </Text>
      </View>

      <View style={styles.proBody}>
        <View style={styles.proRow}>
          <Text style={styles.proName} numberOfLines={1}>
            {player.name_ar}
          </Text>
          <VerifiedShieldSvg size={17} />
        </View>

        <View style={styles.proRow}>
          <Text style={styles.mutedTiny} numberOfLines={1}>
            {player.is_free_agent || !player.club_id
              ? `${player.city} • ${player.pos_title}`
              : `${player.club_name || player.city} • ${player.pos_title}`}
          </Text>
          <Text style={styles.posCap}>{player.pos_code}</Text>
        </View>

        <View style={styles.proRow}>
          <Text style={styles.limePrice}>{player.market_value}</Text>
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
  const { gutter, cardGap, twoColWidth, scale, contentWidth, isTablet } = useResponsive();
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

  const mediaHeight = scale(126);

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
    backgroundColor: '#080b09',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 18,
    overflow: 'hidden'
  },
  proMedia: { width: '100%', position: 'relative' },
  fullImg: { width: '100%', height: '100%' },
  shirtTag: {
    position: 'absolute',
    top: 8,
    start: 8,
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.lime,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    backgroundColor: 'rgba(0,0,0,0.68)',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden'
  },
  proBody: { padding: 10, gap: 6 },
  proRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  proName: { fontSize: 13, fontWeight: '900', color: COLORS.textMain, flex: 1 },
  mutedTiny: { fontSize: 9.5, fontWeight: '700', color: COLORS.textMuted, flex: 1 },
  posCap: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    color: COLORS.textMain,
    fontSize: 9.5,
    fontWeight: '800',
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 2
  },
  limePrice: { fontSize: 13.5, fontWeight: '900', color: COLORS.lime },
  ratingRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  ratingText: { fontSize: 11, fontWeight: '900', color: COLORS.textMain },
  bottomGlowBar: { height: 2, marginHorizontal: '18%', backgroundColor: COLORS.lime }
});
