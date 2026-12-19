import React, { useEffect, useMemo, useRef, type ComponentRef } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { NewsDetailSkeleton } from '../components/SkeletonLoaders';
import { CrestEmblemSvg, VerifiedCheckSvg } from '../components/SvgIcons';
import { buildRefreshControl } from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { formatNewsPublishDate } from '../lib/dates';
import { resolveMediaAsset } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { NewsArticle } from '../types';

export function NewsDetailScreen({
  initialArticle,
  onOpenNews
}: {
  initialArticle: NewsArticle;
  onOpenNews?: (article: NewsArticle) => void;
}) {
  const { gutter, scale, fontScale, contentWidth, isTablet } = useResponsive();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['home'],
    queryFn: ({ signal }) => foot7Api.getHome(signal),
    staleTime: 20_000
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [initialArticle.id]);

  const article = useMemo(
    () => data?.news.find((n) => n.id === initialArticle.id) ?? initialArticle,
    [data?.news, initialArticle]
  );

  const paragraphs = useMemo(() => {
    const raw = (article.full_body || article.excerpt || '').trim();
    if (!raw) return ['لا توجد تفاصيل إضافية لهذا الخبر حالياً.'];
    return raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [article.full_body, article.excerpt]);

  const showExcerpt = useMemo(() => {
    const ex = (article.excerpt ?? '').trim();
    const body = (article.full_body ?? '').trim();
    return Boolean(ex && body && ex !== body);
  }, [article.excerpt, article.full_body]);

  const otherNews = useMemo(
    () => (data?.news ?? []).filter((n) => n.id !== article.id).slice(0, 3),
    [data?.news, article.id]
  );

  if (isLoading && !article.full_body?.trim()) {
    return <NewsDetailSkeleton />;
  }

  const heroHeight = Math.min(scale(220), 320);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={[
        styles.wrap,
        { paddingHorizontal: gutter },
        isTablet && { width: contentWidth, alignSelf: 'center' }
      ]}
      refreshControl={buildRefreshControl(isRefetching, refetch)}
    >
      {isError ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => void refetch()}
          style={styles.refreshWarnBanner}
        >
          <Text style={styles.refreshWarnText}>تعذر تحديث الخبر — اضغط لإعادة المحاولة</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.heroImageWrap}>
        <Image
          source={resolveMediaAsset(article.image_key, article.image_url, 'newsPitch')}
          style={{ width: '100%', height: heroHeight }}
          resizeMode="cover"
          fadeDuration={140}
        />
      </View>

      <View style={styles.headerBlock}>
        <View style={styles.sourceRow}>
          <View style={styles.sourceLeft}>
            <CrestEmblemSvg size={32} />
            <View style={{ flex: 1 }}>
              <View style={styles.inlineRow}>
                <Text style={styles.sourceName} numberOfLines={1}>
                  {article.club_name ?? 'FOOT7 League'}
                </Text>
                <VerifiedCheckSvg size={14} />
              </View>
              <Text style={styles.metaText}>
                {formatNewsPublishDate(article.published_at, article.time_label)}
              </Text>
            </View>
          </View>
          <Text style={styles.badgePill}>{article.badge}</Text>
        </View>

        <Text
          style={[
            styles.headline,
            { fontSize: fontScale(19), lineHeight: Math.round(fontScale(19) * 1.48) }
          ]}
        >
          {article.title}
        </Text>

        <View style={styles.tagsRow}>
          {article.tag ? <Text style={styles.tagText}>{article.tag}</Text> : null}
          {article.views_label && article.views_label !== '1.0 ألف' ? (
            <Text style={styles.metaText}>{article.views_label}</Text>
          ) : null}
        </View>
      </View>

      {showExcerpt ? (
        <View style={styles.excerptBox}>
          <Text
            style={[
              styles.excerptText,
              { fontSize: fontScale(13.5), lineHeight: Math.round(fontScale(13.5) * 1.6) }
            ]}
          >
            {article.excerpt}
          </Text>
        </View>
      ) : null}

      <View style={styles.bodyCard}>
        {paragraphs.map((para, idx) => (
          <Text
            key={`${article.id}-p-${idx}`}
            style={[
              styles.bodyText,
              { fontSize: fontScale(14.5), lineHeight: Math.round(fontScale(14.5) * 1.72) }
            ]}
          >
            {para}
          </Text>
        ))}
      </View>

      {otherNews.length > 0 && onOpenNews ? (
        <View style={styles.moreSection}>
          <View style={styles.moreHead}>
            <View style={styles.accentBar} />
            <Text style={styles.moreTitle}>أخبار أخرى</Text>
          </View>
          {otherNews.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.85}
              style={styles.moreCard}
              onPress={() => onOpenNews(item)}
            >
              <Image
                source={resolveMediaAsset(item.image_key, item.image_url, 'newsPitch')}
                style={styles.moreThumb}
                resizeMode="cover"
                fadeDuration={120}
              />
              <View style={styles.moreInfo}>
                <Text style={styles.moreItemTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <View style={styles.moreMetaRow}>
                  <Text style={styles.moreBadge}>{item.badge}</Text>
                  <Text style={styles.metaText}>
                    {formatNewsPublishDate(item.published_at, item.time_label)}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  wrap: { paddingTop: 14, paddingBottom: 30, gap: 14 },
  refreshWarnBanner: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.38)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  refreshWarnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FBBF24',
    textAlign: 'center'
  },
  heroImageWrap: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle
  },
  headerBlock: {
    gap: 10,
    paddingHorizontal: 2
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  sourceLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sourceName: { fontSize: 13.5, fontWeight: '900', color: COLORS.textMain },
  metaText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  badgePill: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 10.5,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    overflow: 'hidden'
  },
  headline: {
    fontWeight: '900',
    color: COLORS.textMain
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  tagText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.lime
  },
  excerptBox: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderStartWidth: 3,
    borderStartColor: COLORS.lime,
    borderRadius: 14,
    padding: 13
  },
  excerptText: {
    fontWeight: '700',
    color: COLORS.textMain
  },
  bodyCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 16,
    gap: 12
  },
  bodyText: {
    fontWeight: '500',
    color: '#e5e7eb'
  },
  moreSection: {
    marginTop: 4,
    gap: 10
  },
  moreHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  accentBar: {
    width: 3,
    height: 15,
    borderRadius: 2,
    backgroundColor: COLORS.lime
  },
  moreTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textMain
  },
  moreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 15,
    padding: 10
  },
  moreThumb: {
    width: 78,
    height: 58,
    borderRadius: 11,
    backgroundColor: COLORS.bgSurface2
  },
  moreInfo: {
    flex: 1,
    gap: 6
  },
  moreItemTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textMain,
    lineHeight: 18
  },
  moreMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  moreBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.lime
  }
});
