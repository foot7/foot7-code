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
import Svg, { Path } from 'react-native-svg';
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
        <View style={styles.heartBadge}>
          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.1 4.5 11.4 5.3 12 6.4C12.6 5.3 13.9 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z"
              stroke={COLORS.lime}
              strokeWidth={1.8}
              fill="none"
            />
          </Svg>
        </View>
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
              ? player.market_value?.trim() || 'متاح للتعاقد'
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

  const mediaHeight = scale(148);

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
        badgeText={filtered.length > 0 ? `${filtered.length} متاح للتعاقد` : 'سوق الانتقالات'}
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
    height: 36,
    backgroundColor: 'rgba(7, 10, 8, 0.62)'
  },
  heartBadge: {
    position: 'absolute',
    top: 9,
    end: 9,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center'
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
