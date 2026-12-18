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
import { ClubsSkeleton } from '../components/SkeletonLoaders';
import {
  ChevronLeftIcon,
  CrestEmblemSvg,
  EgyptFlagSvg,
  MapPinIcon,
  VerifiedCheckSvg
} from '../components/SvgIcons';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  SearchBox,
  SectionTitle
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { Club } from '../types';

const ClubRowCard = React.memo(function ClubRowCard({
  club,
  crestSize,
  onPress
}: {
  club: Club;
  crestSize: number;
  onPress: (id: string) => void;
}) {
  const isEgypt = /مصر|egypt/i.test(club.country ?? '');

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.clubCard}
      onPress={() => onPress(club.id)}
    >
      <View style={styles.clubCardLeft}>
        <View style={styles.crestWrap}>
          <View style={[styles.crestBox, { width: crestSize, height: crestSize }]}>
            {club.crest_url ? (
              <Image
                source={{ uri: club.crest_url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <CrestEmblemSvg size={Math.round(crestSize * 0.7)} />
            )}
          </View>
          <View style={styles.crestCheckBadge}>
            <VerifiedCheckSvg size={14} />
          </View>
        </View>

        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.inlineRow}>
            <Text style={styles.boldWhite} numberOfLines={1}>{club.name_ar}</Text>
            <VerifiedCheckSvg size={13} />
          </View>
          <View style={styles.metaLineRow}>
            <MapPinIcon size={11} color={COLORS.textMuted} />
            <Text style={styles.mutedSmall} numberOfLines={1}>{club.city}</Text>
            <Text style={styles.mutedTiny}>|</Text>
            {isEgypt ? <EgyptFlagSvg size={12} /> : null}
            <Text style={styles.mutedSmall} numberOfLines={1}>{club.country}</Text>
          </View>
          <Text style={styles.mutedSmall}>تأسس عام {club.founded_year}</Text>
        </View>
      </View>

      <View style={styles.valueWrapRow}>
        <View style={styles.valueCol}>
          <Text style={styles.mutedTiny}>القيمة السوقية</Text>
          <Text style={styles.limePrice}>{club.market_value}</Text>
          <Text style={styles.limeTiny}>{club.value_growth} ↗</Text>
        </View>
        <ChevronLeftIcon size={15} color={COLORS.textMuted} />
      </View>
    </TouchableOpacity>
  );
});

const keyById = (c: Club) => c.id;
const ClubSeparator = () => <View style={{ height: 10 }} />;

export function ClubsScreen({ onOpenClub }: { onOpenClub: (id: string) => void }) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['clubs', 'all'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getClubs('all', signal);
      void writeCachedQuery('clubs:all', res);
      return res;
    },
    staleTime: 60_000
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.clubs ?? []).filter((c) => {
      if (!q) return true;
      return (
        (c.name_ar ?? '').toLowerCase().includes(q) ||
        (c.city ?? '').toLowerCase().includes(q)
      );
    });
  }, [data?.clubs, search]);

  const crestSize = scale(72);

  const renderClub = useCallback<ListRenderItem<Club>>(
    ({ item }) => <ClubRowCard club={item} crestSize={crestSize} onPress={onOpenClub} />,
    [crestSize, onOpenClub]
  );

  if (isLoading && !data) {
    return <ClubsSkeleton />;
  }

  return (
    <View style={[styles.screen, isTablet && { width: contentWidth, alignSelf: 'center' }]}>
      <SearchBox value={search} onChangeText={setSearch} placeholder="ابحث عن نادي..." />
      <SectionTitle
        title="الأندية"
        badgeText={filtered.length > 0 ? `${filtered.length}` : undefined}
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
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 4, paddingBottom: 24, flexGrow: 1 }}
          ItemSeparatorComponent={ClubSeparator}
          ListEmptyComponent={<EmptyState message="لا توجد أندية مطابقة لبحثك" />}
          initialNumToRender={7}
          maxToRenderPerBatch={7}
          windowSize={5}
          refreshControl={buildRefreshControl(isRefetching, refetch)}
          renderItem={renderClub}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  clubCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  clubCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  crestWrap: { position: 'relative' },
  crestBox: {
    borderRadius: 16,
    backgroundColor: 'rgba(148, 203, 37, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  crestCheckBadge: {
    position: 'absolute',
    top: -4,
    end: -4,
    backgroundColor: COLORS.bgApp,
    borderRadius: 9
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaLineRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  mutedTiny: { fontSize: 9.5, fontWeight: '700', color: COLORS.textMuted },
  limePrice: { fontSize: 14, fontWeight: '900', color: COLORS.lime },
  limeTiny: { fontSize: 10, fontWeight: '800', color: COLORS.lime },
  valueWrapRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  valueCol: { alignItems: 'flex-end' }
});
