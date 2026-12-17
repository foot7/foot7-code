import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ClubDetailSkeleton } from '../components/SkeletonLoaders';
import { CrestEmblemSvg, VerifiedCheckSvg } from '../components/SvgIcons';
import { buildRefreshControl, EmptyState, ErrorRetryState } from '../components/UiPrimitives';
import { VideoAlbumSection } from '../components/VideoAlbumSection';
import { foot7Api } from '../lib/api';
import { resolveMediaAsset, resolvePlayerPortrait } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';

export function ClubDetailScreen({
  clubId,
  onOpenPlayer
}: {
  clubId: string;
  onOpenPlayer: (id: string) => void;
}) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const [subTab, setSubTab] = useState<'about' | 'players' | 'mgmt'>('about');
  const [albumIdx, setAlbumIdx] = useState(0);

  useEffect(() => {
    setAlbumIdx(0);
    setSubTab('about');
  }, [clubId]);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['club', clubId],
    queryFn: ({ signal }) => foot7Api.getClubDetail(clubId, signal),
    staleTime: 5_000,
    refetchOnMount: 'always'
  });

  if (isLoading && !data) {
    return <ClubDetailSkeleton />;
  }

  if (!data?.club) {
    return (
      <ErrorRetryState
        message={isError && error instanceof Error ? error.message : 'تعذر العثور على النادي'}
        onRetry={() => refetch()}
      />
    );
  }

  const { club, players, staff, achievements, media } = data;
  const mediaUrls = (media ?? [])
    .filter((m) => m.media_type === 'photo' && Boolean(m.media_url))
    .map((m) => m.media_url);
  const clubVideos = (media ?? [])
    .filter((m) => m.media_type === 'video' && Boolean(m.media_url))
    .map((m, idx) => ({
      id: m.id || `club-vid-${idx}`,
      title: m.title?.trim() || `فيديو النادي #${idx + 1}`,
      url: m.media_url
    }));
  const rawPhotoUrls = Array.from(
    new Set([
      ...(club.stadium_image_url ? [club.stadium_image_url] : []),
      ...mediaUrls
    ])
  );
  const remotePhotos = rawPhotoUrls.map((url) => resolveMediaAsset(undefined, url, 'heroPitch'));
  const albumImgs = remotePhotos;
  const safeAlbumIdx = Math.min(albumIdx, Math.max(0, albumImgs.length - 1));
  const crestSize = scale(74);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isRefetching, refetch)}
    >
      <View style={[styles.clubBanner, { padding: gutter }]}>
        <View style={styles.inlineRow}>
          <View style={[styles.crestBox, { width: crestSize, height: crestSize }]}>
            {club.crest_url ? (
              <Image
                source={{ uri: club.crest_url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <CrestEmblemSvg size={Math.round(crestSize * 0.72)} />
            )}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.inlineRow}>
              <Text style={styles.h1} numberOfLines={1}>{club.name_ar}</Text>
              <VerifiedCheckSvg size={15} />
            </View>
            <Text style={styles.mutedSmall} numberOfLines={1}>
              {club.name_en} • {club.city}
            </Text>
            <Text style={styles.limeSmall}>
              القيمة السوقية: {club.market_value} ({club.value_growth})
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.tabRow}>
        {[
          { k: 'about', l: 'نظرة عامة' },
          { k: 'players', l: 'قائمة الفريق' },
          { k: 'mgmt', l: 'الإدارة والإنجازات' }
        ].map((t) => (
          <TouchableOpacity
            key={t.k}
            activeOpacity={0.8}
            style={[styles.subTab, subTab === t.k && styles.subTabActive]}
            onPress={() => setSubTab(t.k as 'about' | 'players' | 'mgmt')}
          >
            <Text style={[styles.subTabText, subTab === t.k && styles.subTabTextActive]}>
              {t.l}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {subTab === 'about' ? (
        <View style={[styles.listPad, { paddingHorizontal: gutter }]}>
          <View style={styles.boxCard}>
            <Text style={styles.boldWhite}>نبذة عن النادي</Text>
            <Text style={styles.bioText}>{club.bio}</Text>
          </View>

          <View style={styles.boxCard}>
            <Text style={styles.boldWhite}>رئيس النادي</Text>
            <Text style={styles.limeSmall}>
              {club.president_name} — {club.president_role}
            </Text>
          </View>

          <View style={styles.boxCard}>
            <Text style={styles.boldWhite}>{club.stadium_name}</Text>
            <Text style={styles.mutedSmall}>
              السعة: {club.stadium_capacity} • الأرضية: {club.stadium_surface}
            </Text>
          </View>

          <Text style={styles.sectionHeader}>ألبوم صور النادي</Text>
          {albumImgs.length === 0 ? (
            <EmptyState message="لا توجد صور مضافة لهذا النادي بعد" />
          ) : (
            <>
              {albumImgs.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.albumRow}
                >
                  {albumImgs.map((src, idx) => (
                    <TouchableOpacity
                      key={idx}
                      activeOpacity={0.85}
                      style={[styles.albumThumb, idx === safeAlbumIdx && styles.albumThumbActive]}
                      onPress={() => setAlbumIdx(idx)}
                    >
                      <Image source={src} style={styles.fullImg} resizeMode="cover" fadeDuration={100} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}
              <Image
                source={albumImgs[safeAlbumIdx]}
                style={[styles.albumPreview, { height: scale(165) }]}
                resizeMode="cover"
                fadeDuration={120}
              />
            </>
          )}

          <VideoAlbumSection
            contextKey={`club-${club.id}`}
            title={`ألبوم فيديوهات النادي${clubVideos.length > 0 ? ` (${clubVideos.length})` : ''}`}
            videos={clubVideos}
            emptyMessage="لا توجد فيديوهات مضافة لهذا النادي بعد"
            subtitleFallback="فيديو النادي • اضغط للتشغيل داخل التطبيق"
          />
        </View>
      ) : null}

      {subTab === 'players' ? (
        <View style={[styles.listPad, { paddingHorizontal: gutter }]}>
          <Text style={styles.sectionHeader}>
            قائمة {club.name_ar} ({players.length} / 20)
          </Text>
          {players.length === 0 ? (
            <EmptyState message="لا يوجد لاعبون مسجلون لهذا النادي حالياً" />
          ) : (
            players.map((p) => (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.85}
                style={styles.playerRowCard}
                onPress={() => onOpenPlayer(p.id)}
              >
                <View style={styles.playerRowLeft}>
                  <Image
                    source={resolvePlayerPortrait(p.portrait_key, p.portrait_url)}
                    style={styles.avatar46}
                    fadeDuration={120}
                  />
                  <View style={{ flex: 1 }}>
                    <View style={styles.inlineRow}>
                      <Text style={styles.boldWhite} numberOfLines={1}>{p.name_ar}</Text>
                      <VerifiedCheckSvg size={13} />
                    </View>
                    <Text style={styles.mutedSmall} numberOfLines={1}>
                      {p.pos_title} • قميص {p.shirt_number}
                    </Text>
                  </View>
                </View>
                <View style={styles.valueCol}>
                  <Text style={styles.limePrice}>{p.goals} هدف</Text>
                  <Text style={styles.mutedSmall}>{p.market_value}</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      ) : null}

      {subTab === 'mgmt' ? (
        <View style={[styles.listPad, { paddingHorizontal: gutter }]}>
          <Text style={styles.sectionHeader}>مجلس الإدارة والجهاز الفني</Text>
          {staff.length === 0 ? (
            <EmptyState message="لا توجد بيانات إدارية مضافة حالياً" />
          ) : (
            staff.map((m) => (
              <View key={m.id} style={[styles.boxCard, styles.staffRowCard]}>
                {m.avatar_url ? (
                  <Image
                    source={{ uri: m.avatar_url }}
                    style={styles.staffAvatar44}
                    resizeMode="cover"
                    fadeDuration={100}
                  />
                ) : (
                  <View style={styles.staffFallback44}>
                    <Text style={styles.staffFallbackText}>
                      {(m.name || 'إ').trim().slice(0, 1)}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.boldWhite} numberOfLines={1}>{m.name}</Text>
                  <Text style={styles.mutedSmall} numberOfLines={1}>{m.role}</Text>
                </View>
              </View>
            ))
          )}

          <Text style={styles.sectionHeader}>الإنجازات</Text>
          {achievements.length === 0 ? (
            <EmptyState message="لا توجد إنجازات مسجلة بعد" />
          ) : (
            achievements.map((a) => (
              <View key={a.id} style={styles.boxCard}>
                <Text style={styles.boldWhite}>{a.title}</Text>
                <Text style={styles.limeSmall}>موسم {a.season_year}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingBottom: 28 },
  clubBanner: {
    backgroundColor: COLORS.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  crestBox: {
    borderRadius: 16,
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  h1: { fontSize: 18, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  limeSmall: { fontSize: 11.5, fontWeight: '800', color: COLORS.lime },
  limePrice: { fontSize: 13.5, fontWeight: '900', color: COLORS.lime },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  subTab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  subTabActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.lime },
  subTabText: { fontSize: 12, fontWeight: '800', color: COLORS.textMuted },
  subTabTextActive: { color: COLORS.lime },
  listPad: { gap: 10, marginTop: 10 },
  boxCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 13,
    gap: 5
  },
  bioText: { fontSize: 12.5, lineHeight: 20, color: COLORS.textSecondary },
  sectionHeader: { fontSize: 14, fontWeight: '900', color: COLORS.textMain, marginTop: 4 },
  albumRow: { flexDirection: 'row', gap: 8 },
  albumThumb: {
    width: 96,
    height: 54,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: COLORS.bgSurface2
  },
  albumThumbActive: { borderColor: COLORS.lime },
  albumPreview: { width: '100%', borderRadius: 14 },
  fullImg: { width: '100%', height: '100%' },
  playerRowCard: {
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
  playerRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar46: { width: 46, height: 46, borderRadius: 12 },
  staffRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11
  },
  staffAvatar44: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgSurface2
  },
  staffFallback44: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  staffFallbackText: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.lime
  },
  valueCol: { alignItems: 'flex-end' }
});
