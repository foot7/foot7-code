import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { VideoView, useVideoPlayer } from 'expo-video';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PlayerDetailSkeleton } from '../components/SkeletonLoaders';
import { VerifiedCheckSvg } from '../components/SvgIcons';
import { buildRefreshControl, ErrorRetryState } from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { resolvePlayerPortrait } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { Player } from '../types';

function getTierText(rating: number): string {
  if (rating >= 8.5) return 'أداء استثنائي';
  if (rating >= 7.5) return 'ممتاز';
  if (rating >= 6.5) return 'جيد جداً';
  return 'تقييم أساسي';
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function buildWhatsAppUrl(phone: string | null | undefined, playerName: string): string | null {
  if (!phone) return null;
  const normalizedDigits = phone
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '')
    .replace(/^00/, '');
  if (!normalizedDigits) return null;
  let intl = normalizedDigits;
  if (intl.startsWith('0') && intl.length === 11) {
    intl = `2${intl}`;
  } else if (intl.startsWith('1') && intl.length === 10) {
    intl = `20${intl}`;
  }
  if (intl.length < 8) return null;
  const msg = `مرحباً ${playerName}، شاهدت ملفك في انتقالات دوري FOOT7 وأرغب في التواصل معك بخصوص التعاقد.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
}

function WhatsAppSvg({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="#000000">
      <Path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.31h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.84 9.84 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.88-9.88 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </Svg>
  );
}

function InlineExoStage({
  url,
  title,
  autoPlay,
  posterUri
}: {
  url: string;
  title: string;
  autoPlay: boolean;
  posterUri: string | null;
}) {
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [hasError, setHasError] = useState(false);

  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    if (autoPlay) {
      p.play();
    }
  });

  useEffect(() => {
    const playSub = player.addListener('playingChange', ({ isPlaying: nextPlaying }) => {
      setIsPlaying(nextPlaying);
    });
    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') {
        setHasError(true);
      } else if (status === 'readyToPlay') {
        setHasError(false);
      }
    });
    return () => {
      playSub.remove();
      statusSub.remove();
    };
  }, [player]);

  const togglePlay = () => {
    if (player.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  return (
    <View style={styles.videoCard}>
      <View style={styles.videoStage}>
        {hasError ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              void Linking.openURL(url).catch(() => {});
            }}
            style={styles.videoErrorOverlay}
          >
            <View style={styles.playCircle}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                <Path d="M8 5.5v13l11-6.5-11-6.5z" />
              </Svg>
            </View>
            <Text style={styles.mutedSmall}>اضغط لفتح الفيديو خارجياً</Text>
          </TouchableOpacity>
        ) : (
          <>
            <VideoView
              player={player}
              style={styles.videoThumb}
              contentFit="contain"
              nativeControls
              surfaceType="textureView"
              fullscreenOptions={{ enable: true }}
              useExoShutter={false}
              onFirstFrameRender={() => setFirstFrameReady(true)}
            />
            {!firstFrameReady ? (
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={togglePlay}
                style={styles.videoPosterCover}
              >
                {posterUri ? (
                  <Image source={{ uri: posterUri }} style={styles.videoThumb} resizeMode="cover" />
                ) : null}
                <View style={styles.videoScrim}>
                  {posterUri ? (
                    <View style={styles.playCircle}>
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                        <Path d="M8 5.5v13l11-6.5-11-6.5z" />
                      </Svg>
                    </View>
                  ) : (
                    <ActivityIndicator size="small" color={COLORS.lime} />
                  )}
                </View>
              </TouchableOpacity>
            ) : null}
          </>
        )}
      </View>

      <TouchableOpacity activeOpacity={0.82} style={styles.videoMeta} onPress={togglePlay}>
        <View style={{ flex: 1 }}>
          <Text style={styles.boldWhite} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.limeSmall}>
            {isPlaying ? 'جاري التشغيل • اضغط للتحكم أو التكبير' : 'فيديو مهارات • اضغط للتشغيل داخل البروفايل'}
          </Text>
        </View>
        <Text style={styles.videoPlayPill}>{isPlaying ? 'إيقاف' : 'تشغيل'}</Text>
      </TouchableOpacity>
    </View>
  );
}

function DirectVideoCard({
  video,
  autoMountPlayer
}: {
  video: { id: string; title: string; url: string };
  autoMountPlayer: boolean;
}) {
  const [thumbUri, setThumbUri] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setThumbUri(null);
    setThumbFailed(false);
    setActivated(false);

    getThumbnailAsync(video.url, { time: 500, quality: 0.78 })
      .then((res) => {
        if (!cancelled && res?.uri) {
          setThumbUri(res.uri);
        } else if (!cancelled) {
          setThumbFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setThumbFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [video.url]);

  if (autoMountPlayer || activated || thumbFailed) {
    return (
      <InlineExoStage
        url={video.url}
        title={video.title}
        autoPlay={activated}
        posterUri={thumbUri}
      />
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={styles.videoCard}
      onPress={() => setActivated(true)}
    >
      <View style={styles.videoStage}>
        {thumbUri ? (
          <Image source={{ uri: thumbUri }} style={styles.videoThumb} resizeMode="cover" />
        ) : null}
        <View style={styles.videoScrim}>
          {thumbUri ? (
            <View style={styles.playCircle}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                <Path d="M8 5.5v13l11-6.5-11-6.5z" />
              </Svg>
            </View>
          ) : (
            <ActivityIndicator size="small" color={COLORS.lime} />
          )}
        </View>
      </View>
      <View style={styles.videoMeta}>
        <View style={{ flex: 1 }}>
          <Text style={styles.boldWhite} numberOfLines={1}>
            {video.title}
          </Text>
          <Text style={styles.limeSmall}>فيديو مهارات • اضغط للتشغيل داخل البروفايل</Text>
        </View>
        <Text style={styles.videoPlayPill}>تشغيل</Text>
      </View>
    </TouchableOpacity>
  );
}

export function PlayerDetailScreen({ playerId }: { playerId: string }) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();
  const queryClient = useQueryClient();
  const [galleryIdx, setGalleryIdx] = useState(0);

  useEffect(() => {
    setGalleryIdx(0);
  }, [playerId]);

  const cachedListPlayer = useMemo(() => {
    const dir = queryClient.getQueryData<{ players?: Player[] }>(['players', 'all']);
    return dir?.players?.find((item) => item.id === playerId || item.slug === playerId) ?? null;
  }, [queryClient, playerId]);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['player', playerId],
    queryFn: ({ signal }) => foot7Api.getPlayerDetail(playerId, signal),
    placeholderData: cachedListPlayer ? { player: cachedListPlayer } : undefined,
    staleTime: 5_000,
    refetchOnMount: 'always'
  });

  if (isLoading && !data) {
    return <PlayerDetailSkeleton />;
  }

  if (!data?.player) {
    return (
      <ErrorRetryState
        message={isError && error instanceof Error ? error.message : 'تعذر العثور على اللاعب'}
        onRetry={() => refetch()}
      />
    );
  }

  const p = data.player;
  const ringSize = scale(116);
  const avatarSize = ringSize - 8;
  const rating10 = Math.min(10, Math.max(1, Number(p.match_rating ?? 6.0)));
  const totalContrib = p.goals + p.assists;
  const contribPerMatch =
    p.matches_played > 0 ? (totalContrib / p.matches_played).toFixed(2) : totalContrib.toFixed(1);
  const goalsPerMatch =
    p.matches_played > 0 ? (p.goals / p.matches_played).toFixed(2) : p.goals.toFixed(1);
  const assistsPerMatch =
    p.matches_played > 0 ? (p.assists / p.matches_played).toFixed(2) : p.assists.toFixed(1);

  const isFreeAgent = Boolean(p.is_free_agent || !p.club_id);
  const waUrl = isFreeAgent ? buildWhatsAppUrl(p.contact_phone, p.name_ar) : null;
  const videos =
    Array.isArray(p.videos) && p.videos.length > 0
      ? p.videos
      : p.video_url
      ? [{ id: 'v-main', title: p.video_title || 'فيديو مهارات وأهداف', url: p.video_url }]
      : [];
  const galleryPhotos = Array.from(
    new Set(
      (Array.isArray(p.gallery_urls) ? p.gallery_urls : [])
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim())
        .filter((u) => /^(https?:\/\/|data:image\/)/i.test(u))
    )
  );
  const safeGalleryIdx = Math.min(galleryIdx, Math.max(0, galleryPhotos.length - 1));

  const metaItems = [
    { label: 'العمر', value: p.age },
    { label: 'الطول', value: p.height },
    { label: 'البلد', value: p.country },
    { label: 'المحافظة', value: p.city },
    { label: 'المركز', value: p.pos_title },
    { label: 'القدم', value: p.preferred_foot },
    ...(p.contact_phone
      ? [{ label: isFreeAgent ? 'رقم الواتساب' : 'التواصل للتعاقد', value: p.contact_phone }]
      : [])
  ];

  const performanceBars = [
    {
      label: 'الأهداف',
      value: `${p.goals} (معدل ${goalsPerMatch}/مباراة)`,
      pct: Math.min(100, Math.round(Number(goalsPerMatch) * 55))
    },
    {
      label: 'الأسيست',
      value: `${p.assists} (معدل ${assistsPerMatch}/مباراة)`,
      pct: Math.min(100, Math.round(Number(assistsPerMatch) * 65))
    },
    {
      label: 'المساهمات',
      value: `${totalContrib} مساهمة (${contribPerMatch}/مباراة)`,
      pct: Math.min(100, Math.round(Number(contribPerMatch) * 45))
    },
    {
      label: 'المشاركة',
      value: `${p.matches_played} مباراة ملعوبة`,
      pct: Math.min(100, p.matches_played * 10)
    }
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isRefetching, refetch)}
    >
      <View style={[styles.playerHero, { padding: gutter }]}>
        <View
          style={[
            styles.avatarRing,
            { width: ringSize, height: ringSize, borderRadius: ringSize / 2 }
          ]}
        >
          <Image
            source={resolvePlayerPortrait(p.portrait_key, p.portrait_url)}
            style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }}
            resizeMode="cover"
            fadeDuration={120}
          />
        </View>

        <View style={{ flex: 1 }}>
          <View style={styles.inlineRow}>
            <Text style={styles.h1} numberOfLines={1}>{p.name_ar}</Text>
            <VerifiedCheckSvg size={15} />
          </View>
          <Text style={styles.limeSmall} numberOfLines={1}>
            {p.pos_title} | {isFreeAgent ? 'متاح للتعاقد • سوق الانتقالات' : p.club_name}
          </Text>
          <View style={styles.badgesRow}>
            {!isFreeAgent ? (
              <View style={styles.goldBadge}>
                <Text style={styles.goldVal}>{p.market_value}</Text>
                <Text style={styles.goldLabel}>القيمة السوقية</Text>
              </View>
            ) : (
              <View style={styles.availableHeroPill}>
                <Text style={styles.availableHeroText}>متاح للتعاقد</Text>
                <Text style={styles.availableHeroSub}>سوق الانتقالات</Text>
              </View>
            )}
            <View style={styles.ratingHeroPill}>
              <Text style={styles.ratingHeroVal}>{rating10.toFixed(1)}</Text>
              <Text style={styles.ratingHeroSub}>من 10</Text>
            </View>
          </View>
          <Text style={styles.mutedSmall}>
            {isFreeAgent
              ? `${p.city} • ${getTierText(rating10)}`
              : `قميص #${p.shirt_number} • ${getTierText(rating10)}`}
          </Text>
        </View>
      </View>

      <View style={[styles.listPad, { paddingHorizontal: gutter }]}>
        {isFreeAgent ? (
          waUrl ? (
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.whatsappBtn}
              onPress={() => {
                void Linking.openURL(waUrl).catch(() => {});
              }}
            >
              <View style={styles.whatsappIconCircle}>
                <WhatsAppSvg size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.whatsappTitle}>تواصل عبر واتساب</Text>
                <Text style={styles.whatsappSub} numberOfLines={1}>
                  مراسلة اللاعب مباشرة للتعاقد • {p.contact_phone}
                </Text>
              </View>
              <Text style={styles.whatsappActionBadge}>مراسلة</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.whatsappDisabledBox}>
              <Text style={styles.mutedSmall}>لم يتم إضافة رقم واتساب للتواصل مع هذا اللاعب بعد</Text>
            </View>
          )
        ) : null}

        <View style={styles.infoGrid}>
          {metaItems.map((m) => (
            <View key={m.label} style={styles.infoCell}>
              <Text style={styles.mutedTiny}>{m.label}</Text>
              <Text style={styles.boldWhite}>{m.value}</Text>
            </View>
          ))}
        </View>

        <View style={styles.statsBar4}>
          <View style={styles.statCol}>
            <Text style={styles.mutedTiny}>المباريات</Text>
            <Text style={styles.statBig}>{p.matches_played}</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.mutedTiny}>الأهداف</Text>
            <Text style={[styles.statBig, { color: COLORS.lime }]}>{p.goals}</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.mutedTiny}>الأسيست</Text>
            <Text style={styles.statBig}>{p.assists}</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={styles.mutedTiny}>التقييم / 10</Text>
            <Text style={[styles.statBig, { color: COLORS.lime }]}>{rating10.toFixed(1)}</Text>
          </View>
        </View>

        <Text style={styles.sectionHeader}>تقييم الأداء والفاعلية (من 10)</Text>
        <View style={styles.boxCard}>
          <View style={styles.ratingHeaderRow}>
            <View>
              <Text style={styles.ratingBig}>
                {rating10.toFixed(1)} <Text style={styles.mutedSmall}>/ 10</Text>
              </Text>
              <Text style={styles.mutedTiny}>
                محسوب من الأهداف ({p.goals}) والأسيست ({p.assists}) والمباريات ({p.matches_played})
              </Text>
            </View>
            <Text style={styles.tierPill}>{getTierText(rating10)}</Text>
          </View>

          <View style={styles.mainTrack}>
            <View style={[styles.mainTrackFill, { width: `${rating10 * 10}%` }]} />
          </View>

          {performanceBars.map((bar) => (
            <View key={bar.label} style={styles.metricRow}>
              <View style={styles.metricLabelRow}>
                <Text style={styles.metricLabel}>{bar.label}</Text>
                <Text style={styles.metricValText}>{bar.value}</Text>
              </View>
              <View style={styles.metricTrack}>
                <View style={[styles.metricFill, { width: `${bar.pct}%` }]} />
              </View>
            </View>
          ))}
        </View>

        {galleryPhotos.length > 0 ? (
          <>
            <Text style={styles.sectionHeader}>
              صور ومعرض اللاعب ({galleryPhotos.length})
            </Text>
            <View style={styles.galleryCard}>
              <Image
                source={{ uri: galleryPhotos[safeGalleryIdx] }}
                style={[styles.galleryStageImg, { height: scale(195) }]}
                resizeMode="cover"
                fadeDuration={120}
              />
              {galleryPhotos.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.galleryThumbsRow}
                >
                  {galleryPhotos.map((uri, idx) => (
                    <TouchableOpacity
                      key={`${uri}-${idx}`}
                      activeOpacity={0.85}
                      onPress={() => setGalleryIdx(idx)}
                      style={[
                        styles.galleryThumbBtn,
                        idx === safeGalleryIdx && styles.galleryThumbActive
                      ]}
                    >
                      <Image source={{ uri }} style={styles.galleryThumbImg} resizeMode="cover" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          </>
        ) : null}

        {videos.length > 0 ? (
          <>
            <Text style={styles.sectionHeader}>
              فيديوهات ومهارات اللاعب ({videos.length})
            </Text>
            <View style={{ gap: 10 }}>
              {videos.map((v, idx) => {
                const ytId = extractYouTubeId(v.url);
                if (!ytId) {
                  return (
                    <DirectVideoCard
                      key={`${p.id}-${v.id || v.url}-${idx}`}
                      video={v}
                      autoMountPlayer={idx === 0}
                    />
                  );
                }
                return (
                  <TouchableOpacity
                    key={v.id || `${v.url}-${idx}`}
                    activeOpacity={0.85}
                    style={styles.videoCard}
                    onPress={() => {
                      void Linking.openURL(v.url).catch(() => {});
                    }}
                  >
                    <View style={styles.videoStage}>
                      <Image
                        source={{ uri: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` }}
                        style={styles.videoThumb}
                        resizeMode="cover"
                      />
                      <View style={styles.videoScrim}>
                        <View style={styles.playCircle}>
                          <Svg width={20} height={20} viewBox="0 0 24 24" fill="#000000">
                            <Path d="M8 5.5v13l11-6.5-11-6.5z" />
                          </Svg>
                        </View>
                      </View>
                    </View>
                    <View style={styles.videoMeta}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.boldWhite} numberOfLines={1}>
                          {v.title}
                        </Text>
                        <Text style={styles.limeSmall}>YouTube • اضغط للمشاهدة</Text>
                      </View>
                      <Text style={styles.videoPlayPill}>تشغيل</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        ) : null}

        {Array.isArray(p.previous_clubs) && p.previous_clubs.length > 0 ? (
          <>
            <Text style={styles.sectionHeader}>الأندية السابقة</Text>
            <View style={styles.boxCard}>
              {p.previous_clubs.map((pc, idx) => (
                <View
                  key={`${pc.club}-${pc.period}-${idx}`}
                  style={[styles.prevClubRow, idx > 0 && styles.prevClubDivider]}
                >
                  <View style={styles.prevClubCrest}>
                    <Text style={styles.prevClubBadge}>
                      {(pc.crest || pc.en || pc.club || 'F7').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.boldWhite} numberOfLines={1}>
                      {pc.club}
                    </Text>
                    {pc.en ? (
                      <Text style={styles.mutedTiny} numberOfLines={1}>
                        {pc.en}
                      </Text>
                    ) : null}
                  </View>
                  {pc.period ? (
                    <Text style={styles.prevClubPeriod}>{pc.period}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        ) : null}

        {p.bio?.trim() ? (
          <>
            <Text style={styles.sectionHeader}>نبذة عن اللاعب</Text>
            <View style={styles.boxCard}>
              <Text style={styles.bioText}>{p.bio}</Text>
            </View>
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingBottom: 28 },
  playerHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle
  },
  avatarRing: {
    borderWidth: 3,
    borderColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  h1: { fontSize: 18, fontWeight: '900', color: COLORS.textMain, flexShrink: 1 },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  mutedTiny: { fontSize: 9.5, fontWeight: '700', color: COLORS.textMuted },
  limeSmall: { fontSize: 11.5, fontWeight: '800', color: COLORS.lime },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 7, marginBottom: 4 },
  goldBadge: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 10,
    backgroundColor: '#b8861d'
  },
  goldVal: { fontSize: 15, fontWeight: '900', color: '#FFFFFF' },
  goldLabel: { fontSize: 9.5, fontWeight: '700', color: 'rgba(255,255,255,0.88)' },
  availableHeroPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.45)',
    justifyContent: 'center'
  },
  availableHeroText: { fontSize: 13, fontWeight: '900', color: '#4ade80' },
  availableHeroSub: { fontSize: 9.5, fontWeight: '700', color: COLORS.textSecondary },
  whatsappBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#25D366',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 13
  },
  whatsappIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.14)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  whatsappTitle: { fontSize: 14, fontWeight: '900', color: '#000000' },
  whatsappSub: { fontSize: 10.5, fontWeight: '700', color: 'rgba(0,0,0,0.75)', marginTop: 1 },
  whatsappActionBadge: {
    backgroundColor: '#000000',
    color: '#25D366',
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    overflow: 'hidden'
  },
  whatsappDisabledBox: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 13,
    alignItems: 'center'
  },
  ratingHeroPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center'
  },
  ratingHeroVal: { fontSize: 16, fontWeight: '900', color: COLORS.lime },
  ratingHeroSub: { fontSize: 9.5, fontWeight: '800', color: COLORS.textMain },
  listPad: { gap: 10, marginTop: 12 },
  infoGrid: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 13,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12
  },
  infoCell: { width: '50%' },
  statsBar4: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    paddingVertical: 12,
    flexDirection: 'row'
  },
  statCol: { flex: 1, alignItems: 'center', gap: 3 },
  statBig: { fontSize: 17, fontWeight: '900', color: COLORS.textMain },
  sectionHeader: { fontSize: 14, fontWeight: '900', color: COLORS.textMain, marginTop: 4 },
  boxCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 14,
    gap: 10
  },
  ratingHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ratingBig: { fontSize: 22, fontWeight: '900', color: COLORS.lime },
  tierPill: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    color: COLORS.lime,
    fontSize: 10.5,
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    overflow: 'hidden'
  },
  mainTrack: {
    height: 8,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden'
  },
  mainTrackFill: { height: '100%', backgroundColor: COLORS.lime, borderRadius: 5 },
  metricRow: { gap: 4 },
  metricLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricLabel: { fontSize: 11.5, fontWeight: '800', color: COLORS.textMain },
  metricValText: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  metricTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden'
  },
  metricFill: { height: '100%', backgroundColor: COLORS.lime, borderRadius: 3 },
  videoCard: {
    backgroundColor: '#070a08',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    overflow: 'hidden'
  },
  videoStage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#050705',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoThumb: {
    width: '100%',
    height: '100%'
  },
  videoPosterCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050705',
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoErrorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#050705',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  videoScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.38)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoMeta: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  videoPlayPill: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    color: COLORS.lime,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    overflow: 'hidden'
  },
  bioText: {
    fontSize: 12,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'right'
  },
  prevClubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4
  },
  prevClubDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 10
  },
  prevClubCrest: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  prevClubBadge: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.lime
  },
  prevClubPeriod: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden'
  },
  galleryCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 10,
    gap: 10
  },
  galleryStageImg: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: COLORS.bgSurface2
  },
  galleryThumbsRow: {
    flexDirection: 'row',
    gap: 8
  },
  galleryThumbBtn: {
    width: 64,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: COLORS.bgSurface2
  },
  galleryThumbActive: {
    borderColor: COLORS.lime
  },
  galleryThumbImg: {
    width: '100%',
    height: '100%'
  }
});
