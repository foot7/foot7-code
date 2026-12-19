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
import {
  ChevronLeftIcon,
  CrestEmblemSvg,
  TrendUpIcon,
  TrophyIcon,
  VerifiedCheckSvg
} from '../components/SvgIcons';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  HeroSpotlightBackdrop,
  InlineSectionHead
} from '../components/UiPrimitives';
import { PhotoLightboxModal } from '../components/PhotoLightboxModal';
import { VideoAlbumSection } from '../components/VideoAlbumSection';
import { foot7Api } from '../lib/api';
import { BUNDLED_ASSETS, resolveMediaAsset, resolvePlayerPortrait } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';

const ACHIEVEMENT_THEMES = [
  {
    bg: 'rgba(148, 203, 37, 0.14)',
    border: 'rgba(148, 203, 37, 0.3)',
    icon: '#94CB25'
  },
  {
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.3)',
    icon: '#FBBF24'
  },
  {
    bg: 'rgba(59, 130, 246, 0.14)',
    border: 'rgba(59, 130, 246, 0.3)',
    icon: '#60A5FA'
  }
] as const;

export function ClubDetailScreen({
  clubId,
  onOpenPlayer
}: {
  clubId: string;
  onOpenPlayer: (id: string) => void;
}) {
  const { gutter, cardGap, scale, contentWidth, isTablet } = useResponsive();
  const [subTab, setSubTab] = useState<'about' | 'players' | 'mgmt'>('about');
  const [albumIdx, setAlbumIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setAlbumIdx(0);
    setLightboxOpen(false);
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
  const albumImgs = rawPhotoUrls.map((url) => resolveMediaAsset(undefined, url, 'heroPitch'));
  const safeAlbumIdx = Math.min(albumIdx, Math.max(0, albumImgs.length - 1));
  const crestSize = scale(74);
  const staffCardWidth = Math.floor((contentWidth - gutter * 2 - cardGap * 2) / 3);
  const rankDisplay = `${club.rank_label || `#${club.rank_order}`} (${club.points} ن)`;
  const presidentPhoto = staff.find(
    (s) => Boolean(s.avatar_url) && (s.name === club.president_name || /رئيس/.test(s.role))
  )?.avatar_url;

  return (
    <>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isRefetching, refetch)}
    >
      <View style={[styles.clubBanner, { padding: gutter }]}>
        <HeroSpotlightBackdrop />

        <View style={styles.inlineRow}>
          <View style={[styles.crestBox, { width: crestSize, height: crestSize }]}>
            {club.crest_url ? (
              <Image
                source={{ uri: club.crest_url }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <CrestEmblemSvg size={Math.round(crestSize * 0.68)} />
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.inlineRow}>
              <Text style={styles.h1} numberOfLines={1}>{club.name_ar}</Text>
              <VerifiedCheckSvg size={15} />
            </View>
            <Text style={styles.mutedSmall} numberOfLines={1}>
              {club.name_en} • {club.city}
            </Text>
          </View>
        </View>

        <View style={styles.clubMeta3}>
          <View style={styles.clubMetaPill}>
            <Text style={styles.metaLabel}>المحافظة</Text>
            <Text style={styles.metaValue} numberOfLines={1}>{club.city}</Text>
          </View>
          <View style={styles.clubMetaPill}>
            <Text style={styles.metaLabel}>التأسيس</Text>
            <Text style={styles.metaValue}>{club.founded_year}</Text>
          </View>
          <View style={styles.clubMetaPill}>
            <Text style={styles.metaLabel}>الترتيب</Text>
            <Text style={styles.metaValue} numberOfLines={1}>{rankDisplay}</Text>
          </View>
        </View>

        <View style={styles.valueBanner}>
          <View style={styles.valueLeftGroup}>
            <View style={styles.valueIconBox}>
              <TrendUpIcon color={COLORS.lime} size={18} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={styles.valueBig} numberOfLines={1}>{club.market_value}</Text>
              <Text style={styles.valueCaption}>القيمة السوقية للنادي</Text>
            </View>
          </View>
          {club.value_growth ? (
            <View style={styles.growthPill}>
              <Text style={styles.growthPillText}>{club.value_growth}</Text>
            </View>
          ) : null}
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
            <Text style={styles.bioText}>
              {club.bio?.trim() || 'نادي مشارك رسمياً في منافسات دوري FOOT7.'}
            </Text>
          </View>

          <InlineSectionHead title="رئيس النادي" />
          <View style={[styles.boxCard, styles.presidentCard]}>
            <Image
              source={presidentPhoto ? { uri: presidentPhoto } : BUNDLED_ASSETS.userAvatar}
              style={styles.personAvatar44}
              resizeMode="cover"
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.boldWhite} numberOfLines={1}>{club.president_name}</Text>
              <Text style={styles.limeSmall} numberOfLines={1}>{club.president_role}</Text>
            </View>
          </View>

          <InlineSectionHead title="الملعب" />
          <View style={[styles.boxCard, styles.stadiumSplitCard]}>
            <View style={styles.stadiumMetaCol}>
              <Text style={styles.stadiumNameLime} numberOfLines={1}>{club.stadium_name}</Text>
              <View style={styles.stadiumStatRow}>
                <Text style={styles.mutedTiny}>السعة</Text>
                <Text style={styles.stadiumStatVal}>{club.stadium_capacity}</Text>
              </View>
              <View style={styles.stadiumStatRow}>
                <Text style={styles.mutedTiny}>الأرضية</Text>
                <Text style={styles.stadiumStatVal}>{club.stadium_surface}</Text>
              </View>
              <View style={styles.stadiumStatRow}>
                <Text style={styles.mutedTiny}>الموقع</Text>
                <Text style={styles.stadiumStatVal}>{club.city}، {club.country}</Text>
              </View>
            </View>
            <View style={styles.stadiumImgCol}>
              <Image
                source={resolveMediaAsset(undefined, club.stadium_image_url, 'heroPitch')}
                style={styles.fullImg}
                resizeMode="cover"
              />
            </View>
          </View>

          <InlineSectionHead title="ألبوم صور النادي" />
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
                      onPress={() => {
                        setAlbumIdx(idx);
                        setLightboxOpen(true);
                      }}
                    >
                      <Image source={src} style={styles.fullImg} resizeMode="cover" fadeDuration={100} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setLightboxOpen(true)}
                style={styles.albumPreviewWrap}
              >
                <Image
                  source={albumImgs[safeAlbumIdx]}
                  style={[styles.albumPreview, { height: scale(165) }]}
                  resizeMode="cover"
                  fadeDuration={120}
                />
              </TouchableOpacity>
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
          <InlineSectionHead
            title={`لاعبو ${club.name_ar}`}
            badgeText={`${players.length} / 20`}
          />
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
                <View style={styles.valueChevronRow}>
                  <View style={styles.valueCol}>
                    <Text style={styles.limePrice}>{p.goals} هدف</Text>
                    <Text style={styles.mutedSmall}>{p.market_value}</Text>
                  </View>
                  <ChevronLeftIcon size={15} color={COLORS.textMuted} />
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      ) : null}

      {subTab === 'mgmt' ? (
        <View style={[styles.listPad, { paddingHorizontal: gutter }]}>
          <InlineSectionHead title="مجلس الإدارة والجهاز الفني" />
          {staff.length === 0 ? (
            <EmptyState message="لا توجد بيانات إدارية مضافة حالياً" />
          ) : (
            <View style={[styles.boardGrid, { gap: cardGap }]}>
              {staff.map((m) => (
                <View key={m.id} style={[styles.boardMiniCard, { width: staffCardWidth }]}>
                  {m.avatar_url ? (
                    <Image
                      source={{ uri: m.avatar_url }}
                      style={styles.boardMiniAvatar}
                      resizeMode="cover"
                      fadeDuration={100}
                    />
                  ) : (
                    <View style={styles.boardMiniFallback}>
                      <Text style={styles.staffFallbackText}>
                        {(m.name || 'إ').trim().slice(0, 1)}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.boardMiniName} numberOfLines={1}>{m.name}</Text>
                  <Text style={styles.boardMiniRole} numberOfLines={1}>{m.role}</Text>
                </View>
              ))}
            </View>
          )}

          <InlineSectionHead title="الإنجازات" />
          {achievements.length === 0 ? (
            <EmptyState message="لا توجد إنجازات مسجلة بعد" />
          ) : (
            achievements.map((a, idx) => {
              const palette = ACHIEVEMENT_THEMES[idx % ACHIEVEMENT_THEMES.length];
              return (
                <View key={a.id} style={[styles.boxCard, styles.achievementRowCard]}>
                  <View
                    style={[
                      styles.trophyIconCircle,
                      { backgroundColor: palette.bg, borderColor: palette.border }
                    ]}
                  >
                    <TrophyIcon color={palette.icon} size={19} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.boldWhite}>{a.title}</Text>
                    <Text style={styles.mutedSmall}>موسم {a.season_year}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : null}
    </ScrollView>

    <PhotoLightboxModal
      visible={lightboxOpen}
      photos={albumImgs}
      initialIndex={safeAlbumIdx}
      title={`ألبوم صور ${club.name_ar}`}
      onIndexChange={setAlbumIdx}
      onClose={() => setLightboxOpen(false)}
    />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingBottom: 28 },
  clubBanner: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#090c09',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  crestBox: {
    borderRadius: 18,
    backgroundColor: 'rgba(148, 203, 37, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(148, 203, 37, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h1: { fontSize: 19, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  mutedTiny: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted },
  limeSmall: { fontSize: 11.5, fontWeight: '800', color: COLORS.lime },
  limePrice: { fontSize: 13.5, fontWeight: '900', color: COLORS.lime },

  clubMeta3: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14
  },
  clubMetaPill: {
    flex: 1,
    backgroundColor: 'rgba(18, 22, 18, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 13,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3
  },
  metaLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted },
  metaValue: { fontSize: 12, fontWeight: '900', color: COLORS.textMain, textAlign: 'center' },

  valueBanner: {
    marginTop: 10,
    backgroundColor: 'rgba(148, 203, 37, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.28)',
    borderRadius: 15,
    paddingVertical: 11,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  valueLeftGroup: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  valueIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(148, 203, 37, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.28)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  valueBig: { fontSize: 16.5, fontWeight: '900', color: COLORS.lime },
  valueCaption: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  growthPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(148, 203, 37, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(148, 203, 37, 0.34)'
  },
  growthPillText: { fontSize: 11, fontWeight: '900', color: COLORS.lime },

  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#060806',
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
  bioText: { fontSize: 12.5, lineHeight: 20, color: COLORS.textSecondary, textAlign: 'right' },

  presidentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  personAvatar44: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: COLORS.bgSurface2
  },

  stadiumSplitCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12
  },
  stadiumMetaCol: {
    flex: 1,
    gap: 6
  },
  stadiumNameLime: { fontSize: 13.5, fontWeight: '900', color: COLORS.lime, marginBottom: 2 },
  stadiumStatRow: { gap: 1 },
  stadiumStatVal: { fontSize: 11.5, fontWeight: '800', color: COLORS.textMain },
  stadiumImgCol: {
    width: 132,
    height: 104,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgSurface2
  },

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
  albumPreviewWrap: { width: '100%', borderRadius: 14, overflow: 'hidden' },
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
  valueChevronRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  valueCol: { alignItems: 'flex-end' },

  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },
  boardMiniCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 15,
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4
  },
  boardMiniAvatar: {
    width: 54,
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.bgSurface2,
    marginBottom: 2
  },
  boardMiniFallback: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2
  },
  staffFallbackText: { fontSize: 16, fontWeight: '900', color: COLORS.lime },
  boardMiniName: { fontSize: 12, fontWeight: '900', color: COLORS.textMain, textAlign: 'center' },
  boardMiniRole: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted, textAlign: 'center' },

  achievementRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  trophyIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
