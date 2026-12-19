import React from 'react';
import {
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BUNDLED_ASSETS } from '../lib/media';
import { COLORS } from '../theme/colors';
import { useResponsive } from '../theme/responsive';
import type { MatchRecord } from '../types';
import { ChevronLeftIcon, CrestEmblemSvg, SearchIcon } from './SvgIcons';

export function Foot7LogoBadge({ size = 30 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#000000',
        borderWidth: 1,
        borderColor: 'rgba(148, 203, 37, 0.38)',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}
    >
      <Image
        source={BUNDLED_ASSETS.logoMarkDark}
        style={{
          width: Math.round(size * 0.78),
          height: Math.round(size * 0.36)
        }}
        resizeMode="contain"
      />
    </View>
  );
}

export function HeroSpotlightBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="heroGlow" cx="50%" cy="14%" rx="68%" ry="76%">
            <Stop offset="0%" stopColor="#94CB25" stopOpacity="0.22" />
            <Stop offset="55%" stopColor="#354f11" stopOpacity="0.11" />
            <Stop offset="100%" stopColor="#090B09" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroGlow)" />
      </Svg>
    </View>
  );
}

export function GoldGradientBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="goldPillGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#d19d24" stopOpacity="0.96" />
            <Stop offset="55%" stopColor="#b07c16" stopOpacity="0.94" />
            <Stop offset="100%" stopColor="#6e4b0a" stopOpacity="0.92" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#goldPillGrad)" />
      </Svg>
    </View>
  );
}

export const InlineSectionHead = React.memo(function InlineSectionHead({
  title,
  badgeText
}: {
  title: string;
  badgeText?: string;
}) {
  return (
    <View style={styles.inlineSectionHead}>
      <View style={styles.sectionLeft}>
        <View style={styles.accentBar} />
        <Text style={styles.sectionText}>{title}</Text>
      </View>
      {badgeText ? <Text style={styles.linkAll}>{badgeText}</Text> : null}
    </View>
  );
});

export const SectionTitle = React.memo(function SectionTitle({
  title,
  actionLabel,
  onAction,
  badgeText
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  badgeText?: string;
}) {
  const { gutter, fontScale } = useResponsive();
  return (
    <View style={[styles.sectionHead, { paddingHorizontal: gutter }]}>
      <View style={styles.sectionLeft}>
        <View style={styles.accentBar} />
        <Text style={[styles.sectionText, { fontSize: fontScale(14) }]}>{title}</Text>
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}
          style={styles.actionLinkRow}
          onPress={onAction}
        >
          <Text style={[styles.linkAll, { fontSize: fontScale(11.5) }]}>{actionLabel}</Text>
          <ChevronLeftIcon size={13} color={COLORS.lime} />
        </TouchableOpacity>
      ) : badgeText ? (
        <Text style={[styles.linkAll, { fontSize: fontScale(11) }]}>{badgeText}</Text>
      ) : null}
    </View>
  );
});

export function ErrorRetryState({
  message,
  onRetry
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.centerState}>
      <View style={styles.errorBox}>
        <Text style={styles.errorTitle}>تعذر تحميل البيانات</Text>
        <Text style={styles.stateText}>
          {message || 'تأكد من اتصال الإنترنت وتشغيل الخادم ثم حاول مرة أخرى'}
        </Text>
        <TouchableOpacity activeOpacity={0.85} style={styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retryText}>إعادة المحاولة</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.stateText}>{message}</Text>
    </View>
  );
}

