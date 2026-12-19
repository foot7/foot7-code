import React, { useCallback, useMemo } from 'react';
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
import { HomeSkeleton } from '../components/SkeletonLoaders';
import { ChevronLeftIcon, CrestEmblemSvg, VerifiedCheckSvg } from '../components/SvgIcons';
import {
  buildRefreshControl,
  EmptyState,
  ErrorRetryState,
  SectionTitle
} from '../components/UiPrimitives';
import { foot7Api } from '../lib/api';
import { writeCachedQuery } from '../lib/cacheSnapshot';
import { formatNewsPublishDate } from '../lib/dates';
import { resolveMediaAsset } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { NewsArticle } from '../types';

const NewsFeedCard = React.memo(function NewsFeedCard({
  article,
  mediaHeight,
  onPress
}: {
  article: NewsArticle;
  mediaHeight: number;
  onPress: (n: NewsArticle) => void;
}) {
  const publishDateLabel = formatNewsPublishDate(article.published_at, article.time_label);
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={styles.feedCard}
      onPress={() => onPress(article)}
    >
      <View style={styles.feedHeader}>
        <View style={styles.feedAuthor}>
          <CrestEmblemSvg size={28} />
          <View>
            <View style={styles.inlineRow}>
              <Text style={styles.authorName}>{article.club_name ?? 'FOOT7 League'}</Text>
              <VerifiedCheckSvg size={13} />
            </View>
            {publishDateLabel ? <Text style={styles.mutedSmall}>{publishDateLabel}</Text> : null}
          </View>
        </View>
        <Text style={styles.limePill}>{article.badge}</Text>
      </View>

      <View style={styles.feedCopy}>
        <Text style={styles.feedTitle}>{article.title}</Text>
        <Text style={styles.feedTag}>{article.tag}</Text>
      </View>

      <Image
        source={resolveMediaAsset(article.image_key, article.image_url, 'newsPitch')}
        style={{ width: '100%', height: mediaHeight }}
        resizeMode="cover"
        fadeDuration={120}
      />

      <View style={styles.feedFooter}>
        <Text style={styles.mutedSmall}>
          {article.views_label && article.views_label !== '1.0 ألف'
            ? article.views_label
            : publishDateLabel}
        </Text>
        <View style={styles.footerMetaRow}>
          <Text style={styles.limeSmall}>التفاصيل</Text>
          <ChevronLeftIcon size={12} color={COLORS.lime} />
        </View>
      </View>
    </TouchableOpacity>
  );
});

const keyById = (item: { id: string }) => item.id;
const NewsSeparator = () => <View style={{ height: 10 }} />;

export function HomeScreen({
  onOpenLeague,
  onOpenNews
}: {
  onOpenLeague: () => void;
  onOpenNews?: (article: NewsArticle) => void;
}) {
  const { gutter, scale, contentWidth, isTablet } = useResponsive();

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['home'],
    queryFn: async ({ signal }) => {
      const res = await foot7Api.getHome(signal);
      void writeCachedQuery('home', res);
      return res;
    },
    staleTime: 20_000
  });

  const handleOpenNews = useCallback(
    (item: NewsArticle) => {
      if (onOpenNews) onOpenNews(item);
    },
    [onOpenNews]
  );

  const mediaHeight = scale(182);
  const news = data?.news ?? [];

  const renderNewsItem = useCallback<ListRenderItem<NewsArticle>>(
    ({ item }) => (
      <View style={{ paddingHorizontal: gutter }}>
        <NewsFeedCard
          article={item}
          mediaHeight={mediaHeight}
          onPress={handleOpenNews}
        />
      </View>
    ),
    [gutter, mediaHeight, handleOpenNews]
  );

  const listHeader = useMemo(
    () => (
      <View>
        <SectionTitle title="آخر الأخبار" actionLabel="الجدول" onAction={onOpenLeague} />
      </View>
    ),
    [onOpenLeague]
  );

  if (isLoading && !data) {
    return <HomeSkeleton />;
  }

  if (isError && !data) {
    return (
      <ErrorRetryState
        message={error instanceof Error ? error.message : undefined}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={news}
        keyExtractor={keyById}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={<EmptyState message="لا توجد أخبار حالياً" />}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 24 },
          isTablet && { width: contentWidth, alignSelf: 'center' }
        ]}
        ItemSeparatorComponent={NewsSeparator}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        refreshControl={buildRefreshControl(isRefetching, refetch)}
        renderItem={renderNewsItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bgApp },
  listContent: { flexGrow: 1 },
  feedCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    overflow: 'hidden'
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12
  },
  feedAuthor: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  authorName: { fontSize: 13, fontWeight: '900', color: COLORS.textMain },
  limePill: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden'
  },
  feedCopy: { paddingHorizontal: 12, paddingBottom: 10 },
  feedTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMain, lineHeight: 20 },
  feedTag: { fontSize: 11, fontWeight: '800', color: COLORS.lime, marginTop: 4 },
  feedFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle
  },
  footerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  mutedSmall: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary },
  limeSmall: { fontSize: 10.5, fontWeight: '800', color: COLORS.lime }
});
