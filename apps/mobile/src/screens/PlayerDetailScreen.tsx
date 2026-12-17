import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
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

function ExpandIcon({ size = 14, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="15 3 21 3 21 9" />
      <Polyline points="9 21 3 21 3 15" />
      <Line x1="21" y1="3" x2="14" y2="10" />
      <Line x1="3" y1="21" x2="10" y2="14" />
    </Svg>
  );
}

function CloseIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round">
      <Line x1="18" y1="6" x2="6" y2="18" />
      <Line x1="6" y1="6" x2="18" y2="18" />
    </Svg>
  );
}

function GalleryNavArrow({ direction, color = '#FFFFFF' }: { direction: 'prev' | 'next'; color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      {direction === 'next' ? <Polyline points="15 18 9 12 15 6" /> : <Polyline points="9 18 15 12 9 6" />}
    </Svg>
  );
}

function PhotoFrameIcon({ size = 16, color = COLORS.lime }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x="3" y="3" width="18" height="18" rx="3" />
      <Circle cx="8.5" cy="8.5" r="1.5" fill={color} />
      <Polyline points="21 15 16 10 5 21" />
    </Svg>
  );
}

function SectionHeading({
  title,
  countText
}: {
  title: string;
  countText?: string;
}) {
  return (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.sectionTitleGroup}>
        <View style={styles.sectionAccentDot} />
        <Text style={styles.sectionHeader}>{title}</Text>
      </View>
      {countText ? (
        <View style={styles.sectionCountPill}>
          <Text style={styles.sectionCountText}>{countText}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function PlayerDetailScreen({ playerId }: { playerId: string }) {
  const { gutter, scale, fontScale, contentWidth, isTablet } = useResponsive();
  const queryClient = useQueryClient();
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [stageLoading, setStageLoading] = useState(false);
  const [stageError, setStageError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setGalleryIdx(0);
    setStageError(false);
    setLightboxOpen(false);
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
  const avatarSize = scale(92);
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

  const rawGallery = Array.isArray(p.gallery_urls) ? p.gallery_urls : [];
  const galleryPhotos = Array.from(
    new Set(
      rawGallery
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim())
        .filter((u) => /^(https?:\/\/|data:image\/)/i.test(u))
    )
  );
  const safeGalleryIdx = Math.min(galleryIdx, Math.max(0, galleryPhotos.length - 1));
  const activePhotoUrl = galleryPhotos[safeGalleryIdx] ?? null;

  const selectPhoto = (nextIdx: number) => {
    if (galleryPhotos.length === 0) return;
    const bounded = (nextIdx + galleryPhotos.length) % galleryPhotos.length;
    setGalleryIdx(bounded);
    setStageError(false);
  };

  const specItems = [
    { label: 'العمر', value: p.age },
    { label: 'الطول', value: p.height },
    { label: 'المركز', value: p.pos_title },
    { label: 'القدم', value: p.preferred_foot },
    { label: 'المحافظة', value: p.city },
    { label: 'البلد', value: p.country }
  ].filter((item) => Boolean(item.value && String(item.value).trim()));

  const kpiCards = [
    { label: 'معدل التهديف', value: `${goalsPerMatch} / م`, highlight: true },
    { label: 'معدل الصناعة', value: `${assistsPerMatch} / م`, highlight: false },
    { label: 'المساهمات', value: `${totalContrib} (${contribPerMatch}/م)`, highlight: false },
    { label: 'المشاركات', value: `${p.matches_played} مباراة`, highlight: false }
  ];

  const heroGalleryHeight = Math.min(scale(232), 290);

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
        {/* Clean Centered Editorial Hero */}
        <View style={[styles.heroCard, { marginHorizontal: gutter, marginTop: 12 }]}>
          <View style={styles.heroTopBadges}>
            {isFreeAgent ? (
              <View style={styles.availableBadge}>
                <View style={styles.availableDot} />
                <Text style={styles.availableBadgeText}>متاح للتعاقد • الانتقالات</Text>
              </View>
            ) : (
              <View style={styles.clubStatusBadge}>
                <Text style={styles.clubStatusText} numberOfLines={1}>
                  {p.club_name || 'نادٍ بالدوري'} • #{p.shirt_number}
                </Text>
              </View>
            )}

            <View style={styles.ratingChip}>
              <Text style={styles.ratingChipValue}>{rating10.toFixed(1)}</Text>
              <Text style={styles.ratingChipMax}>/10</Text>
            </View>
          </View>

          <View style={styles.heroIdentity}>
            <View
              style={[
                styles.avatarFrame,
                { width: avatarSize + 8, height: avatarSize + 8, borderRadius: (avatarSize + 8) / 2 }
              ]}
            >
              <Image
                source={resolvePlayerPortrait(p.portrait_key, p.portrait_url)}
                style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }}
                resizeMode="cover"
                fadeDuration={120}
              />
            </View>

            <View style={styles.nameRow}>
              <Text style={[styles.playerName, { fontSize: fontScale(20) }]} numberOfLines={1}>
                {p.name_ar}
              </Text>
              <VerifiedCheckSvg size={16} />
            </View>

            <Text style={styles.heroSubtitle} numberOfLines={1}>
              {p.pos_title} ({p.pos_code}) • {p.city}
              {!isFreeAgent && p.market_value ? ` • ${p.market_value}` : ''}
            </Text>
          </View>

          {/* Integrated Minimal 4-Stat Divider Bar */}
          <View style={styles.heroStatsStrip}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatNum}>{p.matches_played}</Text>
              <Text style={styles.heroStatLabel}>المباريات</Text>
            </View>
            <View style={styles.statHairline} />
            <View style={styles.heroStatItem}>
              <Text style={[styles.heroStatNum, { color: COLORS.lime }]}>{p.goals}</Text>
              <Text style={styles.heroStatLabel}>الأهداف</Text>
            </View>
            <View style={styles.statHairline} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatNum}>{p.assists}</Text>
              <Text style={styles.heroStatLabel}>الأسيست</Text>
            </View>
            <View style={styles.statHairline} />
            <View style={styles.heroStatItem}>
              <Text style={[styles.heroStatNum, { color: COLORS.lime }]}>{rating10.toFixed(1)}</Text>
              <Text style={styles.heroStatLabel}>التقييم</Text>
            </View>
          </View>
        </View>

        <View style={[styles.sectionsStack, { paddingHorizontal: gutter }]}>
          {/* Direct WhatsApp CTA - Calm Dark Emerald Surface */}
          {isFreeAgent && waUrl ? (
            <TouchableOpacity
              activeOpacity={0.84}
              style={styles.whatsappCard}
              onPress={() => {
                void Linking.openURL(waUrl).catch(() => {});
              }}
            >
              <View style={styles.whatsappIconCircle}>
                <WhatsAppSvg size={19} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.whatsappTitle}>تواصل مباشر عبر واتساب</Text>
                <Text style={styles.whatsappSub} numberOfLines={1}>
                  مراسلة اللاعب للتعاقد • {p.contact_phone}
                </Text>
              </View>
              <View style={styles.whatsappBtnPill}>
                <Text style={styles.whatsappBtnText}>مراسلة</Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* Prominent Photo Gallery Showcase */}
          {galleryPhotos.length > 0 && activePhotoUrl ? (
            <View style={styles.sectionBlock}>
              <SectionHeading
                title="معرض صور اللاعب"
                countText={`${galleryPhotos.length} ${galleryPhotos.length === 1 ? 'صورة' : 'صور'}`}
              />

              <View style={styles.galleryCard}>
                <View style={[styles.galleryStageWrap, { height: heroGalleryHeight }]}>
                  {stageError ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => {
                        setStageError(false);
                        setReloadNonce((n) => n + 1);
                      }}
                      style={styles.galleryErrorBox}
                    >
                      <PhotoFrameIcon size={24} color={COLORS.textMuted} />
                      <Text style={styles.galleryErrorText}>تعذر تحميل الصورة • اضغط لإعادة المحاولة</Text>
                    </TouchableOpacity>
                  ) : (
                    <Pressable
                      onPress={() => setLightboxOpen(true)}
                      style={StyleSheet.absoluteFill}
                      accessibilityLabel="تكبير صورة اللاعب"
                    >
                      <Image
                        key={`${activePhotoUrl}-${reloadNonce}`}
                        source={{ uri: activePhotoUrl }}
                        style={styles.galleryStageImg}
                        resizeMode="cover"
                        fadeDuration={140}
                        onLoadStart={() => setStageLoading(true)}
                        onLoadEnd={() => setStageLoading(false)}
                        onError={() => {
                          setStageLoading(false);
                          setStageError(true);
                        }}
                      />
                    </Pressable>
                  )}

                  {stageLoading && !stageError ? (
                    <View style={styles.galleryLoaderOverlay} pointerEvents="none">
                      <ActivityIndicator size="small" color={COLORS.lime} />
                    </View>
                  ) : null}

                  <View style={styles.galleryTopOverlay} pointerEvents="box-none">
                    <View style={styles.galleryOverlayPill}>
                      <Text style={styles.galleryCounterText}>
                        {safeGalleryIdx + 1} / {galleryPhotos.length}
                      </Text>
                    </View>

                    {!stageError ? (
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setLightboxOpen(true)}
                        style={styles.galleryOverlayPill}
                      >
                        <ExpandIcon size={12} color="#FFFFFF" />
                        <Text style={styles.galleryOverlayHint}>تكبير</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {galleryPhotos.length > 1 ? (
                    <View style={styles.galleryStageArrows} pointerEvents="box-none">
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => selectPhoto(safeGalleryIdx - 1)}
                        style={styles.stageArrowBtn}
                        accessibilityLabel="الصورة السابقة"
                      >
                        <GalleryNavArrow direction="prev" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => selectPhoto(safeGalleryIdx + 1)}
                        style={styles.stageArrowBtn}
                        accessibilityLabel="الصورة التالية"
                      >
                        <GalleryNavArrow direction="next" />
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>

                {galleryPhotos.length > 1 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.galleryThumbsRow}
                  >
                    {galleryPhotos.map((uri, idx) => {
                      const active = idx === safeGalleryIdx;
                      return (
                        <TouchableOpacity
                          key={`${uri}-${idx}`}
                          activeOpacity={0.85}
                          onPress={() => selectPhoto(idx)}
                          style={[
                            styles.galleryThumbBtn,
                            active ? styles.galleryThumbActive : styles.galleryThumbIdle
                          ]}
                        >
                          <Image source={{ uri }} style={styles.galleryThumbImg} resizeMode="cover" />
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Highlight Videos */}
          {videos.length > 0 ? (
            <View style={styles.sectionBlock}>
              <SectionHeading
                title="فيديوهات المهارات والأهداف"
                countText={`${videos.length} فيديو`}
              />
              <View style={{ gap: 10 }}>
                {videos.map((v, idx) => {
                  const ytId = extractYouTubeId(v.url);
                  return (
                    <TouchableOpacity
                      key={v.id || `${v.url}-${idx}`}
                      activeOpacity={0.86}
                      style={styles.videoCard}
                      onPress={() => {
                        void Linking.openURL(v.url).catch(() => {});
                      }}
                    >
                      <View style={styles.videoStage}>
                        {ytId ? (
                          <Image
                            source={{ uri: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` }}
                            style={styles.videoThumb}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.videoFallbackBg}>
                            <Text style={styles.videoFallbackTag}>FOOT7 HIGHLIGHTS</Text>
                          </View>
                        )}
                        <View style={styles.videoScrim}>
                          <View style={styles.playRing}>
                            <Svg width={20} height={20} viewBox="0 0 24 24" fill={COLORS.lime}>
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
                          <Text style={styles.mutedSmall}>
                            {ytId ? 'YouTube • اضغط للمشاهدة' : 'فيديو مهارات • اضغط للتشغيل'}
                          </Text>
                        </View>
                        <Text style={styles.videoPlayPill}>تشغيل</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Technical Bio Specs Card */}
          <View style={styles.sectionBlock}>
            <SectionHeading title="البيانات الشخصية" />
            <View style={styles.specsGrid}>
              {specItems.map((m) => (
                <View key={m.label} style={styles.specTile}>
                  <Text style={styles.specLabel}>{m.label}</Text>
                  <Text style={styles.specValue} numberOfLines={1}>
                    {m.value}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Clean Performance & Rating Card */}
          <View style={styles.sectionBlock}>
            <SectionHeading title="مؤشر الأداء والفاعلية" />
            <View style={styles.surfaceCard}>
              <View style={styles.ratingSummaryRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.ratingScoreRow}>
                    <Text style={styles.ratingScoreBig}>{rating10.toFixed(1)}</Text>
                    <Text style={styles.ratingScoreOut}>/ 10</Text>
                  </View>
                  <Text style={styles.mutedTiny}>
                    تقييم موضوعي حسب الأهداف والأسيست والمشاركات
                  </Text>
                </View>
                <View style={styles.tierBadge}>
                  <Text style={styles.tierBadgeText}>{getTierText(rating10)}</Text>
                </View>
              </View>

              <View style={styles.mainTrack}>
                <View style={[styles.mainTrackFill, { width: `${rating10 * 10}%` }]} />
              </View>

              <View style={styles.kpiMiniGrid}>
                {kpiCards.map((item) => (
                  <View key={item.label} style={styles.kpiMiniTile}>
                    <Text style={styles.specLabel}>{item.label}</Text>
                    <Text
                      style={[
                        styles.kpiMiniVal,
                        item.highlight && { color: COLORS.lime }
                      ]}
                    >
                      {item.value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Previous Clubs */}
          {Array.isArray(p.previous_clubs) && p.previous_clubs.length > 0 ? (
            <View style={styles.sectionBlock}>
              <SectionHeading title="الأندية السابقة" />
              <View style={styles.surfaceCard}>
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
            </View>
          ) : null}

          {/* Player Bio */}
          {p.bio?.trim() ? (
            <View style={styles.sectionBlock}>
              <SectionHeading title="نبذة عن اللاعب" />
              <View style={styles.surfaceCard}>
                <Text style={styles.bioText}>{p.bio}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Fullscreen Photo Gallery Lightbox */}
      <Modal
        visible={lightboxOpen && Boolean(activePhotoUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxOpen(false)}
      >
        <SafeAreaView style={styles.lightboxBackdrop} edges={['top', 'bottom']}>
          <View style={styles.lightboxHeader}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setLightboxOpen(false)}
              style={styles.lightboxCloseBtn}
              accessibilityLabel="إغلاق المعرض"
            >
              <CloseIcon size={20} />
            </TouchableOpacity>
            <Text style={styles.lightboxTitle}>
              {safeGalleryIdx + 1} / {galleryPhotos.length} • {p.name_ar}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          <Pressable style={styles.lightboxCanvas} onPress={() => setLightboxOpen(false)}>
            {activePhotoUrl ? (
              <Image
                source={{ uri: activePhotoUrl }}
                style={styles.lightboxImage}
                resizeMode="contain"
              />
            ) : null}
          </Pressable>

          {galleryPhotos.length > 1 ? (
            <View style={styles.lightboxFooter}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => selectPhoto(safeGalleryIdx - 1)}
                style={styles.lightboxNavBtn}
              >
                <Text style={styles.lightboxNavText}>السابق</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => selectPhoto(safeGalleryIdx + 1)}
                style={styles.lightboxNavBtn}
              >
                <Text style={styles.lightboxNavText}>التالي</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  scrollContent: { paddingBottom: 34 },

  heroCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 22,
    paddingTop: 14,
    paddingHorizontal: 14,
    overflow: 'hidden'
  },
  heroTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  availableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 99,
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.3)'
  },
  availableDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80'
  },
  availableBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#4ade80'
  },
  clubStatusBadge: {
    maxWidth: '72%',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle
  },
  clubStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textSecondary
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 99,
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder
  },
  ratingChipValue: { fontSize: 13.5, fontWeight: '900', color: COLORS.lime },
  ratingChipMax: { fontSize: 10, fontWeight: '700', color: COLORS.textSecondary },

  heroIdentity: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 16
  },
  avatarFrame: {
    borderWidth: 1.5,
    borderColor: COLORS.limeBorder,
    backgroundColor: COLORS.bgSurface2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 11
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6
  },
  playerName: {
    fontWeight: '900',
    color: COLORS.textMain,
    textAlign: 'center'
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center'
  },

  heroStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingVertical: 13,
    marginHorizontal: -14,
    backgroundColor: 'rgba(255,255,255,0.015)'
  },
  heroStatItem: { flex: 1, alignItems: 'center', gap: 2 },
  heroStatNum: { fontSize: 17, fontWeight: '900', color: COLORS.textMain },
  heroStatLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted },
  statHairline: { width: 1, height: 24, backgroundColor: COLORS.borderSubtle },

  sectionsStack: { gap: 18, marginTop: 16 },
  sectionBlock: { gap: 9 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  sectionTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionAccentDot: {
    width: 4,
    height: 15,
    borderRadius: 2,
    backgroundColor: COLORS.lime
  },
  sectionHeader: { fontSize: 14.5, fontWeight: '900', color: COLORS.textMain },
  sectionCountPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.06)'
  },
  sectionCountText: { fontSize: 10.5, fontWeight: '800', color: COLORS.textSecondary },

  whatsappCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#07170e',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.34)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 13
  },
  whatsappIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center'
  },
  whatsappTitle: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  whatsappSub: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginTop: 1 },
  whatsappBtnPill: {
    backgroundColor: '#25D366',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10
  },
  whatsappBtnText: { fontSize: 11.5, fontWeight: '900', color: '#000000' },

  galleryCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 10,
    gap: 10
  },
  galleryStageWrap: {
    width: '100%',
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: COLORS.bgSurface2,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center'
  },
  galleryStageImg: { width: '100%', height: '100%' },
  galleryLoaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 13, 11, 0.45)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  galleryErrorBox: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16
  },
  galleryErrorText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center'
  },
  galleryTopOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  galleryOverlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 99
  },
  galleryCounterText: { fontSize: 11, fontWeight: '900', color: '#FFFFFF' },
  galleryOverlayHint: { fontSize: 10.5, fontWeight: '800', color: '#FFFFFF' },
  galleryStageArrows: {
    position: 'absolute',
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  stageArrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  galleryThumbsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  galleryThumbBtn: {
    width: 66,
    height: 50,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    backgroundColor: COLORS.bgSurface2
  },
  galleryThumbActive: { borderColor: COLORS.lime, opacity: 1 },
  galleryThumbIdle: { borderColor: 'transparent', opacity: 0.52 },
  galleryThumbImg: { width: '100%', height: '100%' },

  videoCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    overflow: 'hidden'
  },
  videoStage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#09100b',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoThumb: { width: '100%', height: '100%' },
  videoFallbackBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0a120d',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14
  },
  videoFallbackTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: 'rgba(255, 255, 255, 0.22)'
  },
  videoScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.34)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  playRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(11, 13, 11, 0.86)',
    borderWidth: 1.5,
    borderColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  videoMeta: {
    padding: 13,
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
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 9,
    overflow: 'hidden'
  },

  specsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  specTile: {
    width: '48.7%',
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 12,
    gap: 3
  },
  specLabel: { fontSize: 10.5, fontWeight: '700', color: COLORS.textMuted },
  specValue: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },

  surfaceCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 15,
    gap: 12
  },
  ratingSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  ratingScoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  ratingScoreBig: { fontSize: 24, fontWeight: '900', color: COLORS.lime },
  ratingScoreOut: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  tierBadge: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99
  },
  tierBadgeText: { fontSize: 11, fontWeight: '900', color: COLORS.lime },
  mainTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    overflow: 'hidden'
  },
  mainTrackFill: { height: '100%', backgroundColor: COLORS.lime, borderRadius: 4 },

  kpiMiniGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  kpiMiniTile: {
    width: '48.5%',
    backgroundColor: 'rgba(255, 255, 255, 0.025)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 11,
    gap: 3
  },
  kpiMiniVal: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },

  prevClubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3
  },
  prevClubDivider: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 11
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
  prevClubBadge: { fontSize: 11, fontWeight: '900', color: COLORS.lime },
  prevClubPeriod: {
    fontSize: 10.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden'
  },
  bioText: {
    fontSize: 13,
    lineHeight: 22,
    color: COLORS.textSecondary,
    textAlign: 'right'
  },
  boldWhite: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  mutedSmall: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  mutedTiny: { fontSize: 10, fontWeight: '700', color: COLORS.textMuted },

  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.96)',
    justifyContent: 'space-between',
    paddingVertical: 28,
    paddingHorizontal: 16
  },
  lightboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  lightboxCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  lightboxTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF'
  },
  lightboxCanvas: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 14
  },
  lightboxImage: {
    width: '100%',
    height: '100%'
  },
  lightboxFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14
  },
  lightboxNavBtn: {
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)'
  },
  lightboxNavText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF'
  }
});