export const SearchBox = React.memo(function SearchBox({
  value,
  onChangeText,
  placeholder
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
}) {
  const { gutter } = useResponsive();
  return (
    <View style={[styles.searchWrap, { paddingHorizontal: gutter }]}>
      <View style={styles.searchField}>
        <SearchIcon size={16} color={COLORS.textMuted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />
      </View>
    </View>
  );
});

function ClubBadgeCol({
  name,
  crestUrl,
  boxSize,
  crestSize,
  fontSize
}: {
  name?: string;
  crestUrl?: string | null;
  boxSize: number;
  crestSize: number;
  fontSize: number;
}) {
  return (
    <View style={styles.teamCol}>
      <View
        style={[
          styles.crestBox,
          { width: boxSize, height: boxSize, borderRadius: Math.round(boxSize * 0.3) }
        ]}
      >
        {crestUrl ? (
          <Image
            source={{ uri: crestUrl }}
            style={{ width: crestSize, height: crestSize, borderRadius: Math.round(crestSize * 0.26) }}
          />
        ) : (
          <CrestEmblemSvg size={crestSize} />
        )}
      </View>
      <Text style={[styles.teamName, { fontSize }]} numberOfLines={2}>
        {name ?? 'النادي'}
      </Text>
    </View>
  );
}

export const MatchSummaryCard = React.memo(function MatchSummaryCard({
  match,
  width,
  onPress
}: {
  match: MatchRecord;
  width?: number;
  onPress?: () => void;
}) {
  const { scale, fontScale } = useResponsive();
  const isCompact = Boolean(width);
  const isLive = match.status === 'live';
  const isFinished = match.status === 'finished';
  const isPostponed = match.status === 'postponed';
  const isUpcoming = match.status === 'upcoming';
  const boxSize = scale(isCompact ? 42 : 50);
  const crestSz = scale(isCompact ? 32 : 38);
  const teamFontSize = fontScale(isCompact ? 11.5 : 12.5);
  const scoreFontSize = fontScale(isCompact ? 19 : 22);

  return (
    <TouchableOpacity
      activeOpacity={0.86}
      disabled={!onPress}
      onPress={onPress}
      style={[
        styles.matchCard,
        width ? { width } : styles.matchCardFluid,
        isLive && styles.liveBorder
      ]}
    >
      <View style={styles.matchTopRow}>
        <Text style={[styles.mutedSmall, { flex: 1 }]} numberOfLines={1}>
          {match.match_day}
          {match.match_date ? ` • ${match.match_date}` : ''}
        </Text>
        {isLive ? (
          <View style={styles.livePillWrap}>
            <View style={styles.liveDotRed} />
            <Text style={styles.liveBadgeText}>مباشر</Text>
          </View>
        ) : isFinished ? (
          <Text style={styles.finishedBadge}>انتهت</Text>
        ) : isPostponed ? (
          <Text style={styles.postponedBadge}>مؤجلة</Text>
        ) : (
          <Text style={styles.upcomingBadge}>قادمة</Text>
        )}
      </View>

      <View style={styles.matchScoreRow}>
        <ClubBadgeCol
          name={match.home_club?.name_ar}
          crestUrl={match.home_club?.crest_url}
          boxSize={boxSize}
          crestSize={crestSz}
          fontSize={teamFontSize}
        />

        <View
          style={[
            styles.scoreBox,
            isCompact && styles.scoreBoxCompact,
            isLive && styles.scoreBoxLive,
            isFinished && styles.scoreBoxFinished
          ]}
        >
          {isUpcoming ? (
            <>
              <Text style={[styles.kickoffText, { fontSize: fontScale(isCompact ? 15.5 : 17.5) }]}>
                {match.kickoff_time}
              </Text>
              <Text style={styles.centerSubLabel}>التوقيت</Text>
            </>
          ) : isPostponed ? (
            <>
              <Text style={[styles.scoreBig, { fontSize: fontScale(12.5), color: '#FBBF24' }]}>
                مؤجلة
              </Text>
              {match.kickoff_time ? (
                <Text style={styles.centerSubLabel}>{match.kickoff_time}</Text>
              ) : null}
            </>
          ) : (
            <View style={styles.scorePair}>
              <Text style={[styles.scoreBig, { fontSize: scoreFontSize }]}>{match.home_score}</Text>
              <Text style={[styles.scoreColon, { fontSize: scoreFontSize - 2 }]}>:</Text>
              <Text style={[styles.scoreBig, { fontSize: scoreFontSize }]}>{match.away_score}</Text>
            </View>
          )}
          {isLive && match.current_minute ? (
            <View style={styles.liveMinutePill}>
              <Text style={styles.liveMinuteTag}>{match.current_minute}</Text>
            </View>
          ) : null}
        </View>

        <ClubBadgeCol
          name={match.away_club?.name_ar}
          crestUrl={match.away_club?.crest_url}
          boxSize={boxSize}
          crestSize={crestSz}
          fontSize={teamFontSize}
        />
      </View>

      <View style={styles.matchFoot}>
        <Text style={[styles.mutedSmall, { flex: 1 }]} numberOfLines={1}>
          {match.stadium_name}
        </Text>
        {onPress ? (
          <Text style={styles.matchActionHint}>{isCompact ? 'التفاصيل' : 'عرض المباراة'}</Text>
        ) : !isUpcoming && match.kickoff_time ? (
          <Text style={styles.mutedSmall}>{match.kickoff_time}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

export function buildRefreshControl(refreshing: boolean, onRefresh: () => unknown) {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => {
        void onRefresh();
      }}
      tintColor={COLORS.lime}
      colors={[COLORS.lime]}
    />
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 8
  },
  inlineSectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 2
  },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  accentBar: { width: 3.5, height: 16, borderRadius: 2, backgroundColor: COLORS.lime },
  sectionText: { fontSize: 14, fontWeight: '900', color: COLORS.textMain },
  actionLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkAll: { fontSize: 11, fontWeight: '800', color: COLORS.lime },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: COLORS.bgApp
  },
  errorBox: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 10
  },
  errorTitle: { fontSize: 15, fontWeight: '900', color: COLORS.textMain },
  stateText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 22,
    height: 40,
    borderRadius: 999,
    backgroundColor: COLORS.lime,
    alignItems: 'center',
    justifyContent: 'center'
  },
  retryText: { fontSize: 13, fontWeight: '900', color: '#000000' },
  emptyBox: { paddingVertical: 32, alignItems: 'center' },
  searchWrap: { paddingTop: 12, paddingBottom: 8 },
  searchField: {
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  searchInput: {
    flex: 1,
    color: COLORS.textMain,
    fontSize: 13,
    textAlign: 'right'
  },
  matchCard: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 13
  },
  matchCardFluid: { width: '100%' },
  liveBorder: { borderColor: 'rgba(239, 68, 68, 0.48)', backgroundColor: '#10090a' },
  matchTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8
  },
  matchScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  teamCol: { flex: 1, alignItems: 'center', gap: 7 },
  crestBox: {
    backgroundColor: COLORS.bgSurface2,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center'
  },
  teamName: {
    fontWeight: '800',
    color: COLORS.textMain,
    textAlign: 'center',
    lineHeight: 16
  },
  scoreBox: {
    minWidth: 92,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: '#050705',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3
  },
  scoreBoxCompact: { minWidth: 76, paddingHorizontal: 10, paddingVertical: 8 },
  scoreBoxLive: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)'
  },
  scoreBoxFinished: { borderColor: 'rgba(148, 203, 37, 0.26)' },
  scorePair: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreBig: {
    fontWeight: '900',
    color: COLORS.textMain,
    textAlign: 'center',
    fontVariant: ['tabular-nums']
  },
  scoreColon: { fontWeight: '900', color: COLORS.lime },
  kickoffText: {
    fontWeight: '900',
    color: COLORS.textMain,
    textAlign: 'center',
    fontVariant: ['tabular-nums']
  },
  centerSubLabel: { fontSize: 9.5, fontWeight: '700', color: COLORS.textSecondary },
  liveMinutePill: {
    marginTop: 2,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 99,
    backgroundColor: 'rgba(239, 68, 68, 0.2)'
  },
  liveMinuteTag: { fontSize: 9.5, fontWeight: '900', color: '#f87171' },
  matchFoot: {
    marginTop: 12,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  matchActionHint: { fontSize: 10.5, fontWeight: '800', color: COLORS.lime },
  livePillWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.red,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99
  },
  liveDotRed: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  finishedBadge: {
    backgroundColor: COLORS.limeSoft,
    color: COLORS.lime,
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  upcomingBadge: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: COLORS.textSecondary,
    fontSize: 9.5,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  postponedBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
    color: '#FBBF24',
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden'
  },
  mutedSmall: { fontSize: 10.5, fontWeight: '700', color: COLORS.textSecondary }
});
